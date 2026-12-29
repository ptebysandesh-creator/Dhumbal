const { rank, suit, value, total, validDiscard, LIMIT } = require('./game');

function groups(hand) {
  const out = [];
  for (let m = 1; m < 1 << hand.length; m++) {
    const g = hand.filter((_, i) => m >> i & 1);
    if (validDiscard(g)) out.push(g);
  }
  return out;
}
const pairs = (a, b) => rank(a) === rank(b) || (suit(a) === suit(b) && Math.abs(rank(a) - rank(b)) <= 2);

// Uses only public information plus the bot's own hand.
function botAction(g, p, level = 'medium', rng = Math.random) {
  const hand = g.hands[p];
  if (g.phase === 'discard') {
    const risky = level === 'hard' && total(hand) > 3 && g.hands.some((h, i) => i !== p && h.length && h.length <= 2);
    if (total(hand) <= LIMIT && !risky) return { type: 'show' };
    if (level === 'easy' && rng() < 0.5) return { type: 'discard', ids: [[...hand].sort((a, b) => value(b) - value(a))[0]] };
    // rare random throw: frees low cards so bots cannot deadlock a round
    if (rng() < 0.05) return { type: 'discard', ids: [hand[Math.floor(rng() * hand.length)]] };
    const score = x => {
      const rest = hand.filter(c => !x.includes(c));
      let s = total(rest) + 4 * rest.length; // fewer cards makes Jhyaap reachable
      if (level === 'hard') rest.forEach((a, i) => rest.slice(i + 1).forEach(b => { if (pairs(a, b)) s -= 1; }));
      return s;
    };
    return { type: 'discard', ids: groups(hand).sort((a, b) => score(a) - score(b))[0] };
  }
  // look at every card of the last throw, cheapest first
  const wanted = [...g.open].sort((a, b) => value(a) - value(b)).find(c => level === 'easy' ? rng() < 0.2
    : rng() < 0.7 && (value(c) <= 3 || hand.some(h => rank(h) === rank(c)) || (level === 'hard' && groups([...hand, c]).some(x => x.length > 1 && x.includes(c)))));
  return wanted === undefined ? { type: 'draw', from: 'deck' } : { type: 'draw', from: 'pile', card: wanted };
}
module.exports = { botAction };
