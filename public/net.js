// اتصال بالسيرفر (WebSocket) بنفس طريقة emit / on
function io() {
  const handlers = {};
  let ws = null;
  const fire = (ev, d) => handlers[ev]?.(d);
  function open(code, then) {
    if (ws) { ws.onclose = null; ws.close(); }
    const s = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?room=${encodeURIComponent(code)}`);
    s.onopen = then;
    s.onmessage = e => { const [ev, d] = JSON.parse(e.data); fire(ev, d); };
    s.onclose = () => { ws = null; fire('disconnect'); setTimeout(() => { if (!ws) fire('connect'); }, 1500); };
  }
  const raw = (ev, d) => { if (ws?.readyState === 1) ws.send(JSON.stringify([ev, d])); };
  setInterval(() => raw('ping'), 30000);
  setTimeout(() => fire('connect'), 0);
  return {
    on(ev, fn) { handlers[ev] = fn; },
    async emit(ev, d) {
      if (ev === 'create') {
        try { const { code } = await (await fetch('/new')).json(); open(code, () => raw(ev, d)); }
        catch { fire('oops', 'ما فمّاش اتصال'); }
      } else if (ev === 'join') {
        const code = String(d?.code || '').toUpperCase();
        if (!/^[A-Z]{4}$/.test(code)) return fire('oops', 'الكود غالط');
        open(code, () => raw(ev, d));
      } else raw(ev, d);
    }
  };
}
