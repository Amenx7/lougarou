const $ = id => document.getElementById(id);
const sock = io();
Voice.init(sock);
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let S = null, skew = 0, sel = [], actKey = '', lastNarr = 0, lastPhase = '', session = null;
try { session = JSON.parse(store.get('lg') || 'null'); } catch {}

// رموز أصليّة لكل دور
const P = {
  wolf: '<path d="M10 8l16 14h12L54 8l-3 25-8 14-11 11-11-11-8-14z" fill="C"/><path d="M19 30l10 5-9 2zM45 30l-10 5 9 2z" fill="#ffd76a"/><path d="M27 47h10l-5 6z" fill="#120808"/>',
  seer: '<circle cx="32" cy="28" r="21" fill="C" opacity=".35"/><path d="M8 28q24-22 48 0q-24 22-48 0z" fill="none" stroke="C" stroke-width="3"/><circle cx="32" cy="28" r="8" fill="C"/><circle cx="35" cy="25" r="2.5" fill="#fff"/><path d="M18 57l6-8h16l6 8z" fill="#e0b15a"/>',
  witch: '<path d="M25 6h14v5h-3v12l15 26q4 9-6 9H19q-10 0-6-9l15-26V11h-3z" fill="none" stroke="#e8e0d0" stroke-width="3"/><path d="M20 40h24l6 11q2 4-3 4H17q-5 0-3-4z" fill="C"/><circle cx="29" cy="34" r="2.5" fill="C"/><circle cx="35" cy="28" r="2" fill="C"/>',
  hunter: '<circle cx="32" cy="32" r="20" fill="none" stroke="C" stroke-width="4"/><circle cx="32" cy="32" r="8" fill="none" stroke="C" stroke-width="2"/><path d="M32 4v18M32 42v18M4 32h18M42 32h18" stroke="C" stroke-width="4"/><circle cx="32" cy="32" r="3" fill="#ff5050"/>',
  cupid: '<path d="M32 54C6 36 10 14 24 14q6 0 8 7q2-7 8-7c14 0 18 22-8 40z" fill="C"/><path d="M8 52L54 12M54 12l-12 1M54 12l-2 11M8 52l2-9M8 52l9-1" stroke="#ffe3a8" stroke-width="3" fill="none"/>',
  guard: '<path d="M32 5l23 8v17q-3 19-23 29Q12 49 9 30V13z" fill="C"/><path d="M32 15v34M20 27h24" stroke="#fff" stroke-width="4"/>',
  elder: '<circle cx="32" cy="22" r="13" fill="C"/><path d="M19 24q-2 26 13 35q15-9 13-35q-13 12-26 0z" fill="#e8e0d0"/><path d="M19 17q13-18 26 0z" fill="#b3202e"/>',
  idiot: '<path d="M12 40Q6 14 22 24Q26 4 32 4t10 20q16-10 10 16z" fill="C"/><circle cx="12" cy="42" r="4" fill="#ff6b6b"/><circle cx="32" cy="6" r="4" fill="#ff6b6b"/><circle cx="52" cy="42" r="4" fill="#ff6b6b"/><path d="M18 46q14 18 28 0z" fill="#e8e0d0"/>',
  white: '<path d="M10 8l16 14h12L54 8l-3 25-8 14-11 11-11-11-8-14z" fill="C"/><path d="M19 30l10 5-9 2zM45 30l-10 5 9 2z" fill="#d0303c"/>',
  infect: '<path d="M10 6l16 14h12L54 6l-4 26H14z" fill="C"/><path d="M14 36l6 16 6-10 6 16 6-16 6 10 6-16z" fill="#e8e0d0"/>',
  bigwolf: '<path d="M4 4l18 14h20L60 4l-3 32-12 18-13 8-13-8L7 36z" fill="C"/><path d="M17 28l12 6-11 2zM47 28l-12 6 11 2z" fill="#ffd76a"/><path d="M22 46l5 8 5-7 5 7 5-8z" fill="#fff"/>',
  girl: '<circle cx="32" cy="24" r="14" fill="#e8e0d0"/><path d="M14 30q0-26 18-26t18 26l-8-12q-10 8-20 0z" fill="C"/><path d="M14 60q4-22 18-22t18 22z" fill="C"/><circle cx="27" cy="27" r="2" fill="#222"/><circle cx="37" cy="27" r="2" fill="#222"/>',
  thief: '<path d="M10 26q22-18 44 0l-4 12q-10 4-18-5q-8 9-18 5z" fill="C"/><circle cx="22" cy="30" r="3" fill="#fff"/><circle cx="42" cy="30" r="3" fill="#fff"/><path d="M24 46h16l6 14H18z" fill="#e0b15a"/>',
  wildchild: '<path d="M32 4L12 34h10L10 52h44L42 34h10z" fill="C"/><path d="M28 52h8v10h-8z" fill="#8d6e63"/><circle cx="27" cy="40" r="3" fill="#ffd76a"/><circle cx="37" cy="40" r="3" fill="#ffd76a"/>',
  wolfdog: '<path d="M32 16H22L10 8l3 25 8 14 11 11z" fill="#8d9aa5"/><path d="M32 16h10l12-8-3 25-8 14-11 11z" fill="C"/><circle cx="24" cy="32" r="3" fill="#fff"/><circle cx="40" cy="32" r="3" fill="#ffd76a"/>',
  raven: '<path d="M6 36q8-4 16-16q10-12 22-4l16 4-14 6q2 20-18 24l-6 10-2-10q-10-2-14-14z" fill="C"/><circle cx="40" cy="20" r="3" fill="#ff5050"/>',
  fox: '<path d="M8 8l18 12h12L56 8l-2 24-22 28L10 32z" fill="C"/><path d="M10 32l22 8 22-8-22 28z" fill="#fff"/><circle cx="23" cy="29" r="3" fill="#111"/><circle cx="41" cy="29" r="3" fill="#111"/><circle cx="32" cy="56" r="4" fill="#111"/>',
  bear: '<circle cx="14" cy="16" r="9" fill="C"/><circle cx="50" cy="16" r="9" fill="C"/><circle cx="32" cy="34" r="24" fill="C"/><ellipse cx="32" cy="42" rx="11" ry="9" fill="#d7b899"/><circle cx="23" cy="28" r="3" fill="#111"/><circle cx="41" cy="28" r="3" fill="#111"/><circle cx="32" cy="39" r="4" fill="#111"/>',
  knight: '<path d="M32 2l7 10v32H25V12z" fill="C"/><path d="M14 44h36v7H14z" fill="#a0522d"/><path d="M28 51h8v11h-8z" fill="#6d4c41"/><circle cx="30" cy="22" r="3" fill="#a0522d"/><circle cx="35" cy="34" r="2.5" fill="#a0522d"/>',
  scapegoat: '<path d="M22 18Q4 2 8 30M42 18Q60 2 56 30" stroke="#8d6e63" stroke-width="6" fill="none"/><path d="M18 18h28l-6 32-8 8-8-8z" fill="C"/><circle cx="26" cy="30" r="3" fill="#111"/><circle cx="38" cy="30" r="3" fill="#111"/><path d="M28 56l4 8 4-8z" fill="#e8e0d0"/>',
  angel: '<ellipse cx="32" cy="8" rx="13" ry="4" fill="none" stroke="#ffd76a" stroke-width="3"/><path d="M30 30Q14 8 4 24q6 2 4 10q8-2 8 8q8-2 14 2zM34 30q16-22 26-6q-6 2-4 10q-8-2-8 8q-8-2-14 2z" fill="C"/><circle cx="32" cy="22" r="8" fill="#e8e0d0"/><path d="M32 32l12 28H20z" fill="C"/>',
  piper: '<path d="M10 50L46 14" stroke="C" stroke-width="10" stroke-linecap="round"/><circle cx="22" cy="38" r="2.5" fill="#111"/><circle cx="30" cy="30" r="2.5" fill="#111"/><circle cx="38" cy="22" r="2.5" fill="#111"/><path d="M48 46V30l12-3v16" stroke="#e0b15a" stroke-width="3" fill="none"/><circle cx="44" cy="46" r="4" fill="#e0b15a"/><circle cx="56" cy="43" r="4" fill="#e0b15a"/>',
  sister: '<circle cx="21" cy="22" r="11" fill="C"/><circle cx="43" cy="22" r="11" fill="C"/><path d="M5 58q2-24 16-24t12 24zM31 58q-2-24 12-24t16 24z" fill="C"/><path d="M27 40h10" stroke="#e0b15a" stroke-width="4"/>',
  villager: '<path d="M8 30L32 8l24 22v28H8z" fill="C"/><path d="M25 58V44a7 7 0 0 1 14 0v14z" fill="#1a1526"/><circle cx="32" cy="27" r="5" fill="#ffd76a"/>'
};
const icon = r => `<svg viewBox="0 0 64 64" aria-hidden="true">${P[r].replaceAll('"C"', `"${ROLES[r].c}"`)}</svg>`;
const MIC = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';

function toast(m) { $('toast').textContent = m; $('toast').classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('show'), 3200); }
function send(type, extra = {}) {
  const name = $('name').value.trim();
  if (!name) return toast('اكتب اسمك');
  store.set('lgName', name); Ambient.start(); sock.emit(type, { name, ...extra });
}
$('name').value = store.get('lgName') || '';
$('code').value = (new URLSearchParams(location.search).get('r') || '').slice(0, 4);
$('create').onclick = () => send('create', { pass: $('pass').value.trim() });
$('join').onclick = () => send('join', { code: $('code').value });

sock.on('connect', () => { if (session) sock.emit('join', session); });
sock.on('joined', d => { session = d; store.set('lg', JSON.stringify(d)); history.replaceState(null, '', '?r=' + d.code); });
sock.on('oops', m => { toast(m); if (!S) { session = null; store.set('lg', 'null'); } });
sock.on('kicked', () => { store.set('lg', 'null'); location.href = location.pathname; });
sock.on('disconnect', () => { toast('تقطع الاتصال... نعاودو'); Voice.reset(); });

/* الراوي */
const stories = [];
function addStory(n) { stories.push(n.beats.map(b => b.t)); if (stories.length > 12) stories.shift(); }
function speak(n) {
  $('narrText').animate?.([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 500);
  $('narrText').textContent = n.text;
}

/* الرسم */
const PHASE = { lobby: 'قاعة الانتظار', reveal: 'توزيع الكوارط', night: 'الليل', dawn: 'الفجر', day: 'النقاش', vote: 'التصويت', result: 'الحكم', hunter: 'طلقة الصيّاد', end: 'وفى الطرح' };
const ASK = { guard: 'اختار شكون تحمي', seer: 'اختار كارطة تشوفها', wolves: 'اختارو الفريسة', thief: 'اختار كارطة', wildchild: 'اختار القدوة متاعك', wolfdog: 'شكون جماعتك؟', fox: 'وين تشمّ؟', girl: 'تطلّ ولا ترقد؟', infect: 'تعديه ولا تاكلوه؟', white: 'تاكل ذيب من أصحابك؟', bigwolf: 'الضحيّة الثانية', piper: 'اختار شكون تسحر', raven: 'علّم على مشبوه', elect: 'صوّت للعمدة', successor: 'وصّي على العمدة الجديد', vote: 'صوّت على المشبوه', hunter: 'اختار شكون تهزّ معاك', cupid: 'اختار زوز عشّاق', witch: 'دبابزك يا سحّارة' };
const who = id => S.players.find(p => p.id === id);

sock.on('state', s => {
  const first = !S;
  S = s; skew = s.now - Date.now();
  $('home').hidden = true; $('game').hidden = false;
  const key = s.phase + s.step + s.night + (s.action?.type || '');
  if (key !== actKey) { sel = []; actKey = key; }
  render(); Voice.update(s); drawMic();
  if (s.narr && s.narr.id !== lastNarr) {
    lastNarr = s.narr.id;
    if (s.narr.beats) { addStory(s.narr); if (s.narrator === s.me) speak(s.narr); else Cinema.play(s.narr, speak, id => sock.emit('seen', id)); } else { Cinema.stop(); speak(s.narr); }
    if (s.narr.key === 'wolves' || s.narr.key === 'night') Ambient.howl();
    if (s.narr.key === 'vote') Ambient.bell();
  }
  if (s.phase === 'reveal' && lastPhase !== 'reveal' && !first && s.my.role) showCard(false);
  if (s.phase !== lastPhase && lastPhase === 'reveal') $('modal').hidden = true;
  if (s.action && navigator.vibrate) navigator.vibrate(80);
  if (s.narrator && s.action) Cinema.stop();
  if (s.phase !== lastPhase && !first) banner(s.phase);
  lastPhase = s.phase;
});

function render() {
  const s = S, A = s.action, isHost = s.host === s.me;
  document.body.dataset.scene = s.phase === 'night' || s.phase === 'reveal' ? 'night' : s.phase === 'day' || s.phase === 'vote' ? 'day' : 'dusk';
  $('roomCode').textContent = s.code + ' ⧉';
  $('passInfo').hidden = !s.locked; $('passInfo').textContent = s.pass ? '🔒 المود باس: ' + s.pass : '🔒 غرفة بمود باس';
  $('phaseName').textContent = PHASE[s.phase] + (s.phase === 'night' ? ' ' + s.night : '');
  const count = {};
  for (const t of Object.values(s.wolfVotes || s.votes || {})) count[t] = (count[t] || 0) + 1;

  const grid = $('players');
  const total = s.phase === 'lobby' ? Math.max(5, s.players.length) : s.players.length;
  $('table').dataset.size = total > 12 ? 's' : total > 8 ? 'm' : 'l';
  // أنا ديما لوطا في وسط الطاولة
  const mine = Math.max(0, s.players.findIndex(p => p.id === s.me));
  const place = (el, i) => {
    const t = Math.PI / 2 + ((i - mine) * 2 * Math.PI) / total;
    el.style.setProperty('--x', Math.cos(t).toFixed(4)); el.style.setProperty('--y', Math.sin(t).toFixed(4));
  };
  const nodes = s.players.map((p, i) => {
    const can = A && A.type !== 'witch' && !A.choices && A.targets.includes(p.id);
    const kickable = s.phase === 'lobby' && isHost && p.id !== s.me;
    // اللي خرج يبان في القائمة
    const el = document.createElement(can || kickable ? 'button' : 'div');
    el.className = 'pl' + (p.alive || p.id === s.narrator ? '' : ' dead') + (p.id === s.me ? ' me' : '') + (can ? ' target' : '') + (sel.includes(p.id) ? ' sel' : '');
    el.dataset.id = p.id;
    place(el, i);
    el.style.setProperty('--hue', [...p.name].reduce((h, ch) => (h * 31 + ch.codePointAt(0)) % 360, 7));
    if (wasAlive[p.id] && !p.alive && p.id !== s.narrator) diedAt[p.id] = Date.now();
    wasAlive[p.id] = p.alive;
    if (Date.now() - (diedAt[p.id] || 0) < 1400) el.classList.add('died');
    const role = p.id === s.narrator ? null : p.role || s.my.seen?.[p.id] || (p.wolf ? 'wolf' : null);
    const av = document.createElement('div'); av.className = 'av';
    if (role) av.innerHTML = icon(role); else av.textContent = [...p.name][0];
    const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = p.name;
    const sm = document.createElement('small');
    sm.textContent = [p.id === s.narrator && '🎙 الراوي',role && ROLES[role].n, p.wolf && role !== 'wolf' && '🐺', p.id === s.captain && '🎖 العمدة', p.id === s.my.lover && '♥ حبيبك', p.gone ? 'خرج' : !p.online && 'مقطوع', p.bot && !role && 'بوت', p.id === s.host && s.phase === 'lobby' && 'مولى الغرفة', kickable && '✕ نحّي'].filter(Boolean).join(' · ');
    el.append(av, nm, sm);
    if (count[p.id]) el.insertAdjacentHTML('beforeend', `<span class="badge">${count[p.id]}</span>`);
    if (can) el.onclick = () => choose(p.id);
    else if (kickable) el.onclick = () => askKick(p);
    return el;
  });
  for (let i = s.players.length; i < total; i++) {
    const el = document.createElement('div'); el.className = 'pl empty'; place(el, i);
    el.innerHTML = '<div class="av">+</div><div class="nm">كرسي فارغ</div>';
    nodes.push(el);
  }
  grid.replaceChildren(...nodes);
  const living = s.players.filter(p => p.alive && p.id !== s.narrator).length;
  $('cTitle').textContent = s.phase === 'lobby' ? `${s.players.length} / 18` : PHASE[s.phase];
  $('cSub').textContent = s.phase === 'lobby' ? (s.players.length < 5 ? `مازال ${5 - s.players.length} باش تبداو` : 'جاهزين!') : `${living} أحياء`;
  requestAnimationFrame(drawVotes);


  $('lobby').hidden = s.phase !== 'lobby';
  if (s.phase === 'lobby') {
    $('hostBtns').hidden = !isHost;
    const used = Object.values(s.roles).reduce((a, b) => a + b, 0);
    $('roleCfg').innerHTML = Object.keys(ROLES).map(r => {
      const n = r === 'villager' ? Math.max(0, s.players.length - (s.narrator ? 1 : 0) - used) : s.roles[r] || 0;
      return `<div class="cfg${n ? ' on' : ''}">${icon(r)}<span>${ROLES[r].n}</span><div class="step">${isHost && r !== 'villager' ? `<button data-r="${r}" data-d="-1" aria-label="نقّص">−</button><b>${n}</b><button data-r="${r}" data-d="1" aria-label="زيد">+</button>` : `<b>× ${n}</b>`}</div></div>`;
    }).join('');
    $('roleCfg').insertAdjacentHTML('beforeend', `<div class="cfg wide"><span>🎖 العمدة (بالانتخاب)</span><button id="capBtn" ${isHost ? '' : 'disabled'} aria-pressed="${!!s.useCaptain}">${s.useCaptain ? '✓' : '✕'}</button></div>`);
    $('capBtn').onclick = () => sock.emit('captain');
    $('roleCfg').querySelectorAll('button[data-r]').forEach(b => b.onclick = () => sock.emit('setRole', { role: b.dataset.r, d: +b.dataset.d }));
  }
  $('cardBtn').hidden = !s.my.role || s.phase === 'lobby';
  const boss = s.narrator === s.me, teller = s.narrator && who(s.narrator);
  $('narrName').textContent = teller ? 'الراوي: ' + teller.name : 'عمّ الراوي';
  $('narrInfo').textContent = teller ? `🎙 ${teller.name} هو الراوي، وهو اللي يسيّر الطرح.` : '✍️ الراوي مكتوب: الحكاية تطلع على الشاشة واللعبة تمشي وحدها.';
  $('beNarr').hidden = !!s.narrator && !boss;
  $('beNarr').textContent = boss ? 'ما عادش نحبّ نكون الراوي' : '🎙 نحبّ نكون الراوي';
  renderBoss();
  renderAction();
}

const wasAlive = {}, diedAt = {};
// خطوط التصويت من المصوّت للمتّهم
function drawVotes() {
  if (!S) return;
  const svg = $('votes'), box = svg.getBoundingClientRect(), NS = 'http://www.w3.org/2000/svg';
  const at = id => {
    const av = document.querySelector(`.pl[data-id="${id}"] .av`);
    if (!av) return null;
    const r = av.getBoundingClientRect();
    return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top];
  };
  const votes = S.wolfVotes || (S.phase === 'vote' || S.phase === 'result' ? S.votes : null) || {};
  svg.replaceChildren(...Object.entries(votes).map(([from, to]) => {
    const a = at(from), b = at(to);
    if (!a || !b) return null;
    const l = document.createElementNS(NS, 'line');
    const end = .8; // ما نغطّيوش الوجه
    l.setAttribute('x1', a[0]); l.setAttribute('y1', a[1]);
    l.setAttribute('x2', a[0] + (b[0] - a[0]) * end); l.setAttribute('y2', a[1] + (b[1] - a[1]) * end);
    return l;
  }).filter(Boolean));
}
addEventListener('resize', drawVotes);
const BANNER = { night: ['الليل طاح', 'غمّضو عينيكم'], day: ['صبّح الصباح', 'وقت النقاش'], vote: ['وقت الحساب', 'صوّتو'], dawn: ['الفجر', 'شكون ما فاقش؟'], reveal: ['الكوارط', 'شوف دورك وحدك'] };
function banner(phase) {
  const t = BANNER[phase], b = $('banner');
  if (!t) return;
  b.querySelector('b').textContent = t[0]; b.querySelector('span').textContent = t[1];
  b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
}
for (let i = 0; i < 22; i++) {
  const e = document.createElement('i');
  e.style.cssText = `left:${Math.random() * 100}%;animation-duration:${7 + Math.random() * 9}s;animation-delay:${-Math.random() * 12}s`;
  $('embers').append(e);
}

function renderAction() {
  const s = S, A = s.action, box = $('action');
  if (s.narrator === s.me && s.phase !== 'end') { box.hidden = true; return; }
  let h = '';
  if (s.phase === 'end') {
    const t = { white: 'الذيب الأبيض ربح', piper: 'الزمّار ربح', angel: 'الملاك ربح', village: 'الحومة ربحت', wolf: 'الذياب ربحو', lovers: 'العشّاق ربحو', none: 'ما ربح حد' }[s.winner];
    h = `<h3>${t}</h3>` + (s.host === s.me ? '<div class="row"><button class="btn main" data-a="again">طرح آخر</button></div>' : '<p class="hint">استنّى مولى الغرفة</p>');
  } else if (A?.type === 'witch') {
    h = `<h3>${ASK.witch}</h3>`;
    if (A.victim) h += `<p class="hint">الذياب ضربو: <b id="victim"></b></p>`;
    if (s.my.heal && A.victim) h += `<div class="row"><button class="btn" data-a="heal">${sel.includes('heal') ? '✓ باش تنقذو' : 'أنقذو بالدوا'}</button></div>`;
    if (s.my.poison) h += `<p class="hint">السمّ (اختياري):</p><div id="poisonList" style="display:flex;flex-wrap:wrap;gap:6px"></div>`;
    h += '<div class="row" style="margin-top:12px"><button class="btn main" data-a="ok">أكّد</button></div>';
  } else if (A?.choices) {
    h = `<h3>${ASK[A.type]}</h3>${A.victim ? `<p class="hint">الضحيّة: <b id="victim"></b></p>` : ''}<div class="row" style="flex-wrap:wrap">${A.choices.map(o => `<button class="btn" data-a="pick" data-v="${o.id}">${o.label}</button>`).join('')}</div>`;
  } else if (A) {
    const need = A.n;
    h = `<h3>${ASK[A.type]}</h3><p class="hint">اضغط على ${need === 2 ? 'زوز لاعبين' : 'لاعب'} الفوق${A.type === 'wolves' ? '، وتنجّمو تحكيو بالميكرو' : ''}</p><div class="row">${A.skip ? '<button class="btn" data-a="pass">ما نعمل شي</button>' : ''}<button class="btn main" data-a="ok" ${sel.length < need ? 'disabled' : ''}>أكّد</button></div>`;
  } else if (!s.my.alive && s.phase !== 'lobby' && s.narrator !== s.me) h = '<p class="hint">مُتّ... تفرّج في صمت. الموتى ما يحكيوش.</p>';
  else if (s.phase === 'night') h = `<p class="hint">${s.step === 'wolves' && s.my.wolf ? 'استنّى بقيّة الذياب...' : 'غمّض عينيك واستنّى...'}</p>`;
  else if (s.phase === 'day') h = '<p class="hint">ناقشو واتّهمو ودافعو على رواحكم.</p>' + (s.host === s.me ? '<div class="row"><button class="btn" data-a="skip">عدّيو للتصويت</button></div>' : '');
  if (s.phase !== 'lobby') h += (s.my.notes || []).map(() => '<p class="hint note"></p>').join('');
  box.hidden = !h; box.innerHTML = h;
  box.querySelectorAll('.note').forEach((el, i) => el.textContent = '🔒 ' + s.my.notes[i]);
  if (A?.choices && A.victim && $('victim')) $('victim').textContent = who(A.victim).name;
  if (A?.type === 'witch') {
    if ($('victim')) $('victim').textContent = who(A.victim).name;
    $('poisonList') && A.targets.forEach(id => {
      const b = document.createElement('button'); b.className = 'btn' + (sel.includes(id) ? ' main' : ''); b.textContent = who(id).name;
      b.onclick = () => { const had = sel.includes(id); sel = sel.filter(x => x === 'heal'); if (!had) sel.push(id); renderAction(); };
      $('poisonList').append(b);
    });
  }
  box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
    const a = b.dataset.a;
    if (a === 'again') sock.emit('again');
    else if (a === 'skip') sock.emit('skipDay');
    else if (a === 'pick') sock.emit('act', { target: b.dataset.v });
    else if (a === 'pass') sock.emit('act', { target: 'skip' });
    else if (a === 'heal') { sel = sel.includes('heal') ? sel.filter(x => x !== 'heal') : [...sel, 'heal']; renderAction(); }
    else if (A.type === 'witch') sock.emit('act', { heal: sel.includes('heal'), poison: sel.find(x => x !== 'heal') || null });
    else sock.emit('act', A.n > 1 ? { targets: sel } : { target: sel[0] });
  });
}
/* لوحة الراوي */
function renderBoss() {
  const s = S, on = s.narrator === s.me && s.phase !== 'lobby';
  $('boss').hidden = !on;
  if (!on) return;
  $('next').hidden = s.phase === 'end';
  $('next').textContent = {
    reveal: '🌙 طيّح الليل', night: s.left ? 'الدور الموالي ▶' : s.step === 'sleep' ? 'ابدا الأدوار ▶' : '🌅 طلّع الصباح',
    dawn: 'عدّي للنهار ▶', day: '🗳 ابدا التصويت', vote: 'سكّر التصويت ▶', result: '🌙 عدّي', hunter: 'عدّي ▶'
  }[s.phase] || 'التالي ▶';
  $('bossWait').textContent = (s.waiting || []).map(w => `${w.done ? '✅' : '⏳'} ${w.name}`).join('  ') || (s.phase === 'night' && s.step !== 'sleep' ? 'الدور هذا ما فيه حدّ (استنّى شويّة باش ما يشيقوش)' : '');
  $('bossScript').replaceChildren(...(s.script || []).map(b => {
    const row = document.createElement('div'); row.className = 'line';
    const p = document.createElement('p'); p.textContent = b.t;
    const btn = document.createElement('button'); btn.className = 'btn'; btn.textContent = 'ابعثها';
    btn.onclick = () => { sock.emit('say', { text: b.t, fx: b.fx, pid: b.pid }); btn.textContent = '✓ تبعثت'; };
    row.append(p, btn); return row;
  }));
  $('bossLog').replaceChildren(...[...(s.log || [])].reverse().map(t => { const p = document.createElement('p'); p.textContent = t; return p; }));
}
function choose(id) {
  if (S.action.n > 1) sel = sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id].slice(-S.action.n);
  else sel = [id];
  render();
}

/* الكارطة */
function openModal(html) { $('modalBody').innerHTML = html + '<div class="row" style="margin-top:16px"><button class="btn" id="close">سكّر</button></div>'; $('modal').hidden = false; $('close').onclick = () => $('modal').hidden = true; }
function showCard(flipped) {
  const k = S.my.role, r = ROLES[k];
  openModal(`<button class="card${flipped ? ' flip' : ''}" id="card" style="--rc:${r.c}"><div class="inner">
    <div class="face back">${icon('wolf')}<b>اضغط باش تقلبها</b></div>
    <div class="face front">${icon(k)}<h2>${r.n}</h2><em>${r.s}</em></div></div></button>
    <p class="about" id="about" ${flipped ? '' : 'hidden'}>${r.d}</p>`);
  $('card').onclick = () => { $('card').classList.toggle('flip'); $('about').hidden = false; };
}
function showGuide() {
  openModal(`<div class="panel guide"><h3>كيفاش نلعبو</h3><p>في الليل الأدوار الخاصّة تفيق بالدور. في النهار الحومة تناقش وتصوّت باش تخرّج واحد. الحومة تربح كي يموتو الذياب الكل، والذياب يربحو كي يولّيو قد الباقين.</p>
    ${Object.keys(ROLES).map(k => `<div class="g">${icon(k)}<div><b>${ROLES[k].n}</b><p>${ROLES[k].d}</p></div></div>`).join('')}</div>`);
}
$('guide').onclick = $('guide2').onclick = showGuide;
$('cardBtn').onclick = () => showCard(true);

/* الأزرار */
$('beNarr').onclick = () => sock.emit('narrator');
$('next').onclick = () => sock.emit('advance', S.seq);
$('sayBtn').onclick = () => {
  const text = $('sayText').value.trim();
  if (!text) return toast('اكتب الكلام');
  sock.emit('say', { text, fx: $('sayFx').value }); $('sayText').value = '';
};
$('addBot').onclick = () => sock.emit('bot');
$('start').onclick = () => sock.emit('start');
function drawMic() {
  const b = $('micBtn'), locked = S && !S.mic.allowed, on = Voice.open && !locked;
  b.className = 'fab' + (on ? ' on' : '') + (locked ? ' locked' : '');
  b.innerHTML = MIC + (on ? '' : '<path d="M4 4l16 16"/>') + '</svg>';
  b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', locked ? 'الميكرو مسكّر' : on ? 'سكّر الميكرو' : 'حلّ الميكرو');
}
$('micBtn').onclick = async () => {
  if (S && !S.mic.allowed) return toast(S.my.alive ? 'الليل... ممنوع الحديث' : 'الموتى ما يحكيوش');
  try { await Voice.toggle(); Voice.update(S); drawMic(); }
  catch (e) { toast(e.message.includes('https') ? e.message : 'اسمح للمتصفّح باستعمال الميكرو'); }
};
const SPK = '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/>';
const soundIcon = () => $('soundBtn').innerHTML = SPK + (Ambient.on ? '<path d="M17 8a6 6 0 0 1 0 8M19.5 5.5a10 10 0 0 1 0 13"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>') + '</svg>';
$('soundBtn').onclick = () => { Ambient.start(); Ambient.toggle(); soundIcon(); };
soundIcon();
document.addEventListener('pointerdown', () => Ambient.start(), { once: true });
/* الكود، الرابط، الخروج */
function copy(text, ok) {
  const fail = () => toast(text);
  navigator.clipboard ? navigator.clipboard.writeText(text).then(() => toast(ok), fail) : fail();
}
function share() {
  const url = location.origin + '/?r=' + S.code;
  if (navigator.share) navigator.share({ title: 'لوغارو', url }).catch(() => {});
  else copy(url, 'تنسخ الرابط');
}
$('roomCode').onclick = $('copyCode').onclick = () => copy(S.code, 'تنسخ الكود: ' + S.code);
$('shareLink').onclick = share;
function confirmBox(text, yes) {
  openModal('<div class="panel"><h3 id="qText"></h3><div class="row" style="margin-top:14px"><button class="btn main" id="yes">إيه</button></div></div>');
  $('qText').textContent = text;
  $('yes').onclick = () => { $('modal').hidden = true; yes(); };
}
const askKick = p => confirmBox(`تنحّي ${p.name} من الغرفة؟`, () => sock.emit('kick', p.id));
function leave() {
  confirmBox('تحبّ تخرج من الغرفة؟', () => {
    sock.emit('leave');
    store.set('lg', 'null');
    setTimeout(() => location.href = location.pathname, 400);
  });
}
function showMenu() {
  openModal(`<div class="panel menu"><h3>الغرفة <span dir="ltr">${S.code}</span></h3>
    <div class="row"><button class="btn" id="mCopy">📋 انسخ الكود</button><button class="btn" id="mShare">🔗 الرابط</button></div>
    <div id="mPlayers"></div>
    <div id="mStory"></div>
    <div class="row"><button class="btn main" id="mLeave">🚪 اخرج من الغرفة</button></div></div>`);
  $('mCopy').onclick = () => copy(S.code, 'تنسخ الكود: ' + S.code);
  $('mShare').onclick = share;
  $('mLeave').onclick = leave;
  if (S.host === S.me) for (const p of S.players.filter(p => p.id !== S.me && !p.gone)) {
    const row = document.createElement('div'); row.className = 'cfg';
    const n = document.createElement('span'); n.textContent = p.name;
    const x = document.createElement('button'); x.textContent = '✕'; x.setAttribute('aria-label', 'نحّي ' + p.name); x.onclick = () => askKick(p);
    row.append(n, x); $('mPlayers').append(row);
  }
  if (stories.length) {
    const h = document.createElement('h3'); h.textContent = '📜 الحكاية من الأوّل'; $('mStory').append(h);
    for (const lines of [...stories].reverse()) {
      const p = document.createElement('p'); p.className = 'story'; p.textContent = lines.join(' '); $('mStory').append(p);
    }
  }
}
$('menuBtn').onclick = showMenu;

/* قائمة الغرف */
async function loadRooms() {
  if ($('home').hidden || document.hidden) return;
  let list;
  try { list = await (await fetch('/rooms')).json(); } catch { return; }
  if (!list.length) return $('rooms').innerHTML = '<p class="hint">ما فمّا حتّى غرفة توّا. اعمل وحدة!</p>';
  $('rooms').replaceChildren(...list.map(r => {
    const b = document.createElement('button'); b.className = 'btn room';
    b.disabled = r.started || r.count >= 18;
    const t = document.createElement('span'); t.textContent = `${r.locked ? '🔒' : '🌍'} غرفة ${r.title}`;
    const n = document.createElement('small'); n.textContent = `${r.count} من 18 · ${r.started ? 'اللعبة بدات' : r.away ? 'مولاها غايب شويّة' : 'تستنّى'}`;
    b.append(t, n);
    b.onclick = () => {
      if (!$('name').value.trim()) { $('name').focus(); return toast('اكتب اسمك'); }
      r.locked ? askPass(r.code) : send('join', { code: r.code });
    };
    return b;
  }));
}
function askPass(code, wrong) {
  openModal(`<div class="panel"><h3>${wrong ? 'المود باس غالط، عاود' : 'الغرفة بمود باس'}</h3><input id="roomPass" maxlength="20" placeholder="المود باس" autocomplete="off"><div class="row" style="margin-top:12px"><button class="btn main" id="passGo">ادخل</button></div></div>`);
  $('roomPass').focus();
  $('passGo').onclick = () => { $('modal').hidden = true; send('join', { code, pass: $('roomPass').value.trim() }); };
  $('roomPass').onkeydown = e => { if (e.key === 'Enter') $('passGo').click(); };
}
sock.on('needpass', d => askPass(d.code, d.wrong));
loadRooms(); setInterval(loadRooms, 3000);
$('refresh').onclick = () => { loadRooms(); toast('تحدّثت القائمة'); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadRooms(); });
let clockKey = '', clockMax = 1;
setInterval(() => {
  if (!S) return;
  const left = S.endsAt ? Math.max(0, Math.ceil((S.endsAt - Date.now() - skew) / 1000)) : 0;
  $('timer').textContent = S.endsAt && S.phase !== 'lobby' ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '';
  const low = left > 0 && left <= 8 && ['vote', 'day', 'night'].includes(S.phase) && !!S.action;
  if (S.seq + S.phase !== clockKey) { clockKey = S.seq + S.phase; clockMax = left || 1; }
  $('clock').style.setProperty('--p', S.endsAt ? Math.min(100, (left / clockMax) * 100) : 0);
  $('clock').style.visibility = S.endsAt && S.phase !== 'lobby' ? 'visible' : 'hidden';
  $('timer').classList.toggle('low', left > 0 && left <= 10);
  $('vignette').classList.toggle('on', low);
  if (low && Date.now() - (window.lastBeat || 0) > 2600) { window.lastBeat = Date.now(); Ambient.heart(); }
  document.body.classList.toggle('ghost', !!S.my.role && !S.my.alive && S.phase !== 'end' && S.phase !== 'lobby');
}, 250);
