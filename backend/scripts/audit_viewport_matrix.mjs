/**
 * backend/scripts/audit_viewport_matrix.mjs
 * ==========================================
 * Automated CDP Viewport Matrix & Visual Overflow Auditor for FoodVision AI.
 * Tests 6 viewports across all 7 routes (42 cells).
 * Serves the production export from frontend/dist via built-in Node HTTP server.
 */

import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = path.resolve(process.cwd());
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9288;
const SERVER_PORT = 3000;
const DIST_DIR = path.join(ROOT_DIR, 'frontend', 'dist');
const SCREENSHOT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots', 'phase_3d_stage7');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

const VIEWPORTS = [
  { name: '320px', width: 320, height: 640 },
  { name: '375px', width: 375, height: 812 },
  { name: '430px', width: 430, height: 932 },
  { name: '768px', width: 768, height: 1024 },
  { name: '1366px', width: 1366, height: 768 },
  { name: '1920px', width: 1920, height: 1080 },
];

const ROUTES = [
  '/',
  '/analyzer',
  '/substitutions',
  '/dishes',
  '/history',
  '/insights',
  '/settings',
];

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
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

function createStaticServer(port) {
  const server = http.createServer((req, res) => {
    try {
      const parsedUrl = new URL(req.url, `http://localhost:${port}`);
      let reqPath = decodeURIComponent(parsedUrl.pathname);

      if (reqPath.endsWith('/')) {
        reqPath += 'index.html';
      }

      let filePath = path.join(DIST_DIR, reqPath);

      // If file doesn't exist and has no extension, try directory index or .html
      if (!fs.existsSync(filePath)) {
        if (fs.existsSync(path.join(DIST_DIR, `${reqPath}.html`))) {
          filePath = path.join(DIST_DIR, `${reqPath}.html`);
        } else if (fs.existsSync(path.join(DIST_DIR, reqPath, 'index.html'))) {
          filePath = path.join(DIST_DIR, reqPath, 'index.html');
        } else {
          filePath = path.join(DIST_DIR, '404.html');
        }
      }

      const stat = fs.statSync(filePath);
      if (stat.isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';

      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stat.size,
        'Cache-Control': 'no-cache',
      });

      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
    }
  });

  return new Promise((resolve) => {
    server.listen(port, () => {
      console.log(`Static server running at http://localhost:${port}`);
      resolve(server);
    });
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
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });

    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.callbacks.has(msg.id)) {
        const { resolve, reject } = this.callbacks.get(msg.id);
        this.callbacks.delete(msg.id);
        if (msg.error) {
          reject(new Error(msg.error.message));
        } else {
          resolve(msg.result);
        }
      }
    };
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = this.id++;
      this.callbacks.set(msgId, { resolve, reject });
      this.ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  close() {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
    }
  }
}

async function runAudit() {
  console.log('--- STARTING FOODVISION VIEWPORT MATRIX AUDIT ---');

  // 1. Start static server
  const server = await createStaticServer(SERVER_PORT);

  // 2. Spawn Chrome headless
  console.log('Spawning Headless Chrome on CDP port', CDP_PORT, '...');
  const chromeProcess = spawn(CHROME_PATH, [
    `--remote-debugging-port=${CDP_PORT}`,
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    'about:blank',
  ]);

  await delay(1500);

  let cdp = null;
  const results = {};
  for (const route of ROUTES) {
    results[route] = {};
  }

  try {
    const versionInfo = await getJson(`http://localhost:${CDP_PORT}/json/version`);
    console.log('Connected to Chrome:', versionInfo.Browser);

    const targets = await getJson(`http://localhost:${CDP_PORT}/json`);
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    if (!pageTarget || !pageTarget.webSocketDebuggerUrl) {
      throw new Error('No valid CDP page target found');
    }

    cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    console.log('CDP WebSocket connected.');

    await cdp.send('Page.enable');
    await cdp.send('DOM.enable');

    for (const vp of VIEWPORTS) {
      console.log(`\nTesting Viewport: ${vp.name} (${vp.width}x${vp.height})`);

      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: vp.width < 1024,
      });

      for (const route of ROUTES) {
        const url = `http://localhost:${SERVER_PORT}${route}`;
        await cdp.send('Page.navigate', { url });

        // Wait for page settlement
        await delay(600);

        // Check for horizontal overflow and layout measurements
        const evalRes = await cdp.send('Runtime.evaluate', {
          expression: `
            (() => {
              const docWidth = document.documentElement.clientWidth;
              const scrollWidth = document.documentElement.scrollWidth;
              const hasOverflow = scrollWidth > docWidth + 1; // 1px rounding tolerance
              
              // Find overflowing elements
              const overflowingElements = [];
              const allElements = document.querySelectorAll('*');
              for (const el of allElements) {
                const rect = el.getBoundingClientRect();
                if (rect.right > docWidth + 2 && rect.width > 0 && rect.height > 0) {
                  // Ignore table elements that are intentionally wrapped in scrollable containers
                  // and decorative background ambient backdrop layers (aria-hidden)
                  const parentScrollable = el.closest('[tabindex="0"], .overflow-x-auto, table');
                  const isDecorative = el.closest('[aria-hidden="true"], .dynamic-grid-container');
                  if (!parentScrollable && !isDecorative) {
                    overflowingElements.push({
                      tag: el.tagName,
                      className: (el.className || '').toString().slice(0, 40),
                      right: Math.round(rect.right),
                    });
                  }
                }
              }

              return {
                docWidth,
                scrollWidth,
                hasOverflow,
                overflowCount: overflowingElements.length,
                overflowSample: overflowingElements.slice(0, 3),
              };
            })()
          `,
          returnByValue: true,
        });

        const check = evalRes.result?.value;
        const isPass = check && !check.hasOverflow && check.overflowCount === 0;

        results[route][vp.name] = {
          status: isPass ? 'PASS' : 'FAIL',
          docWidth: check?.docWidth,
          scrollWidth: check?.scrollWidth,
          overflowCount: check?.overflowCount,
          overflowSample: check?.overflowSample,
        };

        const statusIcon = isPass ? '✔' : '✖';
        console.log(
          `  ${statusIcon} [${vp.name}] ${route.padEnd(16)} -> ${
            isPass
              ? 'PASS'
              : 'FAIL (overflow: ' + (check?.scrollWidth - check?.docWidth) + 'px)'
          }`
        );

        // Capture representative screenshots for 320px and 1366px
        if (vp.name === '320px' || vp.name === '1366px') {
          const shotRes = await cdp.send('Page.captureScreenshot', { format: 'png' });
          const safeRoute = route === '/' ? 'overview' : route.replace('/', '');
          const filename = `matrix_${safeRoute}_${vp.name}.png`;
          fs.writeFileSync(path.join(SCREENSHOT_DIR, filename), Buffer.from(shotRes.data, 'base64'));
        }
      }
    }

    console.log('\n--- VIEWPORT AUDIT MATRIX SUMMARY ---');
    console.table(
      Object.keys(results).map((route) => {
        const row = { Route: route };
        for (const vp of VIEWPORTS) {
          row[vp.name] = results[route][vp.name]?.status;
        }
        return row;
      })
    );

    const outJsonPath = path.join(ROOT_DIR, 'docs', 'measurements', 'stage7_viewport_matrix_results.json');
    fs.writeFileSync(outJsonPath, JSON.stringify(results, null, 2));
    console.log('\nResults written to:', outJsonPath);
  } finally {
    if (cdp) cdp.close();
    try {
      chromeProcess.kill();
    } catch {}
    try {
      server.close();
    } catch {}
  }
}

runAudit().catch((err) => {
  console.error('Audit failed with error:', err);
  process.exit(1);
});
