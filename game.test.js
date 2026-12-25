const test = require('node:test'), assert = require('node:assert');
const G = require('./game'), { botAction } = require('./bots');
const rig = hands => { const g = G.newGame(hands.length); g.hands = hands; return g; };
test('discard combinations', () => {
  assert(G.validDiscard([12, 25]));
  assert(G.validDiscard([0, 1, 2]));
  assert(!G.validDiscard([0, 1]));
  assert(!G.validDiscard([11, 12, 13]));
});
test('successful show', () => {
  const g = rig([[0, 1], [9, 10]]);
  G.show(g, 0);
  assert.deepStrictEqual(g.scores, [0, 20]);
});
test('tie penalises caller', () => {
  const g = rig([[2], [15]]);
  G.show(g, 0);
  assert.deepStrictEqual(g.scores, [33, 0]);
});
test('elimination ends game', () => {
  const g = rig([[0], [9]]);
  g.scores = [0, 95];
  G.show(g, 0);
  assert.deepStrictEqual(g.result.winners, [0]);
});
for (const level of ['easy', 'medium', 'hard']) test(level + ' bots finish games', () => {
  for (let k = 0; k < 20; k++) {
    const g = G.newGame(4);
    for (let n = 0; g.phase !== 'done'; n++) {
      assert(n < 50000, 'game stalled');
      if (g.phase === 'over') { G.startRound(g); continue; }
      const p = g.turn, a = botAction(g, p, level);
      a.type === 'draw' ? G.draw(g, p, a.from) : a.type === 'show' ? G.show(g, p) : G.discard(g, p, a.ids);
    }
  }
});
