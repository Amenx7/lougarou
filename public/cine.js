// مشاهد الحكاية: جملة جملة، واللاعب ياخذ وقتو
const Cinema = (() => {
  const el = id => document.getElementById(id);
  let timers = [], narr = null, i = 0, say = null, done = null;
  const after = (ms, fn) => timers.push(setTimeout(fn, ms));
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  function close() { clear(); el('cine').hidden = true; }
  function finish() { if (!narr) return; const id = narr.id; narr = null; close(); done?.(id); }
  function stop() { narr = null; if (!el('cine').hidden) close(); }
  function particles(fx) {
    const box = el('fx'); box.className = ''; box.replaceChildren();
    void box.offsetWidth; box.className = 'fx-' + fx;
    const n = { wolf: 3, white: 3, poison: 22, love: 18, saved: 16, win: 40, rust: 14, dawn: 14, raven: 6 }[fx] || 0;
    for (let k = 0; k < n; k++) {
      const s = document.createElement('i');
      s.style.cssText = `--x:${Math.random() * 100}%;--d:${(Math.random() * 1.2).toFixed(2)}s;--s:${(.5 + Math.random()).toFixed(2)};--i:${k};--h:${Math.random() * 360}`;
      box.append(s);
    }
  }
  // كلمة بكلمة باش الحروف العربيّة تبقى ملصّقة
  function type(text) {
    el('cineText').replaceChildren(...text.split(' ').flatMap((w, k) => {
      const s = document.createElement('span'); s.textContent = w; s.style.animationDelay = k * 0.11 + 's';
      return [s, ' '];
    }));
  }
  function victim(b) {
    const box = el('victimCard'); box.replaceChildren();
    if (!b.who) return;
    const card = document.createElement('div'); card.className = 'vcard' + (b.fx === 'reveal' ? '' : ' dead');
    card.style.setProperty('--rc', ROLES[b.role].c);
    card.innerHTML = icon(b.role) + '<b></b><small></small>';
    card.querySelector('b').textContent = b.who; card.querySelector('small').textContent = ROLES[b.role].n;
    box.append(card);
  }
  function show() {
    clear();
    const b = narr.beats[i], last = i === narr.beats.length - 1;
    particles(b.fx); victim(b); type(b.t); Ambient.play(b.fx);
    say({ key: narr.key, text: b.t, line: true });
    el('cineNext').textContent = last ? 'فهمت ✓' : 'التالي ◀';
    el('cineCount').textContent = `${i + 1} من ${narr.beats.length}`;
    const bar = el('cineBar').firstElementChild;
    bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = `fill ${b.d}s linear forwards`;
    if (['wolf', 'shot', 'thunder', 'white'].includes(b.fx)) navigator.vibrate?.([120, 60, 200]);
    after(b.d * 1000, next);
  }
  function next() { if (!narr) return; if (++i >= narr.beats.length) finish(); else show(); }
  el('cineNext').onclick = next;
  el('cineSkip').onclick = finish;
  return {
    play(n, speak, onDone) { clear(); narr = n; i = 0; say = speak; done = onDone; el('cine').hidden = false; el('modal').hidden = true; show(); },
    stop
  };
})();
