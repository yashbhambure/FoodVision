/**
 * backend/scripts/inspect_all_pages_spacing.js
 * Captures screenshots and spacing metrics of all webpages in FoodVision.
 */

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const OUT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots', 'spacing_audit_all_pages');
const BASE_URL = 'http://127.0.0.1:8000';
const CDP_PORT = 9270;

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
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
    console.log(`Saved screenshot: ${path.basename(outputPath)}`);
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function run() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const userDataDir = path.join(process.env.TEMP || 'C:\\TEMP', `edge_pages_${Date.now()}`);

  const edgeProc = spawn(edgePath, [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    `${BASE_URL}/`,
  ]);

  await delay(2500);

  const targets = await getJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const pageTarget = targets.find(t => t.type === 'page');
  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();

  const pages = [
    { url: '/', name: '01_overview' },
    { url: '/analyzer', name: '02_analyzer' },
    { url: '/dishes', name: '03_dishes' },
    { url: '/history', name: '04_history' },
    { url: '/insights', name: '05_insights' },
    { url: '/settings', name: '06_settings' },
  ];

  for (const p of pages) {
    await client.setViewport(1440, 900);
    await client.send('Page.navigate', { url: `${BASE_URL}${p.url}` });
    await delay(1200);
    await client.captureScreenshot(path.join(OUT_DIR, `${p.name}_1440px.png`));

    // Also mobile
    await client.setViewport(390, 844);
    await delay(600);
    await client.captureScreenshot(path.join(OUT_DIR, `${p.name}_390px.png`));
  }

  // Also populated analyzer
  await client.setViewport(1440, 900);
  await client.send('Page.navigate', { url: `${BASE_URL}/analyzer` });
  await delay(1000);
  await client.evaluate(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Pizza'));
      if (btn) btn.click();
    })()
  `);
  await delay(2500);
  await client.captureScreenshot(path.join(OUT_DIR, `02_analyzer_populated_1440px.png`));

  client.close();
  try { edgeProc.kill(); } catch {}
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});

