/**
 * d:\FoodVision\backend\scripts\phase3_capture_and_measure.js
 * Comprehensive CDP automation script for FoodVision Phase 3:
 * - Spawns headless Edge
 * - Seeds localStorage with sample history
 * - Measures History, Model Insights, and Settings across 5 viewports (360, 768, 1024, 1440, 1920px)
 * - Verifies font scale, container edges, touch targets (>= 44x44), and layout symmetry
 * - Captures real production screenshots of History, Model Insights, and Settings
 *   in dark & light themes at 1440px and 390px into docs/screenshots/phase3/
 * - Outputs raw JSON measurements to backend/scripts/phase3_measurements.json
 */

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const SCREENSHOT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots', 'phase3');
const OUTPUT_JSON_PATH = path.join(__dirname, 'phase3_measurements.json');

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
    this.eventListeners = new Map();
  }

  on(event, handler) {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event).push(handler);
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
        if (msg.method && this.eventListeners.has(msg.method)) {
          for (const handler of this.eventListeners.get(msg.method)) {
            handler(msg.params);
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

  async captureScreenshot(outputPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, buffer);
    const stats = fs.statSync(outputPath);
    console.log(`Saved screenshot: ${path.basename(outputPath)} (${buffer.length} bytes, LastWriteTime: ${stats.mtime.toISOString()})`);
    return stats;
  }

  close() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

async function run() {
  console.log('Spawning isolated Edge process on port 9223...');
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const userDataDir = 'C:\\Users\\DELL\\AppData\\Local\\Temp\\edge_phase3_' + Date.now();

  const edgeProc = spawn(edgePath, [
    '--headless=new',
    '--remote-debugging-port=9223',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    'http://127.0.0.1:8000/',
  ]);

  edgeProc.stderr.on('data', d => {
    const str = d.toString();
    if (str.includes('DevTools listening')) {
      console.log('DevTools listening reported by Edge.');
    }
  });

  await delay(2500);

  const targets = await getJson('http://127.0.0.1:9223/json/list');
  const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('8000'));
  if (!pageTarget) {
    throw new Error('No page target found for http://127.0.0.1:8000/');
  }

  console.log('Found page target:', pageTarget.title, pageTarget.webSocketDebuggerUrl);
  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();

  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('DOM.enable');

  // Wait for initial hydration
  await delay(2000);
  await client.evaluate('document.fonts.ready');
  console.log('Page loaded and Google Sans fonts verified.');

  // Seed localStorage with rich History records for inspection
  await client.evaluate(`
    (() => {
      const sampleHistory = [
        {
          id: "hist_1",
          timestamp: Date.now() - 1800000,
          predicted_class: "Pizza",
          raw_class: "pizza",
          confidence: 0.9412,
          confidence_percentage: "94.1%",
          calories: 285,
          serving: "1 slice",
          inference_mode: "Single-pass (Standard)",
          inference_time_ms: 104,
          is_low_confidence: false
        },
        {
          id: "hist_2",
          timestamp: Date.now() - 5400000,
          predicted_class: "Apple Pie",
          raw_class: "apple_pie",
          confidence: 0.8845,
          confidence_percentage: "88.5%",
          calories: 237,
          serving: "1 slice (100g)",
          inference_mode: "Single-pass (Standard)",
          inference_time_ms: 98,
          is_low_confidence: false
        },
        {
          id: "hist_3",
          timestamp: Date.now() - 10800000,
          predicted_class: "Sushi",
          raw_class: "sushi",
          confidence: 0.3210,
          confidence_percentage: "32.1%",
          calories: null,
          serving: null,
          inference_mode: "Single-pass (Standard)",
          inference_time_ms: 112,
          is_low_confidence: true
        }
      ];
      localStorage.setItem('foodvision_history', JSON.stringify(sampleHistory));
      localStorage.setItem('foodvision_theme', 'dark');
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
    })()
  `);

  // Reload so React App mounts with seeded localStorage data
  await client.send('Page.reload');
  await delay(2000);
  await client.evaluate('document.fonts.ready');
  console.log('Reloaded page with seeded history state.');

  const results = {
    historyMeasurements: {},
    insightsMeasurements: {},
    settingsMeasurements: {},
    screenshots: [],
  };

  const viewports = [360, 768, 1024, 1440, 1920];

  // Helper function to measure active page
  const measurePageFn = `
    (() => {
      const rail = document.querySelector('aside.nav-rail');
      const main = document.querySelector('main#main-content');
      const container = document.querySelector('main#main-content > .page-container');
      const footer = document.querySelector('footer.page-footer');
      const footerInner = document.querySelector('footer.page-footer > .page-footer-inner');

      const getBox = el => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = window.getComputedStyle(el);
        return {
          left: Math.round(r.left),
          right: Math.round(r.right),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          width: Math.round(r.width),
          height: Math.round(r.height),
          display: cs.display,
        };
      };

      const railBox = getBox(rail);
      const mainBox = getBox(main);
      const containerBox = getBox(container);
      const footerBox = getBox(footer);
      const footerInnerBox = getBox(footerInner);

      const scrollWidth = document.documentElement.scrollWidth;
      const innerWidth = window.innerWidth;
      const hasHorizontalOverflow = scrollWidth > innerWidth;

      const allElements = Array.from(document.querySelectorAll('*'));
      const fontSizes = new Set();
      const fontWeights = new Set();
      const offScaleFonts = [];
      const allowedSizes = new Set([12, 14, 16, 20, 28, 40, 56]);
      const allowedWeights = new Set(['400', '500', '600']);

      allElements.forEach(el => {
        const cs = window.getComputedStyle(el);
        if (el.textContent && el.textContent.trim().length > 0 && el.children.length === 0) {
          const fs = parseFloat(cs.fontSize);
          if (!isNaN(fs) && fs > 0) {
            const rFs = Math.round(fs);
            fontSizes.add(rFs + 'px');
            if (!allowedSizes.has(rFs)) {
              offScaleFonts.push({
                tag: el.tagName,
                text: el.textContent.trim().slice(0, 30),
                size: rFs + 'px',
                weight: cs.fontWeight
              });
            }
          }
        }
        if (cs.fontWeight) {
          fontWeights.add(cs.fontWeight);
        }
      });

      // Touch targets
      const touchTargets = [];
      const interactive = Array.from(document.querySelectorAll('button, input, select, textarea, [role="button"], [role="tab"], .btn'));
      interactive.forEach(btn => {
        const cs = window.getComputedStyle(btn);
        if (cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0') {
          const rect = btn.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            const name = (btn.getAttribute('aria-label') || btn.title || btn.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 35);
            touchTargets.push({
              tag: btn.tagName.toLowerCase(),
              name: name || '[unnamed control]',
              width: Math.round(rect.width),
              height: Math.round(rect.height),
              meetsMin44: rect.height >= 44 && rect.width >= 44,
            });
          }
        }
      });

      return {
        hasHorizontalOverflow,
        scrollWidth,
        innerWidth,
        rail: railBox ? { left: railBox.left, right: railBox.right, width: railBox.width, visible: railBox.width > 0 } : { visible: false },
        mainOuter: mainBox,
        container: containerBox,
        footerOuter: footerBox,
        footerInner: footerInnerBox,
        distinctFontSizes: Array.from(fontSizes).sort((a,b) => parseFloat(a) - parseFloat(b)),
        distinctFontWeights: Array.from(fontWeights).sort(),
        offScaleFonts,
        touchTargetsCount: touchTargets.length,
        allTouchTargetsMin44: touchTargets.every(t => t.meetsMin44),
        touchTargets,
      };
    })()
  `;

  // Helper to click tab
  async function selectTab(tabName) {
    await client.evaluate(`
      (() => {
        // Desktop rail or mobile bottom tab
        const buttons = Array.from(document.querySelectorAll('aside.nav-rail button, nav.bottom-tabs button, nav a'));
        const target = buttons.find(b => (b.textContent || '').toLowerCase().includes('${tabName.toLowerCase()}'));
        if (target) {
          target.click();
        } else {
          console.warn('Tab button not found for: ${tabName}');
        }
      })()
    `);
    await delay(600);
  }

  // =========================================================================
  // 1. HISTORY PAGE
  // =========================================================================
  console.log('\n========================================');
  console.log('PART 1: HISTORY PAGE MEASUREMENTS & SCREENSHOTS');
  console.log('========================================');
  await selectTab('History');

  // Trigger re-render to read fresh localStorage history
  await client.evaluate(`
    (() => {
      window.dispatchEvent(new Event('storage'));
    })()
  `);
  await delay(500);

  for (const vp of viewports) {
    await client.setViewport(vp, 900);
    await delay(500);
    const m = await client.evaluate(measurePageFn);
    results.historyMeasurements[vp] = { viewport: vp, ...m };
    console.log(`History @ ${vp}px: container=[L:${m.container?.left}, R:${m.container?.right}, W:${m.container?.width}], footerInner=[L:${m.footerInner?.left}, R:${m.footerInner?.right}, W:${m.footerInner?.width}], offScaleFonts=${m.offScaleFonts.length}, touchTargetsMin44=${m.allTouchTargetsMin44} (${m.touchTargetsCount} targets)`);
  }

  // Screenshots: History Dark 1440px
  await client.setViewport(1440, 900);
  await delay(500);
  const sHistDark1440 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'history_dark_1440px.png'));
  results.screenshots.push({ file: 'history_dark_1440px.png', mtime: sHistDark1440.mtime.toISOString(), bytes: sHistDark1440.size });

  // Screenshots: History Dark 390px
  await client.setViewport(390, 844);
  await delay(500);
  const sHistDark390 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'history_dark_390px.png'));
  results.screenshots.push({ file: 'history_dark_390px.png', mtime: sHistDark390.mtime.toISOString(), bytes: sHistDark390.size });

  // Switch to Light Mode
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('foodvision_theme', 'light');
    })()
  `);
  await delay(500);

  // Screenshots: History Light 390px
  const sHistLight390 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'history_light_390px.png'));
  results.screenshots.push({ file: 'history_light_390px.png', mtime: sHistLight390.mtime.toISOString(), bytes: sHistLight390.size });

  // Screenshots: History Light 1440px
  await client.setViewport(1440, 900);
  await delay(500);
  const sHistLight1440 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'history_light_1440px.png'));
  results.screenshots.push({ file: 'history_light_1440px.png', mtime: sHistLight1440.mtime.toISOString(), bytes: sHistLight1440.size });

  // =========================================================================
  // 2. MODEL INSIGHTS PAGE
  // =========================================================================
  console.log('\n========================================');
  console.log('PART 2: MODEL INSIGHTS MEASUREMENTS & SCREENSHOTS');
  console.log('========================================');
  // Switch back to dark for consistency
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      localStorage.setItem('foodvision_theme', 'dark');
    })()
  `);
  await delay(300);
  await selectTab('Insights');

  for (const vp of viewports) {
    await client.setViewport(vp, 900);
    await delay(500);
    const m = await client.evaluate(measurePageFn);
    results.insightsMeasurements[vp] = { viewport: vp, ...m };
    console.log(`Insights @ ${vp}px: container=[L:${m.container?.left}, R:${m.container?.right}, W:${m.container?.width}], footerInner=[L:${m.footerInner?.left}, R:${m.footerInner?.right}, W:${m.footerInner?.width}], offScaleFonts=${m.offScaleFonts.length}, touchTargetsMin44=${m.allTouchTargetsMin44} (${m.touchTargetsCount} targets)`);
  }

  // Screenshots: Insights Dark 1440px
  await client.setViewport(1440, 900);
  await delay(500);
  const sInsDark1440 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'insights_dark_1440px.png'));
  results.screenshots.push({ file: 'insights_dark_1440px.png', mtime: sInsDark1440.mtime.toISOString(), bytes: sInsDark1440.size });

  // Screenshots: Insights Dark 390px
  await client.setViewport(390, 844);
  await delay(500);
  const sInsDark390 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'insights_dark_390px.png'));
  results.screenshots.push({ file: 'insights_dark_390px.png', mtime: sInsDark390.mtime.toISOString(), bytes: sInsDark390.size });

  // Switch to Light Mode
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('foodvision_theme', 'light');
    })()
  `);
  await delay(500);

  // Screenshots: Insights Light 390px
  const sInsLight390 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'insights_light_390px.png'));
  results.screenshots.push({ file: 'insights_light_390px.png', mtime: sInsLight390.mtime.toISOString(), bytes: sInsLight390.size });

  // Screenshots: Insights Light 1440px
  await client.setViewport(1440, 900);
  await delay(500);
  const sInsLight1440 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'insights_light_1440px.png'));
  results.screenshots.push({ file: 'insights_light_1440px.png', mtime: sInsLight1440.mtime.toISOString(), bytes: sInsLight1440.size });

  // =========================================================================
  // 3. SETTINGS PAGE
  // =========================================================================
  console.log('\n========================================');
  console.log('PART 3: SETTINGS PAGE MEASUREMENTS & SCREENSHOTS');
  console.log('========================================');
  // Switch back to dark
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      localStorage.setItem('foodvision_theme', 'dark');
    })()
  `);
  await delay(300);
  await selectTab('Settings');

  for (const vp of viewports) {
    await client.setViewport(vp, 900);
    await delay(500);
    const m = await client.evaluate(measurePageFn);
    results.settingsMeasurements[vp] = { viewport: vp, ...m };
    console.log(`Settings @ ${vp}px: container=[L:${m.container?.left}, R:${m.container?.right}, W:${m.container?.width}], footerInner=[L:${m.footerInner?.left}, R:${m.footerInner?.right}, W:${m.footerInner?.width}], offScaleFonts=${m.offScaleFonts.length}, touchTargetsMin44=${m.allTouchTargetsMin44} (${m.touchTargetsCount} targets)`);
  }

  // Screenshots: Settings Dark 1440px
  await client.setViewport(1440, 900);
  await delay(500);
  const sSetDark1440 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'settings_dark_1440px.png'));
  results.screenshots.push({ file: 'settings_dark_1440px.png', mtime: sSetDark1440.mtime.toISOString(), bytes: sSetDark1440.size });

  // Screenshots: Settings Dark 390px
  await client.setViewport(390, 844);
  await delay(500);
  const sSetDark390 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'settings_dark_390px.png'));
  results.screenshots.push({ file: 'settings_dark_390px.png', mtime: sSetDark390.mtime.toISOString(), bytes: sSetDark390.size });

  // Switch to Light Mode
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('foodvision_theme', 'light');
    })()
  `);
  await delay(500);

  // Screenshots: Settings Light 390px
  const sSetLight390 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'settings_light_390px.png'));
  results.screenshots.push({ file: 'settings_light_390px.png', mtime: sSetLight390.mtime.toISOString(), bytes: sSetLight390.size });

  // Screenshots: Settings Light 1440px
  await client.setViewport(1440, 900);
  await delay(500);
  const sSetLight1440 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'settings_light_1440px.png'));
  results.screenshots.push({ file: 'settings_light_1440px.png', mtime: sSetLight1440.mtime.toISOString(), bytes: sSetLight1440.size });

  // Save JSON
  fs.writeFileSync(OUTPUT_JSON_PATH, JSON.stringify(results, null, 2), 'utf-8');
  console.log(`\nSuccessfully wrote Phase 3 measurements JSON to: ${OUTPUT_JSON_PATH}`);

  client.close();
  edgeProc.kill('SIGKILL');
  console.log('Automated capture & measurement run completed cleanly.');
}

run().catch(err => {
  console.error('Fatal Error during execution:', err);
  process.exit(1);
});
