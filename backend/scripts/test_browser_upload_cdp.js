/**
 * backend/scripts/test_browser_upload_cdp.js
 * Targeted test for CDP browser upload verification.
 */

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BASE_URL = 'http://127.0.0.1:8000';
const CDP_PORT = 9260;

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
    this.eventListeners = new Map();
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
        } else if (msg.method) {
          const listeners = this.eventListeners.get(msg.method) || [];
          for (const listener of listeners) {
            listener(msg.params);
          }
        }
      };
    });
  }

  on(method, callback) {
    if (!this.eventListeners.has(method)) {
      this.eventListeners.set(method, []);
    }
    this.eventListeners.get(method).push(callback);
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

  close() {
    if (this.ws) this.ws.close();
  }
}

async function run() {
  console.log('--- Testing Browser Upload via CDP ---');

  let serverProc = null;
  try {
    const h = await getJson(`${BASE_URL}/api/health`);
    if (h && h.status === 'ok') console.log('Server already running.');
  } catch {
    console.log('Starting server...');
    serverProc = spawn('python', ['app.py', '--port', '8000'], { cwd: ROOT_DIR, stdio: 'pipe' });
    let ready = false;
    for (let i = 0; i < 30; i++) {
      await delay(500);
      try {
        const h = await getJson(`${BASE_URL}/api/health`);
        if (h && h.status === 'ok') { ready = true; break; }
      } catch {}
    }
    if (!ready) throw new Error('Server failed to start');
    console.log('Server started.');
  }

  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const userDataDir = path.join(process.env.TEMP || 'C:\\TEMP', `edge_upload_${Date.now()}`);

  const edgeProc = spawn(edgePath, [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    `${BASE_URL}/dishes/`,
  ]);

  await delay(2500);

  const targets = await getJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const pageTarget = targets.find(t => t.type === 'page');
  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();

  await client.send('Network.enable');

  const networkResponses = [];
  client.on('Network.responseReceived', (params) => {
    if (params.response.url.includes('/api/dishes/teach') || params.response.url.includes('/examples')) {
      networkResponses.push({
        url: params.response.url,
        status: params.response.status,
        statusText: params.response.statusText,
      });
      console.log(`[Network Response] ${params.response.status} ${params.response.url}`);
    }
  });

  await client.send('Page.navigate', { url: `${BASE_URL}/dishes/` });
  await delay(2000);

  // Read the JPEG file from disk and convert to Base64
  const redVelvetPath = path.join(ROOT_DIR, 'scratch', 'test_uploads', 'RedVelvetCake');
  const b64 = fs.readFileSync(redVelvetPath).toString('base64');

  console.log(`Loaded test file ${redVelvetPath} (${b64.length} chars base64)`);

  // Simulate drag and drop into the dropzone
  const dropResult = await client.evaluate(`
    (async () => {
      // Decode base64 to Uint8Array
      const b64 = '${b64}';
      const binaryStr = atob(b64);
      const len = binaryStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }

      // Create browser File with name 'RedVelvetCake' (no extension) and MIME 'application/octet-stream'
      const file = new File([bytes], 'RedVelvetCake', { type: 'application/octet-stream' });
      console.log('Created browser file:', file.name, file.size, file.type);

      // Find dropzone
      const dropzone = document.querySelector('.border-dashed');
      if (!dropzone) return { success: false, reason: 'Dropzone not found' };

      const dt = new DataTransfer();
      dt.items.add(file);

      const dropEvent = new DragEvent('drop', {
        bubbles: true,
        cancelable: true,
        dataTransfer: dt,
      });
      dropzone.dispatchEvent(dropEvent);

      // Wait a moment for async file processing
      await new Promise(r => setTimeout(r, 800));

      // Set input name
      const nameInput = document.querySelector('input[placeholder*="dish name" i], input[type="text"]');
      if (nameInput) {
        const valSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        valSetter.call(nameInput, 'Red Velvet Cake');
        nameInput.dispatchEvent(new Event('input', { bubbles: true }));
        nameInput.dispatchEvent(new Event('change', { bubbles: true }));
      }

      const kcalInput = document.querySelector('input[placeholder*="kcal" i], input[type="number"]');
      if (kcalInput) {
        const valSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        valSetter.call(kcalInput, '450');
        kcalInput.dispatchEvent(new Event('input', { bubbles: true }));
      }

      await new Promise(r => setTimeout(r, 400));

      // Check submit button disabled state
      const submitBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Teach') || b.innerText.includes('Save'));
      const isDisabled = submitBtn ? submitBtn.disabled : true;
      const btnText = submitBtn ? submitBtn.innerText : 'not found';

      return {
        success: true,
        buttonFound: !!submitBtn,
        isDisabled,
        btnText,
      };
    })()
  `);

  console.log('Drop result:', JSON.stringify(dropResult, null, 2));

  if (dropResult.buttonFound && !dropResult.isDisabled) {
    console.log('Clicking submit button...');
    await client.evaluate(`
      (() => {
        const submitBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Teach') || b.innerText.includes('Save'));
        if (submitBtn) submitBtn.click();
      })()
    `);

    // Wait for response
    for (let i = 0; i < 20; i++) {
      await delay(500);
      if (networkResponses.length > 0) break;
    }
  }

  console.log('Network responses captured:', networkResponses);

  client.close();
  try { edgeProc.kill(); } catch {}
  if (serverProc) try { serverProc.kill(); } catch {}
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});

