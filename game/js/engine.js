// Deterministic duel engine for Starforge Duels.
// Pure rules, no DOM: the UI and the AI both drive this state machine,
// and the headless verifier replays whole games through it.
import { cardById, heroByClass } from './cards.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

let uidCounter = 1;
export function nextUid() {
  uidCounter += 1;
  return uidCounter;
}

export function shuffle(rng, list) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makePlayer(cls, deckIds, rng) {
  const hero = heroByClass(cls);
  return {
    cls,
    heroId: hero.id,
    hp: 30,
    maxHp: 30,
    armor: 0,
    mana: 0,
    maxMana: 0,
    deck: shuffle(rng, deckIds),
    hand: [],
    board: [],
    weapon: null,
    fatigue: 0,
    powerUsed: false,
    heroAttacks: 0,
    heroFrozen: false,
    cardsPlayed: 0,
    damageDealt: 0,
    damageThisTurn: 0,
    biggestTurn: 0,
  };
}

export function createGame(options) {
  const rng = makeRng(options.seed || 1);
  const twist = options.twist || null;
  const game = {
    rng,
    seed: options.seed || 1,
    twist,
    turn: 0,
    active: 0,
    winner: null,
    over: false,
    log: [],
    events: [],
    startedAt: Date.now(),
    players: [
      makePlayer(options.playerCls, options.playerDeck, rng),
      makePlayer(options.enemyCls, options.enemyDeck, rng),
    ],
    mode: options.mode || 'quick',
    puzzle: options.puzzle || null,
  };
  if (twist === 'fragile') {
    for (const p of game.players) {
      p.hp = 20;
      p.maxHp = 20;
    }
  }
  if (twist === 'armored') {
    for (const p of game.players) p.armor = 10;
  }
  const firstHand = twist === 'bigHands' ? 6 : 3;
  const secondHand = twist === 'bigHands' ? 6 : 4;
  drawCards(game, 0, firstHand, true);
  drawCards(game, 1, secondHand, true);
  if (twist !== 'bigHands') game.players[1].hand.push('coin');
  startTurn(game, 0, true);
  return game;
}

function emit(game, event) {
  game.events.push(event);
}

export function logLine(game, side, key, detail) {
  game.log.push({ side, key, detail: detail || '', turn: game.turn });
  if (game.log.length > 200) game.log.shift();
}

export function startTurn(game, side, first) {
  game.active = side;
  if (side === 0) game.turn += 1;
  const p = game.players[side];
  p.biggestTurn = Math.max(p.biggestTurn, p.damageThisTurn);
  p.damageThisTurn = 0;
  const growth = game.twist === 'doubleMana' ? 2 : 1;
  p.maxMana = Math.min(10, p.maxMana + growth);
  p.mana = p.maxMana;
  p.powerUsed = false;
  p.heroAttacks = 0;
  if (p.heroFrozen) {
    p.heroFrozen = false;
    p.heroAttacks = 99;
  }
  for (const m of p.board) {
    m.sick = false;
    if (m.frozen) {
      m.frozen = false;
      m.attacksLeft = 0;
    } else {
      m.attacksLeft = m.keywords.includes('windfury') ? 2 : 1;
    }
  }
  logLine(game, side, 'log_turn', String(game.turn));
  if (!first) {
    drawCards(game, side, game.twist === 'bigHands' ? 2 : 1);
  }
  checkEnd(game);
}

export function endTurn(game) {
  if (game.over) return;
  const p = game.players[game.active];
  p.biggestTurn = Math.max(p.biggestTurn, p.damageThisTurn);
  startTurn(game, 1 - game.active, false);
}

export function drawCards(game, side, count, silent) {
  const p = game.players[side];
  for (let i = 0; i < count; i += 1) {
    if (game.over) return;
    if (p.deck.length === 0) {
      p.fatigue += 1;
      logLine(game, side, 'log_drawFatigue', String(p.fatigue));
      damageHero(game, side, p.fatigue, 1 - side);
      emit(game, { type: 'fatigue', side, amount: p.fatigue });
      continue;
    }
    const id = p.deck.pop();
    if (p.hand.length >= 10) {
      emit(game, { type: 'burn', side, cardId: id });
      continue;
    }
    p.hand.push(id);
    if (!silent) emit(game, { type: 'draw', side, cardId: id });
  }
}

export function effectiveCost(game, side, card) {
  let cost = card.cost;
  if (game.twist === 'cheapSpells' && card.type === 'spell') {
    cost = Math.max(0, cost - 1);
  }
  return cost;
}

export function summonMinion(game, side, cardId, stats) {
  const p = game.players[side];
  if (p.board.length >= 7) return null;
  const card = cardById(cardId);
  const minion = {
    uid: nextUid(),
    cardId,
    atk: stats ? stats.atk : card.atk,
    hp: stats ? stats.hp : card.hp,
    maxHp: stats ? stats.hp : card.hp,
    keywords: card ? card.keywords.slice() : [],
    sick: true,
    frozen: false,
    attacksLeft: 0,
    shieldUp: card ? card.keywords.includes('shield') : false,
    stealthUp: card ? card.keywords.includes('stealth') : false,
  };
  if (game.twist === 'randomKw') {
    const pool = ['taunt', 'shield', 'windfury', 'lifesteal', 'poisonous'];
    const kw = pool[Math.floor(game.rng() * pool.length)];
    if (!minion.keywords.includes(kw)) minion.keywords.push(kw);
    if (kw === 'shield') minion.shieldUp = true;
  }
  if (minion.keywords.includes('charge')) {
    minion.sick = false;
    minion.attacksLeft = minion.keywords.includes('windfury') ? 2 : 1;
  }
  p.board.push(minion);
  emit(game, { type: 'summon', side, uid: minion.uid, cardId });
  return minion;
}

export function tokenIdFor(atk, hp) {
  // Tokens borrow a neutral card shell for art/name purposes.
  if (atk <= 1 && hp <= 1) return 'neutral-0';
  if (atk <= 2 && hp <= 2) return 'neutral-4';
  if (atk <= 2) return 'neutral-3';
  if (atk <= 3) return 'neutral-9';
  return 'neutral-14';
}

export function damageHero(game, side, amount, sourceSide) {
  const p = game.players[side];
  let left = amount;
  if (p.armor > 0) {
    const absorbed = Math.min(p.armor, left);
    p.armor -= absorbed;
    left -= absorbed;
  }
  p.hp -= left;
  if (sourceSide !== undefined && sourceSide !== side) {
    const src = game.players[sourceSide];
    src.damageDealt += amount;
    src.damageThisTurn += amount;
  }
  emit(game, { type: 'heroDamage', side, amount });
  checkEnd(game);
}

export function healHero(game, side, amount) {
  const p = game.players[side];
  p.hp = Math.min(p.maxHp, p.hp + amount);
  emit(game, { type: 'heal', side, amount });
}

export function damageMinion(game, side, minion, amount, sourceSide) {
  if (amount <= 0) return;
  if (minion.shieldUp) {
    minion.shieldUp = false;
    logLine(game, side, 'log_shieldPop', '');
    emit(game, { type: 'shieldPop', side, uid: minion.uid });
    return;
  }
  minion.hp -= amount;
  emit(game, { type: 'minionDamage', side, uid: minion.uid, amount });
  if (sourceSide !== undefined && sourceSide !== side) {
    game.players[sourceSide].damageDealt += amount;
  }
}

export function checkDeaths(game) {
  let changed = true;
  let guard = 0;
  while (changed && guard < 20) {
    changed = false;
    guard += 1;
    for (let side = 0; side < 2; side += 1) {
      const p = game.players[side];
      const dead = p.board.filter((m) => m.hp <= 0);
      if (dead.length === 0) continue;
      changed = true;
      p.board = p.board.filter((m) => m.hp > 0);
      for (const m of dead) {
        const card = cardById(m.cardId);
        logLine(game, side, 'log_dies', m.cardId);
        emit(game, { type: 'death', side, uid: m.uid, cardId: m.cardId });
        if (card && card.deathrattle && m.keywords.includes('deathrattle')) {
          resolveEffect(game, side, card.deathrattle, null);
        }
      }
    }
  }
  checkEnd(game);
}

export function checkEnd(game) {
  if (game.over) return;
  const [a, b] = game.players;
  if (a.hp <= 0 && b.hp <= 0) {
    game.winner = 'draw';
    game.over = true;
  } else if (b.hp <= 0) {
    game.winner = 0;
    game.over = true;
  } else if (a.hp <= 0) {
    game.winner = 1;
    game.over = true;
  }
  if (game.over) {
    for (const p of game.players) {
      p.biggestTurn = Math.max(p.biggestTurn, p.damageThisTurn);
    }
    emit(game, { type: 'gameOver', winner: game.winner });
  }
}

// Target shape: { side, uid } for a minion, { side, hero:true } for hero.
export function findMinion(game, target) {
  if (!target || target.hero) return null;
  return game.players[target.side].board.find((m) => m.uid === target.uid) || null;
}

export function legalTargets(game, side, kind) {
  const targets = [];
  const foe = 1 - side;
  if (kind === 'any') {
    targets.push({ side, hero: true }, { side: foe, hero: true });
    for (const m of game.players[side].board) {
      targets.push({ side, uid: m.uid });
    }
    for (const m of game.players[foe].board) {
      if (!m.stealthUp) targets.push({ side: foe, uid: m.uid });
    }
  } else if (kind === 'minion') {
    for (const m of game.players[side].board) {
      targets.push({ side, uid: m.uid });
    }
    for (const m of game.players[foe].board) {
      if (!m.stealthUp) targets.push({ side: foe, uid: m.uid });
    }
  } else if (kind === 'friendlyMinion') {
    for (const m of game.players[side].board) {
      targets.push({ side, uid: m.uid });
    }
  }
  return targets;
}

export function spellNeedsTarget(card) {
  if (!card.effect) return null;
  if (/(^|\+)(dmg|freeze|destroy):t/.test(card.effect)) return 'anyOrMinion';
  if (/(^|\+)buff:[0-9,]+:t/.test(card.effect)) return 'friendlyMinion';
  if (card.effect.includes('dmg:') && card.effect.includes(':t')) return 'any';
  return null;
}

export function resolveEffect(game, side, code, target) {
  if (!code) return;
  const foe = 1 - side;
  for (const part of code.split('+')) {
    if (game.over) return;
    const [kind, arg] = part.split(':');
    const nums = arg && arg !== 't'
      ? arg.split(',').map(Number).filter((n) => !Number.isNaN(n))
      : [];
    switch (kind) {
      case 'dmg': {
        if (target && target.hero) {
          damageHero(game, target.side, nums[0], side);
        } else if (target) {
          const m = findMinion(game, target);
          if (m) damageMinion(game, target.side, m, nums[0], side);
        }
        break;
      }
      case 'aoe': {
        for (const m of game.players[foe].board.slice()) {
          damageMinion(game, foe, m, nums[0], side);
        }
        break;
      }
      case 'draw':
        drawCards(game, side, nums[0]);
        break;
      case 'heal':
        healHero(game, side, nums[0]);
        break;
      case 'healAll': {
        healHero(game, side, nums[0]);
        for (const m of game.players[side].board) {
          m.hp = Math.min(m.maxHp, m.hp + nums[0]);
        }
        break;
      }
      case 'buff': {
        const m = findMinion(game, target);
        if (m) {
          m.atk += nums[0];
          m.hp += nums[1];
          m.maxHp += nums[1];
          emit(game, { type: 'buff', side: target.side, uid: m.uid });
        }
        break;
      }
      case 'buffAll': {
        for (const m of game.players[side].board) {
          m.atk += nums[0];
          m.hp += nums[1];
          m.maxHp += nums[1];
        }
        emit(game, { type: 'buffAll', side });
        break;
      }
      case 'summon': {
        summonMinion(game, side, tokenIdFor(nums[0], nums[1]), {
          atk: nums[0], hp: nums[1],
        });
        break;
      }
      case 'freeze': {
        if (target && target.hero) {
          game.players[target.side].heroFrozen = true;
        } else if (target) {
          const m = findMinion(game, target);
          if (m) {
            m.frozen = true;
            logLine(game, target.side, 'log_freeze', m.cardId);
          }
        }
        break;
      }
      case 'freezeRand': {
        const board = game.players[foe].board;
        if (board.length) {
          const m = board[Math.floor(game.rng() * board.length)];
          m.frozen = true;
          logLine(game, foe, 'log_freeze', m.cardId);
        }
        break;
      }
      case 'armor':
        game.players[side].armor += nums[0];
        break;
      case 'mana':
        game.players[side].mana += nums[0];
        break;
      case 'destroy': {
        const m = findMinion(game, target);
        if (m) {
          m.hp = -999;
          m.shieldUp = false;
        }
        break;
      }
      case 'face':
        damageHero(game, foe, nums[0], side);
        break;
      case 'rand': {
        const board = game.players[foe].board.filter((m) => !m.stealthUp);
        const pickHero = board.length === 0 || game.rng() < 0.35;
        if (pickHero) {
          damageHero(game, foe, nums[0], side);
        } else {
          const m = board[Math.floor(game.rng() * board.length)];
          damageMinion(game, foe, m, nums[0], side);
        }
        break;
      }
      default:
        break;
    }
    checkDeaths(game);
  }
}

export function canPlayCard(game, side, handIndex) {
  if (game.over || game.active !== side) return { ok: false, why: 'turn' };
  const p = game.players[side];
  const card = cardById(p.hand[handIndex]);
  if (!card) return { ok: false, why: 'card' };
  if (effectiveCost(game, side, card) > p.mana) {
    return { ok: false, why: 'mana' };
  }
  if (card.type === 'minion' && p.board.length >= 7) {
    return { ok: false, why: 'board' };
  }
  const needs = spellNeedsTarget(card);
  if (needs === 'friendlyMinion' && p.board.length === 0) {
    return { ok: false, why: 'target' };
  }
  if (needs === 'anyOrMinion') {
    const anyMinion = game.players[0].board.length
      + game.players[1].board.length > 0;
    if (!anyMinion && !card.effect.includes('dmg:')) {
      return { ok: false, why: 'target' };
    }
  }
  return { ok: true, card, needs };
}

export function playCard(game, side, handIndex, target) {
  const check = canPlayCard(game, side, handIndex);
  if (!check.ok) return check;
  const p = game.players[side];
  const card = check.card;
  p.mana -= effectiveCost(game, side, card);
  p.hand.splice(handIndex, 1);
  p.cardsPlayed += 1;
  logLine(game, side, 'log_play', card.id);
  emit(game, { type: 'play', side, cardId: card.id });
  if (card.type === 'minion') {
    const m = summonMinion(game, side, card.id, null);
    if (m && card.battlecry) resolveEffect(game, side, card.battlecry, null);
  } else if (card.type === 'weapon') {
    p.weapon = {
      cardId: card.id,
      atk: card.atk,
      durability: card.hp,
      keywords: card.keywords.slice(),
    };
    logLine(game, side, 'log_weapon', card.id);
    emit(game, { type: 'weapon', side, cardId: card.id });
  } else {
    resolveEffect(game, side, card.effect, target);
  }
  checkDeaths(game);
  return { ok: true, card };
}

export function attackTargets(game, side) {
  const foe = 1 - side;
  const taunts = game.players[foe].board.filter(
    (m) => m.keywords.includes('taunt') && !m.stealthUp,
  );
  if (taunts.length) {
    return taunts.map((m) => ({ side: foe, uid: m.uid }));
  }
  const targets = [{ side: foe, hero: true }];
  for (const m of game.players[foe].board) {
    if (!m.stealthUp) targets.push({ side: foe, uid: m.uid });
  }
  return targets;
}

export function canAttackWith(game, side, minion) {
  return !game.over
    && game.active === side
    && minion.atk > 0
    && !minion.sick
    && !minion.frozen
    && minion.attacksLeft > 0;
}

function applyLifesteal(game, side, keywords, amount) {
  if (keywords.includes('lifesteal') && amount > 0) {
    healHero(game, side, amount);
  }
}

export function minionAttack(game, side, uid, target) {
  const p = game.players[side];
  const attacker = p.board.find((m) => m.uid === uid);
  if (!attacker || !canAttackWith(game, side, attacker)) {
    return { ok: false, why: 'cannot' };
  }
  const legal = attackTargets(game, side);
  const okTarget = legal.some((tgt) => (
    tgt.hero === target.hero && tgt.uid === target.uid && tgt.side === target.side
  ));
  if (!okTarget) return { ok: false, why: 'taunt' };
  attacker.attacksLeft -= 1;
  attacker.stealthUp = false;
  logLine(game, side, 'log_attack', attacker.cardId);
  emit(game, { type: 'attack', side, uid, target });
  if (target.hero) {
    damageHero(game, target.side, attacker.atk, side);
    applyLifesteal(game, side, attacker.keywords, attacker.atk);
  } else {
    const defender = findMinion(game, target);
    if (!defender) return { ok: false, why: 'target' };
    const defAtk = defender.atk;
    damageMinion(game, target.side, defender, attacker.atk, side);
    if (attacker.keywords.includes('poisonous') && defender.hp > 0) {
      defender.hp = -999;
      defender.shieldUp = false;
    }
    damageMinion(game, side, attacker, defAtk, target.side);
    if (defender.keywords.includes('poisonous') && attacker.hp > 0 && defAtk > 0) {
      attacker.hp = -999;
      attacker.shieldUp = false;
    }
    applyLifesteal(game, side, attacker.keywords, attacker.atk);
  }
  checkDeaths(game);
  return { ok: true };
}

export function heroCanAttack(game, side) {
  const p = game.players[side];
  return !game.over
    && game.active === side
    && p.weapon
    && p.weapon.atk > 0
    && p.heroAttacks < 1;
}

export function heroAttack(game, side, target) {
  const p = game.players[side];
  if (!heroCanAttack(game, side)) return { ok: false, why: 'cannot' };
  const legal = attackTargets(game, side);
  const okTarget = legal.some((tgt) => (
    tgt.hero === target.hero && tgt.uid === target.uid && tgt.side === target.side
  ));
  if (!okTarget) return { ok: false, why: 'taunt' };
  p.heroAttacks += 1;
  const atk = p.weapon.atk;
  logLine(game, side, 'log_attack', p.weapon.cardId);
  emit(game, { type: 'heroAttack', side, target });
  if (target.hero) {
    damageHero(game, target.side, atk, side);
  } else {
    const defender = findMinion(game, target);
    if (!defender) return { ok: false, why: 'target' };
    const defAtk = defender.atk;
    damageMinion(game, target.side, defender, atk, side);
    if (p.weapon.keywords.includes('poisonous') && defender.hp > 0) {
      defender.hp = -999;
      defender.shieldUp = false;
    }
    if (defAtk > 0) damageHero(game, side, defAtk, target.side);
  }
  applyLifesteal(game, side, p.weapon.keywords, atk);
  p.weapon.durability -= 1;
  if (p.weapon.durability <= 0) {
    emit(game, { type: 'weaponBreak', side, cardId: p.weapon.cardId });
    p.weapon = null;
  }
  checkDeaths(game);
  return { ok: true };
}

export function heroPowerInfo(game, side) {
  const hero = heroByClass(game.players[side].cls);
  return hero.power;
}

export function canUseHeroPower(game, side) {
  const p = game.players[side];
  if (game.over || game.active !== side) return { ok: false, why: 'turn' };
  if (p.powerUsed) return { ok: false, why: 'used' };
  if (p.mana < 2) return { ok: false, why: 'mana' };
  const power = heroPowerInfo(game, side);
  if (power.kind === 'summon' && p.board.length >= 7) {
    return { ok: false, why: 'board' };
  }
  return { ok: true, power };
}

export function useHeroPower(game, side, target) {
  const check = canUseHeroPower(game, side);
  if (!check.ok) return check;
  const p = game.players[side];
  const power = check.power;
  p.mana -= 2;
  p.powerUsed = true;
  logLine(game, side, 'log_heroPower', p.heroId);
  emit(game, { type: 'heroPower', side });
  switch (power.kind) {
    case 'damage':
      if (target && target.hero) damageHero(game, target.side, power.amount, side);
      else if (target) {
        const m = findMinion(game, target);
        if (m) damageMinion(game, target.side, m, power.amount, side);
      }
      break;
    case 'heal':
      if (target && target.hero) healHero(game, target.side, power.amount);
      else if (target) {
        const m = findMinion(game, target);
        if (m) m.hp = Math.min(m.maxHp, m.hp + power.amount);
      }
      break;
    case 'summon':
      summonMinion(game, side, tokenIdFor(power.atk, power.hp), {
        atk: power.atk, hp: power.hp,
      });
      break;
    case 'weapon':
      p.weapon = {
        cardId: 'shadow-6', atk: power.atk,
        durability: power.hp, keywords: [],
      };
      break;
    case 'grow': {
      if (p.board.length) {
        const m = p.board[Math.floor(game.rng() * p.board.length)];
        m.atk += 1;
        m.hp += 1;
        m.maxHp += 1;
        emit(game, { type: 'buff', side, uid: m.uid });
      } else {
        healHero(game, side, 2);
      }
      break;
    }
    default:
      break;
  }
  checkDeaths(game);
  return { ok: true };
}

export function concede(game, side) {
  if (game.over) return;
  logLine(game, side, 'log_concede', '');
  game.winner = 1 - side;
  game.over = true;
  emit(game, { type: 'gameOver', winner: game.winner });
}

// Total damage `side` could deal to the enemy hero right now,
// ignoring taunts (used for lethal checks and puzzle verification).
export function faceDamageAvailable(game, side) {
  const p = game.players[side];
  let total = 0;
  for (const m of p.board) {
    if (canAttackWith(game, side, m)) total += m.atk * m.attacksLeft;
  }
  if (heroCanAttack(game, side)) total += p.weapon.atk;
  let mana = p.mana;
  const plays = p.hand
    .map((id) => cardById(id))
    .filter(Boolean)
    .sort((a, b) => effectiveCost(game, side, a) - effectiveCost(game, side, b));
  for (const card of plays) {
    const cost = effectiveCost(game, side, card);
    if (cost > mana) continue;
    if (card.type === 'spell' && card.effect) {
      let dmg = 0;
      for (const part of card.effect.split('+')) {
        const [kind, arg] = part.split(':');
        if (kind === 'dmg' && part.endsWith(':t')) dmg += Number(arg);
        if (kind === 'face') dmg += Number(arg);
        if (kind === 'mana') mana += Number(arg);
      }
      if (dmg > 0) {
        total += dmg;
        mana -= cost;
      }
    }
    if (card.type === 'minion' && card.keywords.includes('charge')
      && p.board.length < 7 && cost <= mana) {
      total += card.atk;
      mana -= cost;
    }
    if (card.type === 'weapon' && !p.weapon && cost <= mana) {
      total += card.atk;
      mana -= cost;
    }
  }
  const power = heroPowerInfo(game, side);
  if (!p.powerUsed && mana >= 2 && power.kind === 'damage') total += power.amount;
  return total;
}

export function cloneGame(game) {
  const copy = JSON.parse(JSON.stringify({
    turn: game.turn,
    active: game.active,
    winner: game.winner,
    over: game.over,
    twist: game.twist,
    mode: game.mode,
    players: game.players,
    log: [],
  }));
  copy.rng = makeRng(987654321);
  copy.events = [];
  copy.seed = game.seed;
  copy.startedAt = game.startedAt;
  copy.puzzle = game.puzzle;
  return copy;
}
