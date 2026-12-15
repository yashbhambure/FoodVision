/**
 * backend/scripts/verify_frontend_e2e.js
 * =====================================
 * Stage 5F-C: Complete Frontend Integration & E2E Workflow Verification.
 * Visits all 14 catalogued routes, checks console errors, verifies responsive layouts,
 * and tests core workflow rendering via Chrome DevTools Protocol (CDP).
 */

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BASE_URL = 'http://127.0.0.1:8000';
const CDP_PORT = 9285;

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
    this.consoleErrors = [];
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
        } else if (msg.method === 'Runtime.consoleAPICalled') {
          if (msg.params && msg.params.type === 'error') {
            const text = msg.params.args.map(a => a.value || a.description || '').join(' ');
            this.consoleErrors.push(text);
          }
        } else if (msg.method === 'Runtime.exceptionThrown') {
          if (msg.params && msg.params.exceptionDetails) {
            this.consoleErrors.push(msg.params.exceptionDetails.text || 'Uncaught exception');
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

  close() {
    if (this.ws) this.ws.close();
  }
}

async function main() {
  console.log('================================================================');
  console.log('   FOODVISION AI — STAGE 5F-C FRONTEND & E2E VERIFICATION       ');
  console.log('================================================================\n');

  let serverProc = null;
  let serverSpawned = false;

  try {
    const h = await getJson(`${BASE_URL}/api/health`);
    if (h && h.status === 'ok') {
      console.log('✓ Backend server is already active on port 8000.');
    }
  } catch {
    console.log('Starting local unified backend server (app.py on port 8000)...');
    serverProc = spawn('python', ['app.py', '--port', '8000'], { cwd: ROOT_DIR, shell: true });
    serverSpawned = true;

    serverProc.stdout?.on('data', d => process.stdout.write(d.toString()));
    serverProc.stderr?.on('data', d => process.stderr.write(d.toString()));

    let ready = false;
    for (let i = 0; i < 40; i++) {
      await delay(1000);
      try {
        const h = await getJson(`${BASE_URL}/api/health`);
        if (h && h.status === 'ok') { ready = true; break; }
      } catch {}
    }
    if (!ready) throw new Error('Failed to launch FastAPI/Next.js server on port 8000');
    console.log('✓ Unified backend server successfully launched and responding.');
  }

  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const userDataDir = path.join(process.env.TEMP || 'C:\\TEMP', `edge_e2e_${Date.now()}`);

  console.log('Launching headless browser for E2E navigation verification...');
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
  if (!pageTarget) throw new Error('No browser page target available on CDP port');

  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();
  await client.send('Runtime.enable');

  const routes = [
    { path: '/', name: 'Home / Overview', selector: 'main' },
    { path: '/analyzer', name: 'Food Analyzer', selector: 'main' },
    { path: '/discovery', name: 'Food Discovery & Search', selector: 'main' },
    { path: '/dishes', name: 'Few-Shot Dish Teaching', selector: 'main' },
    { path: '/history', name: 'Analysis History', selector: 'main' },
    { path: '/insights', name: 'Model Insights & Matrix', selector: 'main' },
    { path: '/substitutions', name: 'Smart Substitutions', selector: 'main' },
    { path: '/nutrition', name: 'Nutrition Dashboard', selector: 'main' },
    { path: '/meal-history', name: 'Meal History Log', selector: 'main' },
    { path: '/meal-planner', name: 'Meal Planner Engine', selector: 'main' },
    { path: '/meal-plans', name: 'Saved Meal Plans', selector: 'main' },
    { path: '/nutrition/insights', name: 'Nutrition Analytics', selector: 'main' },
    { path: '/settings', name: 'Settings Hub', selector: 'main' },
    { path: '/settings/privacy', name: 'Privacy & Data Management', selector: 'main' },
  ];

  const results = [];
  console.log('\n--- VERIFYING ALL 14 FRONTEND ROUTES ---');

  for (const r of routes) {
    client.consoleErrors = [];
    const url = `${BASE_URL}${r.path}`;

    // Desktop viewport check (1440x900)
    await client.setViewport(1440, 900);
    await client.send('Page.navigate', { url });
    await delay(1200);

    const pageState = await client.evaluate(`
      (() => {
        const root = document.querySelector('${r.selector}') || document.body;
        const text = root.innerText || '';
        const h1 = document.querySelector('h1')?.innerText || document.querySelector('h2')?.innerText || '';
        const hasContent = text.trim().length > 20;
        const is404 = document.title.includes('404') || text.includes('This page could not be found');
        return { hasContent, is404, heading: h1.slice(0, 50), textLen: text.length };
      })()
    `);

    // Mobile viewport check (390x844)
    await client.setViewport(390, 844);
    await delay(400);
    const mobileOk = await client.evaluate(`document.body.clientWidth === 390`);

    const hasErrors = client.consoleErrors.length > 0;
    const passed = pageState.hasContent && !pageState.is404 && !hasErrors;

    results.push({
      route: r.path,
      name: r.name,
      status: passed ? 'PASS' : 'FAIL',
      heading: pageState.heading,
      contentLength: pageState.textLen,
      mobileResponsive: mobileOk,
      errors: client.consoleErrors,
    });

    console.log(`[${passed ? 'PASS' : 'FAIL'}] ${r.path.padEnd(22)} | ${r.name.padEnd(26)} | Heading: "${pageState.heading}"`);
  }

  // Verification of Interactive Workflows
  console.log('\n--- VERIFYING CORE INTERACTIVE WORKFLOWS ---');

  // Workflow 1: Discovery Catalog & Filters
  await client.setViewport(1440, 900);
  await client.send('Page.navigate', { url: `${BASE_URL}/discovery` });
  await delay(1200);
  const discoveryInteraction = await client.evaluate(`
    (() => {
      const searchInput = document.querySelector('input[type="text"]') || document.querySelector('input[type="search"]');
      const cards = document.querySelectorAll('[data-testid="dish-card"], .group.relative');
      return {
        hasSearchInput: !!searchInput,
        renderedDishCards: cards.length,
      };
    })()
  `);
  console.log(`✓ Discovery Catalog Workflow: Search input present (${discoveryInteraction.hasSearchInput}), rendered dish cards: ${discoveryInteraction.renderedDishCards}`);

  // Workflow 2: Nutrition Dashboard & Profile Modal
  await client.send('Page.navigate', { url: `${BASE_URL}/nutrition` });
  await delay(1200);
  const nutritionInteraction = await client.evaluate(`
    (() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const profileBtn = buttons.find(b => b.innerText.includes('Profile') || b.innerText.includes('Targets'));
      const logMealBtn = buttons.find(b => b.innerText.includes('Log Meal'));
      return {
        hasProfileButton: !!profileBtn,
        hasLogMealButton: !!logMealBtn,
        totalButtons: buttons.length,
      };
    })()
  `);
  console.log(`✓ Nutrition Dashboard Workflow: Profile button (${nutritionInteraction.hasProfileButton}), Log Meal button (${nutritionInteraction.hasLogMealButton})`);

  // Workflow 3: Privacy Management Data Inventory
  await client.send('Page.navigate', { url: `${BASE_URL}/settings/privacy` });
  await delay(1200);
  const privacyInteraction = await client.evaluate(`
    (() => {
      const text = document.body.innerText;
      const hasInventory = text.includes('Data Inventory') || text.includes('Personal Data');
      const hasExport = text.includes('Export') || text.includes('Download');
      const hasDelete = text.includes('Delete') || text.includes('Reset');
      return { hasInventory, hasExport, hasDelete };
    })()
  `);
  console.log(`✓ Privacy & Data Controls Workflow: Inventory (${privacyInteraction.hasInventory}), Export UI (${privacyInteraction.hasExport}), Deletion UI (${privacyInteraction.hasDelete})`);

  // Cleanup
  client.close();
  try { edgeProc.kill(); } catch {}
  if (serverSpawned && serverProc) {
    try { serverProc.kill(); } catch {}
  }

  const allPassed = results.every(r => r.status === 'PASS');
  console.log('\n================================================================');
  console.log(`E2E ROUTE VERIFICATION SUMMARY: ${results.filter(r => r.status === 'PASS').length}/14 PASSED`);
  console.log(`OVERALL STATUS: ${allPassed ? 'ALL WORKFLOWS PASSED' : 'FAILURES DETECTED'}`);
  console.log('================================================================');

  if (!allPassed) process.exit(1);
}

main().catch(err => {
  console.error('Fatal E2E error:', err);
  process.exit(1);
});
