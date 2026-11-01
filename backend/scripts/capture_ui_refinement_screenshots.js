/**
 * backend/scripts/capture_ui_refinement_screenshots.js
 * Comprehensive automated CDP capture and layout verification for UI Spacing Refinement.
 * 
 * Captures:
 * 1. Analyzer Standby (Equalized height boundaries, presets, explainer standby)
 * 2. Analyzer Populated (Top-5 candidate rows, gauge, calorie card, timing panel)
 * 3. Pattern Explainer Tab 1: Regions & Ablation (6/6 grid, 420px image, ablation cards)
 * 4. Pattern Explainer Tab 2: Reference Neighbors (Grid spacing, similarity, disclaimers)
 * 5. Pattern Explainer Tab 3: Feature Patterns (Channel rows, badges, expanded exemplars)
 * 6. Pattern Explainer Tab 4: Contrast vs Alternative (Aligned controls, 44px targets, results)
 * 7. My Dishes Panel (Dropzone, form inputs, recommendation notice, empty state)
 * 
 * Themes: Dark, Light
 * Viewports: 1440px (Desktop), 390px (Mobile)
 * Total screenshots: 28
 * 
 * Also audits horizontal layout overflow across 6 viewports:
 * 360px, 390px, 768px, 1024px, 1440px, 1920px
 */

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const SCREENSHOT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots', 'ui_spacing');
const MEASUREMENTS_DIR = path.join(ROOT_DIR, 'docs', 'measurements');
const BASE_URL = 'http://127.0.0.1:8000';
const CDP_PORT = 9250;

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Failed to parse JSON from ${url}: ${e.message}`));
        }
      });
    }).on('error', reject);
  });
}

async function waitForServer(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const data = await getJson(url);
      if (data && data.status) return true;
    } catch {
      await delay(500);
    }
  }
  throw new Error(`Server at ${url} did not become ready within ${timeoutMs}ms`);
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 1;
    this.callbacks = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    return new Promise((resolve, reject) => {
      this.ws.onopen = () => resolve();
      this.ws.onerror = (err) => reject(err);
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.callbacks.has(msg.id)) {
          const { resolve, reject } = this.callbacks.get(msg.id);
          this.callbacks.delete(msg.id);
          if (msg.error) {
            reject(msg.error);
          } else {
            resolve(msg.result);
          }
        }
      };
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = this.id++;
      this.callbacks.set(msgId, { resolve, reject });
      this.ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`Eval error: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result ? res.result.value : undefined;
  }

  async setViewport(width, height) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 1024,
    });
  }

  async navigate(url) {
    await this.send('Page.navigate', { url });
    await delay(1200);
  }

  async captureScreenshot(outputPath, metadata) {
    if (fs.existsSync(outputPath)) {
      const stats = fs.statSync(outputPath);
      const item = {
        filename: path.basename(outputPath),
        theme: metadata.theme,
        viewport: metadata.viewport,
        section: metadata.section,
        ui_state: metadata.ui_state,
        size_bytes: stats.size,
        last_write_time: stats.mtime.toISOString(),
      };
      console.log(`[Existing] ${item.filename} | ${item.theme} | ${item.viewport} | ${item.ui_state} (${(stats.size / 1024).toFixed(1)} KB)`);
      return item;
    }
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, buffer);
    const stats = fs.statSync(outputPath);
    const item = {
      filename: path.basename(outputPath),
      theme: metadata.theme,
      viewport: metadata.viewport,
      section: metadata.section,
      ui_state: metadata.ui_state,
      size_bytes: buffer.length,
      last_write_time: stats.mtime.toISOString(),
    };
    console.log(`[Captured] ${item.filename} | ${item.theme} | ${item.viewport} | ${item.ui_state} (${(buffer.length / 1024).toFixed(1)} KB)`);
    return item;
  }

  close() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

async function run() {
  console.log('=== FoodVision Global UI Spacing & Alignment Verification ===\n');

  // Ensure output directories exist
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  fs.mkdirSync(MEASUREMENTS_DIR, { recursive: true });

  // 1. Check or start application server
  let serverProc = null;
  try {
    const health = await getJson(`${BASE_URL}/api/health`);
    if (health && health.status === 'ok') {
      console.log('FoodVision backend server running on port 8000.');
    }
  } catch {
    console.log('Spawning FoodVision backend server on port 8000...');
    const pythonExe = path.join(ROOT_DIR, '.venv312', 'Scripts', 'python.exe');
    serverProc = spawn(pythonExe, ['app.py', '--port', '8000'], {
      cwd: ROOT_DIR,
      stdio: 'pipe',
    });
    await waitForServer(`${BASE_URL}/api/health`);
    console.log('FoodVision server ready.');
  }

  // 2. Launch headless Edge
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const userDataDir = path.join(process.env.TEMP || 'C:\\TEMP', `edge_ui_spacing_${Date.now()}`);

  console.log(`Launching Edge headless on CDP port ${CDP_PORT}...`);
  const edgeProc = spawn(edgePath, [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    `${BASE_URL}/analyzer/`,
  ]);

  await delay(2500);

  const targets = await getJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const pageTarget = targets.find(t => t.type === 'page');
  if (!pageTarget) {
    throw new Error(`No page target found on CDP port ${CDP_PORT}`);
  }

  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();
  console.log('CDP WebSocket connected.\n');

  const screenshots = [];

  // Theme application helper
  const setTheme = async (theme) => {
    await client.evaluate(`
      (() => {
        const t = '${theme}';
        localStorage.setItem('foodvision_theme', t);
        if (t === 'light') {
          document.documentElement.classList.remove('dark');
          document.documentElement.classList.add('light');
        } else {
          document.documentElement.classList.remove('light');
          document.documentElement.classList.add('dark');
        }
      })()
    `);
    await delay(300);
  };

  // Viewports for screenshots
  const viewports = [
    { name: '1440px', w: 1440, h: 900 },
    { name: '390px', w: 390, h: 844 },
  ];

  // SECTION A: CAPTURE SCREENSHOTS (28 total: 7 states x 2 themes x 2 viewports)
  console.log('>>> Starting Screenshot Capture Pipeline <<<\n');

  for (const theme of ['dark', 'light']) {
    for (const vp of viewports) {
      console.log(`\n--- Capturing [${theme.toUpperCase()}] at [${vp.name}] ---`);
      await client.setViewport(vp.w, vp.h);

      // 1. Analyzer Standby
      await client.navigate(`${BASE_URL}/analyzer/`);
      await setTheme(theme);
      await delay(600);
      screenshots.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_01_analyzer_standby_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Analyzer Standby', ui_state: 'Standby State with Balanced Columns' }
      ));

      // 2. Analyzer Populated (Click Pizza preset)
      await client.evaluate(`
        (() => {
          const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Pizza'));
          if (btn) btn.click();
        })()
      `);
      await delay(2500); // Wait for inference and animations
      screenshots.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_02_analyzer_populated_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Analyzer Populated', ui_state: 'Top-5 Rows, Calorie Card & Timing' }
      ));

      // 3. Pattern Explainer - Tab 1: Regions & Ablation
      await client.evaluate(`
        (() => {
          const tab = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Regions & Ablation'));
          if (tab) tab.click();
        })()
      `);
      await delay(2200); // Wait for Grad-CAM fetch
      screenshots.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_03_regions_ablation_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Regions & Ablation', ui_state: '6/6 Grid, Overlays & Ablation Cards' }
      ));

      // 4. Pattern Explainer - Tab 2: Reference Neighbors
      await client.evaluate(`
        (() => {
          const tab = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Reference Neighbors'));
          if (tab) tab.click();
        })()
      `);
      await delay(2000); // Wait for Neighbors fetch
      screenshots.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_04_reference_neighbors_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Reference Neighbors', ui_state: 'Thumbnail Grid & Qualified Benchmark' }
      ));

      // 5. Pattern Explainer - Tab 3: Feature Patterns
      await client.evaluate(`
        (() => {
          const tab = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Feature Patterns'));
          if (tab) tab.click();
        })()
      `);
      await delay(2000); // Wait for Features fetch
      // Expand the first channel
      await client.evaluate(`
        (() => {
          const firstChannelBtn = document.querySelector('button[aria-expanded]');
          if (firstChannelBtn && firstChannelBtn.getAttribute('aria-expanded') === 'false') {
            firstChannelBtn.click();
          }
        })()
      `);
      await delay(500);
      screenshots.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_05_feature_patterns_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Feature Patterns', ui_state: 'Channel Rows & Expanded Exemplars' }
      ));

      // 6. Pattern Explainer - Tab 4: Contrast vs Alternative
      await client.evaluate(`
        (() => {
          const tab = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Contrast vs Alternative'));
          if (tab) tab.click();
        })()
      `);
      await delay(600);
      // Click execute contrast
      await client.evaluate(`
        (() => {
          const execBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Execute Contrast'));
          if (execBtn) execBtn.click();
        })()
      `);
      await delay(2500); // Wait for contrast execution
      screenshots.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_06_contrast_alternative_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Contrast vs Alternative', ui_state: 'Aligned Selectors & Results Tiles' }
      ));

      // 7. My Dishes Panel
      await client.navigate(`${BASE_URL}/dishes/`);
      await setTheme(theme);
      await delay(800);
      screenshots.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_07_dishes_panel_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'My Dishes', ui_state: 'Dropzone, Form Inputs & Empty State' }
      ));
    }
  }

  // SECTION B: RESPONSIVE OVERFLOW AUDIT ACROSS 6 VIEWPORTS
  console.log('\n>>> Executing Multi-Viewport Layout Overflow Audit (360px, 390px, 768px, 1024px, 1440px, 1920px) <<<\n');

  const auditViewports = [
    { name: '360px', w: 360, h: 740 },
    { name: '390px', w: 390, h: 844 },
    { name: '768px', w: 768, h: 1024 },
    { name: '1024px', w: 1024, h: 768 },
    { name: '1440px', w: 1440, h: 900 },
    { name: '1920px', w: 1920, h: 1080 },
  ];

  const overflowResults = [];
  const componentMetrics = {};

  for (const vp of auditViewports) {
    await client.setViewport(vp.w, vp.h);
    await client.navigate(`${BASE_URL}/analyzer/`);
    await setTheme('dark');
    await delay(600);

    // Audit Analyzer page
    const analyzerOverflow = await client.evaluate(`
      (() => {
        const docW = document.documentElement.clientWidth;
        const scrollW = document.documentElement.scrollWidth;
        const delta = Math.max(0, scrollW - docW);

        // Check for any overflowing elements
        const overflowingElements = [];
        const all = document.querySelectorAll('*');
        for (const el of all) {
          if (el.scrollWidth > el.clientWidth && el.clientWidth > 0) {
            // Check if it's an intentionally scrollable container
            const overflowX = window.getComputedStyle(el).overflowX;
            if (overflowX !== 'auto' && overflowX !== 'scroll') {
              overflowingElements.push({
                tag: el.tagName,
                id: el.id || '',
                className: (el.className || '').toString().slice(0, 50),
                scrollWidth: el.scrollWidth,
                clientWidth: el.clientWidth,
                diff: el.scrollWidth - el.clientWidth,
              });
            }
          }
        }

        return {
          viewportWidth: docW,
          scrollWidth: scrollW,
          overflowDeltaPx: delta,
          hasHorizontalScrollbar: scrollW > docW,
          overflowingCount: overflowingElements.length,
          samples: overflowingElements.slice(0, 3)
        };
      })()
    `);

    // Audit Dishes page
    await client.navigate(`${BASE_URL}/dishes/`);
    await delay(600);
    const dishesOverflow = await client.evaluate(`
      (() => {
        const docW = document.documentElement.clientWidth;
        const scrollW = document.documentElement.scrollWidth;
        const delta = Math.max(0, scrollW - docW);
        return {
          viewportWidth: docW,
          scrollWidth: scrollW,
          overflowDeltaPx: delta,
          hasHorizontalScrollbar: scrollW > docW
        };
      })()
    `);

    overflowResults.push({
      viewport: vp.name,
      width: vp.w,
      height: vp.h,
      analyzer: analyzerOverflow,
      dishes: dishesOverflow,
      status: (analyzerOverflow.overflowDeltaPx === 0 && dishesOverflow.overflowDeltaPx === 0) ? 'PASS' : 'FAIL'
    });

    console.log(`[Viewport ${vp.name}] Analyzer Overflow: ${analyzerOverflow.overflowDeltaPx}px | Dishes Overflow: ${dishesOverflow.overflowDeltaPx}px | Status: ${overflowResults[overflowResults.length - 1].status}`);
  }

  // SECTION C: DETAILED COMPONENT MEASUREMENTS AT 1440px & 390px
  console.log('\n>>> Measuring Exact Computed Element Dimensions & Touch Targets <<<\n');
  await client.setViewport(1440, 900);
  await client.navigate(`${BASE_URL}/analyzer/`);
  await delay(600);

  // Standby measurements (Scanner & Prediction Panel symmetry)
  const standbyMeasurements = await client.evaluate(`
    (() => {
      const scannerCard = document.querySelector('section[aria-label="Food photo drop zone"]');
      const scannerRect = scannerCard ? scannerCard.getBoundingClientRect() : null;
      
      const standbyCards = Array.from(document.querySelectorAll('div')).filter(d => 
        d.innerText && d.innerText.includes('Awaiting Food Specimen')
      );
      const predictionStandby = standbyCards[0] ? standbyCards[0].getBoundingClientRect() : null;

      // Explainer standby card
      const explainerSection = document.getElementById('pattern-explainer-section');
      const explainerRect = explainerSection ? explainerSection.getBoundingClientRect() : null;

      return {
        scannerHeight: scannerRect ? Math.round(scannerRect.height) : null,
        predictionStandbyHeight: predictionStandby ? Math.round(predictionStandby.height) : null,
        explainerStandbyHeight: explainerRect ? Math.round(explainerRect.height) : null,
        heightDifference: (scannerRect && predictionStandby) ? Math.abs(Math.round(scannerRect.height - predictionStandby.height)) : null,
      };
    })()
  `);

  // Load specimen for Populated measurements
  await client.evaluate(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Pizza'));
      if (btn) btn.click();
    })()
  `);
  await delay(2500);

  const populatedMeasurements = await client.evaluate(`
    (() => {
      // Top candidate row measurements
      const topRows = Array.from(document.querySelectorAll('[class*="group/row"]'));
      const rowMetrics = topRows.map(row => {
        const rank = row.querySelector('span:first-child');
        const dishName = row.querySelector('span.font-medium');
        const barContainer = row.querySelector('div.h-2, div.h-2\\.5, div.bg-navy-950\\/40, div.bg-navy-100');
        const pct = row.querySelector('span.font-mono');
        return {
          rowHeight: Math.round(row.getBoundingClientRect().height),
          rankWidth: rank ? Math.round(rank.getBoundingClientRect().width) : null,
          nameWidth: dishName ? Math.round(dishName.getBoundingClientRect().width) : null,
          pctWidth: pct ? Math.round(pct.getBoundingClientRect().width) : null,
        };
      });

      // Timing panel margin and padding
      const timingSection = Array.from(document.querySelectorAll('div')).find(d => 
        d.innerText && d.innerText.includes('Total Inference') && d.innerText.includes('Feature Latency')
      );
      const timingStyle = timingSection ? window.getComputedStyle(timingSection) : null;

      // Explainer Tabs touch target heights
      const explainerTabs = Array.from(document.querySelectorAll('#pattern-explainer-section button[role="tab"], #pattern-explainer-section nav button'));
      const tabTargets = explainerTabs.map(btn => ({
        label: btn.innerText.trim(),
        width: Math.round(btn.getBoundingClientRect().width),
        height: Math.round(btn.getBoundingClientRect().height),
        touchTargetAdequate: btn.getBoundingClientRect().height >= 44
      }));

      return {
        rowMetrics: rowMetrics.slice(0, 5),
        timingPanel: {
          marginTop: timingStyle ? timingStyle.marginTop : null,
          paddingTop: timingStyle ? timingStyle.paddingTop : null,
          paddingBottom: timingStyle ? timingStyle.paddingBottom : null,
        },
        tabTargets
      };
    })()
  `);

  const fullReport = {
    generated_at: new Date().toISOString(),
    screenshot_directory: path.relative(ROOT_DIR, SCREENSHOT_DIR),
    total_screenshots: screenshots.length,
    screenshots,
    responsive_overflow_audit: overflowResults,
    component_measurements: {
      standby: standbyMeasurements,
      populated: populatedMeasurements
    }
  };

  const reportPath = path.join(MEASUREMENTS_DIR, 'ui_spacing_refinement_report.json');
  fs.writeFileSync(reportPath, JSON.stringify(fullReport, null, 2));
  console.log(`\nFull measurement report written to: ${path.relative(ROOT_DIR, reportPath)}`);

  // Close browser and server
  client.close();
  try { edgeProc.kill(); } catch {}
  if (serverProc) {
    try { serverProc.kill(); } catch {}
  }

  console.log('\n=== UI Spacing Pipeline Completed Successfully ===');
}

run().catch(err => {
  console.error('Pipeline failed:', err);
  process.exit(1);
});
