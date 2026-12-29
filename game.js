// Pure rules. Card id 0..51: rank = id%13+1, suit = floor(id/13).
const rank = c => c % 13 + 1, suit = c => Math.floor(c / 13);
const value = c => Math.min(rank(c), 10);
const total = h => h.reduce((s, c) => s + value(c), 0);
const LIMIT = 5, PENALTY = 35, OUT = 100;

const run = r => r.sort((a, b) => a - b).every((x, i) => !i || x === r[i - 1] + 1);
function validDiscard(cs) {
  if (cs.length === 1) return true;
  if (!cs.length) return false;
  if (cs.every(c => rank(c) === rank(cs[0]))) return true;
  const r = cs.map(rank).sort((a, b) => a - b);
  return cs.length >= 3 && cs.every(c => suit(c) === suit(cs[0])) && (run(r) || run(r.map(x => x === 1 ? 14 : x)));
}
function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function startRound(g) {
  g.deck = shuffle([...Array(52).keys()], g.rng);
  g.hands = g.scores.map(s => s < OUT ? g.deck.splice(0, 5) : []);
  g.pile = [g.deck.pop()]; g.open = [...g.pile];
  g.phase = 'discard'; g.pending = []; g.result = null; g.round++;
  if (g.scores[g.turn] >= OUT) advance(g);
}
function newGame(n, rng = Math.random) {
  const g = { rng, scores: Array(n).fill(0), turn: 0, round: 0 };
  startRound(g);
  return g;
}
function advance(g) {
  do g.turn = (g.turn + 1) % g.scores.length; while (g.scores[g.turn] >= OUT);
  g.phase = 'discard';
}
function check(g, p, phase) {
  if (g.phase !== phase || g.turn !== p) throw new Error('Not allowed right now');
}
function draw(g, p, from, card) {
  check(g, p, 'draw');
  let c;
  if (from === 'pile') {
    c = card ?? g.open.at(-1);
    if (!g.open.includes(c)) throw new Error('You can only pick from the last thrown cards');
    g.pile.splice(g.pile.lastIndexOf(c), 1);
  } else {
    if (!g.deck.length) g.deck = shuffle(g.pile.splice(0, g.pile.length - g.open.length || g.pile.length - 1), g.rng);
    c = g.deck.pop();
  }
  g.hands[p].push(c);
  g.pile.push(...g.pending); g.open = g.pending; g.pending = [];
  advance(g);
  return c;
}
function discard(g, p, ids) {
  check(g, p, 'discard');
  const h = g.hands[p];
  if (!Array.isArray(ids) || new Set(ids).size !== ids.length || !ids.every(c => h.includes(c)) || !validDiscard(ids))
    throw new Error('Throw one card, a same-rank set, or a same-suit run of 3+');
  g.hands[p] = h.filter(c => !ids.includes(c));
  const high = ids.some(c => rank(c) === 13) && new Set(ids.map(rank)).size > 1; // Q-K-A: ace goes on top
  const order = c => high && rank(c) === 1 ? 14 : rank(c);
  g.pending = [...ids].sort((a, b) => order(a) - order(b));
  g.phase = 'draw';
}
function show(g, p) {
  check(g, p, 'discard');
  if (total(g.hands[p]) > LIMIT) throw new Error('You need 5 points or less to Show');
  const alive = g.scores.map((s, i) => i).filter(i => g.scores[i] < OUT);
  const t = g.hands.map(total);
  const success = alive.every(i => i === p || t[i] > t[p]);
  const low = Math.min(...alive.map(i => t[i]));
  const rows = alive.map(i => {
    const add = i === p ? (success ? 0 : PENALTY) : (!success && t[i] === low ? 0 : t[i]);
    g.scores[i] += add;
    return { player: i, hand: g.hands[i], points: t[i], add, score: g.scores[i] };
  });
  const line = g.scores.map(() => null);
  rows.forEach(r => line[r.player] = r.add);
  (g.history ||= []).push(line);
  // the game ends as soon as anyone reaches 100; lowest total wins (ties share)
  let winners = null;
  if (alive.some(i => g.scores[i] >= OUT)) {
    const m = Math.min(...alive.map(i => g.scores[i]));
    winners = alive.filter(i => g.scores[i] === m);
  }
  g.result = { caller: p, success, rows, winners, history: g.history };
  g.turn = rows.find(r => r.points === low).player;
  g.phase = winners ? 'done' : 'over';
}
module.exports = { rank, suit, value, total, validDiscard, newGame, startRound, draw, discard, show, LIMIT };
