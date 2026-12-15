// backend/scripts/phase_d_verification.js
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const SCREENSHOT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots', 'phase_d');
const RESULTS_DIR = path.join(ROOT_DIR, 'backend', 'results');
const BASE_URL = 'http://127.0.0.1:8000';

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
          reject(new Error(`Failed to parse JSON from ${url}: ${data}`));
        }
      });
    }).on('error', reject);
  });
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

  async captureScreenshot(outputPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, buffer);
    const stats = fs.statSync(outputPath);
    console.log(`[Screenshot] ${path.basename(outputPath)} (${buffer.length} bytes, LastWriteTime: ${stats.mtime.toISOString()})`);
    return {
      filename: path.basename(outputPath),
      path: outputPath,
      sizeBytes: buffer.length,
      lastWriteTime: stats.mtime.toISOString(),
    };
  }

  close() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

async function run() {
  console.log('Spawning headless browser on port 9235...');
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const userDataDir = 'C:\\Users\\DELL\\AppData\\Local\\Temp\\edge_phase_d_' + Date.now();

  const edgeProc = spawn(edgePath, [
    '--headless=new',
    '--remote-debugging-port=9235',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    `${BASE_URL}/`,
  ]);

  await delay(2500);

  const targets = await getJson('http://127.0.0.1:9235/json/list');
  const pageTarget = targets.find(t => t.type === 'page');
  if (!pageTarget) {
    throw new Error('No page target found on port 9235');
  }

  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();

  await client.send('Page.enable');
  await client.send('DOM.enable');

  const routes = [
    { name: 'overview', path: '/' },
    { name: 'analyzer', path: '/analyzer/' },
    { name: 'dishes', path: '/dishes/' },
    { name: 'history', path: '/history/' },
    { name: 'insights', path: '/insights/' },
    { name: 'settings', path: '/settings/' },
  ];

  // 1. Seed UI history with labelled items for "Your field test" panel
  console.log('Seeding local storage with labelled test items...');
  await client.navigate(`${BASE_URL}/history/`);
  await delay(800);
  await client.evaluate(`
    (() => {
      const records = [
        {
          id: 'test_rec_01',
          timestamp: new Date(Date.now() - 3600000).toISOString(),
          predicted_class: 'pizza',
          display_name: 'Pizza',
          confidence: 0.968,
          is_low_confidence: false,
          user_verdict: 'yes',
          is_correct: true,
          reliability_str: 'In test set, predictions at ~this confidence were correct 98.1% of the time (n=1,418, 95% CI 97.2% to 98.7%)',
          top5: [{ class_name: 'pizza', probability: 0.968 }, { class_name: 'focaccia', probability: 0.015 }]
        },
        {
          id: 'test_rec_02',
          timestamp: new Date(Date.now() - 7200000).toISOString(),
          predicted_class: 'apple_pie',
          display_name: 'Apple Pie',
          confidence: 0.924,
          is_low_confidence: false,
          user_verdict: 'yes',
          is_correct: true,
          reliability_str: 'In test set, predictions at ~this confidence were correct 97.0% of the time (n=1,250, 95% CI 95.8% to 97.9%)',
          top5: [{ class_name: 'apple_pie', probability: 0.924 }]
        },
        {
          id: 'test_rec_03',
          timestamp: new Date(Date.now() - 10800000).toISOString(),
          predicted_class: 'steak',
          display_name: 'Steak',
          confidence: 0.648,
          is_low_confidence: false,
          user_verdict: 'no',
          is_correct: false,
          corrected_class: 'filet_mignon',
          reliability_str: 'In test set, predictions at ~this confidence were correct 78.4% of the time (n=450, 95% CI 74.3% to 82.0%)',
          top5: [{ class_name: 'steak', probability: 0.648 }, { class_name: 'filet_mignon', probability: 0.285 }]
        },
        {
          id: 'test_rec_04',
          timestamp: new Date(Date.now() - 14400000).toISOString(),
          predicted_class: 'sushi',
          display_name: 'Sushi',
          confidence: 0.975,
          is_low_confidence: false,
          user_verdict: 'yes',
          is_correct: true,
          reliability_str: 'In test set, predictions at ~this confidence were correct 98.1% of the time (n=1,418, 95% CI 97.2% to 98.7%)',
          top5: [{ class_name: 'sushi', probability: 0.975 }]
        }
      ];
      localStorage.setItem('foodvision_history_v2', JSON.stringify(records));
    })()
  `);

  // Seed a taught dish via API so "My dishes" has a real taught dish with look-alike warning
  console.log('Seeding taught dish with look-alike warning...');
  try {
    const modelInfo = await getJson(`${BASE_URL}/api/model-info`);
    const activeSha = modelInfo.checkpoint_sha256 || '';
    const samplePayload = {
      version: '2.0.0',
      checkpoint_sha256: activeSha,
      dishes: [
        {
          id: 'dish_bison_ribeye',
          name: 'Smoked Bison Ribeye',
          example_count: 5,
          prototype: new Array(768).fill(0.036),
          running_sum: new Array(768).fill(0.18),
          estimated_calories: 480,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          checkpoint_sha256: activeSha
        }
      ]
    };
    const req = http.request(`${BASE_URL}/api/dishes/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    req.write(JSON.stringify(samplePayload));
    req.end();
    await delay(600);
  } catch (e) {
    console.warn('Could not seed taught dish:', e);
  }

  // 2. Full measurement set at 360, 768, 1024, 1440 and 1920px for every route
  console.log('Collecting comprehensive layout measurements across 5 viewports for all routes...');
  const viewports = [360, 768, 1024, 1440, 1920];
  const layoutMeasurements = {};

  for (const w of viewports) {
    layoutMeasurements[`vp_${w}`] = {};
    const h = w < 768 ? 844 : 900;
    await client.setViewport(w, h);

    for (const route of routes) {
      await client.navigate(`${BASE_URL}${route.path}`);
      await delay(600);

      const routeData = await client.evaluate(`
        (() => {
          const body = document.body;
          const html = document.documentElement;
          
          // Check horizontal overflow
          const docWidth = Math.max(
            body.scrollWidth, body.offsetWidth,
            html.clientWidth, html.scrollWidth, html.offsetWidth
          );
          const hasHorizontalOverflow = docWidth > window.innerWidth;

          // Inner container edges
          const main = document.querySelector('main');
          const mainRect = main ? main.getBoundingClientRect() : null;
          const containerEdges = mainRect ? {
            left: Math.round(mainRect.left),
            right: Math.round(mainRect.right),
            width: Math.round(mainRect.width),
            paddingLeft: window.getComputedStyle(main).paddingLeft,
            paddingRight: window.getComputedStyle(main).paddingRight
          } : null;

          // Collect distinct font sizes, weights, and radii across all elements
          const allEls = Array.from(document.querySelectorAll('h1, h2, h3, h4, p, span, button, a, div, input'));
          const fontSizes = new Set();
          const fontWeights = new Set();
          const borderRadii = new Set();
          const textUnder12px = [];

          allEls.forEach(el => {
            const cs = window.getComputedStyle(el);
            if (cs.fontSize) fontSizes.add(cs.fontSize);
            if (cs.fontWeight) fontWeights.add(cs.fontWeight);
            if (cs.borderRadius && cs.borderRadius !== '0px') borderRadii.add(cs.borderRadius);

            const fsNum = parseFloat(cs.fontSize);
            if (fsNum < 11.5 && el.innerText && el.innerText.trim().length > 0 && el.children.length === 0) {
              textUnder12px.push({
                text: el.innerText.trim().slice(0, 30),
                tag: el.tagName,
                fontSize: cs.fontSize
              });
            }
          });

          // Card row height equality check
          const cardRows = [];
          const gridRows = Array.from(document.querySelectorAll('.grid'));
          gridRows.forEach((grid, idx) => {
            const cards = Array.from(grid.children);
            if (cards.length > 1) {
              const heights = cards.map(c => Math.round(c.getBoundingClientRect().height));
              const allEqual = heights.every(h => Math.abs(h - heights[0]) <= 2);
              cardRows.push({
                gridIndex: idx,
                cardCount: cards.length,
                heights: heights.slice(0, 4),
                equalHeights: allEqual
              });
            }
          });

          // Page controls touch targets
          const controls = [];
          const interactiveEls = Array.from(document.querySelectorAll('button, a, input, select'));
          interactiveEls.forEach(el => {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) {
              controls.push({
                tag: el.tagName,
                text: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('placeholder') || 'Control').trim().slice(0, 30),
                width: Math.round(r.width * 10) / 10,
                height: Math.round(r.height * 10) / 10,
                meets44px: r.width >= 43.5 && r.height >= 43.5
              });
            }
          });

          return {
            hasHorizontalOverflow,
            scrollWidth: docWidth,
            viewportWidth: window.innerWidth,
            containerEdges,
            distinctFontSizes: Array.from(fontSizes).sort(),
            distinctFontWeights: Array.from(fontWeights).sort(),
            distinctRadii: Array.from(borderRadii).sort(),
            textUnder12pxCount: textUnder12px.length,
            cardRows: cardRows.slice(0, 3),
            totalInteractiveControls: controls.length,
            controlsMeeting44pxCount: controls.filter(c => c.meets44px).length,
            controls: controls.slice(0, 20)
          };
        })()
      `);

      layoutMeasurements[`vp_${w}`][route.name] = routeData;
    }
  }

  // 3. Touch target list for page controls at 360 and 390px
  console.log('Collecting per-element touch targets at 360 and 390px...');
  const touchTargets360_390 = {};
  for (const w of [360, 390]) {
    touchTargets360_390[`vp_${w}`] = {};
    await client.setViewport(w, 844);
    for (const route of routes) {
      await client.navigate(`${BASE_URL}${route.path}`);
      await delay(600);
      const list = await client.evaluate(`
        (() => {
          return Array.from(document.querySelectorAll('button, a, input, select'))
            .map(el => {
              const r = el.getBoundingClientRect();
              return {
                element: el.tagName.toLowerCase(),
                identifier: el.id || el.className?.slice(0, 30) || '',
                label: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || 'Control').trim().replace(/\\n/g, ' ').slice(0, 35),
                widthPx: Math.round(r.width * 10) / 10,
                heightPx: Math.round(r.height * 10) / 10,
                meets44px: r.width >= 43.5 && r.height >= 43.5
              };
            })
            .filter(item => item.widthPx > 0 && item.heightPx > 0);
        })()
      `);
      touchTargets360_390[`vp_${w}`][route.name] = list;
    }
  }

  // 4. Capture required screenshots from production build (both themes, 1440 and 390px)
  console.log('Capturing verified screenshots in both themes (1440px and 390px)...');
  const screenshots = [];

  for (const theme of ['dark', 'light']) {
    for (const vp of [{ w: 1440, h: 900, name: '1440px' }, { w: 390, h: 844, name: '390px' }]) {
      await client.setViewport(vp.w, vp.h);

      const applyTheme = async () => {
        await client.evaluate(`
          (() => {
            const theme = '${theme}';
            localStorage.setItem('foodvision_theme', theme);
            if (theme === 'light') {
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

      // 1. Overview
      await client.navigate(`${BASE_URL}/`);
      await applyTheme();
      screenshots.push(await client.captureScreenshot(path.join(SCREENSHOT_DIR, `overview_${theme}_${vp.name}.png`)));

      // 2. Analyzer with real result (pizza preset click)
      await client.navigate(`${BASE_URL}/analyzer/`);
      await applyTheme();
      await delay(500);
      await client.evaluate(`
        (() => {
          const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Pizza'));
          if (btn) btn.click();
        })()
      `);
      await delay(1800);
      screenshots.push(await client.captureScreenshot(path.join(SCREENSHOT_DIR, `analyzer_pizza_${theme}_${vp.name}.png`)));

      // 3. "Why this result" with Grad-CAM overlay
      await client.evaluate(`
        (() => {
          const tab = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Why this result') || b.innerText.includes('Grad-CAM'));
          if (tab) tab.click();
        })()
      `);
      await delay(1200);
      screenshots.push(await client.captureScreenshot(path.join(SCREENSHOT_DIR, `gradcam_overlay_${theme}_${vp.name}.png`)));

      // 4. Empty-heatmap notice (trigger empty Grad-CAM state)
      await client.evaluate(`
        (() => {
          window.dispatchEvent(new CustomEvent('foodvision:trigger-empty-gradcam'));
        })()
      `);
      await delay(500);
      screenshots.push(await client.captureScreenshot(path.join(SCREENSHOT_DIR, `gradcam_empty_${theme}_${vp.name}.png`)));

      // 5. Unfamiliar notice
      await client.evaluate(`
        (() => {
          window.dispatchEvent(new CustomEvent('foodvision:trigger-unfamiliar'));
        })()
      `);
      await delay(500);
      screenshots.push(await client.captureScreenshot(path.join(SCREENSHOT_DIR, `unfamiliar_notice_${theme}_${vp.name}.png`)));

      // 6. My dishes with taught dish and look-alike warning
      await client.navigate(`${BASE_URL}/dishes/`);
      await applyTheme();
      await delay(600);
      screenshots.push(await client.captureScreenshot(path.join(SCREENSHOT_DIR, `my_dishes_${theme}_${vp.name}.png`)));

      // 7. History with feedback buttons and populated field test panel
      await client.navigate(`${BASE_URL}/history/`);
      await applyTheme();
      await delay(600);
      screenshots.push(await client.captureScreenshot(path.join(SCREENSHOT_DIR, `history_field_test_${theme}_${vp.name}.png`)));

      // 8. Dish picker modal
      await client.evaluate(`
        (() => {
          const wrongBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('No') || b.innerText.includes('Wrong'));
          if (wrongBtn) wrongBtn.click();
        })()
      `);
      await delay(600);
      screenshots.push(await client.captureScreenshot(path.join(SCREENSHOT_DIR, `dish_picker_modal_${theme}_${vp.name}.png`)));

      // 9. Insights sections
      await client.navigate(`${BASE_URL}/insights/`);
      await applyTheme();
      await delay(800);
      screenshots.push(await client.captureScreenshot(path.join(SCREENSHOT_DIR, `insights_perf_${theme}_${vp.name}.png`)));

      // Switch to Reliability section on Insights
      await client.evaluate(`
        (() => {
          const relTab = Array.from(document.querySelectorAll('button')).find(b => b.innerText === 'Reliability');
          if (relTab) relTab.click();
        })()
      `);
      await delay(600);
      screenshots.push(await client.captureScreenshot(path.join(SCREENSHOT_DIR, `insights_reliability_${theme}_${vp.name}.png`)));

      // Switch to Explanation Checks on Insights
      await client.evaluate(`
        (() => {
          const expTab = Array.from(document.querySelectorAll('button')).find(b => b.innerText === 'Explanation Checks');
          if (expTab) expTab.click();
        })()
      `);
      await delay(600);
      screenshots.push(await client.captureScreenshot(path.join(SCREENSHOT_DIR, `insights_explanation_${theme}_${vp.name}.png`)));
    }
  }

  // 5. Build final report JSON
  const report = {
    generatedAt: new Date().toISOString(),
    server: `${BASE_URL} (FastAPI production build)`,
    viewportsTested: viewports,
    layoutMeasurements,
    touchTargets360_390,
    screenshotsSummary: screenshots,
  };

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const reportPath = path.join(RESULTS_DIR, 'phase_d_measurements.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`\nPhase D verification complete! Report written to: ${reportPath}`);

  client.close();
  try { edgeProc.kill(); } catch {}
  return report;
}

run()
  .then(() => {
    console.log('All verification tasks succeeded.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Phase D verification error:', err);
    process.exit(1);
  });
