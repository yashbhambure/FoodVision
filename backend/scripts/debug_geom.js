const http = require('http');

http.get('http://127.0.0.1:9222/json/list', res => {
  let d = '';
  res.on('data', c => d += c);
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
          if (msg.id === i) {
            ws.removeEventListener('message', h);
            r(msg.result);
          }
        };
        ws.addEventListener('message', h);
        ws.send(JSON.stringify({ id: i, method: m, params: p }));
      });

      await send('Page.enable');
      await send('Runtime.enable');
      await send('Page.navigate', { url: 'http://127.0.0.1:8000/' });
      await new Promise(r => setTimeout(r, 2000));
      await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 1, mobile: true });
      await new Promise(r => setTimeout(r, 500));

      const evalRes = await send('Runtime.evaluate', {
        expression: `
          (() => {
            const r = el => {
              if (!el) return null;
              const b = el.getBoundingClientRect();
              const s = window.getComputedStyle(el);
              return {
                left: b.left,
                right: b.right,
                width: b.width,
                display: s.display,
                margin: s.margin,
                padding: s.padding
              };
            };
            const b = el => {
              if (!el) return null;
              const r = el.getBoundingClientRect();
              return { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width) };
            };
            return {
              windowWidth: window.innerWidth,
              scrollWidth: document.documentElement.scrollWidth,
              rail: b(document.querySelector('.nav-rail')),
              topBar: b(document.querySelector('.top-bar')),
              main: b(document.querySelector('main')),
              footer: b(document.querySelector('footer'))
            };
          })()
        `,
        returnByValue: true,
      });

      console.log('Result:', JSON.stringify(evalRes.result ? evalRes.result.value : evalRes, null, 2));
      ws.close();
    };
  });
});
