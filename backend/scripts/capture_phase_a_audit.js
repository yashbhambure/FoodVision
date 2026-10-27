// backend/scripts/capture_phase_a_audit.js
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const SCREENSHOT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots', 'phase_a');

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

  async captureScreenshot(outputPath, clip = null) {
    const params = { format: 'png' };
    if (clip) {
      params.clip = clip;
    }
    const res = await this.send('Page.captureScreenshot', params);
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
  console.log('Spawning headless Edge process on port 9226...');
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const userDataDir = 'C:\\Users\\DELL\\AppData\\Local\\Temp\\edge_phase_a_' + Date.now();

  const edgeProc = spawn(edgePath, [
    '--headless=new',
    '--remote-debugging-port=9226',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    'http://localhost:5173/',
  ]);

  await delay(2500);

  const targets = await getJson('http://127.0.0.1:9226/json/list');
  const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('5173'));
  if (!pageTarget) {
    throw new Error('No page target found for http://localhost:5173/');
  }

  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();

  await client.send('Page.enable');
  await client.send('DOM.enable');

  // Select Insights Tab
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
  
  // Wait for #errors section to appear in DOM
  let errorsFound = false;
  for (let i = 0; i < 20; i++) {
    errorsFound = await client.evaluate(`!!document.getElementById('errors')`);
    if (errorsFound) break;
    await delay(300);
  }
  console.log('Errors section located in DOM:', errorsFound);

  async function scrollToErrors() {
    await client.evaluate(`
      (() => {
        const el = document.getElementById('errors');
        if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
      })()
    `);
    await delay(500);
  }

  // 1. Desktop 1440px Dark Theme
  console.log('Capturing Desktop 1440px Dark...');
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      localStorage.setItem('foodvision_theme', 'dark');
      const btns = Array.from(document.querySelectorAll('button'));
      const btn15 = btns.find(b => b.textContent && (b.textContent.includes('15×15 Zoom') || b.textContent.includes('15x15 Zoom')));
      if (btn15) btn15.click();
    })()
  `);
  await client.setViewport(1440, 1100);
  await scrollToErrors();
  await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'errors_1440_dark.png'));

  // Also capture full 101x101 view in 1440px dark
  console.log('Capturing Desktop 1440px Dark (101x101 Overview)...');
  await client.evaluate(`
    (() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const btn101 = btns.find(b => b.textContent && b.textContent.includes('Full 101'));
      if (btn101) btn101.click();
    })()
  `);
  await delay(600);
  await scrollToErrors();
  await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'errors_1440_dark_101x101.png'));

  // 2. Desktop 1440px Light Theme
  console.log('Capturing Desktop 1440px Light...');
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('foodvision_theme', 'light');
      const btns = Array.from(document.querySelectorAll('button'));
      const btn15 = btns.find(b => b.textContent && (b.textContent.includes('15×15 Zoom') || b.textContent.includes('15x15 Zoom')));
      if (btn15) btn15.click();
    })()
  `);
  await client.setViewport(1440, 1100);
  await scrollToErrors();
  await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'errors_1440_light.png'));

  // 3. Mobile 390px Dark Theme
  console.log('Capturing Mobile 390px Dark...');
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      localStorage.setItem('foodvision_theme', 'dark');
    })()
  `);
  await client.setViewport(390, 844);
  await scrollToErrors();
  await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'errors_390_dark.png'));

  // 4. Mobile 390px Light Theme
  console.log('Capturing Mobile 390px Light...');
  await client.evaluate(`
    (() => {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('foodvision_theme', 'light');
    })()
  `);
  await client.setViewport(390, 844);
  await scrollToErrors();
  await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'errors_390_light.png'));

  console.log('All screenshots captured successfully.');
  client.close();
  edgeProc.kill();
  process.exit(0);
}

run().catch(err => {
  console.error('Error running audit capture:', err);
  process.exit(1);
});
