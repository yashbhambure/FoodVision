/**
 * backend/scripts/run_evidence_audit_and_upload_verification.js
 * ==============================================================
 * Comprehensive Automated Evidence Audit & Verification Suite:
 * 1. Final HTTP 415 Fix Browser Upload Verification:
 *    - Real CDP browser interactions on /dishes/
 *    - Upload JPEG without extension ('RedVelvetCake', MIME application/octet-stream)
 *    - Upload PNG with generic MIME (application/octet-stream)
 *    - Upload WebP image format
 *    - Multiple reference photographs batch upload
 *    - Add another photograph to existing dish
 *    - Intercept and record CDP network requests/responses confirming 200 OK
 * 2. Post-Implementation UI Spacing Evidence Audit:
 *    - 6 viewports: 360px, 390px, 768px, 1024px, 1440px, 1920px
 *    - 2 themes: dark and light
 *    - Measure scrollWidth vs clientWidth (horizontal overflow verification)
 *    - Measure container dimensions, padding, margins
 *    - Verify --page-padding-x (16px mobile, 24px desktop)
 *    - Verify 44px minimum touch targets on all interactive elements
 *    - Verify Top-5 candidate column text clipping
 *    - Capture screenshots for all states and viewports
 */

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const SCREENSHOT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots', 'audit_verification');
const MEASUREMENTS_DIR = path.join(ROOT_DIR, 'docs', 'measurements');
const UPLOAD_TEST_DIR = path.join(ROOT_DIR, 'scratch', 'test_uploads');
const BASE_URL = 'http://127.0.0.1:8000';
const CDP_PORT = 9265;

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

async function waitForServer(url, timeoutMs = 30000) {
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
    this.eventListeners = new Map();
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
        } else if (msg.method) {
          const listeners = this.eventListeners.get(msg.method) || [];
          for (const listener of listeners) {
            listener(msg.params);
          }
        }
      };
    });
  }

  on(method, callback) {
    if (!this.eventListeners.has(method)) {
      this.eventListeners.set(method, []);
    }
    this.eventListeners.get(method).push(callback);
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
    await delay(1500);
  }

  async captureScreenshot(outputPath, metadata) {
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
    console.log(`  [Screenshot] ${item.filename} | ${item.viewport} | ${item.theme} (${(buffer.length / 1024).toFixed(1)} KB)`);
    return item;
  }

  close() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

async function run() {
  console.log('================================================================');
  console.log(' FOODVISION POST-IMPLEMENTATION SPACING & HTTP 415 VERIFICATION');
  console.log('================================================================\n');

  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  fs.mkdirSync(MEASUREMENTS_DIR, { recursive: true });

  // 1. Ensure server is running
  let serverProc = null;
  try {
    const health = await getJson(`${BASE_URL}/api/health`);
    if (health && health.status === 'ok') {
      console.log('✓ FoodVision backend server active on port 8000.');
    }
  } catch {
    console.log('Starting FoodVision server on port 8000...');
    serverProc = spawn('python', ['app.py', '--port', '8000'], {
      cwd: ROOT_DIR,
      stdio: 'pipe',
    });
    await waitForServer(`${BASE_URL}/api/health`);
    console.log('✓ FoodVision backend server started.');
  }

  // 2. Launch headless Edge
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const userDataDir = path.join(process.env.TEMP || 'C:\\TEMP', `edge_audit_${Date.now()}`);

  console.log(`Starting headless Edge on CDP port ${CDP_PORT}...`);
  const edgeProc = spawn(edgePath, [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    `${BASE_URL}/dishes/`,
  ]);

  await delay(2500);

  const targets = await getJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const pageTarget = targets.find(t => t.type === 'page');
  if (!pageTarget) throw new Error('No CDP page target found');

  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();
  console.log('✓ CDP WebSocket connection established.\n');

  // =========================================================================
  // PART 1: BROWSER UPLOAD VERIFICATION VIA CDP (TESTS 1 - 5)
  // =========================================================================
  console.log('--- PART 1: BROWSER UPLOAD VERIFICATION (HTTP 415 FIX) ---');

  await client.send('Network.enable');

  const networkResponses = [];
  client.on('Network.responseReceived', (params) => {
    if (params.response.url.includes('/api/dishes/teach') || params.response.url.includes('/examples')) {
      networkResponses.push({
        url: params.response.url,
        status: params.response.status,
        statusText: params.response.statusText,
        mimeType: params.response.mimeType,
        headers: params.response.headers,
      });
      console.log(`  [Network Response] ${params.response.status} ${params.response.url}`);
    }
  });

  await client.setViewport(1440, 900);
  await client.navigate(`${BASE_URL}/dishes/`);
  await delay(1500);

  // Helper to load file as base64
  function getFilePayload(filename) {
    const fullPath = path.join(UPLOAD_TEST_DIR, filename);
    const buf = fs.readFileSync(fullPath);
    return {
      filename,
      b64: buf.toString('base64'),
      size: buf.length,
    };
  }

  // Browser-side drag-and-drop helper
  async function simulateBrowserDrop(files, dishName, calories, targetSelector = '.border-dashed') {
    const fileSpecs = JSON.stringify(files);
    return await client.evaluate(`
      (async () => {
        const specs = ${fileSpecs};
        const dt = new DataTransfer();

        for (const spec of specs) {
          const binaryStr = atob(spec.b64);
          const bytes = new Uint8Array(binaryStr.length);
          for (let i = 0; i < binaryStr.length; i++) {
            bytes[i] = binaryStr.charCodeAt(i);
          }
          const file = new File([bytes], spec.name, { type: spec.mime || 'application/octet-stream' });
          dt.items.add(file);
        }

        const dropzones = Array.from(document.querySelectorAll('${targetSelector}'));
        const dropzone = dropzones[dropzones.length - 1]; // latest or modal dropzone
        if (!dropzone) return { success: false, reason: 'Dropzone not found' };

        dropzone.dispatchEvent(new DragEvent('drop', {
          bubbles: true,
          cancelable: true,
          dataTransfer: dt,
        }));

        await new Promise(r => setTimeout(r, 800));

        if ('${dishName}') {
          const nameInput = document.querySelector('input[placeholder*="dish name" i], input[type="text"]');
          if (nameInput) {
            const valSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            valSetter.call(nameInput, '${dishName}');
            nameInput.dispatchEvent(new Event('input', { bubbles: true }));
            nameInput.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }

        if ('${calories}') {
          const kcalInput = document.querySelector('input[placeholder*="kcal" i], input[type="number"]');
          if (kcalInput) {
            const valSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            valSetter.call(kcalInput, '${calories}');
            kcalInput.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }

        await new Promise(r => setTimeout(r, 400));

        const submitBtn = Array.from(document.querySelectorAll('button')).find(b => 
          b.innerText.includes('Teach') || b.innerText.includes('Save') || (b.innerText.includes('Add Photos') && !b.innerText.includes('+'))
        );

        const isDisabled = submitBtn ? submitBtn.disabled : true;
        const btnText = submitBtn ? submitBtn.innerText.trim() : '';

        return {
          success: true,
          buttonFound: !!submitBtn,
          isDisabled,
          btnText,
        };
      })()
    `);
  }

  const uploadResults = [];

  // Test 1: Upload JPEG with filename without extension ('RedVelvetCake', MIME application/octet-stream)
  console.log('\n[Upload Test 1] Upload JPEG without extension ("RedVelvetCake", application/octet-stream)...');
  const pCake = getFilePayload('RedVelvetCake');
  const drop1 = await simulateBrowserDrop(
    [{ name: 'RedVelvetCake', b64: pCake.b64, mime: 'application/octet-stream' }],
    'Red Velvet Cake',
    '450'
  );
  console.log(`  Drop result: Button="${drop1.btnText}", Disabled=${drop1.isDisabled}`);

  const netCount1 = networkResponses.length;
  await client.evaluate(`
    (() => {
      const submitBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Teach'));
      if (submitBtn) submitBtn.click();
    })()
  `);
  for (let i = 0; i < 20; i++) {
    await delay(500);
    if (networkResponses.length > netCount1) break;
  }
  const lastNet1 = networkResponses[networkResponses.length - 1];
  uploadResults.push({
    test: 'Test 1: JPEG without extension (RedVelvetCake, application/octet-stream)',
    statusCode: lastNet1 ? lastNet1.status : 0,
    success: lastNet1 && lastNet1.status === 200,
  });
  console.log(`  ✓ Test 1 Result: Status ${uploadResults[0].statusCode}`);

  // Test 2: Upload PNG with generic MIME
  console.log('\n[Upload Test 2] Upload PNG image ("sample_dish.png", application/octet-stream)...');
  const pPng = getFilePayload('sample_dish.png');
  const drop2 = await simulateBrowserDrop(
    [{ name: 'sample_dish.png', b64: pPng.b64, mime: 'application/octet-stream' }],
    'Avocado Toast',
    '320'
  );
  console.log(`  Drop result: Button="${drop2.btnText}", Disabled=${drop2.isDisabled}`);

  const netCount2 = networkResponses.length;
  await client.evaluate(`
    (() => {
      const submitBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Teach'));
      if (submitBtn) submitBtn.click();
    })()
  `);
  for (let i = 0; i < 20; i++) {
    await delay(500);
    if (networkResponses.length > netCount2) break;
  }
  const lastNet2 = networkResponses[networkResponses.length - 1];
  uploadResults.push({
    test: 'Test 2: PNG with application/octet-stream',
    statusCode: lastNet2 ? lastNet2.status : 0,
    success: lastNet2 && lastNet2.status === 200,
  });
  console.log(`  ✓ Test 2 Result: Status ${uploadResults[1].statusCode}`);

  // Test 3: Upload WebP image
  console.log('\n[Upload Test 3] Upload WebP image ("sample_dish.webp")...');
  const pWebp = getFilePayload('sample_dish.webp');
  const drop3 = await simulateBrowserDrop(
    [{ name: 'sample_dish.webp', b64: pWebp.b64, mime: 'image/webp' }],
    'Fruit Bowl',
    '180'
  );
  console.log(`  Drop result: Button="${drop3.btnText}", Disabled=${drop3.isDisabled}`);

  const netCount3 = networkResponses.length;
  await client.evaluate(`
    (() => {
      const submitBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Teach'));
      if (submitBtn) submitBtn.click();
    })()
  `);
  for (let i = 0; i < 20; i++) {
    await delay(500);
    if (networkResponses.length > netCount3) break;
  }
  const lastNet3 = networkResponses[networkResponses.length - 1];
  uploadResults.push({
    test: 'Test 3: WebP image format',
    statusCode: lastNet3 ? lastNet3.status : 0,
    success: lastNet3 && lastNet3.status === 200,
  });
  console.log(`  ✓ Test 3 Result: Status ${uploadResults[2].statusCode}`);

  // Test 4: Batch upload multiple reference photographs (3 photos)
  console.log('\n[Upload Test 4] Batch upload 3 reference photographs...');
  const pB1 = getFilePayload('batch_1.jpg');
  const pB2 = getFilePayload('batch_2.jpg');
  const pB3 = getFilePayload('batch_3.png');
  const drop4 = await simulateBrowserDrop(
    [
      { name: 'batch_1.jpg', b64: pB1.b64, mime: 'image/jpeg' },
      { name: 'batch_2.jpg', b64: pB2.b64, mime: 'image/jpeg' },
      { name: 'batch_3.png', b64: pB3.b64, mime: 'image/png' },
    ],
    'Tuscan Garlic Chicken',
    '620'
  );
  console.log(`  Drop result: Button="${drop4.btnText}", Disabled=${drop4.isDisabled}`);

  const netCount4 = networkResponses.length;
  await client.evaluate(`
    (() => {
      const submitBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Teach'));
      if (submitBtn) submitBtn.click();
    })()
  `);
  for (let i = 0; i < 20; i++) {
    await delay(500);
    if (networkResponses.length > netCount4) break;
  }
  const lastNet4 = networkResponses[networkResponses.length - 1];
  uploadResults.push({
    test: 'Test 4: Batch upload multiple reference photographs (3 photos)',
    statusCode: lastNet4 ? lastNet4.status : 0,
    success: lastNet4 && lastNet4.status === 200,
  });
  console.log(`  ✓ Test 4 Result: Status ${uploadResults[3].statusCode}`);

  // Test 5: Add another photograph to existing dish
  console.log('\n[Upload Test 5] Add another photograph to existing dish ("Red Velvet Cake")...');
  // Click "+ Add Photos" button for Red Velvet Cake
  await client.evaluate(`
    (() => {
      const cards = Array.from(document.querySelectorAll('div')).filter(d => d.innerText && d.innerText.includes('Red Velvet Cake'));
      const card = cards[cards.length - 1];
      if (card) {
        const addBtn = Array.from(card.querySelectorAll('button')).find(b => b.innerText.includes('Add Photos'));
        if (addBtn) addBtn.click();
      }
    })()
  `);
  await delay(800);

  const pExtra = getFilePayload('extra_photo.jpg');
  const drop5 = await simulateBrowserDrop(
    [{ name: 'extra_photo.jpg', b64: pExtra.b64, mime: 'image/jpeg' }],
    '',
    '',
    '.fixed.inset-0 .border-dashed'
  );
  console.log(`  Modal drop result: Button="${drop5.btnText}", Disabled=${drop5.isDisabled}`);

  const netCount5 = networkResponses.length;
  await client.evaluate(`
    (() => {
      const modal = document.querySelector('.fixed.inset-0');
      if (modal) {
        const submitBtn = Array.from(modal.querySelectorAll('button')).find(b => b.innerText.includes('Add Photos') && !b.innerText.includes('+'));
        if (submitBtn) submitBtn.click();
      }
    })()
  `);
  for (let i = 0; i < 20; i++) {
    await delay(500);
    if (networkResponses.length > netCount5) break;
  }
  const lastNet5 = networkResponses[networkResponses.length - 1];
  uploadResults.push({
    test: 'Test 5: Add another photograph to existing dish',
    statusCode: lastNet5 ? lastNet5.status : 0,
    success: lastNet5 && lastNet5.status === 200,
  });
  console.log(`  ✓ Test 5 Result: Status ${uploadResults[4].statusCode}`);

  // Save network evidence
  const networkEvidencePath = path.join(MEASUREMENTS_DIR, 'upload_verification_network.json');
  fs.writeFileSync(networkEvidencePath, JSON.stringify({
    timestamp: new Date().toISOString(),
    tests: uploadResults,
    network_responses: networkResponses,
  }, null, 2));
  console.log(`✓ Network upload verification evidence saved to: ${networkEvidencePath}\n`);

  // =========================================================================
  // PART 2: 6-VIEWPORT SPACING & RESPONSIVE LAYOUT AUDIT
  // =========================================================================
  console.log('--- PART 2: 6-VIEWPORT SPACING & RESPONSIVE LAYOUT AUDIT ---');

  const VIEWPORTS = [
    { width: 360, height: 740, label: '360px Mobile (Compact)' },
    { width: 390, height: 844, label: '390px Mobile (Standard)' },
    { width: 768, height: 1024, label: '768px Tablet Portrait' },
    { width: 1024, height: 768, label: '1024px Desktop Small' },
    { width: 1440, height: 900, label: '1440px Desktop Standard' },
    { width: 1920, height: 1080, label: '1920px Wide Display' },
  ];

  const THEMES = ['dark', 'light'];
  const viewportMeasurements = [];
  const capturedScreenshots = [];

  for (const theme of THEMES) {
    console.log(`\n================ Testing Theme: ${theme.toUpperCase()} ================`);

    for (const vp of VIEWPORTS) {
      console.log(`\n--- Viewport: ${vp.width}px x ${vp.height}px (${vp.label}) [${theme}] ---`);
      await client.setViewport(vp.width, vp.height);

      // Navigate to /analyzer/
      await client.navigate(`${BASE_URL}/analyzer/`);
      await delay(800);

      // Set theme
      await client.evaluate(`
        (() => {
          const isLight = '${theme}' === 'light';
          document.documentElement.classList.toggle('light', isLight);
          document.documentElement.classList.toggle('dark', !isLight);
          try { localStorage.setItem('theme', '${theme}'); } catch {}
        })()
      `);
      await delay(400);

      // 1. Analyzer Standby measurements
      const standbyMetrics = await client.evaluate(`
        (() => {
          const docEl = document.documentElement;
          const body = document.body;
          const scrollWidth = Math.max(docEl.scrollWidth, body.scrollWidth);
          const clientWidth = docEl.clientWidth;
          const overflowX = Math.max(0, scrollWidth - clientWidth);

          const style = window.getComputedStyle(docEl);
          const pagePaddingX = style.getPropertyValue('--page-padding-x').trim();

          const panels = Array.from(document.querySelectorAll('.app-panel'));
          const scannerPanel = panels[0];
          const predictionPanel = panels[1];

          const sRect = scannerPanel ? scannerPanel.getBoundingClientRect() : null;
          const pRect = predictionPanel ? predictionPanel.getBoundingClientRect() : null;

          const presetButtons = Array.from(document.querySelectorAll('button')).filter(b => 
            ['Pizza', 'Hamburger', 'Sushi', 'Apple Pie', 'Ramen', 'Macarons'].some(name => b.innerText.includes(name))
          );
          const presetsMetrics = presetButtons.map(b => {
            const r = b.getBoundingClientRect();
            return {
              name: b.innerText.split('\\n')[0].trim(),
              width: Math.round(r.width),
              height: Math.round(r.height),
              touchTargetAdequate: r.height >= 44 && r.width >= 44,
            };
          });

          return {
            scrollWidth,
            clientWidth,
            overflowX,
            hasHorizontalOverflow: overflowX > 0,
            scrollHeight: Math.max(docEl.scrollHeight, body.scrollHeight),
            computedPagePaddingX: pagePaddingX,
            scannerHeight: sRect ? Math.round(sRect.height) : null,
            predictionStandbyHeight: pRect ? Math.round(pRect.height) : null,
            columnDiff: (sRect && pRect) ? Math.abs(Math.round(sRect.height - pRect.height)) : null,
            presetsAdequate: presetsMetrics.every(p => p.touchTargetAdequate),
            presets: presetsMetrics.slice(0, 6),
          };
        })()
      `);

      // Capture Standby Screenshot
      const shotStandby = await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_01_analyzer_standby_${theme}_${vp.width}px.png`),
        {
          theme,
          viewport: `${vp.width}px`,
          section: 'Analyzer Standby',
          ui_state: 'Balanced Standby Dropzone & Preset Grid',
        }
      );
      capturedScreenshots.push(shotStandby);

      // 2. Populate by clicking Pizza sample
      await client.evaluate(`
        (() => {
          const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Pizza'));
          if (btn) btn.click();
        })()
      `);
      await delay(3000);

      // 3. Analyzer Populated measurements
      const populatedMetrics = await client.evaluate(`
        (() => {
          const docEl = document.documentElement;
          const body = document.body;
          const scrollWidth = Math.max(docEl.scrollWidth, body.scrollWidth);
          const clientWidth = docEl.clientWidth;
          const overflowX = Math.max(0, scrollWidth - clientWidth);

          // Top candidate rows
          const candidateRows = Array.from(document.querySelectorAll('.space-y-2 > div.flex.items-center.justify-between'));
          const rowMetrics = candidateRows.map(row => {
            const spans = Array.from(row.querySelectorAll('span'));
            const rank = spans[0];
            const name = spans[1];
            const pct = spans[spans.length - 1];
            const bar = row.querySelector('.rounded-full.bg-\\\\[var\\\\(--color-surface-2\\\\)\\\\]') || row.querySelector('div.w-16, div.w-28');

            const nameScrollW = name ? name.scrollWidth : 0;
            const nameClientW = name ? name.clientWidth : 0;
            const isTextClipped = nameScrollW > nameClientW;

            return {
              rowHeight: Math.round(row.getBoundingClientRect().height),
              rankWidth: rank ? Math.round(rank.getBoundingClientRect().width) : null,
              nameWidth: name ? Math.round(name.getBoundingClientRect().width) : null,
              pctWidth: pct ? Math.round(pct.getBoundingClientRect().width) : null,
              isTextClipped,
            };
          });

          // RunTimingPanel metrics
          const timingSection = Array.from(document.querySelectorAll('div')).find(d => 
            d.innerText && d.innerText.includes('Total Inference') && d.innerText.includes('Feature Latency')
          );
          const timingStyle = timingSection ? window.getComputedStyle(timingSection) : null;
          const timingRect = timingSection ? timingSection.getBoundingClientRect() : null;

          // Explainer navigation tab touch targets
          const explainerTabs = Array.from(document.querySelectorAll('#pattern-explainer-section nav button, #pattern-explainer-section button[role="tab"]'));
          const tabMetrics = explainerTabs.map(btn => {
            const rect = btn.getBoundingClientRect();
            return {
              label: btn.innerText.trim(),
              width: Math.round(rect.width),
              height: Math.round(rect.height),
              touchTargetAdequate: rect.height >= 44,
            };
          });

          return {
            scrollWidth,
            clientWidth,
            overflowX,
            hasHorizontalOverflow: overflowX > 0,
            topCandidatesCount: candidateRows.length,
            textClippedInAnyCandidate: rowMetrics.some(r => r.isTextClipped),
            candidateRows: rowMetrics.slice(0, 5),
            timingPanel: {
              height: timingRect ? Math.round(timingRect.height) : null,
              marginTop: timingStyle ? timingStyle.marginTop : null,
              paddingTop: timingStyle ? timingStyle.paddingTop : null,
              paddingBottom: timingStyle ? timingStyle.paddingBottom : null,
              isSingleMargin: timingStyle ? timingStyle.marginTop === '0px' : null,
            },
            tabsAdequate: tabMetrics.every(t => t.touchTargetAdequate),
            tabs: tabMetrics,
          };
        })()
      `);

      const shotPopulated = await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_02_analyzer_populated_${theme}_${vp.width}px.png`),
        {
          theme,
          viewport: `${vp.width}px`,
          section: 'Analyzer Populated',
          ui_state: 'Top-5 Prediction Rows, Calorie Card & Timing Panel',
        }
      );
      capturedScreenshots.push(shotPopulated);

      // 4. Pattern Explainer Tab 1: Regions & Ablation
      await client.evaluate(`
        (() => {
          const tabs = Array.from(document.querySelectorAll('#pattern-explainer-section button[role="tab"], #pattern-explainer-section nav button'));
          const tab1 = tabs.find(t => t.innerText.includes('Regions') || t.innerText.includes('Ablation'));
          if (tab1) tab1.click();
        })()
      `);
      await delay(1200);
      const shotTab1 = await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_03_explainer_regions_${theme}_${vp.width}px.png`),
        {
          theme,
          viewport: `${vp.width}px`,
          section: 'Regions & Ablation',
          ui_state: '6/6 Heatmap Grid, Salient Overlays & Ablation Cards',
        }
      );
      capturedScreenshots.push(shotTab1);

      // 5. Pattern Explainer Tab 2: Reference Neighbors
      await client.evaluate(`
        (() => {
          const tabs = Array.from(document.querySelectorAll('#pattern-explainer-section button[role="tab"], #pattern-explainer-section nav button'));
          const tab2 = tabs.find(t => t.innerText.includes('Reference') || t.innerText.includes('Neighbors'));
          if (tab2) tab2.click();
        })()
      `);
      await delay(1200);

      // Verify benchmark copy
      const neighborsCopyValid = await client.evaluate(`
        (() => {
          const text = document.getElementById('pattern-explainer-section')?.innerText || '';
          return text.includes('In benchmark tests across 25,250 reference photos, prediction accuracy was 93.5% when nearest neighbours agreed with the model, versus 54.0% when they disagreed.');
        })()
      `);

      const shotTab2 = await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_04_explainer_neighbors_${theme}_${vp.width}px.png`),
        {
          theme,
          viewport: `${vp.width}px`,
          section: 'Reference Neighbors',
          ui_state: 'Top-5 Benchmark Reference Thumbnails & Qualified Copy',
        }
      );
      capturedScreenshots.push(shotTab2);

      // 6. Pattern Explainer Tab 3: Feature Patterns
      await client.evaluate(`
        (() => {
          const tabs = Array.from(document.querySelectorAll('#pattern-explainer-section button[role="tab"], #pattern-explainer-section nav button'));
          const tab3 = tabs.find(t => t.innerText.includes('Feature') || t.innerText.includes('Patterns'));
          if (tab3) tab3.click();
        })()
      `);
      await delay(1200);
      const shotTab3 = await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_05_explainer_features_${theme}_${vp.width}px.png`),
        {
          theme,
          viewport: `${vp.width}px`,
          section: 'Feature Patterns',
          ui_state: 'Channel Rows, Feature Exemplars & Polarities',
        }
      );
      capturedScreenshots.push(shotTab3);

      // 7. Pattern Explainer Tab 4: Contrast vs Alternative
      await client.evaluate(`
        (() => {
          const tabs = Array.from(document.querySelectorAll('#pattern-explainer-section button[role="tab"], #pattern-explainer-section nav button'));
          const tab4 = tabs.find(t => t.innerText.includes('Contrast') || t.innerText.includes('Alternative'));
          if (tab4) tab4.click();
        })()
      `);
      await delay(1200);
      const shotTab4 = await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_06_explainer_contrast_${theme}_${vp.width}px.png`),
        {
          theme,
          viewport: `${vp.width}px`,
          section: 'Contrast vs Alternative',
          ui_state: 'Aligned Alternative Selectors & Feature Comparisons',
        }
      );
      capturedScreenshots.push(shotTab4);

      // 8. Dishes Panel measurements (/dishes/)
      await client.navigate(`${BASE_URL}/dishes/`);
      await delay(800);
      await client.evaluate(`
        (() => {
          const isLight = '${theme}' === 'light';
          document.documentElement.classList.toggle('light', isLight);
          document.documentElement.classList.toggle('dark', !isLight);
        })()
      `);
      await delay(300);

      const dishesMetrics = await client.evaluate(`
        (() => {
          const docEl = document.documentElement;
          const body = document.body;
          const scrollWidth = Math.max(docEl.scrollWidth, body.scrollWidth);
          const clientWidth = docEl.clientWidth;
          const overflowX = Math.max(0, scrollWidth - clientWidth);

          const dropzone = document.querySelector('.border-dashed');
          const dzRect = dropzone ? dropzone.getBoundingClientRect() : null;

          // Filter only visible buttons (exclude hidden controls)
          const allInteractive = Array.from(document.querySelectorAll('button, label.cursor-pointer'));
          const visibleInteractive = allInteractive.filter(el => {
            const style = window.getComputedStyle(el);
            return style.display !== 'none' && style.visibility !== 'hidden' && el.offsetWidth > 0 && el.offsetHeight > 0;
          });

          const btnMetrics = visibleInteractive.map(b => {
            const r = b.getBoundingClientRect();
            return {
              text: b.innerText.split('\\n')[0].trim(),
              height: Math.round(r.height),
              width: Math.round(r.width),
              touchAdequate: r.height >= 44,
            };
          });

          return {
            scrollWidth,
            clientWidth,
            overflowX,
            hasHorizontalOverflow: overflowX > 0,
            dropzoneHeight: dzRect ? Math.round(dzRect.height) : null,
            allTouchTargetsAdequate: btnMetrics.every(b => b.touchAdequate),
            buttons: btnMetrics.slice(0, 6),
          };
        })()
      `);

      const shotDishes = await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `ui_07_dishes_${theme}_${vp.width}px.png`),
        {
          theme,
          viewport: `${vp.width}px`,
          section: 'My Dishes',
          ui_state: 'Taught Dish Prototypes, Inputs & Recommendation Notice',
        }
      );
      capturedScreenshots.push(shotDishes);

      // Store measurement record
      viewportMeasurements.push({
        theme,
        viewport_width: vp.width,
        viewport_height: vp.height,
        viewport_label: vp.label,
        analyzer_standby: standbyMetrics,
        analyzer_populated: populatedMetrics,
        explainer_neighbors_copy_valid: neighborsCopyValid,
        dishes: dishesMetrics,
        has_any_overflow: standbyMetrics.hasHorizontalOverflow || populatedMetrics.hasHorizontalOverflow || dishesMetrics.hasHorizontalOverflow,
      });

      console.log(`  ✓ Overflow: Standby=${standbyMetrics.overflowX}px, Populated=${populatedMetrics.overflowX}px, Dishes=${dishesMetrics.overflowX}px`);
      console.log(`  ✓ Touch targets: Presets=${standbyMetrics.presetsAdequate}, ExplainerTabs=${populatedMetrics.tabsAdequate}, Dishes=${dishesMetrics.allTouchTargetsAdequate}`);
    }
  }

  // Save audit measurements
  const auditReportPath = path.join(MEASUREMENTS_DIR, 'post_spacing_audit_measurements.json');
  fs.writeFileSync(auditReportPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    total_viewports_tested: VIEWPORTS.length,
    themes_tested: THEMES,
    total_screenshots_captured: capturedScreenshots.length,
    upload_verification_results: uploadResults,
    measurements: viewportMeasurements,
  }, null, 2));

  console.log(`\n================================================================`);
  console.log(`✓ Post-Implementation Audit Report saved to: ${auditReportPath}`);
  console.log(`✓ Total screenshots saved to: ${SCREENSHOT_DIR} (${capturedScreenshots.length} files)`);
  console.log(`================================================================\n`);

  client.close();
  try { edgeProc.kill(); } catch {}
  if (serverProc) try { serverProc.kill(); } catch {}
}

run().catch(err => {
  console.error('Fatal error during verification:', err);
  process.exit(1);
});
