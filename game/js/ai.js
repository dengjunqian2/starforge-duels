// Four-tier AI for Starforge Duels. Every tier only ever calls the
// engine's legal-move functions, so it cannot play an illegal card.
import { cardById } from './cards.js';
import {
  attackTargets, canAttackWith, canPlayCard, canUseHeroPower,
  cloneGame, effectiveCost, faceDamageAvailable, heroAttack,
  heroCanAttack, legalTargets, minionAttack, playCard, spellNeedsTarget,
  useHeroPower,
} from './engine.js';

export const DIFFICULTIES = ['easy', 'normal', 'hard', 'legend'];

function boardValue(game, side) {
  let value = 0;
  for (const m of game.players[side].board) {
    value += m.atk * 1.1 + m.hp;
    if (m.keywords.includes('taunt')) value += 1.2;
    if (m.keywords.includes('shield') && m.shieldUp) value += 1.5;
    if (m.keywords.includes('windfury')) value += m.atk * 0.6;
    if (m.keywords.includes('poisonous')) value += 1.5;
    if (m.keywords.includes('lifesteal')) value += 0.8;
    if (m.stealthUp) value += 0.5;
  }
  return value;
}

export function evaluate(game, side) {
  if (game.over) {
    if (game.winner === side) return 10000;
    if (game.winner === 'draw') return 0;
    return -10000;
  }
  const me = game.players[side];
  const foe = game.players[1 - side];
  let score = 0;
  score += (me.hp + me.armor) * 1.4;
  score -= (foe.hp + foe.armor) * 1.55;
  score += boardValue(game, side);
  score -= boardValue(game, 1 - side) * 1.05;
  score += me.hand.length * 0.7;
  score -= foe.hand.length * 0.5;
  if (me.weapon) score += me.weapon.atk * me.weapon.durability * 0.6;
  if (foe.weapon) score -= foe.weapon.atk * foe.weapon.durability * 0.5;
  // Reward having lethal set up next turn.
  if (faceDamageAvailable(game, side) >= foe.hp + foe.armor) score += 40;
  return score;
}

function chooseSpellTarget(game, side, card, difficulty, rng) {
  const needs = spellNeedsTarget(card);
  if (!needs) return null;
  const foe = 1 - side;
  if (needs === 'friendlyMinion') {
    const board = game.players[side].board;
    if (!board.length) return null;
    const best = board.slice().sort((a, b) => b.atk - a.atk)[0];
    return { side, uid: best.uid };
  }
  const foeBoard = game.players[foe].board.filter((m) => !m.stealthUp);
  const isDestroy = card.effect.includes('destroy');
  const isFreeze = card.effect.includes('freeze:t');
  const dmgMatch = card.effect.match(/dmg:(\d+)/);
  const dmg = dmgMatch ? Number(dmgMatch[1]) : 0;
  if (difficulty === 'easy' && rng() < 0.4) {
    const all = legalTargets(game, side, 'any');
    return all[Math.floor(rng() * all.length)];
  }
  if (isDestroy || isFreeze) {
    if (!foeBoard.length) {
      return isFreeze ? { side: foe, hero: true } : null;
    }
    const biggest = foeBoard.slice()
      .sort((a, b) => (b.atk + b.hp) - (a.atk + a.hp))[0];
    return { side: foe, uid: biggest.uid };
  }
  // Damage spell: kill the best minion it can kill, else go face
  // when the enemy is low or the spell is big.
  const killable = foeBoard
    .filter((m) => !m.shieldUp && m.hp <= dmg)
    .sort((a, b) => b.atk - a.atk);
  const foeHp = game.players[foe].hp + game.players[foe].armor;
  if (dmg >= foeHp) return { side: foe, hero: true };
  if (killable.length && (difficulty !== 'easy' || rng() < 0.7)) {
    return { side: foe, uid: killable[0].uid };
  }
  if (foeHp <= 12 || dmg >= 5) return { side: foe, hero: true };
  if (foeBoard.length) {
    const biggest = foeBoard.slice().sort((a, b) => b.atk - a.atk)[0];
    return { side: foe, uid: biggest.uid };
  }
  return { side: foe, hero: true };
}

function cardPlayScore(game, side, card, difficulty) {
  const foe = 1 - side;
  let score = effectiveCost(game, side, card) * 2;
  if (card.type === 'minion') {
    score += card.atk + card.hp;
    score += card.keywords.length * 1.2;
    if (card.keywords.includes('charge')) score += 2;
    if (card.keywords.includes('taunt') && game.players[side].hp < 15) {
      score += 3;
    }
  } else if (card.type === 'spell') {
    const foeBoard = game.players[foe].board.length;
    if (card.effect.includes('aoe')) score += foeBoard * 2.2;
    if (card.effect.includes('draw')) score += 2;
    if (card.effect.includes('destroy')) score += 3;
    if (card.effect.includes('buffAll')) {
      score += game.players[side].board.length * 1.8;
    }
    if (difficulty === 'legend' && card.effect.includes('aoe')
      && foeBoard < 2 && game.players[side].hp > 12) {
      score -= 6; // hold the board clear
    }
    if (difficulty === 'hard' || difficulty === 'legend') {
      if (card.effect.includes('destroy')
        && !game.players[foe].board.some((m) => m.atk + m.hp >= 8)) {
        score -= 4; // hold hard removal
      }
    }
  } else if (card.type === 'weapon') {
    score += card.atk * card.hp;
    if (game.players[side].weapon) score -= 4;
  }
  return score;
}

function tryPlayCards(game, side, difficulty, rng, actions) {
  let guard = 0;
  while (guard < 12 && !game.over) {
    guard += 1;
    const p = game.players[side];
    const options = [];
    for (let i = 0; i < p.hand.length; i += 1) {
      const check = canPlayCard(game, side, i);
      if (!check.ok) continue;
      const card = check.card;
      const target = chooseSpellTarget(game, side, card, difficulty, rng);
      if (check.needs && !target) continue;
      let score = cardPlayScore(game, side, card, difficulty);
      if (difficulty === 'easy') score += rng() * 6 - 2;
      if (difficulty === 'legend') {
        // One-ply lookahead: simulate and grade the resulting board.
        const sim = cloneGame(game);
        const before = evaluate(sim, side);
        playCard(sim, side, i, target);
        score += (evaluate(sim, side) - before) * 0.8;
      }
      options.push({ i, card, target, score });
    }
    if (!options.length) return;
    options.sort((a, b) => b.score - a.score);
    const best = options[0];
    if (difficulty !== 'easy' && best.score < 1) return;
    const result = playCard(game, side, best.i, best.target);
    if (!result.ok) return;
    actions.push({ type: 'play', cardId: best.card.id });
  }
}

function chooseAttackTarget(game, side, attacker, difficulty, rng) {
  const foe = 1 - side;
  const targets = attackTargets(game, side);
  const foeHp = game.players[foe].hp + game.players[foe].armor;
  const atk = attacker.atk;
  const hasTaunt = targets.every((tgt) => !tgt.hero);
  if (difficulty === 'easy' && rng() < 0.45) {
    return targets[Math.floor(rng() * targets.length)];
  }
  if (!hasTaunt && atk >= foeHp) return { side: foe, hero: true };
  // Favourable trades: kill a minion and survive, or trade up.
  let bestTrade = null;
  let bestGain = 0;
  for (const tgt of targets) {
    if (tgt.hero) continue;
    const defender = game.players[foe].board.find((m) => m.uid === tgt.uid);
    if (!defender) continue;
    const kills = defender.shieldUp
      ? attacker.keywords.includes('poisonous')
      : defender.hp <= atk || attacker.keywords.includes('poisonous');
    const survives = attacker.shieldUp || defender.atk < attacker.hp;
    let gain = 0;
    if (kills) gain += defender.atk + defender.hp;
    if (kills && survives) gain += 4;
    if (!kills && defender.shieldUp) gain += 1; // pop shield
    if (defender.keywords.includes('taunt')) gain += 2;
    if (difficulty === 'normal' || difficulty === 'hard'
      || difficulty === 'legend') {
      if (!kills && !survives) gain -= 3;
    }
    gain -= attacker.atk * 0.2;
    if (gain > bestGain) {
      bestGain = gain;
      bestTrade = tgt;
    }
  }
  const aggressive = foeHp <= 14 || difficulty === 'easy';
  if (bestTrade && (bestGain >= 4 || hasTaunt || !aggressive)) {
    return bestTrade;
  }
  if (hasTaunt) return targets[0];
  return { side: foe, hero: true };
}

function tryAttacks(game, side, difficulty, rng, actions) {
  let guard = 0;
  while (guard < 20 && !game.over) {
    guard += 1;
    const ready = game.players[side].board
      .filter((m) => canAttackWith(game, side, m));
    if (!ready.length) break;
    // Attack with the smallest first so big minions keep options.
    ready.sort((a, b) => a.atk - b.atk);
    const attacker = ready[0];
    const target = chooseAttackTarget(game, side, attacker, difficulty, rng);
    const result = minionAttack(game, side, attacker.uid, target);
    if (!result.ok) break;
    actions.push({ type: 'attack', uid: attacker.uid, target });
  }
  if (!game.over && heroCanAttack(game, side)) {
    const p = game.players[side];
    const fakeAttacker = { atk: p.weapon.atk, hp: p.hp, keywords: p.weapon.keywords, shieldUp: false };
    const target = chooseAttackTarget(game, side, fakeAttacker, difficulty, rng);
    // Avoid suicidal hero trades on higher difficulties.
    const defender = target.hero ? null
      : game.players[1 - side].board.find((m) => m.uid === target.uid);
    const suicidal = defender && defender.atk >= p.hp + p.armor;
    if (!suicidal || difficulty === 'easy') {
      const result = heroAttack(game, side, target);
      if (result.ok) actions.push({ type: 'heroAttack', target });
    }
  }
}

function tryHeroPower(game, side, difficulty, rng, actions) {
  const check = canUseHeroPower(game, side);
  if (!check.ok) return;
  const foe = 1 - side;
  const power = check.power;
  let target = null;
  if (power.kind === 'damage') {
    const killable = game.players[foe].board
      .filter((m) => !m.stealthUp && !m.shieldUp && m.hp <= power.amount)
      .sort((a, b) => b.atk - a.atk);
    if (killable.length && difficulty !== 'easy') {
      target = { side: foe, uid: killable[0].uid };
    } else {
      target = { side: foe, hero: true };
    }
  } else if (power.kind === 'heal') {
    const hurt = game.players[side].board
      .filter((m) => m.hp < m.maxHp)
      .sort((a, b) => b.atk - a.atk);
    if (game.players[side].hp <= game.players[side].maxHp - 2) {
      target = { side, hero: true };
    } else if (hurt.length) {
      target = { side, uid: hurt[0].uid };
    } else {
      return; // nothing to heal, save the mana
    }
  }
  const result = useHeroPower(game, side, target);
  if (result.ok) actions.push({ type: 'heroPower' });
}

// Plays one full AI turn. Returns the list of actions taken so the UI
// can animate/log them. Caller ends the turn.
export function aiTakeTurn(game, side, difficulty) {
  const actions = [];
  const rng = game.rng;
  if (game.over || game.active !== side) return actions;
  // Lethal check first on hard/legend: if face damage suffices and
  // no taunt blocks, send everything face.
  const foe = 1 - side;
  const tauntUp = game.players[foe].board.some(
    (m) => m.keywords.includes('taunt') && !m.stealthUp,
  );
  const lethal = (difficulty === 'hard' || difficulty === 'legend')
    && !tauntUp
    && faceDamageAvailable(game, side)
      >= game.players[foe].hp + game.players[foe].armor;
  if (lethal) {
    tryPlayCards(game, side, difficulty, rng, actions);
    let guard = 0;
    while (guard < 20 && !game.over) {
      guard += 1;
      const ready = game.players[side].board
        .filter((m) => canAttackWith(game, side, m));
      if (!ready.length) break;
      minionAttack(game, side, ready[0].uid, { side: foe, hero: true });
      actions.push({ type: 'attack', target: { side: foe, hero: true } });
    }
    if (!game.over && heroCanAttack(game, side)) {
      heroAttack(game, side, { side: foe, hero: true });
      actions.push({ type: 'heroAttack' });
    }
    tryHeroPower(game, side, difficulty, rng, actions);
    return actions;
  }
  tryPlayCards(game, side, difficulty, rng, actions);
  tryAttacks(game, side, difficulty, rng, actions);
  // Spend leftover mana on hero power, then any newly playable cards
  // (e.g. after a draw), then attack with anything still ready.
  tryHeroPower(game, side, difficulty, rng, actions);
  tryPlayCards(game, side, difficulty, rng, actions);
  tryAttacks(game, side, difficulty, rng, actions);
  return actions;
}

// A cheap heuristic deck builder the campaign opponents use: curve-
// aware picks from the class pool with a difficulty-based quality.
export function buildAiDeck(cls, difficulty, rng, pool) {
  const quality = { easy: 0.45, normal: 0.7, hard: 0.9, legend: 1 }[difficulty];
  const scored = pool
    .filter((c) => c.cls === cls || c.cls === 'neutral')
    .map((card) => ({
      card,
      score: (card.atk + card.hp + card.keywords.length * 1.5
        + (card.type === 'spell' ? 4 : 0)) * (0.6 + rng() * 0.8)
        + (rng() < quality ? card.cost : 0),
    }))
    .sort((a, b) => b.score - a.score);
  const deck = [];
  const counts = new Map();
  for (const { card } of scored) {
    if (deck.length >= 30) break;
    const max = card.rarity === 'legendary' ? 1 : 2;
    const copies = Math.min(max, 30 - deck.length);
    for (let i = 0; i < copies; i += 1) deck.push(card.id);
    counts.set(card.id, copies);
  }
  return deck.slice(0, 30);
}

export function describeDifficulty(lang, difficulty) {
  return difficulty;
}

export { cardById };
