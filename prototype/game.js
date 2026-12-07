// Three Fronts: pure game logic (no DOM). Works in the browser and in Node.
// All card and objective data lives here so tuning is a data change.
(function (root) {
  'use strict';

  const RULES = {
    startingHand: 8,
    secondPlayerBonus: 1, // second player draws one extra card at the start
    drawBetweenRounds: 2,
    comebackDraw: 1, // player holding fewer fronts draws one extra
    handLimit: 10,
    decay: 1,
    maxRounds: 3,
    winHolds: 2, // hold this many fronts at the end of round 2 or later to win
  };

  // Objective rules, revealed up front, never random.
  const OBJECTIVES = [
    { id: 'tower', name: 'Watchtower', text: 'The first unit played here each round gets +2.' },
    { id: 'depot', name: 'Supply Depot', text: 'Holder draws 1 extra card between rounds.' },
    { id: 'fort', name: 'Old Fort', text: "Holder's units here do not decay." },
  ];

  // Abilities: rally, ambush, weaken, entrench, hitrun (units); recallOwn, recallAny (tactics).
  const CARDS = {
    shield: { name: 'Shieldbearer', power: 3 },
    pike: { name: 'Pikeman', power: 4 },
    veteran: { name: 'Veteran', power: 5 },
    warden: { name: 'Warden', power: 7 },
    scout: { name: 'Scout', power: 2 },
    sergeant: { name: 'Banner Sergeant', power: 2, ability: 'rally', text: 'Rally: other friendly units here get +1.' },
    stonewall: { name: 'Stonewall', power: 4, ability: 'entrench', text: 'Entrenched: does not decay.' },
    bastion: { name: 'Bastion', power: 6, ability: 'entrench', text: 'Entrenched: does not decay.' },
    ballista: { name: 'Ballista', power: 3, ability: 'weaken', text: 'Weaken: strongest enemy unit here gets -2.' },
    fallback: { name: 'Fall Back', tactic: 'recallOwn', text: 'Recall one of your units to your hand.' },

    raider: { name: 'Raider', power: 3 },
    outrider: { name: 'Outrider', power: 4 },
    brute: { name: 'Brute', power: 5 },
    warlord: { name: 'Warlord', power: 6 },
    ambusher: { name: 'Ambusher', power: 2, ability: 'ambush', text: 'Ambush: +3 if the enemy is ahead here when played.' },
    skirmisher: { name: 'Skirmisher', power: 3, ability: 'hitrun', text: 'Hit and run: returns to your hand at round end instead of decaying.' },
    saboteur: { name: 'Saboteur', power: 2, ability: 'weaken', text: 'Weaken: strongest enemy unit here gets -2.' },
    smoke: { name: 'Smoke Bomb', tactic: 'recallAny', text: "Recall any unit to its owner's hand." },
  };

  const FACTIONS = {
    legion: {
      name: 'Iron Legion',
      style: 'Fortifies: entrenched units and rallies make holds sticky.',
      deck: { shield: 4, pike: 3, veteran: 2, warden: 1, scout: 1, sergeant: 3, stonewall: 2, bastion: 1, ballista: 1, fallback: 2 },
    },
    raiders: {
      name: 'Ash Raiders',
      style: 'Recalls and redeploys: ambushes, hit-and-run and bounces break holds.',
      deck: { raider: 4, outrider: 3, brute: 2, warlord: 1, ambusher: 3, skirmisher: 2, saboteur: 2, smoke: 3 },
    },
  };

  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function buildDeck(factionId, rng) {
    const list = [];
    for (const [cardId, n] of Object.entries(FACTIONS[factionId].deck)) for (let i = 0; i < n; i++) list.push(cardId);
    return shuffle(list, rng);
  }

  function newGame(opts = {}) {
    const rng = opts.rng || Math.random;
    const factions = opts.factions || ['legion', 'raiders'];
    const first = opts.first ?? (rng() < 0.5 ? 0 : 1);
    const s = {
      round: 1,
      turn: first,
      starter: first,
      nextUid: 1,
      winner: null, // 0, 1, 'draw'
      log: [],
      players: factions.map((f, i) => ({
        name: `Player ${i + 1}`,
        faction: f,
        deck: buildDeck(f, rng),
        hand: [],
        passed: false,
      })),
      fronts: OBJECTIVES.map((o) => ({ obj: o, holder: null, units: [[], []], playedThisRound: false })),
    };
    const second = 1 - first;
    draw(s, first, RULES.startingHand);
    draw(s, second, RULES.startingHand + RULES.secondPlayerBonus);
    log(s, `Round 1. ${s.players[first].name} goes first; ${s.players[second].name} draws an extra card.`);
    return s;
  }

  function log(s, msg) { s.log.push(msg); }

  function draw(s, p, n) {
    const pl = s.players[p];
    let drawn = 0;
    while (n-- > 0 && pl.deck.length && pl.hand.length < RULES.handLimit) { pl.hand.push(pl.deck.pop()); drawn++; }
    return drawn;
  }

  function frontPower(front, p) { return front.units[p].reduce((a, u) => a + u.power, 0); }

  function holds(s, p) { return s.fronts.filter((f) => f.holder === p).length; }

  function findUnit(s, uid) {
    for (let fi = 0; fi < s.fronts.length; fi++)
      for (let p = 0; p < 2; p++) {
        const i = s.fronts[fi].units[p].findIndex((u) => u.uid === uid);
        if (i >= 0) return { fi, p, i, unit: s.fronts[fi].units[p][i] };
      }
    return null;
  }

  function removeDead(front) {
    for (let p = 0; p < 2; p++) front.units[p] = front.units[p].filter((u) => u.power > 0);
  }

  // What the current player may legally do with a hand card.
  // Returns { kind: 'front', targets: [frontIdx] } or { kind: 'unit', targets: [uid] }.
  function legalTargets(s, handIdx) {
    const p = s.turn;
    const card = CARDS[s.players[p].hand[handIdx]];
    if (!card) return { kind: 'none', targets: [] };
    if (!card.tactic) return { kind: 'front', targets: s.fronts.map((_, i) => i) };
    const targets = [];
    s.fronts.forEach((f) => {
      for (let q = 0; q < 2; q++) {
        if (card.tactic === 'recallOwn' && q !== p) continue;
        f.units[q].forEach((u) => targets.push(u.uid));
      }
    });
    return { kind: 'unit', targets };
  }

  // Play hand card `handIdx`; target is a front index for units, a unit uid for tactics.
  function play(s, handIdx, target) {
    if (s.winner !== null) throw new Error('Game over');
    applyCard(s, handIdx, target);
    advance(s);
  }

  // Resolve a card without passing the turn (used by play and by the AI's lookahead).
  function applyCard(s, handIdx, target) {
    const p = s.turn;
    const pl = s.players[p];
    if (pl.passed) throw new Error('Already passed');
    const cardId = pl.hand[handIdx];
    const card = CARDS[cardId];
    if (!card) throw new Error('No such card');
    const legal = legalTargets(s, handIdx);
    if (!legal.targets.includes(target)) throw new Error('Illegal target');
    pl.hand.splice(handIdx, 1);

    if (card.tactic) {
      const found = findUnit(s, target);
      s.fronts[found.fi].units[found.p].splice(found.i, 1);
      s.players[found.p].hand.push(found.unit.cardId);
      log(s, `${pl.name} plays ${card.name}: ${found.unit.name} returns to ${s.players[found.p].name}'s hand.`);
    } else {
      const front = s.fronts[target];
      const enemy = 1 - p;
      const unit = {
        uid: s.nextUid++, cardId, name: card.name, owner: p, power: card.power,
        entrench: card.ability === 'entrench', hitrun: card.ability === 'hitrun',
      };
      const notes = [];
      if (front.obj.id === 'tower' && !front.playedThisRound) { unit.power += 2; notes.push('Watchtower +2'); }
      if (card.ability === 'ambush' && frontPower(front, enemy) > frontPower(front, p)) { unit.power += 3; notes.push('Ambush +3'); }
      if (card.ability === 'rally' && front.units[p].length) { front.units[p].forEach((u) => u.power++); notes.push(`rallies ${front.units[p].length}`); }
      if (card.ability === 'weaken' && front.units[enemy].length) {
        const t = front.units[enemy].reduce((a, b) => (b.power > a.power ? b : a));
        t.power -= 2;
        notes.push(`weakens ${t.name}${t.power <= 0 ? ' (destroyed)' : ''}`);
        removeDead(front);
      }
      front.playedThisRound = true;
      front.units[p].push(unit);
      log(s, `${pl.name} plays ${card.name} (${unit.power}) at ${front.obj.name}${notes.length ? ' [' + notes.join(', ') + ']' : ''}.`);
    }
  }

  function pass(s) {
    if (s.winner !== null) throw new Error('Game over');
    const p = s.turn;
    s.players[p].passed = true;
    log(s, `${s.players[p].name} passes.`);
    advance(s);
  }

  function advance(s) {
    const other = 1 - s.turn;
    if (!s.players[other].passed) s.turn = other;
    if (s.players[0].passed && s.players[1].passed) return endRound(s);
    // Auto-pass a player who has nothing to play.
    if (s.players[s.turn].hand.length === 0) pass(s);
  }

  function endRound(s) {
    // 1. Capture: higher power takes the front; ties keep the current holder.
    s.fronts.forEach((f) => {
      const a = frontPower(f, 0), b = frontPower(f, 1);
      const before = f.holder;
      if (a > b) f.holder = 0; else if (b > a) f.holder = 1;
      const who = f.holder === null ? 'nobody' : s.players[f.holder].name;
      log(s, `${f.obj.name}: ${a} vs ${b}, held by ${who}${before !== f.holder ? ' (captured)' : ''}.`);
    });
    const h = [holds(s, 0), holds(s, 1)];

    // 2. Win check.
    if (s.round >= 2) {
      for (let p = 0; p < 2; p++) if (h[p] >= RULES.winHolds) s.winner = p;
    }
    if (s.winner === null && s.round >= RULES.maxRounds) {
      s.winner = h[0] > h[1] ? 0 : h[1] > h[0] ? 1 : 'draw';
    }
    if (s.winner !== null) {
      log(s, s.winner === 'draw' ? 'The match is a draw.' : `${s.players[s.winner].name} wins, holding ${h[s.winner]} fronts!`);
      return;
    }

    // 3. Decay and hit-and-run.
    s.fronts.forEach((f) => {
      for (let p = 0; p < 2; p++) {
        const keep = [];
        f.units[p].forEach((u) => {
          if (u.hitrun) { s.players[p].hand.push(u.cardId); return; }
          if (!u.entrench && !(f.obj.id === 'fort' && f.holder === p)) u.power -= RULES.decay;
          if (u.power > 0) keep.push(u);
        });
        f.units[p] = keep;
      }
      f.playedThisRound = false;
    });

    // 4. Draws.
    s.round++;
    for (let p = 0; p < 2; p++) {
      let n = RULES.drawBetweenRounds;
      if (s.fronts.some((f) => f.obj.id === 'depot' && f.holder === p)) n++;
      if (h[p] < h[1 - p]) n += RULES.comebackDraw;
      const got = draw(s, p, n);
      s.players[p].passed = false;
      log(s, `${s.players[p].name} draws ${got}.`);
    }

    // 5. The player holding more fronts starts (the other gets the last say); ties alternate.
    s.starter = h[0] > h[1] ? 0 : h[1] > h[0] ? 1 : 1 - s.starter;
    s.turn = s.starter;
    log(s, `Round ${s.round}. ${s.players[s.turn].name} goes first.`);
    if (s.players[s.turn].hand.length === 0) pass(s);
  }

  const api = { RULES, OBJECTIVES, CARDS, FACTIONS, newGame, play, pass, legalTargets, frontPower, holds, applyCard };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThreeFronts = api;
})(typeof window !== 'undefined' ? window : globalThis);
