import roles from '../public/roles.js';
const { ROLES } = roles;
// منطق اللعبة (نفس server.js) يخدم داخل Durable Object

export function createGame(io) {
const SPEED = Number(1); // للتجارب برك
const T = { thief: 15, wildchild: 15, wolfdog: 12, fox: 15, girl: 8, infect: 10, white: 15, bigwolf: 15, piper: 18, raven: 12, elect: 25, successor: 12, reveal: 10, cupid: 22, guard: 15, seer: 15, wolves: 30, witch: 20, dawn: 4, day: 90, vote: 30, result: 3, hunter: 15 };
const rooms = new Map();
const rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const pick = a => a[rnd(a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function defaultRoles(n) {
  const r = { wolf: n >= 12 ? 3 : n >= 7 ? 2 : 1, seer: 1, witch: n >= 6 ? 1 : 0, hunter: n >= 7 ? 1 : 0,
    cupid: n >= 8 ? 1 : 0, guard: n >= 9 ? 1 : 0, elder: n >= 11 ? 1 : 0, idiot: n >= 13 ? 1 : 0 };
  return r;
}
const alive = g => g.players.filter(p => p.alive);
const byId = (g, id) => g.players.find(p => p.id === id);
const wolves = g => alive(g).filter(p => p.wolf);
const WOLFCARDS = ['wolf', 'white', 'infect', 'bigwolf'];
const note = (p, t) => { p.notes = [...(p.notes || []), t].slice(-4); };
// الجار الحيّ على اليمين (1) ولا اليسار (-1)
function neighbor(g, p, d) {
  const n = g.players.length, i = g.players.indexOf(p);
  for (let k = 1; k < n; k++) { const q = g.players[(i + d * k + n * k) % n]; if (q.alive) return q; }
  return p;
}

// شكون يسمع شكون
function canTalk(g, from, to) {
  if (from.id === to.id || from.bot || to.bot) return false;
  if (g.narrator && from.id === g.narrator) return true;
  if (g.narrator && to.id === g.narrator) return from.alive || g.phase === 'lobby' || g.phase === 'end';
  if (g.phase === 'lobby' || g.phase === 'end') return true;
  if (!from.alive) return false; // الميّت ما عادش يحكي
  if (g.phase === 'day' || g.phase === 'vote' || g.phase === 'dawn' || g.phase === 'result') return true;
  if (g.phase === 'night' && g.step === 'wolves') return from.wolf && to.wolf && to.alive;
  return false;
}

function view(g, me) {
  const end = g.phase === 'end';
  const act = g.pending && g.pending.actors.includes(me.id) ? g.pending : null;
  const boss = !!g.narrator && me.id === g.narrator;
  return {
    narrator: g.narrator || null, seq: g.seq || 0, left: g.left || 0,
    script: boss ? g.script || [] : null, log: boss ? g.log || [] : null,
    waiting: boss && g.pending ? g.pending.actors.map(i => ({ name: byId(g, i)?.name, done: g.pending.done.has(i) })) : null,
    code: g.code, locked: !!g.pass, pass: g.host === me.id ? g.pass : null, phase: g.phase, step: g.step, night: g.night, endsAt: g.endsAt, now: Date.now(),
    host: g.host, me: me.id, roles: g.roles, winner: g.winner, narr: g.narr,
    captain: g.captain, useCaptain: g.useCaptain,
    my: { role: me.role, wolf: me.wolf, notes: me.notes || [], alive: me.alive, lover: me.lover, noVote: me.noVote,
      seen: me.seen, heal: me.heal, poison: me.poison },
    players: g.players.map(p => { const secret = !!g.hidden?.includes(p.id) && !boss && me.id !== p.id; return {
      gone: !!p.gone,
      id: p.id, name: p.name, alive: p.alive || secret, bot: p.bot, online: p.bot || !!p.sid, revealedIdiot: p.noVote,
      role: boss ? p.role : secret ? null : end || !p.alive || p.noVote || p.id === me.id || (me.role === 'sister' && p.role === 'sister') ? p.role : null,
      wolf: (end || me.wolf) && !!p.wolf
    }; }),
    action: act && !act.done.has(me.id) ? { type: act.type, targets: act.targets(me), n: Math.min(act.n || 1, act.targets(me).length), skip: !!act.skip,
      choices: act.choices && act.choices(me), victim: act.victim && act.victim(me) } : null,
    wolfVotes: me.wolf && me.alive && g.step === 'wolves' ? g.wolfVotes : null,
    votes: g.phase === 'vote' || g.phase === 'result' ? g.votes : null,
    mic: { to: g.players.filter(p => canTalk(g, me, p)).map(p => p.id),
           from: g.players.filter(p => canTalk(g, p, me)).map(p => p.id),
           allowed: boss || g.phase === 'lobby' || g.phase === 'end' || (me.alive && g.players.some(p => p !== me && (canTalk(g, me, p) || (p.bot && ['day','vote','dawn','result'].includes(g.phase))))) }
  };
}
function report(g) {
  const host = g.players.find(p => p.id === g.host);
  io.report?.({ code: g.code, title: host?.name || '', count: g.players.some(p => !p.bot && !p.gone) ? g.players.filter(p => !p.gone).length : 0,
    online: g.players.filter(p => p.sid).length, locked: !!g.pass, started: g.phase !== 'lobby' });
}
function sync(g) { for (const p of g.players) if (p.sid) io.to(p.sid).emit('state', view(g, p)); report(g); }
// كي الناس الكل تقرا الحكاية، نكمّلو من غير ما نستنّاو
function checkSeen(g) {
  if (g.narrator || !g.narr?.beats || !['dawn', 'result'].includes(g.phase)) return;
  const need = g.players.filter(p => p.sid);
  if (need.length && need.every(p => p.sawNarr === g.narr.id)) { const id = g.narr.id; setTimeout(() => { if (g.narr.id === id) skip(g); }, 500); }
}
// لاعب يخرج ولا يتنحّى
function removePlayer(g, p) {
  const sid = p.sid;
  p.sid = null;
  if (g.narrator === p.id) {
    g.narrator = null; g.hidden = null;
    if (g.next) { g.endsAt = Date.now() + 15000; const n = g.next; g.timer = setTimeout(() => { g.next = null; n(); }, 15000); }
  }
  if (g.phase === 'lobby' || g.phase === 'end') {
    g.players = g.players.filter(x => x !== p);
    if (!g.custom) g.roles = defaultRoles(playing(g).length);
  } else {
    p.token = null; p.gone = true;
    if (p.alive) kill(g, [p.id]);
    if (g.captain === p.id) g.captain = null;
    delete g.votes[p.id]; delete g.wolfVotes?.[p.id];
  }
  if (g.host === p.id) g.host = g.players.find(x => x.sid)?.id || null;
  if (sid) io.to(sid).emit('kicked');
  for (const q of g.players) if (q.sid) io.to(q.sid).emit('oops', `${p.name} خرج من الغرفة`);
  if (g.phase !== 'lobby' && g.phase !== 'end') {
    const w = winnerOf(g);
    if (w) return finish(g, w);
    const a = g.pending;
    if (a?.actors.includes(p.id)) { a.done.add(p.id); if (a.done.size === a.actors.length) return skip(g); }
  }
  sync(g);
  checkSeen(g);
  if (!g.players.some(x => x.sid)) { clearTimeout(g.timer); rooms.delete(g.code); }
}
// كي فمّا راوي بشري، النصّ يمشي ليه هو برك، وهو يختار شنوّا يبعث
function narrate(g, key, text, beats) {
  if (g.narrator) {
    g.script = beats || [{ t: text, fx: key === 'wolves' ? 'wolf' : key === 'night' ? 'heart' : 'none' }];
    return;
  }
  g.narr = { id: (g.narr ? g.narr.id : 0) + 1, key, text, beats };
}
const playing = g => g.players.filter(p => p.id !== g.narrator);
const log = (g, t) => { g.log = [...(g.log || []), t].slice(-40); };

/* ---------- الحكاية ---------- */
const beat = (t, fx, p) => ({ t, fx, d: Math.round((4 + t.length * 0.1) * 10) / 10, ...(p ? { who: p.name, role: p.role, pid: p.id } : {}) });
// يحكي المشهد ويرجّع مدّتو بالثواني
function scene(g, key, beats) {
  narrate(g, key, beats.map(b => b.t).join(' '), beats);
  return beats.reduce((a, b) => a + b.d, 0) + 3;
}
const STORY = {
  open: ['الديك ما صاحش الصباح هذا... والحومة فاقت على سكات يخوّف.', 'ضباب ثقيل نازل على الأزقّة... وريحة غريبة في الهواء.', 'المؤذّن أذّن... أمّا فمّا باب واحد ما تحلّش.'],
  suspense: ['في آخر الزنقة... باب محلول، والضو طافي.', 'الجيران تلمّو قدّام دار... حدّ ما يتجرّأ يدخل.', 'خطوات حمرا على العتبة... لوين توصّل؟', 'كرسي مقلوب... وكاس تاي مازال سخون.'],
  wolf: ['{n}... لقاوه والمخالب راسمة على الحيط. حاول يعيّط، أمّا الليل بلع صوتو.', '{n}... الشبّاك مكسّر من برّا. الذياب دخلو من غير ما يدقّو.', '{n}... في يدّو خصلة شعر خشين. قاوم حتّى لآخر نفس.'],
  poison: ['{n}... لا جرح ولا دم. كان رغوة خضرا على فمّو، ودبوزة فارغة تحت الفرش.', '{n}... رقد وما فاقش. في كاسو ريحة أعشاب... وسمّ.'],
  love: ['و{n}... كي سمع الخبر، قلبو ما تحمّلش. طاح بحذا حبيبو وما عادش قام.', '{n}... ما نجّمش يعيش من غير الروح اللي تربط بيها. مات بالغمّة.'],
  rust: ['{n}... الصدا كلا دمّو شويّة بشويّة. السيف القديم ما ينساش.'],
  white: ['{n}... اللي قتلو يعرفو مليح. أنياب بيضا في ظلمة كحلا.'],
  saved: ['والمخالب وصلت حتّى لعتبة دار أخرى... أمّا يدّ خفيّة سكّرت الباب في آخر لحظة. شكون نجّى شكون؟ هذا سرّ الليل.', 'فمّا روح كانت ماشية للموت... وفي آخر دقّة، حاجة رجّعتها. شكون المنقذ؟ ما يعرف حدّ.'],
  calm: ['دقّينا على البيبان الكل... والكل جاوب. الليلة هاذي، الموت رجع بيدين فارغة.'],
  close: ['القاتل واقف معاكم توّا... ويعمل في روحو مفجوع.', 'شوفو في عينين بعضكم... فيكم شكون يكذب.', 'الليلة الجاية قريبة... غلطة وحدة وتدفعو ثمنها.'],
  judge: ['الحومة قالت كلمتها... والمتّهم واقف وحدو في وسط البطحاء.', 'الأصابع الكل تشير لنفس البلاصة... والسكات يقطع.'],
  guilty: ['وكي طاح القناع... أنياب! كان واحد منهم. الحومة تتنفّس.'],
  innocent: ['أمّا يا خسارة... ما كانش ذيب. ومن بعيد، فمّا شكون يضحك في السكات.']
};
const line = (k, n) => pick(STORY[k]).replace('{n}', n || '');

function setPhase(g, phase, sec, next) {
  clearTimeout(g.timer);
  g.phase = phase; g.pending = null;
  g.seq = (g.seq || 0) + 1; g.hidden = null;
  g.next = next;
  if (g.narrator) { g.endsAt = 0; return; } // الراوي هو اللي يعدّي
  g.endsAt = Date.now() + sec * 1000 / SPEED;
  g.timer = setTimeout(() => { g.next = null; next(); }, sec * 1000 / SPEED);
}
function skip(g) { if (g.next) { clearTimeout(g.timer); const n = g.next; g.next = null; n(); } }

// خطوة فيها لاعبين لازم يعملو حاجة
function ask(g, type, actors, sec, targets, onDone, extra = {}) {
  g.pending = { type, actors: actors.map(p => p.id), done: new Set(), targets, ...extra };
  sync(g);
  for (const b of actors.filter(p => p.bot)) setTimeout(() => {
    if (g.pending && g.pending.type === type) botAct(g, b);
  }, (1000 + rnd(2000)) / SPEED);
}

function botAct(g, b) {
  const a = g.pending, t = a.targets(b);
  let data = {};
  if (a.type === 'witch') data = { heal: false, poison: null };
  else if (a.n > 1) data.targets = shuffle([...t]).slice(0, a.n);
  else if (a.type === 'wolves') { const v = Object.values(g.wolfVotes); data.target = v.length ? v[0] : pick(t); }
  else data.target = t.length ? pick(t) : 'skip';
  act(g, b, data);
}

function act(g, p, data) {
  const a = g.pending;
  if (!a || !a.actors.includes(p.id) || a.done.has(p.id)) return;
  const t = a.targets(p), ok = id => t.includes(id);
  const skipped = a.skip && data.target === 'skip';
  let list = [];
  if (a.n > 1) {
    list = [...new Set(Array.isArray(data.targets) ? data.targets : [])];
    if (list.length !== Math.min(a.n, t.length) || !list.every(ok)) return;
  } else if (a.type !== 'witch' && !skipped && !ok(data.target)) return;
  const x = data.target, q = byId(g, x);
  if (skipped) {}
  else if (a.type === 'witch') {
    if (data.heal && p.heal && g.attack) { p.heal = false; g.attack = null; g.healed = true; }
    if (data.poison && p.poison && ok(data.poison)) { p.poison = false; g.poisoned = data.poison; }
  }
  else if (a.type === 'cupid') { const [m, n] = list.map(i => byId(g, i)); if (!n) return; m.lover = n.id; n.lover = m.id; note(m, `كيوبيد ربطك مع ${n.name}`); note(n, `كيوبيد ربطك مع ${m.name}`); }
  else if (a.type === 'piper') for (const i of list) { const v = byId(g, i); v.charmed = true; note(v, 'سمعت الزكرة... إنت مسحور 🎵'); }
  else if (a.type === 'guard') { g.guarded = x; p.lastGuard = x; }
  else if (a.type === 'seer') p.seen = { ...p.seen, [q.id]: q.role };
  else if (a.type === 'wolves') g.wolfVotes[p.id] = x;
  else if (a.type === 'vote') g.votes[p.id] = x;
  else if (a.type === 'elect') g.elect[p.id] = x;
  else if (a.type === 'successor') g.captain = x;
  else if (a.type === 'hunter') g.shot = x;
  else if (a.type === 'wildchild') { p.model = x; note(p, `القدوة متاعك: ${q.name}`); }
  else if (a.type === 'wolfdog') { if (x === 'wolf') { p.wolf = true; note(p, 'اخترت الذياب'); } }
  else if (a.type === 'thief') { if (x !== 'keep') { p.role = g.spare[Number(x)]; p.wolf = WOLFCARDS.includes(p.role); } }
  else if (a.type === 'fox') {
    const found = [q, neighbor(g, q, 1), neighbor(g, q, -1)].some(v => v.wolf);
    note(p, found ? `شمّيت ذيب قرب ${q.name}!` : `ما فمّا حتّى ذيب قرب ${q.name}. خسرت حاسّة الشمّ.`);
    if (!found) p.foxLost = true;
  }
  else if (a.type === 'girl') {
    if (x === 'peek') {
      const w = wolves(g);
      if (rnd(100) < 20 && g.attack) { g.attack = p.id; note(p, 'شافوك الذياب!'); }
      else if (rnd(100) < 50 && w.length) note(p, `لمحت ذيب: ${pick(w).name}`);
      else note(p, 'ظلام... ما شفت شي');
    }
  }
  else if (a.type === 'infect') { if (x === 'yes' && g.attack) { p.infected = true; g.infect = g.attack; g.attack = null; } }
  else if (a.type === 'white' || a.type === 'bigwolf') g.extra.push(x);
  else if (a.type === 'raven') g.raven = x;
  a.done.add(p.id);
  if (g.narrator) {
    const nm = i => byId(g, i)?.name || (a.choices && a.choices(p).find(c => c.id === i)?.label) || '';
    const what = a.type === 'witch' ? [data.heal && 'استعملت الدوا', data.poison && `سمّمت ${nm(data.poison)}`].filter(Boolean).join(' و ') || 'ما عملت شي'
      : skipped ? 'ما عمل شي' : list.length ? list.map(nm).join(' و ') : a.choices ? a.choices(p).find(c => c.id === x)?.label : nm(x);
    log(g, `${p.name} (${a.type === 'vote' ? 'تصويت' : a.type === 'elect' ? 'العمدة' : ROLES[p.role]?.n}): ${what}`);
  }
  sync(g);
  if (!g.narrator && a.done.size === a.actors.length) setTimeout(() => { if (g.pending === a) skip(g); }, 600 / SPEED);
}

function start(g) {
  const list = playing(g), n = list.length, deck = [];
  for (const [k, c] of Object.entries(g.roles)) for (let i = 0; i < c; i++) deck.push(k);
  while (deck.length < n) deck.push('villager');
  shuffle(deck);
  g.spare = ['villager', 'villager'];
  if (g.roles.thief) {
    // السارق ديما في يد لاعب، والزوز الزايدين من الباقي
    deck.push('villager', 'villager');
    shuffle(deck);
    let i = deck.indexOf('thief');
    if (i >= n) { const j = rnd(n); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    g.spare = deck.splice(n);
  }
  g.log = []; g.hidden = null;
  if (g.narrator) Object.assign(byId(g, g.narrator), { role: null, wolf: false, alive: false, lover: null, notes: [], seen: {} });
  list.forEach((p, i) => Object.assign(p, { role: deck[i], wolf: WOLFCARDS.includes(deck[i]), alive: true, lover: null, seen: {}, notes: [],
    heal: true, poison: true, elderUsed: false, noVote: false, lastGuard: null, shotUsed: false, charmed: false, model: null, foxLost: false, infected: false }));
  const sis = g.players.filter(p => p.role === 'sister');
  if (sis.length === 2) sis.forEach((p, i) => note(p, `أختك هي ${sis[1 - i].name}`));
  Object.assign(g, { night: 0, days: 0, winner: null, votes: {}, step: null, captain: null, rusty: null, raven: null });
  narrate(g, 'start', 'مرحبا بيكم في حومة الظلام. الكوارط تفرّقت... كل واحد يشوف كارطتو وحدو، وما يورّيها لحد.');
  setPhase(g, 'reveal', T.reveal, () => night(g));
  sync(g);
}

const first = g => g.night === 1, any = () => true;
// الترتيب مهم
const STEPS = {
  thief: ['السارق يفيق... ويمدّ يدّو للكوارط.', first],
  cupid: ['كيوبيد يفيق... ويختار زوز قلوب يربطهم.', first],
  wildchild: ['ولد الغابة يلوّج على قدوة.', first],
  wolfdog: ['الكلب الذيب... لشكون قلبك؟', first],
  guard: ['الحارس يفيق... شكون باش تعسّ عليه الليلة؟', any],
  seer: ['العرّافة تحلّ عينيها... كارطة شكون تحب تشوف؟', any],
  fox: ['الثعلب يشمشم في الأزقّة...', any],
  wolves: ['الذياب فاقو... جاعو. اختارو الفريسة متاعكم.', any],
  girl: ['البنيّة الصغيرة... تحبّ تطلّ من الشقّ؟', any],
  infect: ['بو الذياب يفكّر... ياكل ولا يعدي؟', any],
  white: ['الذيب الأبيض فاق وحدو... وعينو على صحابو.', g => g.night % 2 === 0],
  bigwolf: ['الذيب الكبير مازال جيعان...', any],
  witch: ['السحّارة تفيق... القازان يغلي.', any],
  piper: ['الزمّار ينفخ في الزكرة...', any],
  raven: ['الغراب يحوم فوق الديار...', any]
};

function night(g) {
  g.night++; if (g.narrator) log(g, `— الليلة ${g.night} —`); Object.assign(g, { attack: null, healed: false, poisoned: null, guarded: null, infect: null, extra: [], raven: null, wolfVotes: {}, votes: {} });
  const queue = Object.keys(STEPS).filter(k => g.roles[k === 'wolves' ? 'wolf' : k] > 0 && STEPS[k][1](g));
  g.step = 'sleep';
  narrate(g, 'night', pick(['الليل طاح على الحومة... سكّرو بيبانكم وغمّضو عينيكم. واللي يسمع العوا... ما يطلّش.', 'القمرة تخبّات ورا السحاب... وفي الظلمة، فمّا شكون يتحرّك.', 'آخر فانوس طفى... أرقدو، كان قدرتو.']));
  setPhase(g, 'night', 4, () => runStep(g, queue));
  sync(g);
}

function runStep(g, queue) {
  const k = queue.shift();
  g.left = queue.length;
  if (!k) return dawn(g);
  g.step = k;
  narrate(g, k, STEPS[k][0]);
  const actors = alive(g).filter(p => {
    if (k === 'wolves') return p.wolf;
    if (p.role !== k) return false;
    if (k === 'witch') return p.heal || p.poison;
    if (k === 'fox') return !p.foxLost;
    if (k === 'infect') return !p.infected && g.attack;
    if (k === 'bigwolf') return !g.players.some(q => q.wolf && !q.alive);
    return true;
  });
  const next = () => {
    if (k === 'wolves') {
      const c = {}; for (const v of Object.values(g.wolfVotes)) c[v] = (c[v] || 0) + 1;
      const max = Math.max(0, ...Object.values(c));
      g.attack = max ? pick(Object.keys(c).filter(i => c[i] === max)) : null;
    }
    if (k === 'thief') for (const p of actors) // لازم ياخو كان الزوز ذياب
      if (p.role === 'thief' && g.spare.every(x => WOLFCARDS.includes(x))) { p.role = g.spare[rnd(2)]; p.wolf = true; }
    runStep(g, queue);
  };
  // كان الدور ميّت نستنّاو زادة، باش ما يتعرفش
  setPhase(g, 'night', actors.length ? T[k] : 4 + rnd(4), next);
  if (!actors.length) return sync(g);
  const everyone = () => alive(g).map(q => q.id);
  const others = p => alive(g).filter(q => q.id !== p.id).map(q => q.id);
  const prey = () => alive(g).filter(q => !q.wolf).map(q => q.id);
  const yesNo = (a, b) => ({ targets: () => [a[0], b[0]], choices: () => [a, b].map(([id, label]) => ({ id, label })) });
  const spec = {
    thief: { targets: () => g.spare.every(x => WOLFCARDS.includes(x)) ? ['0', '1'] : ['0', '1', 'keep'],
      choices: () => [...g.spare.map((r, i) => ({ id: String(i), label: ROLES[r].n })), ...(g.spare.every(x => WOLFCARDS.includes(x)) ? [] : [{ id: 'keep', label: 'نبقى سارق' }])] },
    cupid: { targets: everyone, n: 2 },
    wildchild: { targets: others },
    wolfdog: yesNo(['village', 'نبقى مع الحومة'], ['wolf', 'نمشي مع الذياب']),
    guard: { targets: p => alive(g).filter(q => q.id !== p.lastGuard).map(q => q.id) },
    seer: { targets: others },
    fox: { targets: others, skip: true },
    wolves: { targets: prey },
    girl: yesNo(['peek', 'نطلّ'], ['sleep', 'نرقد']),
    infect: { ...yesNo(['yes', 'نعديه'], ['no', 'ناكلوه']), victim: () => g.attack },
    white: { targets: p => wolves(g).filter(q => q !== p).map(q => q.id), skip: true },
    bigwolf: { targets: () => prey().filter(i => i !== g.attack), skip: true },
    witch: { targets: others, victim: p => p.heal ? g.attack : null },
    piper: { targets: p => alive(g).filter(q => q !== p && !q.charmed).map(q => q.id), n: 2, skip: true },
    raven: { targets: everyone, skip: true }
  }[k];
  const { targets, ...extra } = spec;
  const doers = actors.filter(p => targets(p).length); // ما فمّاش على شكون يختار
  if (!doers.length) return sync(g);
  ask(g, k, doers, T[k], targets, null, extra);
}

// يقتل ويتبع المحبّين، ويرجّع قائمة الموتى
function kill(g, ids) {
  const dead = [], q = [...ids];
  while (q.length) {
    const p = byId(g, q.shift());
    if (!p || !p.alive) continue;
    p.alive = false; dead.push(p);
    if (p.lover) q.push(p.lover);
    for (const w of g.players) if (w.alive && w.model === p.id && !w.wolf) { w.wolf = true; note(w, 'القدوة متاعك مات... وليت ذيب'); }
  }
  return dead;
}
const names = d => d.map(p => `${p.name} (${ROLES[p.role].n})`).join(' و ');

function winnerOf(g) {
  const a = alive(g), w = wolves(g).length;
  if (!a.length) return 'none';
  if (a.length === 2 && a[0].lover === a[1].id) return 'lovers';
  if (a.length === 1 && a[0].role === 'white') return 'white';
  const piper = a.find(p => p.role === 'piper');
  if (piper && a.every(p => p === piper || p.charmed)) return 'piper';
  const white = a.some(p => p.role === 'white');
  if (!w) return 'village';
  if (w >= a.length - w && !(white && w > 1)) return 'wolf';
  return null;
}

// بعد الموت: الصيّاد، العمدة، ثم شكون ربح
function after(g, dead, cont) {
  const h = dead.find(p => p.role === 'hunter' && !p.shotUsed);
  if (h) {
    h.shotUsed = true; g.shot = null;
    narrate(g, 'hunter', `${h.name} كان صيّاد! مازالت عندو آخر كرطوشة...`);
    setPhase(g, 'hunter', T.hunter, () => {
      const more = g.shot ? kill(g, [g.shot]) : [];
      const sec = more.length ? scene(g, 'shot', [beat(`${h.name} يرجف... ويهزّ المكحلة لآخر مرّة.`, 'heart'),
        ...more.map((q, i) => beat(i ? line('love', q.name) : `طاااخ! ${q.name} طاح على الأرض... ومعاه سرّو.`, i ? 'love' : 'shot', q))]) : T.result;
      setPhase(g, 'result', sec, () => after(g, [...dead.filter(p => p !== h), ...more], cont));
      sync(g);
    });
    return ask(g, 'hunter', [h], T.hunter, () => alive(g).map(q => q.id));
  }
  const w = winnerOf(g);
  if (w) return finish(g, w);
  const cap = dead.find(p => p.id === g.captain);
  if (cap) {
    g.captain = null;
    narrate(g, 'successor', `العمدة ${cap.name} مات... باش يوصّي على خليفتو.`);
    setPhase(g, 'hunter', T.successor, () => {
      if (!g.captain) g.captain = pick(alive(g)).id;
      cont();
    });
    return ask(g, 'successor', [cap], T.successor, () => alive(g).map(q => q.id));
  }
  cont();
}

function dawn(g) {
  g.step = null;
  const hit = [], cause = {};
  let saved = !!g.healed;
  if (g.rusty) { hit.push(g.rusty); cause[g.rusty] = 'rust'; g.rusty = null; }
  const save = id => id === g.guarded;
  if (g.attack && save(g.attack)) saved = true;
  if (g.attack && !save(g.attack)) {
    const v = byId(g, g.attack);
    if (v.role === 'elder' && !v.elderUsed) { v.elderUsed = true; saved = true; }
    else {
      hit.push(v.id); cause[v.id] = 'wolf';
      if (v.role === 'knight') { let q = v; for (let i = 0; i < g.players.length; i++) { q = neighbor(g, q, -1); if (q.wolf) { g.rusty = q.id; break; } } }
    }
  }
  if (g.infect && !save(g.infect)) { const v = byId(g, g.infect); v.wolf = true; note(v, 'تعدّيت! من توّا إنت ذيب 🐺'); }
  for (const id of g.extra) if (!save(id)) { hit.push(id); cause[id] = byId(g, id).wolf ? 'white' : 'wolf'; } else saved = true;
  if (g.poisoned) { hit.push(g.poisoned); cause[g.poisoned] = cause[g.poisoned] || 'poison'; }
  const dead = kill(g, hit);
  const beats = [beat(line('open'), 'thunder')];
  for (const p of dead) {
    const c = cause[p.id] || 'love';
    if (c !== 'love') beats.push(beat(line('suspense'), 'heart'));
    beats.push(beat(line(c, p.name), c, p));
  }
  if (saved) beats.push(beat(line('saved'), 'saved'));
  else if (!dead.length) beats.push(beat(line('calm'), 'dawn'));
  const bear = alive(g).find(p => p.role === 'bear');
  if (bear && (bear.wolf || neighbor(g, bear, 1).wolf || neighbor(g, bear, -1).wolf)) beats.push(beat('وفجأة... الدبّ وقف على ساقيه وزمجر! فمّا ذيب قريب من مولاه.', 'bear'));
  const marked = g.raven && byId(g, g.raven);
  if (marked?.alive) beats.push(beat(`وغراب أكحل حطّ على دار ${marked.name}... وما حبّش يطير.`, 'raven'));
  beats.push(beat(line('close'), 'heart'));
  const sec = scene(g, dead.length ? 'dawn_dead' : 'dawn_safe', beats);
  setPhase(g, 'dawn', sec, () => after(g, dead, () => g.useCaptain && !g.captain && g.night === 1 ? elect(g) : day(g)));
  if (g.narrator) g.hidden = dead.map(p => p.id);
  sync(g);
}

function elect(g) {
  g.elect = {};
  narrate(g, 'elect', 'الحومة يلزمها عمدة. صوتو يتحسب زوز... اختارو مليح.');
  setPhase(g, 'day', T.elect, () => {
    const c = {}; for (const v of Object.values(g.elect)) c[v] = (c[v] || 0) + 1;
    const max = Math.max(0, ...Object.values(c));
    g.captain = max ? pick(Object.keys(c).filter(i => c[i] === max)) : pick(alive(g)).id;
    day(g);
  });
  ask(g, 'elect', alive(g), T.elect, () => alive(g).map(q => q.id));
}

function day(g) {
  g.days++;
  narrate(g, 'day', 'توّا وقت الحديث. حلّو الميكروات... شكون فيكم وجهو ما يعجبش؟');
  setPhase(g, 'day', T.day, () => vote(g));
  sync(g);
}

function vote(g) {
  g.votes = {};
  narrate(g, 'vote', 'وقت التصويت. كل واحد يشير بصبعو... والحومة ما ترحمش.');
  setPhase(g, 'vote', T.vote, () => tally(g));
  ask(g, 'vote', alive(g).filter(p => !p.noVote), T.vote, p => alive(g).filter(q => q.id !== p.id).map(q => q.id));
}

function tally(g) {
  const c = {};
  for (const [from, v] of Object.entries(g.votes)) c[v] = (c[v] || 0) + (from === g.captain ? 2 : 1);
  if (g.raven && byId(g, g.raven)?.alive) c[g.raven] = (c[g.raven] || 0) + 2;
  const max = Math.max(0, ...Object.values(c));
  let top = Object.keys(c).filter(i => c[i] === max);
  let dead = [], sec = T.result;
  const goat = alive(g).find(p => p.role === 'scapegoat');
  if (top.length > 1 && goat) { top = [goat.id]; }
  else if (top.length > 1 && top.includes(g.votes[g.captain])) top = [g.votes[g.captain]];
  if (!max || top.length > 1) sec = scene(g, 'tie', [beat('الأصوات تقسّمت... والحبل بقى معلّق في الهواء.', 'heart'), beat('حدّ ما يخرج اليوم. أمّا الليل ما يعرفش التعادل.', 'thunder')]);
  else {
    const p = byId(g, top[0]);
    if (p.role === 'idiot' && !p.noVote) { p.noVote = true; sec = scene(g, 'idiot', [beat(line('judge'), 'vote'), beat(`${p.name}... يضحك؟! طلع المهبول! سيّبوه، أمّا صوتو ما عادش يتحسب.`, 'reveal', p)]); }
    else {
      dead = kill(g, [p.id]);
      const beats = [beat(line('judge'), 'vote'), beat('القناع باش يطيح... في ثلاثة... زوز... واحد...', 'drum'),
        beat(`${p.name}... كان ${ROLES[p.role].n}.`, 'reveal', p), beat(line(p.wolf ? 'guilty' : 'innocent'), p.wolf ? 'dawn' : 'wolf')];
      for (const q of dead.slice(1)) beats.push(beat(line('love', q.name), 'love', q));
      sec = scene(g, 'out', beats);
      if (p.role === 'angel' && g.days === 1) return finish(g, 'angel');
    }
  }
  setPhase(g, 'result', sec, () => after(g, dead, () => night(g)));
  if (g.narrator) g.hidden = dead.map(p => p.id);
  sync(g);
}

function finish(g, w) {
  clearTimeout(g.timer);
  Object.assign(g, { phase: 'end', step: null, pending: null, next: null, winner: w, endsAt: 0 });
  const END = {
    village: ['آخر ذيب طاح... والسكات رجع، أمّا هالمرّة سكات أمان.', 'الحومة ربحت! حلّو البيبان... تنجّمو ترقدو.'],
    wolf: ['الفوانيس طفات واحد ورا الآخر...', 'الذياب ربحو. والحومة سكتت للأبد.'],
    lovers: ['وسط الخراب... زوز يدّين شادّين في بعضهم.', 'المحبّة غلبت الكل! العاشقين ربحو.'],
    white: ['حتّى الذياب ما سلموش منّو...', 'الذيب الأبيض وقف وحدو تحت القمرة... وربح.'],
    piper: ['زكرة تتسمع من بعيد... والحومة الكل ماشية وراها نايمة.', 'الزمّار ربح!'],
    angel: ['ضو أبيض شقّ السماء...', 'الملاك كان يحبّ يخرج... وربح وحدو!'],
    none: ['ما بقى حدّ يحكي الحكاية...', 'الحومة ولّات خرابة.']
  }[w];
  scene(g, 'win_' + w, [beat(END[0], 'heart'), beat(END[1], w === 'wolf' || w === 'white' ? 'wolf' : w === 'lovers' ? 'love' : 'win')]);
  sync(g);
}

const clean = s => String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, 16);

io.on('connection', sock => {
  let g, me;
  const join = (room, name, token, pass) => {
    g = room;
    me = token && g.players.find(p => p.token === token);
    if (!me) {
      if (room.pass && String(pass || '') !== room.pass) return sock.emit('needpass', { code: room.code, wrong: !!pass });
      name = clean(name);
      if (!name) return sock.emit('oops', 'اكتب اسمك');
      if (g.phase !== 'lobby') return sock.emit('oops', 'اللعبة بدات، استنّى الطرح الجاي');
      if (g.players.length >= 18) return sock.emit('oops', 'الغرفة معبّية');
      if (g.players.some(p => p.name === name)) return sock.emit('oops', 'الاسم هذا موجود');
      me = { id: crypto.randomUUID(), token: crypto.randomUUID(), name, alive: true, seen: {} };
      g.players.push(me);
      if (!g.host || !g.players.some(x => x.id === g.host && !x.gone)) g.host = me.id;
      if (!g.custom) g.roles = defaultRoles(playing(g).length);
    } else if (me.sid && me.sid !== sock.id) io.to(me.sid).emit('kicked');
    me.sid = sock.id; clearTimeout(g.gc);
    sock.emit('joined', { code: g.code, token: me.token });
    sync(g);
    sock.broadcast.emit('peer-reset', me.id);
  };
  sock.on('create', d => {
    if (rooms.size) return sock.emit('oops', 'عاود جرّب');
    if (!clean(d?.name)) return sock.emit('oops', 'اكتب اسمك');
    const c = sock.code, room = { code: c, players: [], phase: 'lobby', night: 0, roles: defaultRoles(5), votes: {}, pass: String(d.pass || '').trim().slice(0, 20) };
    rooms.set(c, room); join(room, d.name, null, room.pass);
  });
  sock.on('join', d => {
    const room = rooms.get(String(d?.code || '').toUpperCase());
    room ? join(room, d.name, d.token, d.pass) : sock.emit('oops', 'الغرفة هاذي ما فمّاش');
  });
  const host = () => g && me && g.host === me.id;
  sock.on('bot', () => {
    if (!host() || g.phase !== 'lobby' || g.players.length >= 18) return;
    const free = ['حمّة', 'فاطمة', 'سليم', 'مريم', 'قدّور', 'زينة', 'منجي', 'سارة', 'لطفي', 'هالة', 'نزار', 'آمال', 'بشير', 'ريم', 'توفيق', 'ندى', 'صالح'].find(n => !g.players.some(p => p.name === n));
    g.players.push({ id: crypto.randomUUID(), name: free, bot: true, alive: true, seen: {} });
    if (!g.custom) g.roles = defaultRoles(playing(g).length);
    sync(g);
  });
  sock.on('kick', id => {
    if (!host() || id === me.id) return;
    const p = byId(g, id); if (p && !p.gone) removePlayer(g, p);
  });
  sock.on('leave', () => { if (g && me && !me.gone) { const p = me; removePlayer(g, p); me = null; } });
  const boss = () => g && me && g.narrator === me.id;
  sock.on('narrator', () => {
    if (!g || !me || g.phase !== 'lobby') return;
    if (g.narrator === me.id) g.narrator = null;
    else if (!g.narrator) g.narrator = me.id;
    else return sock.emit('oops', 'فمّا راوي ديجا');
    g.script = []; if (!g.custom) g.roles = defaultRoles(playing(g).length);
    sync(g);
  });
  sock.on('advance', seq => { if (boss() && g.phase !== 'lobby' && g.phase !== 'end' && seq === g.seq) { g.hidden = null; skip(g); } });
  sock.on('say', d => {
    if (!boss()) return;
    const text = String(d?.text || '').trim().slice(0, 300);
    if (!text) return;
    const p = d.pid ? byId(g, d.pid) : null;
    const b = beat(text, /^[a-z]{1,12}$/.test(d.fx) ? d.fx : 'none', p && (!p.alive || p.noVote) ? p : null);
    if (b.pid && g.hidden) g.hidden = g.hidden.filter(i => i !== b.pid);
    g.narr = { id: (g.narr ? g.narr.id : 0) + 1, key: 'say', text, beats: [b] };
    sync(g);
  });
  sock.on('seen', id => { if (g && me && g.narr?.id === id) { me.sawNarr = id; checkSeen(g); } });
  sock.on('setRole', d => {
    if (!host() || g.phase !== 'lobby' || !ROLES[d?.role] || d.role === 'villager') return;
    const step = d.role === 'sister' ? 2 : 1, max = d.role === 'wolf' ? 4 : step;
    g.roles[d.role] = Math.max(d.role === 'wolf' ? 1 : 0, Math.min(max, (g.roles[d.role] || 0) + (d.d > 0 ? step : -step)));
    g.custom = true; sync(g);
  });
  sock.on('captain', () => { if (host() && g.phase === 'lobby') { g.useCaptain = !g.useCaptain; sync(g); } });
  sock.on('start', () => {
    if (!host() || g.phase !== 'lobby') return;
    const total = Object.values(g.roles).reduce((a, b) => a + b, 0), n = playing(g).length;
    if (n < 5) return sock.emit('oops', 'يلزم على الأقل 5 لاعبين');
    if (total > n) return sock.emit('oops', 'الأدوار أكثر من اللاعبين');
    if (WOLFCARDS.reduce((t, k) => t + (g.roles[k] || 0), 0) * 2 >= n) return sock.emit('oops', 'الذياب برشا على العدد هذا');
    start(g);
  });
  sock.on('act', d => { if (g && me) act(g, me, d || {}); });
  sock.on('skipDay', () => { if (host() && g.phase === 'day') skip(g); });
  sock.on('again', () => {
    if (!host() || g.phase !== 'end') return;
    g.phase = 'lobby'; g.players = g.players.filter(p => !p.gone); g.captain = null; g.winner = null; g.night = 0;
    g.players.forEach(p => Object.assign(p, { role: null, wolf: false, notes: [], charmed: false, alive: true, lover: null, seen: {}, noVote: false }));
    narrate(g, 'again', 'طرح جديد... شكون مازال عندو الشجاعة؟'); sync(g);
  });
  sock.on('rtc', d => {
    const to = g && me && byId(g, d?.to);
    if (to?.sid) io.to(to.sid).emit('rtc', { from: me.id, data: d.data });
  });
  sock.on('disconnect', () => {
    if (!g || !me || me.sid !== sock.id) return;
    me.sid = null;
    if (g.host === me.id) { const h = g.players.find(p => p.sid); if (h) g.host = h.id; }
    sync(g);
    if (!g.players.some(p => p.sid)) g.gc = setTimeout(() => { clearTimeout(g.timer); rooms.delete(g.code); }, 10 * 60000);
    else checkSeen(g);
  });
});

}
