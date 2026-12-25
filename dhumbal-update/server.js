const express = require('express'), http = require('http'), crypto = require('crypto');
const { Server } = require('socket.io');
const G = require('./game');
const { botAction } = require('./bots');

const app = express(), server = http.createServer(app), io = new Server(server);
app.use(express.static(__dirname));
const rooms = new Map();
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => { let c; do c = Array.from({ length: 5 }, () => ABC[crypto.randomInt(ABC.length)]).join(''); while (rooms.has(c)); return c; };

function send(room) {
  const g = room.game;
  room.seats.forEach((s, me) => {
    if (!s.sid) return;
    io.to(s.sid).emit('state', {
      code: room.code, me, token: s.token, host: room.host, log: room.log || [],
      players: room.seats.map((x, i) => ({ name: x.name, bot: x.bot, online: !!(x.bot || x.sid),
        cards: g ? g.hands[i].length : 0, score: g ? g.scores[i] : 0 })),
      game: g && { turn: g.turn, phase: g.phase, round: g.round, top: g.pile[g.pile.length - 1],
        deck: g.deck.length, hand: g.hands[me], pending: g.pending, result: g.result }
    });
  });
  schedule(room);
}
// Bots move quickly; a disconnected human is auto-played after 30s.
function schedule(room) {
  clearTimeout(room.timer);
  const g = room.game;
  if (!g || !['draw', 'discard'].includes(g.phase) || !room.seats.some(s => s.sid)) return;
  const s = room.seats[g.turn];
  if (s.sid) return;
  room.timer = setTimeout(() => { apply(room, g.turn, botAction(g, g.turn, s.bot || 'medium')); send(room); }, s.bot ? 900 : 30000);
}
const name = c => ['A',2,3,4,5,6,7,8,9,10,'J','Q','K'][c % 13] + '♠♥♣♦'[c / 13 | 0];
function apply(room, p, a) {
  const g = room.game, who = room.seats[p]?.name;
  let text, sound;
  if (a.type === 'draw') {
    const c = G.draw(g, p, a.from);
    text = a.from === 'pile' ? `picked choice card ${name(c)}` : 'picked a card from the deck'; sound = 'pick';
  } else if (a.type === 'discard') { G.discard(g, p, a.ids); text = `threw ${g.pending.map(name).join(' ')}`; sound = 'throw'; }
  else if (a.type === 'show') { G.show(g, p); text = 'called Jhyaap!'; sound = 'jhyaap'; }
  else return;
  room.log = [...(room.log || []), { id: (room.seq = (room.seq || 0) + 1), who, text, sound }].slice(-4);
}
io.on('connection', sock => {
  let room, token;
  const me = () => room.seats.findIndex(s => s.token === token);
  const on = (ev, fn) => sock.on(ev, d => {
    try { fn(d || {}); if (room) send(room); } catch (e) { sock.emit('oops', e.message); }
  });
  const clean = n => String(n || '').trim().slice(0, 14) || 'Player';
  const sit = name => {
    token = crypto.randomUUID();
    room.seats.push({ name: clean(name), token, sid: sock.id });
  };
  const lobbyHost = () => { if (!room || me() !== room.host || room.game) throw new Error('Only the host can do that'); };
  on('create', d => {
    if (room) return;
    room = { code: newCode(), seats: [], host: 0 };
    rooms.set(room.code, room); sit(d.name);
  });
  on('join', d => {
    if (room) return;
    const r = rooms.get(String(d.code || '').toUpperCase().trim());
    if (!r) throw new Error('No room with that code');
    const old = d.token && r.seats.find(s => s.token === d.token);
    if (old) { room = r; token = old.token; old.sid = sock.id; return; }
    if (r.game) throw new Error('That game has already started');
    if (r.seats.length >= 6) throw new Error('Room is full');
    room = r; sit(d.name);
  });
  on('addBot', d => {
    lobbyHost();
    if (room.seats.length >= 6) throw new Error('Room is full');
    const level = ['easy', 'medium', 'hard'].includes(d.level) ? d.level : 'medium';
    room.seats.push({ name: `Bot ${room.seats.length + 1} (${level})`, bot: level });
  });
  on('removeBot', d => { lobbyHost(); if (room.seats[d.i]?.bot) room.seats.splice(d.i, 1); });
  on('start', () => {
    lobbyHost();
    if (room.seats.length < 2) throw new Error('Add at least one more player or bot');
    room.game = G.newGame(room.seats.length);
  });
  on('act', a => { if (room?.game) apply(room, me(), a); });
  on('next', () => {
    const g = room?.game;
    if (!g || me() !== room.host) return;
    if (g.phase === 'over') G.startRound(g);
    else if (g.phase === 'done') room.game = null;
  });
  sock.on('disconnect', () => {
    if (!room) return;
    const s = room.seats[me()];
    if (!s || s.sid !== sock.id) return;
    s.sid = null;
    const h = room.seats.findIndex(x => x.sid);
    if (h >= 0 && !room.seats[room.host].sid) room.host = h;
    send(room);
    const r = room;
    setTimeout(() => { if (!r.seats.some(x => x.sid)) { clearTimeout(r.timer); rooms.delete(r.code); } }, 30 * 60000);
  });
});
server.listen(process.env.PORT || 3000, () => console.log('Dhumbal on port ' + (process.env.PORT || 3000)));
