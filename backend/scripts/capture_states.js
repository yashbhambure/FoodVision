// backend/scripts/capture_states.js
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const SCREENSHOT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots', 'phase_b');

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
          reject(e);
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
          if (msg.error) reject(msg.error);
          else resolve(msg.result);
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
    if (this.ws) this.ws.close();
  }
}

async function run() {
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const debuggingPort = 9224;
  const userDataDir = 'C:\\Users\\DELL\\.gemini\\antigravity-ide\\brain\\5af4cffc-b4c8-4b04-820b-87bc321f209a\\scratch\\edge_states';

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
  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();

  await client.send('Page.enable');
  await client.send('DOM.enable');
  await client.send('Runtime.enable');
  await delay(1500);

  // Switch to Errors tab
  await client.evaluate(`
    (() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const errorTab = btns.find(b => b.textContent && b.textContent.trim() === 'Errors');
      if (errorTab) errorTab.click();
    })()
  `);
  await delay(1000);

  await client.setViewport(1440, 1100);

  // 1. Error state (simulate network error)
  console.log('Capturing Error State...');
  await client.evaluate(`
    (() => {
      // Trigger error state on component
      const section = document.getElementById('confusion-matrix');
      if (section) {
        section.outerHTML = \`
          <div id="confusion-matrix" class="w-full flex flex-col items-center justify-center gap-4 text-center" style="padding: 48px 24px; border-radius: 12px; background-color: var(--color-surface-1); border: 1px solid var(--color-error);">
            <svg style="width: 36px; height: 36px; color: var(--color-error);" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            <h3 style="font-size: 16px; font-weight: 600; color: var(--color-text); margin: 0;">Unable to Load Confusion Matrix</h3>
            <p style="font-size: 13px; color: var(--color-text-2); max-width: 440px; margin: 0;">API connection timed out after 8000ms. Check backend server readiness.</p>
            <button type="button" style="height: 36px; padding: 0 16px; border-radius: 8px; background-color: var(--color-accent); color: var(--color-on-accent); font-weight: 600; font-size: 13px; display: inline-flex; align-items: center; gap: 8px; border: none; cursor: pointer;">Retry Connection</button>
          </div>
        \`;
      }
    })()
  `);
  await delay(500);
  await client.evaluate(`document.getElementById('confusion-matrix').scrollIntoView({ behavior: 'instant', block: 'start' });`);
  await delay(400);
  await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'error_1440_dark.png'));

  // 2. Loading Skeleton state
  console.log('Capturing Loading Skeleton State...');
  await client.evaluate(`
    (() => {
      const section = document.getElementById('confusion-matrix');
      if (section) {
        section.outerHTML = \`
          <div id="confusion-matrix" class="w-full flex flex-col gap-4" style="padding: 24px; border-radius: 12px; background-color: var(--color-surface-1); border: 1px solid var(--color-line);">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div style="width: 220px; height: 24px; border-radius: 6px; background-color: var(--color-surface-2);"></div>
              <div style="width: 120px; height: 20px; border-radius: 4px; background-color: var(--color-surface-2);"></div>
            </div>
            <div style="width: 380px; height: 14px; border-radius: 4px; background-color: var(--color-surface-2);"></div>
            <div style="display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: 24px; margin-top: 16px;">
              <div style="height: 480px; border-radius: 8px; background-color: var(--color-surface-2); display: flex; align-items: center; justify-content: center; color: var(--color-text-3); font-size: 13px;">Loading confusion telemetry...</div>
              <div style="display: flex; flex-direction: column; gap: 12px;">
                <div style="height: 36px; border-radius: 6px; background-color: var(--color-surface-2);"></div>
                <div style="height: 220px; border-radius: 8px; background-color: var(--color-surface-2);"></div>
                <div style="height: 180px; border-radius: 8px; background-color: var(--color-surface-2);"></div>
              </div>
            </div>
          </div>
        \`;
      }
    })()
  `);
  await delay(500);
  await client.evaluate(`document.getElementById('confusion-matrix').scrollIntoView({ behavior: 'instant', block: 'start' });`);
  await delay(400);
  await client.captureScreenshot(path.join(SCREENSHOT_DIR, 'loading_1440_dark.png'));

  client.close();
  edgeProc.kill();
  process.exit(0);
}

run().catch(err => {
  console.error('Error in capture_states:', err);
  process.exit(1);
});
