const http = require('http');

http.get('http://127.0.0.1:9222/json/list', res => {
  let d = ''; res.on('data', c => d += c);
  res.on('end', async () => {
    const list = JSON.parse(d);
    const target = list.find(t => t.type === 'page');
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    ws.onopen = async () => {
      let id = 1;
      const send = (m, p = {}) => new Promise(r => {
        const i = id++;
        const h = e => {
          const msg = JSON.parse(e.data);
          if (msg.id === i) { ws.removeEventListener('message', h); r(msg.result); }
        };
        ws.addEventListener('message', h);
        ws.send(JSON.stringify({ id: i, method: m, params: p }));
      });
      await send('Page.enable');
      await send('Runtime.enable');
      await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
      const allowed = new Set([12, 14, 16, 20, 28, 40, 56]);
      const res = await send('Runtime.evaluate', {
        expression: `
          (() => {
            const els = Array.from(document.querySelectorAll('*'));
            const offScaleFonts = [];
            els.forEach(el => {
              if (el.textContent && el.textContent.trim().length > 0 && el.children.length === 0) {
                const fs = Math.round(parseFloat(window.getComputedStyle(el).fontSize));
                if (!allowed.has(fs)) {
                  offScaleFonts.push({ tag: el.tagName, cls: el.className, fs: fs + 'px', text: el.textContent.trim().slice(0, 30) });
                }
              }
            });
            return offScaleFonts;
          })()
        `,
        returnByValue: true,
      });
      console.log('Off-scale font elements:', JSON.stringify(res.result ? res.result.value : res, null, 2));
      ws.close();
    };
  });
});
