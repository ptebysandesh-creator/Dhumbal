const io_ = io(), app = document.getElementById('app'), msg = document.getElementById('msg');
let S = null, sel = new Set();
const store = { get() { try { return JSON.parse(localStorage.dhumbal || 'null'); } catch { return null; } },
  set(v) { try { localStorage.dhumbal = JSON.stringify(v); } catch {} } };
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const label = c => ['A',2,3,4,5,6,7,8,9,10,'J','Q','K'][c % 13] + '♠♥♣♦'[c / 13 | 0];
const card = (c, a = '') => `<button class="card ${[1,3].includes(c / 13 | 0) ? 'red' : ''} ${sel.has(c) ? 'sel' : ''}" ${a}>${label(c)}</button>`;
const btn = (text, a, off) => `<button data-a="${a}" ${off ? 'disabled' : ''}>${text}</button>`;
const link = new URLSearchParams(location.search).get('room') || '';

function render() {
  if (!S) {
    app.innerHTML = `<h1>Dhumbal</h1><input id="name" placeholder="Your name" maxlength="14">${btn('Create room', 'create')}
      <p><input id="code" placeholder="Team code" maxlength="5" value="${esc(link)}">${btn('Join room', 'join')}</p>`;
    return;
  }
  const { game: g, players, me } = S, host = me === S.host;
  const board = `<table><tr><th>Player</th><th>Cards</th><th>Score</th></tr>${players.map((p, i) =>
    `<tr class="${g && g.turn === i && !g.result ? 'turn' : ''}"><td>${esc(p.name)}${i === me ? ' (you)' : ''}${p.online ? '' : ' (away)'}
    ${!g && host && p.bot ? btn('Remove', 'removeBot:' + i) : ''}</td><td>${g ? p.cards : ''}</td><td>${p.score}</td></tr>`).join('')}</table>`;
  if (!g) {
    app.innerHTML = `<h2>Team code: ${S.code}</h2>${btn('Copy invite link', 'copy')}${board}` +
      (host ? `<select id="level"><option>easy</option><option selected>medium</option><option>hard</option></select>
      ${btn('Add bot', 'addBot', players.length > 5)}${btn('Start game', 'start', players.length < 2)}` : '<p>Waiting for the host to start.</p>');
    return;
  }
  if (g.result) {
    const r = g.result, n = i => esc(players[i].name);
    app.innerHTML = `<h2>${n(r.caller)} called Show: ${r.success ? 'success' : 'failed, +30 penalty'}</h2>
      <table><tr><th>Player</th><th>Hand</th><th>Points</th><th>Added</th><th>Score</th></tr>${r.rows.map(x =>
      `<tr><td>${n(x.player)}</td><td>${x.hand.map(label).join(' ')}</td><td>${x.points}</td><td>+${x.add}</td><td>${x.score}${x.score >= 100 ? ' (out)' : ''}</td></tr>`).join('')}</table>
      ${r.winners ? `<h2>Winner: ${r.winners.map(n).join(' and ')}</h2>` : ''}
      ${host ? btn(r.winners ? 'Back to lobby' : 'Next round', 'next') : '<p>Waiting for the host.</p>'}`;
    return;
  }
  const mine = g.turn === me, drawing = mine && g.phase === 'draw';
  const points = g.hand.reduce((s, c) => s + Math.min(c % 13 + 1, 10), 0);
  app.innerHTML = `<p class="mid">Round ${g.round}, room ${S.code}</p>${board}
    <div class="table"><div><button class="card back" data-a="deck" ${drawing ? '' : 'disabled'}>${g.deck}</button><br>Draw pile</div>
    <div>${card(g.top, `data-a="pile" ${drawing ? '' : 'disabled'}`)}<br>Discard pile</div></div>
    <h3 class="mid">${mine ? (drawing ? 'Your turn: draw a card, or Show' : 'Choose cards to discard') : esc(players[g.turn].name) + '’s turn'}</h3>
    <div class="hand">${g.hand.map(c => card(c, `data-c="${c}"`)).join('')}</div>
    <p class="mid">Your points: ${points}<br>${btn('Discard', 'discard', !mine || drawing || !sel.size)}${btn('Show', 'show', !drawing || points > 5)}</p>`;
}
app.onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.c) { const c = +b.dataset.c; sel.has(c) ? sel.delete(c) : sel.add(c); return render(); }
  const [a, i] = b.dataset.a.split(':'), val = id => document.getElementById(id)?.value;
  msg.textContent = '';
  if (a === 'create') io_.emit('create', { name: val('name') });
  else if (a === 'join') io_.emit('join', { name: val('name'), code: val('code') });
  else if (a === 'copy') { const u = `${location.origin}/?room=${S.code}`; navigator.clipboard?.writeText(u).catch(() => {}); msg.textContent = u; }
  else if (a === 'addBot') io_.emit('addBot', { level: val('level') });
  else if (a === 'removeBot') io_.emit('removeBot', { i: +i });
  else if (a === 'deck' || a === 'pile') io_.emit('act', { type: 'draw', from: a });
  else if (a === 'discard') io_.emit('act', { type: 'discard', ids: [...sel] });
  else if (a === 'show') io_.emit('act', { type: 'show' });
  else io_.emit(a);
};
io_.on('state', s => {
  S = s; sel = new Set([...sel].filter(c => s.game?.hand.includes(c)));
  store.set({ code: s.code, token: s.token }); render();
});
io_.on('oops', t => msg.textContent = t);
io_.on('connect', () => {
  const v = store.get();
  if (v && (!link || link.toUpperCase() === v.code)) io_.emit('join', v);
  else if (!S) render();
  if (!S) render();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
