/**
 * backend/scripts/capture_phase1_screenshots.js
 * Captures high-resolution visual evidence for Phase 1: Ingredient Intelligence.
 * Records desktop (1440px) and mobile (390px) viewports in both Dark and Light themes.
 */

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const OUTPUT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots', 'phase_1');
const BASE_URL = 'http://127.0.0.1:8000';
const CDP_PORT = 9255;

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
    return this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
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

  async captureScreenshot(outputPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, buffer);
    console.log(`Saved screenshot: ${path.basename(outputPath)} (${(buffer.length / 1024).toFixed(1)} KB)`);
  }

  async close() {
    if (this.ws) this.ws.close();
  }
}

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  let serverProc = null;
  try {
    await waitForServer(`${BASE_URL}/api/health`, 2000);
    console.log('Server is already active.');
  } catch {
    console.log('Starting unified server via python app.py...');
    const pythonExe = path.join(ROOT_DIR, '.venv312', 'Scripts', 'python.exe');
    serverProc = spawn(pythonExe, ['app.py', '--port', '8000'], {
      cwd: ROOT_DIR,
      stdio: 'ignore',
      detached: false,
    });
    await waitForServer(`${BASE_URL}/api/health`, 25000);
    console.log('Unified server is live.');
  }

  console.log('Launching headless Edge browser...');
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const edgeUserData = path.join(ROOT_DIR, 'scratch', 'cdp_edge_profile_phase1');
  const edgeProc = spawn(edgePath, [
    '--headless=new',
    '--remote-debugging-port=' + CDP_PORT,
    '--user-data-dir=' + edgeUserData,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-gpu',
    'about:blank',
  ], { stdio: 'ignore' });

  await delay(2000);

  const targets = await getJson(`http://127.0.0.1:${CDP_PORT}/json`);
  const pageTarget = targets.find(t => t.type === 'page') || targets[0];
  const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();
  console.log('Connected to browser via Chrome DevTools Protocol.');

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('DOM.enable');

  const viewports = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 390, height: 844 },
  ];

  const themes = ['dark', 'light'];

  for (const vp of viewports) {
    await cdp.setViewport(vp.width, vp.height);

    for (const th of themes) {
      console.log(`\nNavigating to /analyzer at ${vp.width}x${vp.height} [${th.toUpperCase()} MODE]...`);
      await cdp.navigate(`${BASE_URL}/analyzer`);

      // Set theme
      await cdp.evaluate(`
        document.documentElement.classList.remove('dark', 'light');
        document.documentElement.classList.add('${th}');
        document.documentElement.setAttribute('data-theme', '${th}');
        localStorage.setItem('foodvision_theme', '${th}');
      `);
      await delay(500);

      // 1. Capture initial standby state
      const initialFile = path.join(OUTPUT_DIR, `phase1_ingredient_standby_${vp.name}_${th}.png`);
      await cdp.captureScreenshot(initialFile);

      // 2. Click preset sample (Pizza) if available
      console.log('Clicking sample photo preset...');
      await cdp.evaluate(`
        const buttons = Array.from(document.querySelectorAll('button'));
        const presetBtn = buttons.find(b => b.textContent && b.textContent.includes('Pizza'));
        if (presetBtn) presetBtn.click();
      `);
      await delay(2500);

      // 3. Scroll to Ingredient Intelligence Section
      await cdp.evaluate(`
        const sec = document.getElementById('ingredient-intelligence-title');
        if (sec) sec.scrollIntoView({ behavior: 'instant', block: 'start' });
      `);
      await delay(500);

      const readyFile = path.join(OUTPUT_DIR, `phase1_ingredient_ready_${vp.name}_${th}.png`);
      await cdp.captureScreenshot(readyFile);

      // 4. Click "Launch Ingredient Segmentation" button
      console.log('Clicking "Launch Ingredient Segmentation"...');
      await cdp.evaluate(`
        const btns = Array.from(document.querySelectorAll('button'));
        const segBtn = btns.find(b => b.textContent && (b.textContent.includes('Launch Ingredient Segmentation') || b.textContent.includes('Analyze Visible Ingredients')));
        if (segBtn) segBtn.click();
      `);
      await delay(2500);

      // 5. Capture analyzed result state
      const resultFile = path.join(OUTPUT_DIR, `phase1_ingredient_analyzed_${vp.name}_${th}.png`);
      await cdp.captureScreenshot(resultFile);
    }
  }

  await cdp.close();
  edgeProc.kill('SIGKILL');

  if (serverProc) {
    serverProc.kill('SIGKILL');
  }

  console.log('\nAll Phase 1 screenshots captured successfully in:', OUTPUT_DIR);
}

main().catch(err => {
  console.error('Screenshot capture failed:', err);
  process.exit(1);
});

