// backend/scripts/capture_phase_b_not_measured.js
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const SCREENSHOT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots', 'phase_b');

if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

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
    return res.result ? res.result.value : undefined;
  }

  async setViewport(width, height) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 600,
    });
    await this.send('Emulation.setVisibleSize', { width, height });
    await delay(300);
  }

  async captureScreenshot(outputPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    fs.writeFileSync(outputPath, buffer);
    console.log(`Saved screenshot to ${outputPath} (${buffer.length} bytes)`);
  }

  close() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

async function run() {
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const debuggingPort = 9223;
  const userDataDir = 'C:\\Users\\DELL\\.gemini\\antigravity-ide\\brain\\5af4cffc-b4c8-4b04-820b-87bc321f209a\\scratch\\edge_phase_b';

  console.log('Launching headless Edge for Phase B captures...');
  const edgeProc = spawn(edgePath, [
    `--remote-debugging-port=${debuggingPort}`,
    '--headless=new',
    '--disable-gpu',
    `--user-data-dir=${userDataDir}`,
    'http://localhost:5173/#/insights',
  ], { detached: true, stdio: 'ignore' });

  await delay(2500);

  const targets = await getJson(`http://127.0.0.1:${debuggingPort}/json/list`);
  const pageTarget = targets.find(t => t.type === 'page');
  if (!pageTarget) {
    throw new Error('No page target found');
  }

  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();

  await client.send('Page.enable');
  await client.send('DOM.enable');
  await client.send('Runtime.enable');

  await delay(2000);

  // Select Insights Tab if needed
  console.log('Selecting Model Insights tab...');
  await client.evaluate(`
    (() => {
      const buttons = Array.from(document.querySelectorAll('aside.nav-rail button, nav.bottom-tabs button, nav a'));
      const target = buttons.find(b => (b.textContent || '').toLowerCase().includes('insights'));
      if (target) {
        target.click();
      } else if (window.__setTab) {
        window.__setTab('insights');
      }
    })()
  `);
  await delay(1200);

  // Switch to Errors sub-tab
  console.log('Switching to Errors sub-nav tab...');
  await client.evaluate(`
    (() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const errorTab = btns.find(b => b.textContent && b.textContent.trim() === 'Errors');
      if (errorTab) errorTab.click();
    })()
  `);
  await delay(800);

  async function scrollToErrors() {
    await client.evaluate(`
      (() => {
        const el = document.getElementById('confusion-matrix') || document.getElementById('errors');
        if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
      })()
    `);
    await delay(500);
  }

  // 1. Desktop 1440px Dark Theme: Not Measured State
  console.log('Capturing Desktop 1440px Dark (Not Measured)...');
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      localStorage.setItem('foodvision_theme', 'dark');
    })()
  `);
  await client.setViewport(1440, 1100);
  await scrollToErrors();
  await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'not_measured_1440_dark.png'));

  // 2. Desktop 1440px Light Theme: Not Measured State
  console.log('Capturing Desktop 1440px Light (Not Measured)...');
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('foodvision_theme', 'light');
    })()
  `);
  await client.setViewport(1440, 1100);
  await scrollToErrors();
  await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'not_measured_1440_light.png'));

  // 3. Mobile 390px Dark Theme: Not Measured State
  console.log('Capturing Mobile 390px Dark (Not Measured)...');
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      localStorage.setItem('foodvision_theme', 'dark');
    })()
  `);
  await client.setViewport(390, 844);
  await scrollToErrors();
  await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'not_measured_390_dark.png'));

  // 4. Mobile 390px Light Theme: Not Measured State
  console.log('Capturing Mobile 390px Light (Not Measured)...');
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('foodvision_theme', 'light');
    })()
  `);
  await client.setViewport(390, 844);
  await scrollToErrors();
  await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'not_measured_390_light.png'));

  // Check horizontal overflow across viewports
  console.log('Testing horizontal overflow across viewports...');
  const viewports = [360, 390, 768, 1024, 1440, 1920];
  const overflowResults = {};
  for (const w of viewports) {
    await client.setViewport(w, 900);
    const hasOverflow = await client.evaluate(`
      document.documentElement.scrollWidth > window.innerWidth || document.body.scrollWidth > window.innerWidth
    `);
    overflowResults[w] = hasOverflow;
  }
  console.log('Horizontal Overflow Check:', JSON.stringify(overflowResults, null, 2));

  client.close();
  edgeProc.kill();
  process.exit(0);
}

run().catch(err => {
  console.error('Capture error:', err);
  process.exit(1);
});
