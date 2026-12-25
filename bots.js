const { rank, suit, value, total, validDiscard, LIMIT } = require('./game');

function groups(hand, drawn) {
  const out = [];
  for (let m = 1; m < 1 << hand.length; m++) {
    const g = hand.filter((_, i) => m >> i & 1);
    if (validDiscard(g) && !(g.length === 1 && g[0] === drawn)) out.push(g);
  }
  return out;
}
const pairs = (a, b) => rank(a) === rank(b) || (suit(a) === suit(b) && Math.abs(rank(a) - rank(b)) <= 2);

function bestDiscard(hand, drawn, level) {
  const score = g => {
    const rest = hand.filter(c => !g.includes(c));
    let s = total(rest);
    // hard: favour keeping cards that can combine later
    if (level === 'hard') rest.forEach((a, i) => rest.slice(i + 1).forEach(b => { if (pairs(a, b)) s -= 2; }));
    return s;
  };
  return groups(hand, drawn).sort((a, b) => score(a) - score(b))[0];
}

// Returns one action. Uses only public information plus the bot's own hand.
function botAction(g, p, level = 'medium', rng = Math.random) {
  const hand = g.hands[p];
  if (g.phase === 'discard') {
    if (level === 'easy' && rng() < 0.5) { // often misses sets and runs
      const ok = hand.filter(c => c !== g.drawn).sort((a, b) => value(b) - value(a));
      return { type: 'discard', ids: [ok[0]] };
    }
    return { type: 'discard', ids: bestDiscard(hand, g.drawn, level) };
  }
  if (total(hand) <= LIMIT) {
    const risky = level === 'hard' && total(hand) > 3 && g.hands.some((h, i) => i !== p && h.length && h.length <= 2);
    if (!risky) return { type: 'show' };
  }
  const top = g.pile[g.pile.length - 1];
  let take;
  if (level === 'easy') take = rng() < 0.3;
  else if (level === 'medium') take = value(top) <= 3 || hand.some(c => rank(c) === rank(top));
  else {
    const all = [...hand, top];
    take = value(top) <= 2 || groups(all, top).some(x => x.length > 1 && x.includes(top));
  }
  return { type: 'draw', from: take ? 'pile' : 'deck' };
}
module.exports = { botAction };
