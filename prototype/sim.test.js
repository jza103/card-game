// Random-play smoke test and rough stats: node prototype/sim.test.js
const assert = require('assert');
const G = require('./game.js');
function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
const stats = { wins: [0, 0], draw: 0, firstWins: 0, rounds: [0, 0, 0, 0] };
for (let g = 0; g < 2000; g++) {
  const r = rng(g + 1);
  const s = G.newGame({ rng: r });
  const first = s.turn;
  let steps = 0;
  while (s.winner === null) {
    assert(++steps < 500, 'game did not end');
    const hand = s.players[s.turn].hand;
    if (r() < 0.12 || !hand.length) { G.pass(s); continue; }
    const i = Math.floor(r() * hand.length);
    const t = G.legalTargets(s, i).targets;
    if (!t.length) { G.pass(s); continue; }
    G.play(s, i, t[Math.floor(r() * t.length)]);
    s.fronts.forEach((f) => f.units.forEach((side) => side.forEach((u) => assert(u.power > 0))));
  }
  if (s.winner === 'draw') stats.draw++; else { stats.wins[s.winner]++; if (s.winner === first) stats.firstWins++; }
  stats.rounds[s.round]++;
}
console.log('random play, 2000 games:', JSON.stringify(stats));
console.log('ok');
