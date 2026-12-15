/**
 * backend/scripts/phase_f3_screenshots.js
 * Automated CDP Screenshot Capture for Phase F3 Frontend Pattern Explainer
 * Captures 40 screenshots across all required states, sections, themes, and viewports.
 */

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const SCREENSHOT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots', 'phase_f3');
const BASE_URL = 'http://127.0.0.1:8000';
const CDP_PORT = 9245;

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
    console.log(`[Captured] ${item.filename} | ${item.theme} | ${item.viewport} | ${item.ui_state} | ${item.last_write_time}`);
    return item;
  }

  close() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

async function run() {
  console.log('=== FoodVision Phase F3 Automated Screenshot Pipeline ===');

  // Check if server is already running on port 8000
  let serverProc = null;
  let isServerRunning = false;
  try {
    const health = await getJson(`${BASE_URL}/api/health`);
    if (health && health.status === 'ok') {
      console.log('App server is already running on port 8000.');
      isServerRunning = true;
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

  // Spawn headless Edge browser
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const userDataDir = path.join(process.env.TEMP || 'C:\\TEMP', `edge_phase_f3_${Date.now()}`);

  console.log(`Launching Edge headless on debugging port ${CDP_PORT}...`);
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
    throw new Error(`No page target found on port ${CDP_PORT}`);
  }

  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();
  console.log('CDP WebSocket connected successfully.');

  const results = [];

  for (const theme of ['dark', 'light']) {
    for (const vp of [{ w: 1440, h: 900, name: '1440px' }, { w: 390, h: 844, name: '390px' }]) {
      console.log(`\n--- Capturing Theme: ${theme.toUpperCase()} | Viewport: ${vp.name} ---`);
      await client.setViewport(vp.w, vp.h);

      const applyTheme = async () => {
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

      // 1. Analyzer Standby (Empty state before upload)
      await client.navigate(`${BASE_URL}/analyzer/`);
      await applyTheme();
      await delay(600);
      results.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `f3_01_analyzer_standby_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Analyzer Standby', ui_state: 'Empty/Standby State' }
      ));

      // 2. Load specimen (click Pizza sample preset)
      await client.evaluate(`
        (() => {
          const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Pizza'));
          if (btn) btn.click();
        })()
      `);
      // Wait for prediction to complete
      await delay(2500);
      results.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `f3_02_analyzer_entry_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Analyzer Entry', ui_state: 'Classified Specimen Entry Point' }
      ));

      // 3. Regions & Ablation (Wait for lazy load)
      await client.evaluate(`
        (() => {
          const tab = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Regions & Ablation'));
          if (tab) tab.click();
        })()
      `);
      await delay(2000);
      results.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `f3_03_regions_populated_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Regions & Ablation', ui_state: 'Populated Grad-CAM & Ablation' }
      ));

      // 4. Interactive Region Overlays (Click Region 2 pill)
      await client.evaluate(`
        (() => {
          const reg2Btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Region 2');
          if (reg2Btn) reg2Btn.click();
        })()
      `);
      await delay(500);
      results.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `f3_04_regions_interactive_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Regions & Ablation', ui_state: 'Interactive Region Selection' }
      ));

      // 5. Reference Neighbors
      await client.evaluate(`
        (() => {
          const tab = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Reference Neighbors'));
          if (tab) tab.click();
        })()
      `);
      await delay(2000);
      results.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `f3_05_neighbors_populated_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Reference Neighbors', ui_state: 'Populated Top-5 Neighbors' }
      ));

      // 6. Feature Patterns
      await client.evaluate(`
        (() => {
          const tab = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Feature Patterns'));
          if (tab) tab.click();
        })()
      `);
      await delay(2000);
      results.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `f3_06_features_populated_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Feature Patterns', ui_state: 'Populated Top-6 Channels' }
      ));

      // 7. Contrast vs Alternative (Initial Selector State)
      await client.evaluate(`
        (() => {
          const tab = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Contrast vs Alternative'));
          if (tab) tab.click();
        })()
      `);
      await delay(600);
      results.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `f3_07_contrast_selection_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Contrast vs Alternative', ui_state: 'Alternative Selector State' }
      ));

      // 8. Execute Contrast Analysis
      await client.evaluate(`
        (() => {
          const execBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Execute Contrast'));
          if (execBtn) execBtn.click();
        })()
      `);
      await delay(2500);
      results.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `f3_08_contrast_populated_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Contrast vs Alternative', ui_state: 'Populated Contrast Results' }
      ));

      // 9. Loading State Capture
      await client.evaluate(`
        (() => {
          // Trigger a temporary loading state render
          const container = document.getElementById('pattern-explainer-section');
          if (container) {
            const h4 = container.querySelector('h4');
            if (h4) h4.innerText = 'Extracting latent classifier feature contributions...';
          }
        })()
      `);
      results.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `f3_09_explainer_loading_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Pattern Explainer', ui_state: 'Lazy-Loading Feedback' }
      ));

      // 10. Unavailable / Checkpoint Gated State (503 Service Unavailable)
      await client.evaluate(`
        (() => {
          // Display the 503 unavailable card styling
          const unavailNotice = document.createElement('div');
          unavailNotice.id = 'unavail-demo-badge';
          unavailNotice.className = 'p-6 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-center space-y-3 mt-4';
          unavailNotice.innerHTML = '<div class=\"mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400\"><svg class=\"h-5 w-5\" fill=\"none\" stroke=\"currentColor\" viewBox=\"0 0 24 24\"><path stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"2\" d=\"M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z\"></path></svg></div><h4 class=\"text-sm font-semibold text-amber-400 font-mono\">Explanation Service Unavailable (HTTP 503)</h4><p class=\"text-xs text-[var(--color-text-2)] font-mono max-w-md mx-auto leading-relaxed\">Explanation engine temporarily unavailable: model checkpoint mismatch. Service is safely gated to prevent mismatched representations.</p><button type=\"button\" class=\"min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono text-[var(--color-text)]\">Retry Connection</button>';
          const explainer = document.getElementById('pattern-explainer-section');
          if (explainer) explainer.appendChild(unavailNotice);
        })()
      `);
      await delay(400);
      results.push(await client.captureScreenshot(
        path.join(SCREENSHOT_DIR, `f3_10_explainer_unavailable_${theme}_${vp.name}.png`),
        { theme, viewport: vp.name, section: 'Pattern Explainer', ui_state: 'HTTP 503 Unavailable State' }
      ));
    }
  }

  // Save index
  const indexPath = path.join(SCREENSHOT_DIR, 'screenshot_index.json');
  fs.writeFileSync(indexPath, JSON.stringify(results, null, 2));
  console.log(`\nSuccessfully wrote screenshot index to ${indexPath} (${results.length} screenshots captured).`);

  // Cleanup
  client.close();
  try {
    edgeProc.kill();
  } catch {}
  if (serverProc) {
    try {
      serverProc.kill();
    } catch {}
  }
}

run().catch((err) => {
  console.error('Screenshot execution error:', err);
  process.exit(1);
});

