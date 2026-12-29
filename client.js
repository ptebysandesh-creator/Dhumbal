const io_ = io(), app = document.getElementById('app'), msg = document.getElementById('msg');
let myName = '', S = null, sel = new Set(), screen = 'home', lastLog = null, mute = false, ac;
const store = { get() { try { return JSON.parse(localStorage.dhumbal || 'null'); } catch { return null; } },
  set(v) { try { localStorage.dhumbal = JSON.stringify(v); } catch {} } };
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
// initials; bots get B2, B3... so they can be told apart
const initial = name => { const b = name.match(/^Bot (\d)/); return b ? 'B' + b[1] : esc([...name.trim()][0].toUpperCase()); };
const short = n => n.replace(/ \((easy|medium|hard)\)$/, '');
const link = new URLSearchParams(location.search).get('room') || '';
let splash = false;
function audio() { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); }
document.addEventListener('pointerdown', audio);
function tone(f, at, len, vol = 0.3, type = 'triangle') {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
// filtered noise snap: a card flicked off the deck
function swish(at = 0) {
  const len = 0.12, b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.18));
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = b; f.type = 'highpass'; f.frequency.value = 1200; g.gain.value = 0.9;
  n.connect(f).connect(g).connect(ac.destination); n.start(ac.currentTime + at);
  tone(180, at, 0.06, 0.25, 'sine');
}
// jhyaap.mp3 is a Nepali "झ्याप"; replace the file to use your own voice
let voice = null, voiceData = fetch('jhyaap.mp3').then(r => r.arrayBuffer()).catch(() => null);
async function sayJhyaap() {
  try {
    voice ||= await ac.decodeAudioData((await voiceData).slice(0));
    const n = ac.createBufferSource(); n.buffer = voice; n.connect(ac.destination); n.start();
  } catch {
    if (window.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance('Jhyaap!'));
  }
}
function play(k) {
  if (mute || !ac) return;
  if (k === 'throw') { swish(); tone(140, 0.05, 0.12, 0.4, 'sine'); }
  else if (k === 'pick') { swish(); swish(0.08); }
  else if (k === 'deal') swish();
  else if (k === 'tap') tone(900, 0, 0.05, 0.15);
  else if (k === 'turn') { tone(660, 0, 0.15); tone(880, 0.1, 0.2); }
  else if (k === 'jhyaap') {
    [392, 523, 659].forEach((f, i) => tone(f, i * 0.07, 0.25, 0.25, 'square'));
    setTimeout(sayJhyaap, 250);
  }
}
let primed = false;
document.addEventListener('click', () => { // phones only allow speech after a tap
  if (primed || !window.speechSynthesis) return;
  primed = true; speechSynthesis.speak(new SpeechSynthesisUtterance(' '));
});
let dealing = false, waiting = null;
function deal() {
  const deck = rect('[data-a="deck"]');
  if (!deck) return;
  const seats = [...app.querySelectorAll('.seat[data-n]')], hand = [...app.querySelectorAll('[data-c]')], n = seats.length + 1;
  const step = Math.min(160, 3200 / (5 * n));
  dealing = true;
  seats.forEach(el => el.querySelectorAll('.mini').forEach(m => m.style.visibility = 'hidden'));
  for (let k = 0; k < 5; k++) {
    seats.forEach((el, i) => {
      setTimeout(() => { fly('<div class="card back"></div>', deck, box(el), 320, 360); play('deal'); }, (k * n + i) * step);
      setTimeout(() => { const m = el.querySelectorAll('.mini')[k]; if (m) m.style.visibility = ''; }, (k * n + i) * step + 320);
    });
    const el = hand[k], delay = (k * n + seats.length) * step;
    if (!el) continue;
    el.animate([{ transform: `${move(deck, box(el))} rotateY(180deg)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'none' }], { duration: 420, delay, fill: 'backwards' });
    setTimeout(() => play('deal'), delay);
  }
  setTimeout(() => { dealing = false; const n = waiting; waiting = null; if (n) update(n); }, 5 * n * step + 450);
}
function showSplash() {
  const d = document.createElement('div');
  d.className = 'splash';
  d.style.cssText = 'position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;text-align:center;background:#000;color:#fff;padding:24px;font:800 32px/1.7 system-ui,sans-serif'; d.innerHTML = 'जसले हार्छ उसले<br>SHIKHAR ICE 🤣';
  document.body.append(d); setTimeout(() => d.remove(), 5000);
}
const r = c => ['A',2,3,4,5,6,7,8,9,10,'J','Q','K'][c % 13], s = c => '♠♥♣♦'[c / 13 | 0];
const card = (c, a = '', cls = '') => `<button class="card ${[1,3].includes(c / 13 | 0) ? 'red' : ''} ${sel.has(c) ? 'sel' : ''} ${cls}" ${a} aria-label="${r(c)}${s(c)}"><b>${r(c)}<br>${s(c)}</b><i>${s(c)}</i></button>`;
const btn = (t, a, cls = '') => `<button data-a="${a}" class="${cls}">${t}</button>`;

let seenLog = 0, wake = null;
function keepAwake() { if (S?.game && (!wake || wake.released)) navigator.wakeLock?.request('screen').then(w => wake = w).catch(() => {}); }
function render() {
  fit();
  if (!S) {
    const name = `<input id="name" placeholder="Your name" maxlength="14" value="${esc(myName)}">`;
    const tile = (icon, text, a) => `<button class="tile" data-a="${a}"><span>${icon}</span>${text}</button>`;
    app.innerHTML = `<div class="c"><h1>DHUMBAL</h1><small>Version 19</small>` + (screen === 'home'
      ? `<div class="menu">${tile('♠', 'Play Solo', 'go:solo')}${tile('♥', 'Private Room', 'go:private')}</div>${btn('Rules', 'info')}`
      : screen === 'solo'
      ? `<h2>Play Solo</h2>${name}<p><select id="bots">${[1,2,3,4,5].map(n => `<option value="${n}">${n} bot${n > 1 ? 's' : ''}</option>`).join('')}</select>
        <select id="level"><option>easy</option><option selected>medium</option><option>hard</option></select></p>${btn('Start game', 'solo', 'jh')}<p>${btn('Back', 'go:home')}</p>`
      : `<h2>Private Room</h2><p>One player creates a room. Friends join with its code.</p>${name}<p>${btn('Create room', 'create', 'jh')}</p>
        <input id="code" placeholder="Team code" maxlength="3" inputmode="numeric" value="${esc(link)}">${btn('Join room', 'join')}<p>${btn('Back', 'go:home')}</p>`) + '</div>';
    return;
  }
  const { game: g, players, me } = S, host = me === S.host;
  const top = `${btn('✕', 'exit')}${btn(mute ? '🔇' : '🔊', 'mute')}${btn('i', 'info')} Room ${S.code} · v19`;
  // opponents in turn order; empty chairs fill the table
  const others = players.map((_, i) => (me + i) % players.length).slice(1);
  const row = i => g?.result?.rows.find(w => w.player === i);
  const shown = i => { const w = row(i); return w ? `<div class="shown">${[...w.hand].sort((a, b) => a % 13 - b % 13).map(c => card(c)).join('')}</div><b class="pts">${w.points} → +${w.add}</b>` : ''; };
  const arc = k => Math.round(Math.abs(k - (others.length - 1) / 2) * 7);
  const seats = others.map((i, k) => {
    const p = players[i];
    return `<div data-n="${esc(p.name)}" class="seat ${g && !g.result && g.turn === i ? 'turn' : ''} ${row(i)?.add === 0 ? 'won' : ''}" style="margin-top:${arc(k)}px"><span class="av a${i}">${initial(p.name)}</span><br>${esc(short(p.name))}${p.online ? '' : ' (away)'}<br>
      ${g?.result ? shown(i) : g ? '<span class="mini"></span>'.repeat(p.cards) + ' ' : ''}${!g && host && p.bot ? btn('Remove', 'removeBot:' + i) : ''}</div>`;
  }).join('') + (!g && host && players.length < 6 ? `<div class="seat">${btn('Add bot', 'addBot')}</div>` : '');
  if (!g) {
    app.innerHTML = `${top}<div class="seats">${seats}</div><div class="c"><h2>${esc(players[me].name)}, team code ${S.code}</h2>${btn('Copy invite link', 'copy')}
      ${host ? `${btn('Start game', 'start', players.length < 2 ? 'dim' : '')}` : '<p>Waiting for the host to start.</p>'}</div>`;
    return;
  }
  if (!g.result) scoresOpen = false;
  if (g.result && scoresOpen) {
    const x = g.result, n = i => esc(players[i].name);
    app.innerHTML = `${top}<div class="c"><h2>${x.winners ? 'Final Scores' : 'Scores List'}</h2><p>${n(x.caller)}’s Jhyaap ${x.success ? 'won' : 'failed (+35)'}</p>
      <div style="overflow-x:auto"><table class="score"><tr><th></th>${players.map(p => `<th>${esc(short(p.name))}</th>`).join('')}</tr>
      ${x.history.map((line, k) => `<tr><th>Round ${k + 1}</th>${line.map(v => `<td>${v ?? '-'}</td>`).join('')}</tr>`).join('')}
      <tr class="total"><th>Total</th>${players.map(p => `<td>${p.score}</td>`).join('')}</tr></table></div>
      ${x.winners ? `<h2>Winner: ${x.winners.map(n).join(' and ')}</h2>` : ''}${btn('Back to cards', 'scores')}${host ? btn(x.winners ? 'Back to lobby' : 'Next round', 'next') : 'Waiting for the host.'}</div>`;
    return;
  }
  const mine = !g.result && g.turn === me, picking = mine && g.phase === 'draw';
  const points = g.hand.reduce((t, c) => t + Math.min(c % 13 + 1, 10), 0);
  // sorted when dealt; after that your own order stays and new cards join on the right
  if (orderRound !== S.code + g.round) { orderRound = S.code + g.round; order = [...g.hand].sort((a, b) => a % 13 - b % 13 || a - b); }
  order = [...order.filter(c => g.hand.includes(c)), ...g.hand.filter(c => !order.includes(c))];
  const hand = order = [...new Set(order)]; // never show a card twice
  app.innerHTML = `<div class="game ${g.result ? 'done' : ''}"><div>${top}</div><div class="seats">${seats}</div>
    <div class="table"><div class="log"><h4>MOVES</h4>${S.log.slice(-2).map(l => `<div class="${l.id > seenLog ? 'new' : ''}"><b>${esc(short(l.who))}</b> ${esc(l.text)}</div>`).join('')}</div>
    <div class="mid">${g.open.map(c => card(c, `data-a="pile" data-card="${c}"`, picking || (mine && sel.size) ? 'ring' : '')).join('')}${g.pending.map(c => card(c)).join('')}</div>
    <div class="side"><button class="card back ${picking || (mine && sel.size) ? 'ring' : ''}" data-a="deck" aria-label="Deck"></button></div></div>
    <h3 class="c">${g.result ? esc(short(players[g.result.caller].name)) + (g.result.success ? ': Jhyaap!' : ': Jhyaap failed') + (g.result.winners ? ' · Winner: ' + g.result.winners.map(i => esc(short(players[i].name))).join(', ') : '') : mine ? 'Your turn' : esc(short(players[g.turn].name)) + '’s turn'}</h3>
    <div class="hand">${hand.map(c => card(c, `data-c="${c}"`)).join('')}</div>
    <div class="bar"><span><span class="av a${me}">${initial(players[me].name)}</span> ${esc(players[me].name)}<br>Hand value ${points}</span>${g.result ? `<div class="acts">${btn('Scores', 'scores')}${host ? btn(g.result.winners ? 'Lobby' : 'Next round', 'next', 'jh') : ''}</div>` : btn('Jhyaap', 'show', 'jh ' + (mine && !picking && points <= 5 ? '' : 'dim'))}</div></div>`;
  seenLog = S.log.at(-1)?.id || 0;
  app.querySelectorAll('.mid .card:not([data-a])').forEach(el => el.style.opacity = 0.6);
  app.querySelector('.hand')?.classList.toggle('my-turn', mine);
  keepAwake();
  if (row(me)) app.querySelector('.bar>span').insertAdjacentHTML('beforeend', ` · <b>+${row(me).add}</b>`);
}
// drag a card sideways to move it
let order = [], orderRound = '', drag = null, dragged = 0;
const point = e => document.documentElement.classList.contains('rot') ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
app.addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-c]');
  if (el) drag = { el, start: point(e), id: e.pointerId, moved: false };
});
app.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.el.isConnected) return void (drag = null);
  const [x, y] = point(e), dx = x - drag.start[0], dy = y - drag.start[1];
  if (!drag.moved && Math.hypot(dx, dy) < 10) return;
  if (!drag.moved) { drag.moved = true; drag.el.setPointerCapture(e.pointerId); }
  drag.el.style.transform = `translate(${dx}px, ${dy}px) scale(1.08)`; drag.el.style.zIndex = 9;
});
function drop(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const { el, moved } = drag;
  if (!moved || !el.isConnected) return void (drag = null);
  const centre = x => box(x).left + box(x).width / 2, mid = centre(el);
  const others = [...app.querySelectorAll('[data-c]')].filter(x => x.dataset.c !== el.dataset.c);
  order = others.map(x => +x.dataset.c);
  order.splice(others.filter(x => centre(x) < mid).length, 0, +el.dataset.c);
  drag = null; dragged = Date.now();
  const n = waiting; if (n && !dealing) { waiting = null; update(n); } else render();
}
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
app.onclick = e => {
  if (Date.now() - dragged < 300) return;
  ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
  const b = e.target.closest('[data-c],[data-a]');
  if (!b) return;
  if (b.dataset.c) {
    const c = +b.dataset.c, g = S.game;
    sel.has(c) ? sel.delete(c) : sel.add(c); msg.textContent = ''; audio(); render();
    if (sel.has(c)) app.querySelector(`[data-c="${c}"]`).animate([{ transform: 'none' }, { transform: 'translateY(-16px)' }], 150);
    return;
  }
  const [a, i] = b.dataset.a.split(':'), val = id => document.getElementById(id)?.value;
  msg.textContent = '';
  // Android can rotate by itself in full screen; iPhone needs auto-rotate
  if (['create', 'join', 'solo', 'start'].includes(a) && matchMedia('(pointer:coarse)').matches)
    document.documentElement.requestFullscreen?.().then(() => screen.orientation.lock('landscape')).catch(() => {});
  const mineNow = S?.game && S.game.turn === S.me;
  if (a === 'deck' || a === 'pile') {
    if (!mineNow) return;
    if (S.game.phase === 'discard') {
      if (!sel.size) return void (msg.textContent = 'First choose a card to throw');
      if (!valid([...sel])) return void (msg.textContent = 'Choose one card, a set, or a same-suit run of 3+');
      if (!ready()) return;
      io_.emit('act', { type: 'discard', ids: [...sel] });
    } else if (!ready()) return;
    return void io_.emit('act', { type: 'draw', from: a, card: a === 'pile' ? +b.dataset.card : undefined });
  }
  if (a === 'show') {
    const ok = mineNow && S.game.phase === 'discard' && S.game.hand.reduce((t, c) => t + Math.min(c % 13 + 1, 10), 0) <= 5;
    if (!ok) { audio(); if (!mute) sayJhyaap(); return void (msg.textContent = 'Jhyaap counts on your turn with 5 points or less'); }
    if (!ready()) return;
  }
  if (val('name') !== undefined) myName = val('name');
  if (a === 'go') { screen = i; render(); }
  else if (a === 'solo') {
    const n = +val('bots'), level = val('level');
    io_.emit('create', { name: myName });
    for (let k = 0; k < n; k++) io_.emit('addBot', { level });
    io_.emit('start');
  }
  else if (a === 'create') { splash = true; io_.emit('create', { name: val('name') }); }
  else if (a === 'join') splash = true, io_.emit('join', { name: val('name'), code: val('code') });
  else if (a === 'copy') { const u = `${location.origin}/?room=${S.code}`; navigator.clipboard?.writeText(u).catch(() => {}); msg.textContent = u; }
  else if (a === 'exit') { try { localStorage.removeItem('dhumbal'); } catch {} location.href = '/'; }
  else if (a === 'mute') { mute = !mute; render(); }
  else if (a === 'info') msg.textContent = 'Throw first, then pick. Choose your card (or a set or run), then tap the deck or open card: it is thrown as you pick. Call Jhyaap at 5 or less.';
  else if (a === 'scores') { scoresOpen = !scoresOpen; render(); }
  else if (a === 'addBot') io_.emit('addBot', { level: val('level') });
  else if (a === 'removeBot') io_.emit('removeBot', { i: +i });
  else if (a === 'show') io_.emit('act', { type: 'show' });
  else io_.emit(a);
};
let lastTap = 0;
const ready = () => Date.now() - lastTap > 400 && (lastTap = Date.now());
// element position in the page's own coordinates, even when rotated
function box(el) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  return document.documentElement.classList.contains('rot')
    ? { left: r.top, top: innerWidth - r.right, width: r.height, height: r.width } : r;
}
// phones held upright are turned by the game itself while a round is on screen
function fit() {
  const root = document.documentElement, rot = !!S?.game && matchMedia('(pointer:coarse)').matches && innerHeight > innerWidth;
  const w = rot ? innerHeight : innerWidth, h = rot ? innerWidth : innerHeight;
  root.classList.toggle('rot', rot);
  root.classList.toggle('wide', w > h && h <= 560);
  root.style.setProperty('--W', w + 'px'); root.style.setProperty('--H', h + 'px');
}
addEventListener('resize', () => { fit(); });
const rect = q => box(app.querySelector(q));
const move = (from, to) => `translate(${from.left - to.left}px, ${from.top - to.top}px)`;
function fly(html, from, to, ms, spin) {
  if (!from || !to) return;
  const d = document.createElement('div'); d.innerHTML = html;
  const el = d.firstElementChild;
  Object.assign(el.style, { position: 'fixed', left: to.left + 'px', top: to.top + 'px', margin: 0, zIndex: 9, pointerEvents: 'none' });
  document.body.append(el);
  el.animate([{ transform: move(from, to) }, { transform: `rotate(${spin}deg)` }], { duration: ms, easing: 'cubic-bezier(.25,.8,.3,1)' }).onfinish = () => el.remove();
}
function valid(cs) {
  const r = cs.map(c => c % 13).sort((a, b) => a - b), suits = new Set(cs.map(c => c / 13 | 0));
  const run = a => a.sort((x, y) => x - y).every((x, i) => !i || x === a[i - 1] + 1);
  return cs.length === 1 || new Set(r).size === 1 || (cs.length > 2 && suits.size === 1 && (run([...r]) || run(r.map(x => x || 13))));
}
let openRects = {};
function animateMove(l, before, deck, open) {
  const mine = l.who === S.players[S.me].name;
  const seat = rect(`[data-n="${CSS.escape(l.who)}"]`);
  if (l.sound === 'throw') {
    app.querySelectorAll('.mid .card:not([data-a])').forEach((el, k) => {
      const c = S.game.pending[k];
      el.animate([{ opacity: 0 }, { opacity: 0 }], 400);
      fly(card(c), mine ? before[c] : seat, box(el), 400, -4);
    });
  } else if (l.sound === 'pick') {
    const from = l.text.includes('deck') ? deck : open;
    if (!mine) return fly('<div class="card back"></div>', from, seat, 350, 0);
    app.querySelectorAll('[data-c]').forEach(el => {
      if (before[el.dataset.c] || !from) return;
      const start = l.text.includes('deck') ? from : openRects[el.dataset.c] || from;
      // one smooth glide, face up: no flip, no bounce
      el.animate([{ transform: move(start, box(el)), opacity: 0.5, zIndex: 9 }, { transform: 'none', opacity: 1, zIndex: 9 }],
        { duration: 380, easing: 'cubic-bezier(.25,.8,.3,1)' });
    });
  }
}
// when the host starts the game: everyone sees the message for 5 seconds, then cards are dealt
io_.on('state', n => {
  if (dealing || drag?.moved) return void (waiting = n);
  if (!(S && !S.game && n.game && n.players.filter(p => !p.bot).length > 1)) return update(n); // bot games skip the message
  showSplash(); dealing = true; waiting = n;
  setTimeout(() => { dealing = false; const w = waiting; waiting = null; update(w); }, 5000);
});
function confetti() {
  for (let k = 0; k < 70; k++) {
    const p = document.createElement('i');
    p.style.cssText = `position:fixed;top:-12px;left:${Math.random() * 100}%;width:7px;height:12px;z-index:30;pointer-events:none;background:${['#D4AF37', '#F6E27A', '#FFF8E7'][k % 3]}`;
    document.body.append(p);
    p.animate([{ transform: 'none' }, { transform: `translate(${Math.random() * 120 - 60}px, 105vmax) rotate(${Math.random() * 900}deg)` }],
      { duration: 1600 + Math.random() * 1400, delay: Math.random() * 500, easing: 'ease-in', fill: 'backwards' }).onfinish = () => p.remove();
  }
}
// after Jhyaap: flip every hand open under its player
let scoresOpen = false;
function reveal() {
  sel.clear();
  app.querySelectorAll('.shown .card').forEach((c, k) => c.animate([{ transform: 'rotateY(90deg) translateY(-12px)' }, { transform: 'none' }], { duration: 280, delay: k * 45, fill: 'backwards' }));
  app.querySelectorAll('.pts').forEach((p, k) => p.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 450, delay: 500 + k * 150, fill: 'backwards' }));
  app.querySelector('.game h3')?.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.25)' }, { transform: 'none', opacity: 1 }], 600);
  play('deal'); setTimeout(confetti, 900);
  if (S.game.result.winners) setTimeout(() => { if (S.game?.result) { scoresOpen = true; render(); } }, 3500); // game over: show final table
}
function update(n) {
  const ended = n.game?.result && S?.game && !S.game.result;
  const l = n.log[n.log.length - 1], wasMine = S?.game?.turn === S?.me, fresh = S && l && l.id !== lastLog;
  const before = {};
  app.querySelectorAll('[data-c]').forEach(el => before[el.dataset.c] = box(el));
  const deck = rect('[data-a="deck"]'), open = rect('[data-a="pile"]');
  openRects = {};
  app.querySelectorAll('[data-card]').forEach(el => openRects[el.dataset.card] = box(el));
  if (fresh) play(l.sound);
  lastLog = l?.id;
  const newRound = n.game && !n.game.result && S?.game?.round !== n.game.round && S;
  S = n; sel = new Set([...sel].filter(c => n.game?.hand.includes(c)));
  store.set({ code: n.code, token: n.token }); render();
  app.querySelectorAll('[data-c]').forEach(el => {
    const old = before[el.dataset.c];
    if (old) el.animate([{ transform: move(old, box(el)) }, {}], 250);
  });
  if (newRound) deal();
  else if (fresh && n.game && !n.game.result) animateMove(l, before, deck, open);
  if (ended) reveal();
}
io_.on('oops', t => { splash = false; msg.textContent = t; });
if (link) screen = 'private';
io_.on('connect', () => { const v = store.get(); if (v && (!link || link.toUpperCase() === v.code)) io_.emit('join', v); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
