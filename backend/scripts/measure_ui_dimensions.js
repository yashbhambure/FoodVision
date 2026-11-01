/**
 * backend/scripts/measure_ui_dimensions.js
 * Captures computed dimensions, margins, paddings, and touch targets
 * for Analyzer Standby, Populated Prediction, Explainer Tabs, and RunTimingPanel.
 */

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const REPORT_PATH = path.join(ROOT_DIR, 'docs', 'measurements', 'ui_spacing_refinement_report.json');
const BASE_URL = 'http://127.0.0.1:8000';
const CDP_PORT = 9251;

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
          reject(new Error(`Failed to parse JSON: ${e.message}`));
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

  async navigate(url) {
    await this.send('Page.navigate', { url });
    await delay(1200);
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function run() {
  console.log('=== Measuring UI Element Dimensions ===');

  // Ensure server is running
  let serverProc = null;
  try {
    const health = await getJson(`${BASE_URL}/api/health`);
    if (health && health.status === 'ok') {
      console.log('FoodVision server already running on port 8000.');
    }
  } catch {
    console.log('Spawning FoodVision backend server on port 8000...');
    const pythonExe = path.join(ROOT_DIR, '.venv312', 'Scripts', 'python.exe');
    serverProc = spawn(pythonExe, ['app.py', '--port', '8000'], {
      cwd: ROOT_DIR,
      stdio: 'pipe',
    });
    // Wait for server ready
    const start = Date.now();
    let ready = false;
    while (Date.now() - start < 25000) {
      try {
        const h = await getJson(`${BASE_URL}/api/health`);
        if (h && h.status === 'ok') { ready = true; break; }
      } catch {
        await delay(500);
      }
    }
    if (!ready) throw new Error('Server failed to start');
    console.log('FoodVision server ready.');
  }

  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const userDataDir = path.join(process.env.TEMP || 'C:\\TEMP', `edge_measure_${Date.now()}`);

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
  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();

  await client.setViewport(1440, 900);
  await client.navigate(`${BASE_URL}/analyzer/`);
  await delay(800);

  // 1. Standby measurements
  const standbyMetrics = await client.evaluate(`
    (() => {
      const panels = Array.from(document.querySelectorAll('.app-panel'));
      const scannerPanel = panels[0]; // ImageScanner frame
      const predictionPanel = panels[1]; // PredictionPanel standby frame
      const explainerSection = document.getElementById('pattern-explainer-section');

      const sRect = scannerPanel ? scannerPanel.getBoundingClientRect() : null;
      const pRect = predictionPanel ? predictionPanel.getBoundingClientRect() : null;
      const eRect = explainerSection ? explainerSection.getBoundingClientRect() : null;

      // Preset grid metrics
      const presetButtons = Array.from(document.querySelectorAll('button')).filter(b => 
        ['Pizza', 'Hamburger', 'Sushi', 'Apple Pie', 'Ramen', 'Macarons'].some(name => b.innerText.includes(name))
      );
      const presetMetrics = presetButtons.map(b => {
        const rect = b.getBoundingClientRect();
        return {
          name: b.innerText.split('\\n')[0].trim(),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          touchTargetAdequate: rect.height >= 44
        };
      });

      return {
        scannerHeight: sRect ? Math.round(sRect.height) : null,
        predictionStandbyHeight: pRect ? Math.round(pRect.height) : null,
        explainerStandbyHeight: eRect ? Math.round(eRect.height) : null,
        columnHeightDifference: (sRect && pRect) ? Math.abs(Math.round(sRect.height - pRect.height)) : null,
        presetCount: presetButtons.length,
        presetMetrics: presetMetrics.slice(0, 6)
      };
    })()
  `);

  console.log('Standby Metrics:', JSON.stringify(standbyMetrics, null, 2));

  // 2. Click Pizza sample to populate
  await client.evaluate(`
    (() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Pizza'));
      if (btn) btn.click();
    })()
  `);
  await delay(2500);

  // 3. Populated measurements
  const populatedMetrics = await client.evaluate(`
    (() => {
      // Top candidate rows
      const candidateRows = Array.from(document.querySelectorAll('.space-y-2 > div.flex.items-center.justify-between'));
      const rowMetrics = candidateRows.map(row => {
        const spans = Array.from(row.querySelectorAll('span'));
        const rank = spans[0];
        const name = spans[1];
        const pct = spans[spans.length - 1];
        const bar = row.querySelector('.rounded-full.bg-\\\\[var\\\\(--color-surface-2\\\\)\\\\]') || row.querySelector('div.w-16, div.w-28');

        return {
          rowHeight: Math.round(row.getBoundingClientRect().height),
          rankWidth: rank ? Math.round(rank.getBoundingClientRect().width) : null,
          nameWidth: name ? Math.round(name.getBoundingClientRect().width) : null,
          barWidth: bar ? Math.round(bar.getBoundingClientRect().width) : null,
          pctWidth: pct ? Math.round(pct.getBoundingClientRect().width) : null,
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
          touchTargetAdequate: rect.height >= 44
        };
      });

      // Gauge meter container
      const gaugeContainer = document.querySelector('.h-2\\\\.5.w-full.rounded-full');
      const gaugeMetrics = gaugeContainer ? {
        height: Math.round(gaugeContainer.getBoundingClientRect().height),
        width: Math.round(gaugeContainer.getBoundingClientRect().width)
      } : null;

      return {
        topCandidatesCount: candidateRows.length,
        candidateRowMetrics: rowMetrics.slice(0, 5),
        runTimingPanel: {
          height: timingRect ? Math.round(timingRect.height) : null,
          marginTop: timingStyle ? timingStyle.marginTop : null,
          paddingTop: timingStyle ? timingStyle.paddingTop : null,
          paddingBottom: timingStyle ? timingStyle.paddingBottom : null,
          isDoubleMarginEliminated: timingStyle ? timingStyle.marginTop === '0px' : null
        },
        gaugeMetrics,
        explainerTabMetrics: tabMetrics
      };
    })()
  `);

  console.log('Populated Metrics:', JSON.stringify(populatedMetrics, null, 2));

  // 4. Update the measurement report
  if (fs.existsSync(REPORT_PATH)) {
    const report = JSON.parse(fs.readFileSync(REPORT_PATH, 'utf-8'));
    report.component_measurements = {
      standby: standbyMetrics,
      populated: populatedMetrics
    };
    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
    console.log(`Updated measurement report saved to: ${REPORT_PATH}`);
  }

  client.close();
  try { edgeProc.kill(); } catch {}
  if (serverProc) try { serverProc.kill(); } catch {}
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
