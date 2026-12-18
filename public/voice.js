// الصوت المباشر (WebRTC) والأجواء
const Voice = (() => {
  let sock, me, stream = null, open = false, mic = { to: [], from: [], allowed: true };
  let ice = [{ urls: 'stun:stun.cloudflare.com:3478' }];
  fetch('/ice').then(r => r.json()).then(j => ice = j).catch(() => {});
  const peers = new Map();
  const box = () => document.getElementById('audios');

  function peer(id) {
    let p = peers.get(id);
    if (p) return p;
    const pc = new RTCPeerConnection({ iceServers: ice });
    p = { pc, making: false, polite: me > id, audio: new Audio(), sender: null, queue: Promise.resolve() };
    p.audio.autoplay = true; box().appendChild(p.audio);
    peers.set(id, p);
    pc.onicecandidate = e => e.candidate && sock.emit('rtc', { to: id, data: { c: e.candidate } });
    pc.ontrack = e => { p.audio.srcObject = e.streams[0] || new MediaStream([e.track]); apply(); p.audio.play().catch(() => {}); };
    pc.onnegotiationneeded = async () => {
      try { p.making = true; await pc.setLocalDescription(); sock.emit('rtc', { to: id, data: { d: pc.localDescription } }); }
      finally { p.making = false; }
    };
    return p;
  }
  async function signal({ from, data }) {
    const p = peer(from), pc = p.pc;
    try {
      if (data.d) {
        const clash = data.d.type === 'offer' && (p.making || pc.signalingState !== 'stable');
        p.ignore = !p.polite && clash;
        if (p.ignore) return;
        await pc.setRemoteDescription(data.d);
        if (data.d.type === 'offer') {
          apply();
          await pc.setLocalDescription();
          sock.emit('rtc', { to: from, data: { d: pc.localDescription } });
        }
      } else if (data.c) await pc.addIceCandidate(data.c).catch(e => { if (!p.ignore) throw e; });
    } catch (e) { console.warn('rtc', e); }
  }
  function drop(id) { const p = peers.get(id); if (p) { p.pc.close(); p.audio.remove(); peers.delete(id); } }

  // نبعثو الصوت كان للي مسموح لهم
  function apply() {
    const track = stream && stream.getAudioTracks()[0];
    if (track) track.enabled = open && mic.allowed;
    for (const [id, p] of peers) {
      p.audio.muted = !mic.from.includes(id);
      const want = track && mic.to.includes(id) && open && mic.allowed ? track : null;
      if (p.sender) { if (p.sender.track !== want) p.sender.replaceTrack(want).catch(() => {}); }
      else if (want) p.sender = p.pc.addTrack(want, stream);
    }
  }
  return {
    init(s) { sock = s; s.on('rtc', signal); s.on('peer-reset', drop); },
    update(state) {
      me = state.me; mic = state.mic;
      const ids = state.players.filter(p => !p.bot && p.online && p.id !== me).map(p => p.id);
      for (const id of peers.keys()) if (!ids.includes(id)) drop(id);
      for (const id of ids) if (mic.to.includes(id) && open && stream) peer(id);
      apply();
    },
    async toggle() {
      if (!stream) {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('الميكرو يلزمو رابط https');
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      }
      open = !open; return open;
    },
    get open() { return open; },
    reset() { for (const id of [...peers.keys()]) drop(id); }
  };
})();

// موسيقى مخيفة مولّدة، وعوا الذيب
const Ambient = (() => {
  let ctx, master, on = true;
  function start() {
    if (ctx) return ctx.resume();
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = on ? .5 : 0; master.connect(ctx.destination);
    for (const [f, v] of [[55, .12], [55.6, .1], [82.4, .05], [116.5, .025]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f; g.gain.value = v;
      l.frequency.value = .05 + Math.random() * .1; lg.gain.value = v * .7;
      l.connect(lg).connect(g.gain); o.connect(g).connect(master); o.start(); l.start();
    }
  }
  function tone(type, pts, vol, dur) {
    if (!ctx || !on) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = type; f.type = 'lowpass'; f.frequency.value = 1100;
    pts.forEach(([at, hz], i) => i ? o.frequency.linearRampToValueAtTime(hz, t + at) : o.frequency.setValueAtTime(hz, t));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .25); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + dur);
  }
  // ضجيج مفلتر: رعد، مخالب، طلقة
  function noise(vol, dur, from, to, type = 'lowpass', at = 0) {
    if (!ctx || !on) return;
    const t = ctx.currentTime + at, n = Math.ceil(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; f.type = type; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f).connect(g).connect(master); s.start(t);
  }
  function hit(hz, vol, dur, at = 0, type = 'sine') {
    if (!ctx || !on) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * .6, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur);
  }
  const heart = () => { for (const a of [0, .9, 1.8]) { hit(70, .9, .18, a); hit(55, .7, .22, a + .22); } };
  const SFX = {
    heart,
    thunder: () => { noise(.9, 2.6, 900, 60); hit(45, .6, 1.8, .1); },
    wolf: () => { for (const a of [0, .16, .32]) noise(.55, .2, 6000, 700, 'bandpass', a); noise(.5, 1, 300, 80, 'lowpass', .5); hit(90, .7, .8, .5, 'sawtooth'); },
    poison: () => { for (let i = 0; i < 12; i++) hit(180 + Math.random() * 420, .18, .12, i * .13); hit(110, .3, 1.6, .2, 'triangle'); },
    shot: () => { noise(1, .5, 8000, 100); hit(120, 1, .5); },
    drum: () => { for (let i = 0; i < 22; i++) hit(95, .2 + i * .025, .1, i * (.16 - i * .004)); },
    love: () => [392, 370, 311, 262].forEach((f, i) => hit(f, .22, 1, i * .35, 'triangle')),
    saved: () => [523, 659, 784, 1047].forEach((f, i) => hit(f, .18, 1.4, i * .14)),
    win: () => [262, 330, 392, 523, 659].forEach((f, i) => hit(f, .25, 1.6, i * .18, 'triangle')),
    reveal: () => { noise(.3, .5, 200, 5000, 'bandpass'); hit(65, .9, 1.2, .35); },
    vote: () => hit(98, .6, 2, 0, 'sawtooth'),
    rust: () => { noise(.4, .7, 3000, 900, 'bandpass'); hit(80, .5, 1); },
    bear: () => { noise(.7, 1.4, 260, 90); hit(75, .7, 1.3, 0, 'sawtooth'); },
    raven: () => { for (const a of [0, .45]) hit(720, .25, .3, a, 'sawtooth'); },
    dawn: () => [330, 392, 494].forEach((f, i) => hit(f, .16, 1.5, i * .25))
  };
  SFX.white = SFX.wolf;
  return {
    start,
    play: k => SFX[k]?.(),
    heart,
    howl: () => tone('sawtooth', [[0, 260], [.7, 560], [1.8, 520], [2.8, 250]], .16, 3),
    bell: () => tone('triangle', [[0, 196], [2, 192]], .35, 2.2),
    toggle() { on = !on; if (master) master.gain.value = on ? .5 : 0; return on; },
    get on() { return on; }
  };
})();
