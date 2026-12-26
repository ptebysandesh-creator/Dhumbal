const io_ = io(), app = document.getElementById('app'), msg = document.getElementById('msg');
let S = null, sel = new Set(), lastLog = null, mute = false, ac;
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
    app.innerHTML = `<div class="c"><h1>Dhumbal</h1><input id="name" placeholder="Your name" maxlength="14">${btn('Create room', 'create')}
      <p><input id="code" placeholder="Team code" maxlength="5" value="${esc(link)}">${btn('Join room', 'join')}</p></div>`;
    return;
  }
  const { game: g, players, me } = S, host = me === S.host;
  const top = `${btn('✕', 'exit')}${btn(mute ? '🔇' : '🔊', 'mute')}${btn('i', 'info')} Room ${S.code}`;
  // opponents in turn order; empty chairs fill the table
  const others = players.map((_, i) => (me + i) % players.length).slice(1);
  const seats = [0,1,2,3,4].map(k => {
    const i = others[k];
    if (i === undefined) return `<div class="seat">${!g && host ? btn('🪑 Add bot', 'addBot') : '🪑'}</div>`;
    const p = players[i];
    return `<div class="seat ${g && !g.result && g.turn === i ? 'turn' : ''}"><span class="av">${esc(p.name[0])}</span><br>${esc(p.name)}${p.online ? '' : ' (away)'}<br>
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
  app.innerHTML = `${top}<div class="seats">${seats}</div>
    <div class="mid">${card(g.top, 'data-a="pile"', picking ? 'ring' : '')}
    <div data-a="throw" class="${mine && !picking && sel.size ? 'ring' : ''}" style="min-width:90px;min-height:96px;display:flex;align-items:center;justify-content:center">${g.pending.map(c => card(c)).join('') || (mine && sel.size ? 'Tap to throw' : '')}</div>
    <button class="card back ${picking ? 'ring' : ''}" data-a="deck" aria-label="Deck">${g.deck}</button></div>
    <div class="log">${S.log.map(l => `<div><b>${esc(l.who)}</b> ${esc(l.text)}</div>`).join('')}</div>
    <h3 class="c">${mine ? (picking ? 'Pick from the deck or choice card' : 'Tap your cards, then tap the table') : esc(players[g.turn].name) + '’s turn'}</h3>
    <div class="hand">${g.hand.map(c => card(c, `data-c="${c}"`)).join('')}</div>
    <p class="c">${esc(players[me].name)}: hand value ${points}, score ${players[me].score}<br>${btn('Jhyaap', 'show', 'jh ' + (mine && !picking && points <= 5 ? '' : 'dim'))}</p>`;
}
app.onclick = e => {
  ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
  const b = e.target.closest('[data-c],[data-a]');
  if (!b) return;
  if (b.dataset.c) { const c = +b.dataset.c; sel.has(c) ? sel.delete(c) : sel.add(c); play('tap'); return render(); }
  const [a, i] = b.dataset.a.split(':'), val = id => document.getElementById(id)?.value;
  msg.textContent = '';
  if (a === 'create') io_.emit('create', { name: val('name') });
  else if (a === 'join') io_.emit('join', { name: val('name'), code: val('code') });
  else if (a === 'copy') { const u = `${location.origin}/?room=${S.code}`; navigator.clipboard?.writeText(u).catch(() => {}); msg.textContent = u; }
  else if (a === 'exit') { try { localStorage.removeItem('dhumbal'); } catch {} location.href = '/'; }
  else if (a === 'mute') { mute = !mute; render(); }
  else if (a === 'info') msg.textContent = 'Throw first, then pick. Sets and runs can be thrown together. Call Jhyaap at 5 or less.';
  else if (a === 'addBot') io_.emit('addBot', { level: val('level') });
  else if (a === 'removeBot') io_.emit('removeBot', { i: +i });
  else if (a === 'deck' || a === 'pile') io_.emit('act', { type: 'draw', from: a });
  else if (a === 'throw') { if (sel.size) io_.emit('act', { type: 'discard', ids: [...sel] }); }
  else if (a === 'show') io_.emit('act', { type: 'show' });
  else io_.emit(a);
};
io_.on('state', n => {
  const l = n.log[n.log.length - 1], wasMine = S?.game?.turn === S?.me;
  if (l && l.id !== lastLog) play(l.sound);
  lastLog = l?.id;
  if (S && !wasMine && n.game?.turn === n.me) setTimeout(() => play('turn'), 300);
  S = n; sel = new Set([...sel].filter(c => n.game?.hand.includes(c)));
  store.set({ code: n.code, token: n.token }); render();
});
io_.on('oops', t => msg.textContent = t);
io_.on('connect', () => { const v = store.get(); if (v && (!link || link.toUpperCase() === v.code)) io_.emit('join', v); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
