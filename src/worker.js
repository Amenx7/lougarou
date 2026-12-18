import { DurableObject } from 'cloudflare:workers';
import { createGame } from './game.js';

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

// سيرفر TURN متاع Cloudflare: يعدّي الصوت بين شبكات مختلفة
async function iceServers(env) {
  if (env.TURN_KEY_ID && env.TURN_KEY_API_TOKEN) {
    try {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: 14400 })
      });
      if (r.ok) return (await r.json()).iceServers;
      console.error('turn', r.status);
    } catch (e) { console.error(e); }
  }
  return [{ urls: 'stun:stun.cloudflare.com:3478' }];
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/new') {
      const c = [...crypto.getRandomValues(new Uint8Array(4))].map(n => ABC[n % ABC.length]).join('');
      return Response.json({ code: c });
    }
    if (url.pathname === '/ice') return Response.json(await iceServers(env));
    if (url.pathname === '/rooms') return Response.json(await env.LOBBY.get(env.LOBBY.idFromName('main')).list(), { headers: { 'Cache-Control': 'no-store' } });
    if (url.pathname === '/ws') {
      const code = (url.searchParams.get('room') || '').toUpperCase();
      if (!/^[A-Z]{4}$/.test(code)) return new Response('bad room', { status: 400 });
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket', { status: 426 });
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
    }
    return env.ASSETS.fetch(req);
  }
};

// كل غرفة = Durable Object
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.socks = new Map();
    this.conn = null;
    const send = (ws, ev, data) => { try { ws.send(JSON.stringify([ev, data])); } catch {} };
    this.send = send;
    createGame({
      report: info => { this.info = info; this.publish(); },
      on: (_e, fn) => { this.conn = fn; },
      to: id => ({ emit: (ev, d) => { const ws = this.socks.get(id); if (ws) send(ws, ev, d); } })
    });
  }

  // نعلمو قائمة الغرف
  publish() {
    if (!this.info) return;
    const key = JSON.stringify(this.info);
    if (key === this.lastKey && Date.now() - this.lastAt < 20000) return;
    this.lastKey = key; this.lastAt = Date.now();
    this.ctx.waitUntil(this.env.LOBBY.get(this.env.LOBBY.idFromName('main')).report(this.info).catch(e => console.error(e)));
  }

  async fetch(req) {
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    const id = crypto.randomUUID(), handlers = {};
    this.socks.set(id, ws);
    this.conn({
      id,
      code: new URL(req.url).searchParams.get('room').toUpperCase(),
      on: (ev, fn) => { handlers[ev] = fn; },
      emit: (ev, d) => this.send(ws, ev, d),
      broadcast: { emit: (ev, d) => { for (const [k, o] of this.socks) if (k !== id) this.send(o, ev, d); } }
    });
    ws.addEventListener('message', e => {
      if (typeof e.data !== 'string' || e.data.length > 20000) return;
      try {
        const [ev, d] = JSON.parse(e.data);
        if (ev === 'ping') return this.publish();
        if (Object.hasOwn(handlers, ev) && ev !== 'disconnect') handlers[ev](d);
      } catch (err) { console.error(err); }
    });
    const gone = () => { if (this.socks.delete(id)) handlers.disconnect?.(); };
    ws.addEventListener('close', gone);
    ws.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
}

// قائمة الغرف المفتوحة (مخزّنة، باش ما تضيعش كي الـ Object يرقد)
export class Lobby extends DurableObject {
  async report(info) {
    if (!info.count) return this.ctx.storage.delete(info.code);
    await this.ctx.storage.put(info.code, { ...info, at: Date.now() });
  }
  async list() {
    const out = [], old = [];
    for (const [k, r] of await this.ctx.storage.list()) {
      // 3 دقايق مهلة: التليفون يقطع كي تخرج من المتصفّح باش تبعث الكود
      if (Date.now() - r.at > 180000) old.push(k);
      else out.push(r);
    }
    if (old.length) await this.ctx.storage.delete(old.slice(0, 128));
    return out.sort((a, b) => a.started - b.started || b.at - a.at).slice(0, 50)
      .map(({ at, online, ...r }) => ({ ...r, away: !online }));
  }
}
