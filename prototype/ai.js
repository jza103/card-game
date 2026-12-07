// Three Fronts AI and coach. One-move lookahead with a hand-tuned score.
// It only reads public information plus its own hand: the opponent's cards and
// both decks are never inspected (only their sizes).
(function (root) {
  'use strict';
  const G = typeof module !== 'undefined' && module.exports ? require('./game.js') : root.ThreeFronts;

  // What a front and a card are worth, by round. Round 1 can't win the match, and
  // cards left over after round 3 are worth nothing.
  const FRONT = [0, 4, 7, 10];
  const CARD = [0, 3.5, 3, 0.4];
  const SAFE = 8; // a lead this big is treated as safe while the opponent can still act

  const clone = (s) => JSON.parse(JSON.stringify(s));

  // Who would hold each front if the round ended right now.
  function projected(s) {
    return s.fronts.map((f) => {
      const a = G.frontPower(f, 0), b = G.frontPower(f, 1);
      return a > b ? 0 : b > a ? 1 : f.holder;
    });
  }

  // Score a position for player `me`. mode:
  //   'final'   the round ends as it stands (both passed),
  //   'open'    both players can still act,
  //   'abandon' I have passed and the opponent can keep playing: assume they take
  //             every front I don't lead by a safe margin, as long as they have cards.
  function evaluate(s, me, mode) {
    const opp = 1 - me;
    const r = s.round;
    const proj = projected(s);
    const oppCards = s.players[opp].hand.length;
    let score = 0;
    const held = [0, 0];
    s.fronts.forEach((f, i) => {
      const margin = G.frontPower(f, me) - G.frontPower(f, opp);
      let owner = proj[i];
      if (mode === 'abandon' && oppCards > 0 && (owner !== me || margin < SAFE)) owner = opp;
      if (owner !== null && owner !== undefined) held[owner === me ? 0 : 1]++;
      let v = FRONT[r];
      if (f.obj.id === 'depot' && r < 3) v += CARD[r]; // the extra draw
      if (owner === me) score += mode === 'open' && margin < SAFE ? v * (0.5 + 0.5 * margin / SAFE) : v;
      else if (owner === opp) score -= mode === 'open' ? v * 0.8 : v;
      score += Math.max(-4, Math.min(4, margin)) * 0.15; // small preference for comfortable margins
    });
    if (r >= 2 && mode !== 'open') {
      if (held[1] >= 2) score -= 1000;
      else if (held[0] >= 2) score += 1000;
    }
    score += (s.players[me].hand.length - oppCards) * CARD[r];
    return score;
  }

  // Every legal move for the player to act, each with its score.
  function rankMoves(s) {
    const me = s.turn;
    const opp = 1 - me;
    const oppPassed = s.players[opp].passed;
    const moves = [{ type: 'pass', score: evaluate(s, me, oppPassed ? 'final' : 'abandon') }];
    s.players[me].hand.forEach((cid, i) => {
      if (s.players[me].hand.indexOf(cid) !== i) return; // identical cards: try once
      const legal = G.legalTargets(s, i);
      legal.targets.forEach((t) => {
        const c = clone(s);
        c.log = [];
        G.applyCard(c, i, t);
        // If the opponent has passed we keep the turn, so we will get to decide again.
        moves.push({ type: 'play', handIdx: i, target: t, cardId: cid, score: evaluate(c, me, 'open'), after: c });
      });
    });
    moves.sort((a, b) => b.score - a.score);
    return moves;
  }

  function chooseMove(s) { return rankMoves(s)[0]; }

  // ---------- Coach ----------

  const frontName = (s, i) => s.fronts[i].obj.name;

  function describe(s, m) {
    if (m.type === 'pass') return 'Pass this round';
    const card = G.CARDS[m.cardId];
    if (card.tactic) {
      const u = findUnit(s, m.target);
      return `${card.name} on ${u.owner === s.turn ? 'your' : 'their'} ${u.name} at ${frontName(s, u.fi)}`;
    }
    return `${card.name} at ${frontName(s, m.target)}`;
  }

  function findUnit(s, uid) {
    for (let fi = 0; fi < s.fronts.length; fi++)
      for (const side of s.fronts[fi].units) for (const u of side) if (u.uid === uid) return { ...u, fi };
    return null;
  }

  function reason(s, m) {
    const me = s.turn, opp = 1 - me;
    const before = projected(s);
    const oppPassed = s.players[opp].passed;
    const mine = before.filter((h) => h === me).length;
    if (m.type === 'pass') {
      if (oppPassed && mine >= 2 && s.round >= 2) return 'They have passed and you are ahead on 2 fronts. Passing ends the round and wins the match.';
      if (oppPassed) return 'They have passed. Another card here would not change enough, so keep it for later.';
      if (s.round === 1) return 'Round 1 cannot decide the match. Saving cards now means more power in rounds 2 and 3.';
      if (s.round === 3) return 'Nothing you can play changes who holds a front, so there is no point spending more.';
      return 'Your cards are worth more later than what they would win here.';
    }
    const after = projected(m.after);
    for (let i = 0; i < 3; i++) {
      const a = G.frontPower(m.after.fronts[i], me), b = G.frontPower(m.after.fronts[i], opp);
      if (before[i] !== me && after[i] === me) return `Takes ${frontName(s, i)}: you would lead ${a} to ${b}.`;
      if (before[i] === opp && after[i] !== opp) return `Breaks their hold on ${frontName(s, i)}.`;
    }
    let best = -1, gain = 0;
    for (let i = 0; i < 3; i++) {
      const d = (G.frontPower(m.after.fronts[i], me) - G.frontPower(m.after.fronts[i], opp)) -
        (G.frontPower(s.fronts[i], me) - G.frontPower(s.fronts[i], opp));
      if (d > gain) { gain = d; best = i; }
    }
    if (best >= 0) return `Widens your lead at ${frontName(s, best)} by ${gain}, so a single answer from them won't flip it.`;
    return 'The best of your options right now.';
  }

  // A short explanation of where the match stands and what happens next.
  function flow(s) {
    const me = s.turn, opp = 1 - me;
    const proj = projected(s);
    const names = (p) => s.fronts.filter((_, i) => proj[i] === p).map((f) => f.obj.name);
    const mine = names(me), theirs = names(opp);
    const lines = [];
    if (s.round === 1) lines.push('Round 1 of 3: no one can win yet, but fronts you take stay yours until they are taken back.');
    else if (s.round === 2) lines.push('Round 2 of 3: whoever holds 2 fronts when this round ends wins the match.');
    else lines.push('Round 3 of 3, the last: whoever holds more fronts at the end wins. Leftover cards are worth nothing now.');
    lines.push(`If the round ended now: you hold ${mine.join(', ') || 'nothing'}; they hold ${theirs.join(', ') || 'nothing'}.`);
    if (s.players[opp].passed) lines.push('They have passed, so you can keep playing until you pass too.');
    if (s.round < 3) {
      const hold = (p, id) => s.fronts.some((f, i) => f.obj.id === id && proj[i] === p);
      let n = G.RULES.drawBetweenRounds + (hold(me, 'depot') ? 1 : 0) + (mine.length < theirs.length ? 1 : 0);
      lines.push(`When both pass: fronts are scored, units lose 1 power, and you would draw ${n} cards (2, +1 for Supply Depot, +1 if you hold fewer fronts). No cards are drawn during a round.`);
    }
    return lines;
  }

  function coach(s) {
    const moves = rankMoves(s);
    const best = moves[0];
    return { move: best, text: describe(s, best), why: reason(s, best), flow: flow(s) };
  }

  const api = { chooseMove, rankMoves, evaluate, coach, describe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThreeFrontsAI = api;
})(typeof window !== 'undefined' ? window : globalThis);
