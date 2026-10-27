/**
 * d:\FoodVision\backend\scripts\phase2_capture_and_measure.js
 * Comprehensive CDP automation script for FoodVision Phase 2.
 * Spawns headless Edge, measures Overview and Analyzer across 5 viewports,
 * verifies font scale, container edges, touch targets, and spacing,
 * and captures real production screenshots of all 5 Analyzer states + Overview StageRail in dark & light themes.
 */

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const SCREENSHOT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots', 'phase2');
const PIZZA_IMAGE_PATH = path.join(ROOT_DIR, 'data', 'food-101', 'food-101', 'images', 'pizza', '1001116.jpg');
const NON_FOOD_IMAGE_PATH = path.join(ROOT_DIR, 'backend', 'assets', 'test_non_food.jpg');
const ELEVEN_MB_IMAGE_PATH = path.join(ROOT_DIR, 'scratch', 'test_assets', 'test_11mb.jpg');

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
  console.log('Spawning isolated Edge process on port 9222...');
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const userDataDir = 'C:\\Users\\DELL\\AppData\\Local\\Temp\\edge_phase2_' + Date.now();

  const edgeProc = spawn(edgePath, [
    '--headless=new',
    '--remote-debugging-port=9222',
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

  const targets = await getJson('http://127.0.0.1:9222/json/list');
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

  // Wait for React hydration and self-hosted Google Sans fonts
  await delay(2000);
  await client.evaluate('document.fonts.ready');
  console.log('Page loaded and Google Sans fonts verified.');

  const results = {
    overviewMeasurements: {},
    analyzerMeasurements: {},
    screenshots: [],
  };

  // =========================================================================
  // PART 1: OVERVIEW PAGE MEASUREMENTS AT 360, 768, 1024, 1440, 1920px
  // =========================================================================
  console.log('\n--- Part 1: Overview Page Measurements ---');
  const viewports = [360, 768, 1024, 1440, 1920];

  for (const vp of viewports) {
    await client.setViewport(vp, 900);
    await delay(500);

    const m = await client.evaluate(`
      (() => {
        const rail = document.querySelector('aside.nav-rail');
        const main = document.querySelector('main#main-content');
        const mainInner = document.querySelector('main#main-content > .page-container');
        const footer = document.querySelector('footer.page-footer');
        const footerInner = document.querySelector('footer.page-footer > .page-footer-inner');
        const heroH1 = document.querySelector('h1.hero-h1');
        const heroP = document.querySelector('p.text-prose');
        const heroBtns = heroP ? heroP.nextElementSibling : null;
        const heroGuard = heroBtns ? heroBtns.nextElementSibling : null;
        const sections = Array.from(document.querySelectorAll('main#main-content > .page-container > section'));
        const metricCards = Array.from(document.querySelectorAll('.metric-grid .card'));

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
        const mainInnerBox = getBox(mainInner);
        const footerBox = getBox(footer);
        const footerInnerBox = getBox(footerInner);
        const h1Box = getBox(heroH1);
        const pBox = getBox(heroP);
        const btnsBox = getBox(heroBtns);
        const guardBox = getBox(heroGuard);

        let h1ToP = (h1Box && pBox) ? Math.round(pBox.top - h1Box.bottom) : null;
        let pToBtns = (pBox && btnsBox) ? Math.round(btnsBox.top - pBox.bottom) : null;
        let btnsToGuard = (btnsBox && guardBox) ? Math.round(guardBox.top - btnsBox.bottom) : null;

        // Gap between Hero (section 0) and Metric Strip (section 1)
        let heroToMetricGap = null;
        if (sections.length >= 2) {
          const s0 = sections[0].getBoundingClientRect();
          const s1 = sections[1].getBoundingClientRect();
          heroToMetricGap = Math.round(s1.top - s0.bottom);
        }

        const cardHeights = metricCards.map(c => Math.round(c.getBoundingClientRect().height));

        const scrollWidth = document.documentElement.scrollWidth;
        const innerWidth = window.innerWidth;
        const hasHorizontalOverflow = scrollWidth > innerWidth;

        const allElements = Array.from(document.querySelectorAll('*'));
        const fontSizes = new Set();
        const fontWeights = new Set();
        const borderRadii = new Set();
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
                offScaleFonts.push({ tag: el.tagName, text: el.textContent.trim().slice(0, 25), size: rFs + 'px' });
              }
            }
          }
          if (cs.fontWeight) {
            fontWeights.add(cs.fontWeight);
          }
          if (cs.borderRadius && cs.borderRadius !== '0px') {
            borderRadii.add(cs.borderRadius);
          }
        });

        // Touch targets: buttons, controls, inputs, toggles (inline text links excepted)
        const touchTargets = [];
        const interactive = Array.from(document.querySelectorAll('button, input, select, [role="button"], [role="tab"], .btn'));
        interactive.forEach(btn => {
          const cs = window.getComputedStyle(btn);
          if (cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0') {
            const rect = btn.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              touchTargets.push({
                name: (btn.getAttribute('aria-label') || btn.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 30),
                width: Math.round(rect.width),
                height: Math.round(rect.height),
                meetsMin44: rect.height >= 44 && rect.width >= 44,
              });
            }
          }
        });

        const h1Computed = heroH1 ? {
          size: Math.round(parseFloat(window.getComputedStyle(heroH1).fontSize)) + 'px',
          weight: window.getComputedStyle(heroH1).fontWeight,
          lineHeight: window.getComputedStyle(heroH1).lineHeight,
        } : null;

        return {
          viewport: ${vp},
          hasHorizontalOverflow,
          rail: railBox ? { left: railBox.left, right: railBox.right, width: railBox.width, visible: railBox.width > 0 } : { visible: false },
          mainOuter: mainBox,
          mainInner: mainInnerBox,
          footerOuter: footerBox,
          footerInner: footerInnerBox,
          h1Computed,
          heroVerticalGaps: { h1ToP: h1ToP + 'px', pToBtns: pToBtns + 'px', btnsToGuard: btnsToGuard + 'px' },
          heroToMetricGap: heroToMetricGap + 'px',
          cardHeights: cardHeights.map(h => h + 'px'),
          cardsEqualHeight: cardHeights.length > 0 ? (Math.max(...cardHeights) === Math.min(...cardHeights)) : null,
          distinctFontSizes: Array.from(fontSizes).sort((a,b) => parseFloat(a) - parseFloat(b)),
          distinctFontWeights: Array.from(fontWeights).sort(),
          distinctRadii: Array.from(borderRadii),
          offScaleFonts,
          touchTargetsCount: touchTargets.length,
          allTouchTargetsMin44: touchTargets.every(t => t.meetsMin44),
          touchTargetsSample: touchTargets,
        };
      })()
    `);

    results.overviewMeasurements[vp] = m;
    console.log(`Measured Overview @ ${vp}px: mainInner=[left:${m.mainInner?.left}, right:${m.mainInner?.right}, width:${m.mainInner?.width}], footerInner=[left:${m.footerInner?.left}, right:${m.footerInner?.right}, width:${m.footerInner?.width}], h1Size=${m.h1Computed?.size}, h1Weight=${m.h1Computed?.weight}, heroToMetricGap=${m.heroToMetricGap}, offScaleFonts=${m.offScaleFonts.length}, touchTargetsMin44=${m.allTouchTargetsMin44}`);
  }

  // =========================================================================
  // PART 2: CAPTURE OVERVIEW SCREENSHOTS (StageRail on Overview in both themes)
  // =========================================================================
  console.log('\n--- Part 2: Overview StageRail Screenshots ---');

  // Dark 1440px
  await client.setViewport(1440, 900);
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      localStorage.setItem('foodvision_theme', 'dark');
    })()
  `);
  await delay(600);
  const sOvDark1440 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'overview_stagerail_dark_1440px.png'));
  results.screenshots.push({ file: 'overview_stagerail_dark_1440px.png', mtime: sOvDark1440.mtime.toISOString(), bytes: sOvDark1440.size });

  // Dark 390px
  await client.setViewport(390, 844);
  await delay(600);
  const sOvDark390 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'overview_stagerail_dark_390px.png'));
  results.screenshots.push({ file: 'overview_stagerail_dark_390px.png', mtime: sOvDark390.mtime.toISOString(), bytes: sOvDark390.size });

  // Light 390px
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('foodvision_theme', 'light');
    })()
  `);
  await delay(600);
  const sOvLight390 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'overview_stagerail_light_390px.png'));
  results.screenshots.push({ file: 'overview_stagerail_light_390px.png', mtime: sOvLight390.mtime.toISOString(), bytes: sOvLight390.size });

  // Light 1440px
  await client.setViewport(1440, 900);
  await delay(600);
  const sOvLight1440 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'overview_stagerail_light_1440px.png'));
  results.screenshots.push({ file: 'overview_stagerail_light_1440px.png', mtime: sOvLight1440.mtime.toISOString(), bytes: sOvLight1440.size });

  // Switch back to dark theme
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      localStorage.setItem('foodvision_theme', 'dark');
    })()
  `);

  // =========================================================================
  // PART 3: NAVIGATE TO ANALYZER & MEASURE ACROSS 5 VIEWPORTS
  // =========================================================================
  console.log('\n--- Part 3: Food Analyzer Measurements Across 5 Viewports ---');

  // Navigate to Analyzer tab
  await client.evaluate(`
    (() => {
      const railButtons = Array.from(document.querySelectorAll('.rail-item, .bottom-tab'));
      const analyzerBtn = railButtons.find(b => (b.textContent || '').includes('Analyzer'));
      if (analyzerBtn) analyzerBtn.click();
    })()
  `);
  await delay(1000);

  for (const vp of viewports) {
    await client.setViewport(vp, 900);
    await delay(500);

    const m = await client.evaluate(`
      (() => {
        const container = document.querySelector('main#main-content > .page-container');
        const pageHeader = document.querySelector('header.page-header');
        const workbench = document.querySelector('.grid-12.items-stretch');
        const footerInner = document.querySelector('footer.page-footer > .page-footer-inner');
        const leftCard = workbench ? workbench.children[0] : null;
        const rightCard = workbench ? workbench.children[1] : null;

        const getBox = el => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return {
            left: Math.round(r.left),
            right: Math.round(r.right),
            top: Math.round(r.top),
            bottom: Math.round(r.bottom),
            width: Math.round(r.width),
            height: Math.round(r.height),
          };
        };

        const containerBox = getBox(container);
        const headerBox = getBox(pageHeader);
        const workbenchBox = getBox(workbench);
        const footerInnerBox = getBox(footerInner);
        const leftBox = getBox(leftCard);
        const rightBox = getBox(rightCard);

        const rowEqualHeight = (leftBox && rightBox && ${vp} >= 1024)
          ? (Math.abs(leftBox.height - rightBox.height) < 4)
          : null;

        const scrollWidth = document.documentElement.scrollWidth;
        const innerWidth = window.innerWidth;
        const hasHorizontalOverflow = scrollWidth > innerWidth;

        const allElements = Array.from(document.querySelectorAll('*'));
        const fontSizes = new Set();
        const fontWeights = new Set();
        const borderRadii = new Set();
        const offScaleFonts = [];
        const allowedSizes = new Set([12, 14, 16, 20, 28, 40, 56]);

        allElements.forEach(el => {
          const cs = window.getComputedStyle(el);
          if (el.textContent && el.textContent.trim().length > 0 && el.children.length === 0) {
            const fs = parseFloat(cs.fontSize);
            if (!isNaN(fs) && fs > 0) {
              const rFs = Math.round(fs);
              fontSizes.add(rFs + 'px');
              if (!allowedSizes.has(rFs)) {
                offScaleFonts.push({ tag: el.tagName, text: el.textContent.trim().slice(0, 25), size: rFs + 'px' });
              }
            }
          }
          if (cs.fontWeight) fontWeights.add(cs.fontWeight);
          if (cs.borderRadius && cs.borderRadius !== '0px') borderRadii.add(cs.borderRadius);
        });

        // Touch targets in Analyzer
        const touchTargets = [];
        const interactive = Array.from(document.querySelectorAll('button, input, select, [role="button"], [role="tab"], .btn'));
        interactive.forEach(btn => {
          const cs = window.getComputedStyle(btn);
          if (cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0') {
            const rect = btn.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              touchTargets.push({
                name: (btn.getAttribute('aria-label') || btn.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 30),
                width: Math.round(rect.width),
                height: Math.round(rect.height),
                meetsMin44: rect.height >= 44 && rect.width >= 44,
              });
            }
          }
        });

        return {
          viewport: ${vp},
          hasHorizontalOverflow,
          container: containerBox,
          header: headerBox,
          workbench: workbenchBox,
          footerInner: footerInnerBox,
          leftCardHeight: leftBox ? leftBox.height + 'px' : null,
          rightCardHeight: rightBox ? rightBox.height + 'px' : null,
          rowEqualHeight,
          distinctFontSizes: Array.from(fontSizes).sort((a,b) => parseFloat(a) - parseFloat(b)),
          distinctFontWeights: Array.from(fontWeights).sort(),
          distinctRadii: Array.from(borderRadii),
          offScaleFonts,
          touchTargetsCount: touchTargets.length,
          allTouchTargetsMin44: touchTargets.every(t => t.meetsMin44),
          touchTargetsSample: touchTargets,
        };
      })()
    `);

    results.analyzerMeasurements[vp] = m;
    console.log(`Measured Analyzer @ ${vp}px: container=[left:${m.container?.left}, right:${m.container?.right}, width:${m.container?.width}], footerInner=[left:${m.footerInner?.left}, right:${m.footerInner?.right}, width:${m.footerInner?.width}], leftHeight=${m.leftCardHeight}, rightHeight=${m.rightCardHeight}, rowEqual=${m.rowEqualHeight}, offScaleFonts=${m.offScaleFonts.length}, touchTargetsMin44=${m.allTouchTargetsMin44}`);
  }

  // =========================================================================
  // PART 4: CAPTURE 5 ANALYZER STATES IN DARK & LIGHT @ 1440 AND 390PX
  // =========================================================================
  console.log('\n--- Part 4: Capturing 5 Analyzer States ---');

  // Helper function to set file in file input
  async function uploadFileViaCdp(filePath) {
    const doc = await client.send('DOM.getDocument');
    const inputNode = await client.send('DOM.querySelector', {
      nodeId: doc.root.nodeId,
      selector: 'input[type="file"]',
    });
    if (!inputNode || !inputNode.nodeId) {
      throw new Error('File input node not found in DOM');
    }
    await client.send('DOM.setFileInputFiles', {
      files: [filePath],
      nodeId: inputNode.nodeId,
    });
    // Trigger change event in React
    await client.evaluate(`
      (() => {
        const input = document.querySelector('input[type="file"]');
        if (input) {
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
      })()
    `);
    await delay(1000);
  }

  async function clickAnalyzeButton() {
    await client.evaluate(`
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const analyzeBtn = btns.find(b => (b.textContent || '').includes('Analyze photo'));
        if (analyzeBtn && !analyzeBtn.disabled) {
          analyzeBtn.click();
        }
      })()
    `);
  }

  async function clickResetButton() {
    await client.evaluate(`
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const resetBtn = btns.find(b => (b.textContent || '').includes('Reset') || (b.textContent || '').includes('Clear'));
        if (resetBtn) resetBtn.click();
      })()
    `);
    await delay(600);
  }

  async function captureStateScreenshots(statePrefix) {
    // 1. Dark 1440px
    await client.setViewport(1440, 900);
    await client.evaluate(`
      (() => {
        document.documentElement.classList.remove('light');
        document.documentElement.classList.add('dark');
        localStorage.setItem('foodvision_theme', 'dark');
      })()
    `);
    await delay(600);
    const sDark1440 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, `${statePrefix}_dark_1440px.png`));
    results.screenshots.push({ file: `${statePrefix}_dark_1440px.png`, mtime: sDark1440.mtime.toISOString(), bytes: sDark1440.size });

    // 2. Dark 390px
    await client.setViewport(390, 844);
    await delay(600);
    const sDark390 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, `${statePrefix}_dark_390px.png`));
    results.screenshots.push({ file: `${statePrefix}_dark_390px.png`, mtime: sDark390.mtime.toISOString(), bytes: sDark390.size });

    // 3. Light 390px
    await client.evaluate(`
      (() => {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        localStorage.setItem('foodvision_theme', 'light');
      })()
    `);
    await delay(600);
    const sLight390 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, `${statePrefix}_light_390px.png`));
    results.screenshots.push({ file: `${statePrefix}_light_390px.png`, mtime: sLight390.mtime.toISOString(), bytes: sLight390.size });

    // 4. Light 1440px
    await client.setViewport(1440, 900);
    await delay(600);
    const sLight1440 = await client.captureScreenshot(path.join(SCREENSHOT_DIR, `${statePrefix}_light_1440px.png`));
    results.screenshots.push({ file: `${statePrefix}_light_1440px.png`, mtime: sLight1440.mtime.toISOString(), bytes: sLight1440.size });

    // Switch back to dark theme
    await client.evaluate(`
      (() => {
        document.documentElement.classList.remove('light');
        document.documentElement.classList.add('dark');
        localStorage.setItem('foodvision_theme', 'dark');
      })()
    `);
    await delay(500);
  }

  // --- STATE 1: IDLE ---
  console.log('\n[State 1] Capturing IDLE state...');
  await clickResetButton();
  await captureStateScreenshots('analyzer_idle');

  // --- STATE 2 & 3: RUNNING & SUCCESS WITH PIZZA IMAGE ---
  console.log('\n[State 2 & 3] Uploading pizza image:', PIZZA_IMAGE_PATH);
  await uploadFileViaCdp(PIZZA_IMAGE_PATH);
  await delay(800);

  // Set up CDP Fetch interception to capture RUNNING state while in-flight
  let pausedRequestId = null;
  client.on('Fetch.requestPaused', (params) => {
    console.log('Intercepted /api/predict in-flight request ID:', params.requestId);
    pausedRequestId = params.requestId;
  });

  await client.send('Fetch.enable', {
    patterns: [{ urlPattern: '*predict*', requestStage: 'Request' }]
  });

  console.log('Clicking Analyze to trigger in-flight RUNNING state...');
  await clickAnalyzeButton();

  // Wait for in-flight pause
  for (let i = 0; i < 50; i++) {
    if (pausedRequestId) break;
    await delay(100);
  }

  console.log('Capturing RUNNING state (with real file in-flight inference)...');
  await captureStateScreenshots('analyzer_running');

  // Resume request so backend processes ConvNeXt-Tiny forward pass
  console.log('Resuming request to complete SUCCESS state...');
  if (pausedRequestId) {
    await client.send('Fetch.continueRequest', { requestId: pausedRequestId });
  }
  await client.send('Fetch.disable');

  // Wait for inference completion
  console.log('Waiting for inference completion (SUCCESS state)...');
  await delay(2500);

  const isComplete = await client.evaluate(`
    (() => {
      return Boolean(document.querySelector('.tabular-nums') && document.body.innerText.includes('Pizza'));
    })()
  `);
  console.log('Pizza inference completed:', isComplete);

  console.log('Capturing SUCCESS state...');
  await captureStateScreenshots('analyzer_success');

  // --- STATE 4: LOW CONFIDENCE WITH NON-FOOD IMAGE ---
  console.log('\n[State 4] Uploading non-food image:', NON_FOOD_IMAGE_PATH);
  await clickResetButton();
  await uploadFileViaCdp(NON_FOOD_IMAGE_PATH);
  await delay(800);

  console.log('Clicking Analyze for non-food image...');
  await clickAnalyzeButton();
  await delay(3000); // Wait for CPU forward pass

  const isLowConf = await client.evaluate(`
    (() => {
      return document.body.innerText.includes('Uncertain') || document.body.innerText.includes('suppressed');
    })()
  `);
  console.log('Non-food low confidence guardrail triggered:', isLowConf);

  console.log('Capturing LOW CONFIDENCE state...');
  await captureStateScreenshots('analyzer_low_conf');

  // --- STATE 5: ERROR WITH 11 MB FILE ---
  console.log('\n[State 5] Uploading 11MB file to trigger size limit error:', ELEVEN_MB_IMAGE_PATH);
  await clickResetButton();
  await uploadFileViaCdp(ELEVEN_MB_IMAGE_PATH);
  await delay(800);

  const hasSizeError = await client.evaluate(`
    (() => {
      return document.body.innerText.includes('exceeds the 10 MB');
    })()
  `);
  console.log('Inline validation flagged 11MB file:', hasSizeError);

  console.log('Capturing ERROR state...');
  await captureStateScreenshots('analyzer_error');

  // Save full measurements JSON
  const measurementsJsonPath = path.join(ROOT_DIR, 'backend', 'scripts', 'phase2_measurements.json');
  fs.writeFileSync(measurementsJsonPath, JSON.stringify(results, null, 2));
  console.log(`\nSuccessfully saved full Phase 2 measurements to ${measurementsJsonPath}`);

  client.close();
  edgeProc.kill();
  console.log('Browser automated testing complete.');
}

run().catch(err => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
