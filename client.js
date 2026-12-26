const io_ = io(), app = document.getElementById('app'), msg = document.getElementById('msg');
let myName = '', S = null, sel = new Set(), screen = 'home', lastLog = null, mute = false, ac;
const store = { get() { try { return JSON.parse(localStorage.dhumbal || 'null'); } catch { return null; } },
  set(v) { try { localStorage.dhumbal = JSON.stringify(v); } catch {} } };
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const link = new URLSearchParams(location.search).get('room') || '';
const SOUNDS = { tap: [600], throw: [320, 180], pick: [440, 660], turn: [660, 880], jhyaap: [523, 659, 784, 1047] };
function play(k) {
  if (mute || !ac || !SOUNDS[k]) return;
  SOUNDS[k].forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.09;
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.16);
  });
}
const r = c => ['A',2,3,4,5,6,7,8,9,10,'J','Q','K'][c % 13], s = c => '♠♥♣♦'[c / 13 | 0];
const card = (c, a = '', cls = '') => `<button class="card ${[1,3].includes(c / 13 | 0) ? 'red' : ''} ${sel.has(c) ? 'sel' : ''} ${cls}" ${a} aria-label="${r(c)}${s(c)}"><b>${r(c)}<br>${s(c)}</b><i>${s(c)}</i></button>`;
const btn = (t, a, cls = '') => `<button data-a="${a}" class="${cls}">${t}</button>`;

function render() {
  if (!S) {
    const name = `<input id="name" placeholder="Your name" maxlength="14" value="${esc(myName)}">`;
    const tile = (icon, text, a) => `<button class="tile" data-a="${a}"><span>${icon}</span>${text}</button>`;
    app.innerHTML = `<div class="c"><h1>DHUMBAL</h1>` + (screen === 'home'
      ? `<div class="menu">${tile('♠', 'Play Solo', 'go:solo')}${tile('♥', 'Private Room', 'go:private')}</div>${btn('Rules', 'info')}`
      : screen === 'solo'
      ? `<h2>Play Solo</h2>${name}<p><select id="bots">${[1,2,3,4,5].map(n => `<option value="${n}">${n} bot${n > 1 ? 's' : ''}</option>`).join('')}</select>
        <select id="level"><option>easy</option><option selected>medium</option><option>hard</option></select></p>${btn('Start game', 'solo', 'jh')}<p>${btn('Back', 'go:home')}</p>`
      : `<h2>Private Room</h2><p>One player creates a room. Friends join with its code.</p>${name}<p>${btn('Create room', 'create', 'jh')}</p>
        <input id="code" placeholder="Team code" maxlength="5" value="${esc(link)}">${btn('Join room', 'join')}<p>${btn('Back', 'go:home')}</p>`) + '</div>';
    return;
  }
  const { game: g, players, me } = S, host = me === S.host;
  const top = `${btn('✕', 'exit')}${btn(mute ? '🔇' : '🔊', 'mute')}${btn('i', 'info')} Room ${S.code}`;
  // opponents in turn order; empty chairs fill the table
  const others = players.map((_, i) => (me + i) % players.length).slice(1);
  const seats = [0,1,2,3,4].map(k => {
    const i = others[k];
    if (i === undefined) return `<div class="seat">${!g && host ? btn('Add bot', 'addBot') : 'Empty<br>seat'}</div>`;
    const p = players[i];
    return `<div data-n="${esc(p.name)}" class="seat ${g && !g.result && g.turn === i ? 'turn' : ''}"><span class="av">${esc(p.name[0])}</span><br>${esc(p.name)}${p.online ? '' : ' (away)'}<br>
      ${g ? '<span class="mini"></span>'.repeat(p.cards) + ' ' : ''}${p.score} pts${!g && host && p.bot ? btn('Remove', 'removeBot:' + i) : ''}</div>`;
  }).join('');
  if (!g) {
    app.innerHTML = `${top}<div class="seats">${seats}</div><div class="c"><h2>${esc(players[me].name)}, team code ${S.code}</h2>${btn('Copy invite link', 'copy')}
      ${host ? `<select id="level"><option>easy</option><option selected>medium</option><option>hard</option></select>${btn('Start game', 'start', players.length < 2 ? 'dim' : '')}` : '<p>Waiting for the host to start.</p>'}</div>`;
    return;
  }
  if (g.result) {
    const x = g.result, n = i => esc(players[i].name);
    app.innerHTML = `${top}<div class="c"><h2>${n(x.caller)}’s Jhyaap ${x.success ? 'won' : 'failed (+30)'}</h2>
      ${x.rows.map(w => `<p><b>${n(w.player)}</b><br>${w.hand.map(c => card(c)).join('')}<br>${w.points} in hand, +${w.add}, total ${w.score}${w.score >= 100 ? ' (out)' : ''}</p>`).join('')}
      ${x.winners ? `<h2>Winner: ${x.winners.map(n).join(' and ')}</h2>` : ''}${host ? btn(x.winners ? 'Back to lobby' : 'Next round', 'next') : 'Waiting for the host.'}</div>`;
    return;
  }
  const mine = g.turn === me, picking = mine && g.phase === 'draw';
  const points = g.hand.reduce((t, c) => t + Math.min(c % 13 + 1, 10), 0);
  app.innerHTML = `<div class="bar"><span>${top}</span></div><div class="table"><div class="seats">${seats}</div>
    <div class="mid">${card(g.top, 'data-a="pile"', picking ? 'ring' : '')}${g.pending.map(c => card(c)).join('')}
    <button class="card back ${picking ? 'ring' : ''}" data-a="deck" aria-label="Deck">${g.deck}</button></div>
    <h3 class="c">${mine ? (picking ? 'Pick from the deck or the open card' : 'Tap a card to lift it, tap again to throw') : esc(players[g.turn].name) + '’s turn'}</h3></div>
    <div class="log">${S.log.slice(-2).map(l => `<div><b>${esc(l.who)}</b> ${esc(l.text)}</div>`).join('')}</div>
    <div class="hand">${g.hand.map(c => card(c, `data-c="${c}"`)).join('')}</div>
    <div class="bar"><span>${esc(players[me].name)}<br>Hand value ${points}, score ${players[me].score}</span>${btn('Jhyaap', 'show', 'jh ' + (mine && !picking && points <= 5 ? '' : 'dim'))}</div>`;
}
app.onclick = e => {
  ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
  const b = e.target.closest('[data-c],[data-a]');
  if (!b) return;
  if (b.dataset.c) {
    const c = +b.dataset.c, g = S.game;
    if (sel.has(c) && g.turn === S.me && g.phase === 'discard') return void (ready() && io_.emit('act', { type: 'discard', ids: [...sel] }));
    sel.has(c) ? sel.delete(c) : sel.add(c); play('tap'); render();
    if (sel.has(c)) app.querySelector(`[data-c="${c}"]`).animate([{ transform: 'none' }, { transform: 'translateY(-16px)' }], 150);
    return;
  }
  const [a, i] = b.dataset.a.split(':'), val = id => document.getElementById(id)?.value;
  msg.textContent = '';
  const mineNow = S?.game && S.game.turn === S.me;
  if ((a === 'deck' || a === 'pile') && !(mineNow && S.game.phase === 'draw' && ready())) return;
  if (a === 'show' && !(mineNow && S.game.phase === 'discard' && ready())) return;
  if (val('name') !== undefined) myName = val('name');
  if (a === 'go') { screen = i; render(); }
  else if (a === 'solo') {
    const n = +val('bots'), level = val('level');
    io_.emit('create', { name: myName });
    for (let k = 0; k < n; k++) io_.emit('addBot', { level });
    io_.emit('start');
  }
  else if (a === 'create') io_.emit('create', { name: val('name') });
  else if (a === 'join') io_.emit('join', { name: val('name'), code: val('code') });
  else if (a === 'copy') { const u = `${location.origin}/?room=${S.code}`; navigator.clipboard?.writeText(u).catch(() => {}); msg.textContent = u; }
  else if (a === 'exit') { try { localStorage.removeItem('dhumbal'); } catch {} location.href = '/'; }
  else if (a === 'mute') { mute = !mute; render(); }
  else if (a === 'info') msg.textContent = 'Throw first, then pick. For a set or run, lift each card, then tap a lifted card again. Call Jhyaap at 5 or less.';
  else if (a === 'addBot') io_.emit('addBot', { level: val('level') });
  else if (a === 'removeBot') io_.emit('removeBot', { i: +i });
  else if (a === 'deck' || a === 'pile') io_.emit('act', { type: 'draw', from: a });
  else if (a === 'show') io_.emit('act', { type: 'show' });
  else io_.emit(a);
};
let lastTap = 0;
const ready = () => Date.now() - lastTap > 400 && (lastTap = Date.now());
const rect = q => app.querySelector(q)?.getBoundingClientRect();
const move = (from, to) => `translate(${from.left - to.left}px, ${from.top - to.top}px)`;
function fly(html, from, to, ms, spin) {
  if (!from || !to) return;
  const d = document.createElement('div'); d.innerHTML = html;
  const el = d.firstElementChild;
  Object.assign(el.style, { position: 'fixed', left: to.left + 'px', top: to.top + 'px', margin: 0, zIndex: 9, pointerEvents: 'none' });
  document.body.append(el);
  el.animate([{ transform: move(from, to) }, { transform: `rotate(${spin}deg)` }], { duration: ms, easing: 'ease-in-out' }).onfinish = () => el.remove();
}
function animateMove(l, before, deck, open) {
  const mine = l.who === S.players[S.me].name;
  const seat = rect(`[data-n="${CSS.escape(l.who)}"]`);
  if (l.sound === 'throw') {
    app.querySelectorAll('.mid .card:not([data-a])').forEach((el, k) => {
      const c = S.game.pending[k];
      el.animate([{ opacity: 0 }, { opacity: 0 }], 400);
      fly(card(c), mine ? before[c] : seat, el.getBoundingClientRect(), 400, 8);
    });
  } else if (l.sound === 'pick') {
    const from = l.text.includes('deck') ? deck : open;
    if (!mine) return fly('<div class="card back"></div>', from, seat, 350, 0);
    app.querySelectorAll('[data-c]').forEach(el => {
      if (!before[el.dataset.c] && from)
        el.animate([{ transform: `${move(from, el.getBoundingClientRect())} rotateY(180deg)` }, { transform: 'none' }], { duration: 350, easing: 'ease-out' });
    });
  }
}
io_.on('state', n => {
  const l = n.log[n.log.length - 1], wasMine = S?.game?.turn === S?.me, fresh = S && l && l.id !== lastLog;
  const before = {};
  app.querySelectorAll('[data-c]').forEach(el => before[el.dataset.c] = el.getBoundingClientRect());
  const deck = rect('[data-a="deck"]'), open = rect('[data-a="pile"]');
  if (fresh) play(l.sound);
  lastLog = l?.id;
  if (S && !wasMine && n.game?.turn === n.me) setTimeout(() => play('turn'), 300);
  S = n; sel = new Set([...sel].filter(c => n.game?.hand.includes(c)));
  store.set({ code: n.code, token: n.token }); render();
  app.querySelectorAll('[data-c]').forEach(el => {
    const old = before[el.dataset.c];
    if (old) el.animate([{ transform: move(old, el.getBoundingClientRect()) }, {}], 250);
  });
  if (fresh && n.game && !n.game.result) animateMove(l, before, deck, open);
});
io_.on('oops', t => msg.textContent = t);
if (link) screen = 'private';
io_.on('connect', () => { const v = store.get(); if (v && (!link || link.toUpperCase() === v.code)) io_.emit('join', v); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
