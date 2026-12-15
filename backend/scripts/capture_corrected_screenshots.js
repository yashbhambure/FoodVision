/**
 * backend/scripts/capture_corrected_screenshots.js
 * Captures targeted corrected screenshots for Sections 2 (Neighbors), 3 (Features), and 4 (Contrast)
 * following benchmark copy and feature-exemplar provenance updates.
 * Preserves the original 40 screenshots untouched.
 */

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const SCREENSHOT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots', 'phase_f3');
const BASE_URL = 'http://127.0.0.1:8000';
const CDP_PORT = 9246;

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
    await delay(1200);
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
    console.log(`[Captured Corrected] ${item.filename} | ${item.theme} | ${item.viewport} | ${item.ui_state} | ${item.last_write_time}`);
    return item;
  }

  close() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

async function run() {
  console.log('=== Capturing Targeted Corrected Screenshots for F3 ===');

  let serverProc = null;
  try {
    const health = await getJson(`${BASE_URL}/api/health`);
    if (health && health.status === 'ok') {
      console.log('App server is already running on port 8000.');
    }
  } catch {
    console.log('Spawning FoodVision application server on port 8000...');
    const pythonExe = path.join(ROOT_DIR, '.venv312', 'Scripts', 'python.exe');
    serverProc = spawn(pythonExe, ['app.py', '--port', '8000'], {
      cwd: ROOT_DIR,
      stdio: 'pipe',
    });
    await waitForServer(`${BASE_URL}/api/health`);
    console.log('Server verified ready at http://127.0.0.1:8000/');
  }

  const edgePaths = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  let edgeBin = edgePaths.find(p => fs.existsSync(p));
  if (!edgeBin) {
    throw new Error('Microsoft Edge binary not found');
  }

  const userDataDir = path.join(ROOT_DIR, 'scratch', 'cdp_edge_profile_corrected');
  fs.mkdirSync(userDataDir, { recursive: true });

  const edgeProc = spawn(edgeBin, [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ]);

  await delay(1500);

  const targets = await getJson(`http://127.0.0.1:${CDP_PORT}/json`);
  const pageTarget = targets.find(t => t.type === 'page') || targets[0];
  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();

  await client.send('Page.enable');
  await client.send('DOM.enable');

  const correctedResults = [];

  const themes = ['dark', 'light'];
  const viewports = [
    { name: '1440px', width: 1440, height: 900 },
    { name: '390px', width: 390, height: 844 },
  ];

  for (const theme of themes) {
    for (const vp of viewports) {
      await client.setViewport(vp.width, vp.height);
      await client.navigate(`${BASE_URL}/analyzer`);

      // Set theme
      await client.evaluate(`
        (() => {
          document.documentElement.classList.remove('light', 'dark');
          document.documentElement.classList.add('${theme}');
          localStorage.setItem('theme', '${theme}');
        })()
      `);
      await delay(400);

      // Select pizza sample
      await client.evaluate(`
        (() => {
          const sampleBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Sample #356') || b.innerText.includes('Load Sample') || b.innerText.includes('Random Test Sample'));
          if (sampleBtn) sampleBtn.click();
        })()
      `);
      await delay(2500);

      // Scroll to pattern explainer
      await client.evaluate(`
        (() => {
          const sec = document.getElementById('pattern-explainer-section');
          if (sec) sec.scrollIntoView({ behavior: 'instant', block: 'start' });
        })()
      `);
      await delay(500);

      // 1. Reference Neighbors (Benchmark qualification copy check)
      await client.evaluate(`
        (() => {
          const tab = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Reference Neighbors'));
          if (tab) tab.click();
        })()
      `);
      await delay(1500);
      correctedResults.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `f3_05_neighbors_populated_${theme}_${vp.name}_corrected.png`),
        { theme, viewport: vp.name, section: 'Reference Neighbors', ui_state: 'Corrected Benchmark Qualification Copy' }
      ));

      // 2. Feature Patterns (Provenance copy check: "Top Benchmark Reference Examples", top-50 purity disclaimer)
      await client.evaluate(`
        (() => {
          const tab = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Feature Patterns'));
          if (tab) tab.click();
        })()
      `);
      await delay(1500);
      correctedResults.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `f3_06_features_populated_${theme}_${vp.name}_corrected.png`),
        { theme, viewport: vp.name, section: 'Feature Patterns', ui_state: 'Corrected Provenance Copy & Top-50 Purity Basis' }
      ));

      // 3. Contrast vs Alternative (Top category copy check: "Top Benchmark Category: ... of top-50 examples")
      await client.evaluate(`
        (() => {
          const tab = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Contrast vs Alternative'));
          if (tab) tab.click();
        })()
      `);
      await delay(600);
      await client.evaluate(`
        (() => {
          const execBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Execute Contrast'));
          if (execBtn) execBtn.click();
        })()
      `);
      await delay(2500);
      correctedResults.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `f3_08_contrast_populated_${theme}_${vp.name}_corrected.png`),
        { theme, viewport: vp.name, section: 'Contrast vs Alternative', ui_state: 'Corrected Benchmark Reference Basis' }
      ));
    }
  }

  client.close();
  edgeProc.kill('SIGTERM');
  if (serverProc) {
    serverProc.kill('SIGTERM');
  }

  const outIndex = path.join(SCREENSHOT_DIR, 'screenshot_index_corrected.json');
  fs.writeFileSync(outIndex, JSON.stringify(correctedResults, null, 2), 'utf-8');
  console.log(`Saved corrected screenshot index to: ${outIndex}`);
}

run().catch(err => {
  console.error('Error during corrected screenshot capture:', err);
  process.exit(1);
});

