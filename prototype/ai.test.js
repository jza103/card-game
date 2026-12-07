// AI smoke test: node prototype/ai.test.js
const assert = require('assert');
const G = require('./game.js');
const AI = require('./ai.js');
function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
function randomMove(s, r) {
  const hand = s.players[s.turn].hand;
  if (r() < 0.12 || !hand.length) return { type: 'pass' };
  const i = Math.floor(r() * hand.length);
  const t = G.legalTargets(s, i).targets;
  return t.length ? { type: 'play', handIdx: i, target: t[Math.floor(r() * t.length)] } : { type: 'pass' };
}
function run(n, policies, factions) {
  const out = { wins: [0, 0], draw: 0, rounds: [0, 0, 0, 0], firstWins: 0 };
  for (let g = 0; g < n; g++) {
    const r = rng(g + 7);
    const s = G.newGame({ rng: r, factions });
    const first = s.turn; let steps = 0;
    while (s.winner === null) {
      assert(++steps < 500);
      const m = policies[s.turn](s, r);
      if (m.type === 'pass') G.pass(s); else G.play(s, m.handIdx, m.target);
    }
    if (s.winner === 'draw') out.draw++; else { out.wins[s.winner]++; if (s.winner === first) out.firstWins++; }
    out.rounds[s.round]++;
  }
  return out;
}
const ai = (s) => AI.chooseMove(s);
const N = 300;
const vsRandom = run(N, [ai, randomMove]);
console.log('AI (P1) vs random:', JSON.stringify(vsRandom));
assert(vsRandom.wins[0] > N * 0.8, 'AI should beat random play');
const vsRandom2 = run(N, [randomMove, ai]);
console.log('random vs AI (P2):', JSON.stringify(vsRandom2));
assert(vsRandom2.wins[1] > N * 0.8, 'AI should beat random play as either faction');
console.log('AI vs AI:', JSON.stringify(run(N, [ai, ai])));
console.log('AI vs AI, factions swapped:', JSON.stringify(run(N, [ai, ai], ['raiders', 'legion'])));
// Coach always gives a legal, described suggestion.
const s = G.newGame({ rng: rng(3) });
const c = AI.coach(s);
assert(c.text && c.why && c.flow.length >= 2);
console.log('coach sample:', c.text, '|', c.why);
console.log('ok');
