/**
 * d:\FoodVision\backend\scripts\capture_and_measure.js
 * Headless Edge CDP automation script for FoodVision INSTRUMENT Phase 1.
 * Captures real screenshots and measures computed DOM properties on the production build.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const SCREENSHOT_DIR = path.join(__dirname, '..', '..', 'docs', 'screenshots', 'phase1');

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

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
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

  async captureScreenshot(outputPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, buffer);
    const stats = fs.statSync(outputPath);
    console.log(`Saved screenshot: ${outputPath} (${buffer.length} bytes, mtime: ${stats.mtime.toISOString()})`);
  }

  close() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

async function run() {
  console.log('Connecting to Edge CDP on 127.0.0.1:9222...');
  const targets = await getJson('http://127.0.0.1:9222/json/list');
  const pageTarget = targets.find(t => t.type === 'page' && t.webSocketDebuggerUrl);

  if (!pageTarget) {
    throw new Error('No page target found in Edge CDP');
  }

  console.log('Target found:', pageTarget.title, pageTarget.url);
  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();
  console.log('Connected to target via WebSocket.');

  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('DOM.enable');

  // Navigate to production build
  console.log('Navigating to http://127.0.0.1:8000/...');
  await client.send('Page.navigate', { url: 'http://127.0.0.1:8000/' });
  await delay(2500); // Wait for fonts and network

  // Ensure Google Sans loaded
  await client.evaluate('document.fonts.ready');

  // --- ITEM 1: SCREENSHOTS IN docs\screenshots\phase1\ ---
  console.log('\n--- Capturing Phase 1 Screenshots ---');

  // 1. Dark theme @ 1440px
  await client.setViewport(1440, 900);
  await client.evaluate(`
    document.documentElement.classList.remove('light');
    document.documentElement.classList.add('dark');
    localStorage.setItem('foodvision_theme', 'dark');
  `);
  await delay(800);
  const dark1440 = path.join(SCREENSHOT_DIR, 'page_overview_dark_1440px.png');
  await client.captureScreenshot(dark1440);

  // 2. Dark theme @ 390px
  await client.setViewport(390, 844);
  await delay(800);
  const dark390 = path.join(SCREENSHOT_DIR, 'page_overview_dark_390px.png');
  await client.captureScreenshot(dark390);

  // 3. Light theme @ 390px
  await client.evaluate(`
    document.documentElement.classList.remove('dark');
    document.documentElement.classList.add('light');
    localStorage.setItem('foodvision_theme', 'light');
  `);
  await delay(800);
  const light390 = path.join(SCREENSHOT_DIR, 'page_overview_light_390px.png');
  await client.captureScreenshot(light390);

  // 4. Light theme @ 1440px
  await client.setViewport(1440, 900);
  await delay(800);
  const light1440 = path.join(SCREENSHOT_DIR, 'page_overview_light_1440px.png');
  await client.captureScreenshot(light1440);

  // Switch back to dark theme
  await client.evaluate(`
    document.documentElement.classList.remove('light');
    document.documentElement.classList.add('dark');
    localStorage.setItem('foodvision_theme', 'dark');
  `);
  await delay(500);

  // --- ITEM 2: REAL BROWSER MEASUREMENTS AT 360, 768, 1024, 1440, 1920px ---
  console.log('\n--- Running Real Browser Measurements ---');
  const viewports = [360, 390, 768, 1024, 1440, 1920];
  const measurements = {};

  for (const vp of viewports) {
    await client.setViewport(vp, 900);
    await delay(600);

    const m = await client.evaluate(`
      (() => {
        const rail = document.querySelector('aside.nav-rail');
        const main = document.querySelector('main#main-content');
        const footer = document.querySelector('footer.page-footer');
        const heroH1 = document.querySelector('h1.hero-h1');
        const heroP = document.querySelector('p.text-prose');
        const heroBtns = heroP ? heroP.nextElementSibling : null;
        const heroGuard = heroBtns ? heroBtns.nextElementSibling : null;
        const sections = Array.from(document.querySelectorAll('main#main-content > div > section'));
        const metricCards = Array.from(document.querySelectorAll('.metric-grid .card'));

        const getBox = el => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = window.getComputedStyle(el);
          return {
            left: Math.round(r.left),
            right: Math.round(r.right),
            top: Math.round(r.top),
            bottom: Math.round(r.bottom),
            width: Math.round(r.width),
            height: Math.round(r.height),
            display: cs.display,
            visibility: cs.visibility,
          };
        };

        const railBox = getBox(rail);
        const mainBox = getBox(main);
        const footerBox = getBox(footer);
        const h1Box = getBox(heroH1);
        const pBox = getBox(heroP);
        const btnsBox = getBox(heroBtns);
        const guardBox = getBox(heroGuard);

        // Vertical gaps between hero elements
        let h1ToP = (h1Box && pBox) ? Math.round(pBox.top - h1Box.bottom) : null;
        let pToBtns = (pBox && btnsBox) ? Math.round(btnsBox.top - pBox.bottom) : null;
        let btnsToGuard = (btnsBox && guardBox) ? Math.round(guardBox.top - btnsBox.bottom) : null;

        // Section gaps
        const sectionGaps = [];
        for (let i = 0; i < sections.length - 1; i++) {
          const r1 = sections[i].getBoundingClientRect();
          const r2 = sections[i+1].getBoundingClientRect();
          sectionGaps.push(Math.round(r2.top - r1.bottom));
        }

        // Card heights in metric strip
        const cardHeights = metricCards.map(c => Math.round(c.getBoundingClientRect().height));

        // Horizontal overflow check
        const scrollWidth = document.documentElement.scrollWidth;
        const innerWidth = window.innerWidth;
        const hasHorizontalOverflow = scrollWidth > innerWidth;

        // Distinct computed font sizes, weights and radii
        const allElements = Array.from(document.querySelectorAll('*'));
        const fontSizes = new Set();
        const fontWeights = new Set();
        const borderRadii = new Set();
        let minTextSize = 999;
        let minTextEl = null;

        const allowedSpacings = new Set([0, 4, 8, 12, 16, 24, 32, 48, 64, 96]);
        const offScaleSpacings = [];

        allElements.forEach(el => {
          const cs = window.getComputedStyle(el);
          if (el.textContent && el.textContent.trim().length > 0 && el.children.length === 0) {
            const fs = parseFloat(cs.fontSize);
            if (!isNaN(fs) && fs > 0) {
              const rFs = Math.round(fs);
              fontSizes.add(rFs + 'px');
              if (fs < minTextSize) {
                minTextSize = fs;
                minTextEl = { tag: el.tagName, text: el.textContent.trim().slice(0, 30), size: rFs + 'px' };
              }
            }
          }
          if (cs.fontWeight) fontWeights.add(cs.fontWeight);
          if (cs.borderRadius && cs.borderRadius !== '0px') {
            borderRadii.add(cs.borderRadius);
          }

          // Check padding and margin against allowed spacing scale
          ['paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight',
           'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'gap'].forEach(prop => {
            const val = parseFloat(cs[prop]);
            if (!isNaN(val) && val > 0) {
              const rVal = Math.round(val);
              if (!allowedSpacings.has(rVal) && rVal < 200 && cs[prop] !== 'auto') {
                offScaleSpacings.push({ tag: el.tagName.toLowerCase(), prop, value: rVal });
              }
            }
          });
        });

        // Touch target heights at 390px (and current viewport)
        const touchTargets = [];
        const interactive = Array.from(document.querySelectorAll('button, a, input, select'));
        interactive.forEach(btn => {
          const cs = window.getComputedStyle(btn);
          if (cs.display !== 'none' && cs.visibility !== 'hidden') {
            const rect = btn.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              touchTargets.push({
                name: (btn.getAttribute('aria-label') || btn.textContent || '').trim().slice(0, 30),
                width: Math.round(rect.width),
                height: Math.round(rect.height),
                meetsMin44: rect.height >= 44 && rect.width >= 44,
              });
            }
          }
        });

        return {
          viewport: ${vp},
          hasHorizontalOverflow,
          scrollWidth,
          innerWidth,
          rail: railBox ? {
            left: railBox.left,
            right: railBox.right,
            width: railBox.width,
            visible: railBox.display !== 'none' && railBox.width > 0
          } : { visible: false },
          main: mainBox ? {
            left: mainBox.left,
            right: mainBox.right,
            width: mainBox.width
          } : null,
          footer: footerBox ? {
            left: footerBox.left,
            right: footerBox.right,
            width: footerBox.width
          } : null,
          heroVerticalGaps: {
            h1ToP: h1ToP + 'px',
            pToBtns: pToBtns + 'px',
            btnsToGuard: btnsToGuard + 'px'
          },
          sectionGaps: sectionGaps.map(g => g + 'px'),
          cardHeights: cardHeights.map(h => h + 'px'),
          cardsEqualHeight: cardHeights.length > 0 ? (Math.max(...cardHeights) === Math.min(...cardHeights)) : null,
          distinctFontSizes: Array.from(fontSizes).sort((a,b) => parseFloat(a) - parseFloat(b)),
          distinctFontWeights: Array.from(fontWeights).sort(),
          distinctRadii: Array.from(borderRadii),
          minTextSize: minTextSize === 999 ? null : Math.round(minTextSize) + 'px',
          minTextElement: minTextEl,
          touchTargetsCount: touchTargets.length,
          allTouchTargetsMin44: touchTargets.every(t => t.height >= 44),
          touchTargetsSample: touchTargets,
          offScaleSpacingsCount: offScaleSpacings.length,
          offScaleSpacingsSample: offScaleSpacings.slice(0, 10),
        };
      })()
    `);

    measurements[vp] = m;
    console.log(`Measured ${vp}px: railVisible=${m.rail.visible}, mainWidth=${m.main?.width}px, overflow=${m.hasHorizontalOverflow}, minText=${m.minTextSize}, gaps=${JSON.stringify(m.heroVerticalGaps)}`);
  }

  const outPath = path.join(__dirname, 'measurements_output.json');
  fs.writeFileSync(outPath, JSON.stringify(measurements, null, 2));
  console.log(`Saved measurements to ${outPath}`);

  client.close();
}

run().catch(err => {
  console.error('Script error:', err);
  process.exit(1);
});
