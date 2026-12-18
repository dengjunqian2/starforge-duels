// Persistent save: progress, decks, collection, achievements, stats.
// Stored in localStorage; export/import as portable text.
import { COLLECTIBLE } from './cards.js';
import { ACHIEVEMENTS } from './content.js';

const KEY = 'starforge-duels-save-v1';

export function defaultSave() {
  const owned = {};
  for (const card of COLLECTIBLE) {
    // Start owning every common plus a starter slice of rares,
    // so the collection has a real progress bar from day one.
    if (card.rarity === 'common') owned[card.id] = 2;
  }
  const rares = COLLECTIBLE.filter((c) => c.rarity === 'rare');
  rares.slice(0, 12).forEach((c) => {
    owned[c.id] = 1;
  });
  return {
    version: 1,
    settings: {
      lang: 'en',
      volume: 0.7,
      music: true,
      sound: true,
      animSpeed: 1,
      bigPreview: true,
    },
    shards: 50,
    xp: 0,
    owned,
    decks: {},
    campaignUnlocked: 0,
    campaignWins: {},
    puzzleStars: {},
    daily: {},
    achievements: [],
    flags: {},
    stats: {
      games: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      streak: 0,
      bestStreak: 0,
      totalTurns: 0,
      damageDealt: 0,
      biggestTurn: 0,
      classWins: {},
      classGames: {},
      cardPlays: {},
    },
    lastHero: 'kael',
    lastDifficulty: 'normal',
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw);
    return mergeSave(parsed);
  } catch (err) {
    return defaultSave();
  }
}

export function mergeSave(parsed) {
  const base = defaultSave();
  if (!parsed || parsed.version !== 1) return base;
  const merged = { ...base, ...parsed };
  merged.settings = { ...base.settings, ...(parsed.settings || {}) };
  merged.stats = { ...base.stats, ...(parsed.stats || {}) };
  merged.owned = parsed.owned || base.owned;
  merged.decks = parsed.decks || {};
  merged.campaignWins = parsed.campaignWins || {};
  merged.puzzleStars = parsed.puzzleStars || {};
  merged.daily = parsed.daily || {};
  merged.achievements = parsed.achievements || [];
  merged.flags = parsed.flags || {};
  return merged;
}

export function storeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch (err) {
    // Storage full/blocked: the game still runs for this session.
  }
}

export function resetSave() {
  try {
    localStorage.removeItem(KEY);
  } catch (err) {
    // ignore
  }
  return defaultSave();
}

export function exportSave(save) {
  const json = JSON.stringify(save);
  return btoa(unescape(encodeURIComponent(json)));
}

export function importSave(text) {
  try {
    const json = decodeURIComponent(escape(atob(text.trim())));
    const parsed = JSON.parse(json);
    if (!parsed || parsed.version !== 1) return null;
    return mergeSave(parsed);
  } catch (err) {
    return null;
  }
}

export function collectionProgress(save) {
  const owned = Object.keys(save.owned).length;
  return {
    owned,
    total: COLLECTIBLE.length,
    percent: Math.round((owned / COLLECTIBLE.length) * 100),
  };
}

export function levelInfo(save) {
  const level = Math.floor(Math.sqrt(save.xp / 50)) + 1;
  const currentBase = (level - 1) * (level - 1) * 50;
  const nextBase = level * level * 50;
  return {
    level,
    intoLevel: save.xp - currentBase,
    needed: nextBase - currentBase,
    percent: Math.min(100, Math.round(
      ((save.xp - currentBase) / (nextBase - currentBase)) * 100,
    )),
  };
}

// Grants a random unowned card (or shards if collection complete).
export function grantRandomCard(save, rng) {
  const unowned = COLLECTIBLE.filter((c) => !save.owned[c.id]);
  if (!unowned.length) {
    save.shards += 20;
    return null;
  }
  const card = unowned[Math.floor((rng || Math.random)() * unowned.length)];
  save.owned[card.id] = 1;
  return card;
}

export function checkAchievements(save) {
  const newly = [];
  for (const item of ACHIEVEMENTS) {
    if (save.achievements.includes(item.id)) continue;
    let ok = false;
    try {
      ok = item.test(save);
    } catch (err) {
      ok = false;
    }
    if (ok) {
      save.achievements.push(item.id);
      newly.push(item);
    }
  }
  return newly;
}

export function recordGame(save, result) {
  const stats = save.stats;
  stats.games += 1;
  stats.totalTurns += result.turns || 0;
  stats.damageDealt += result.damageDealt || 0;
  stats.biggestTurn = Math.max(stats.biggestTurn, result.biggestTurn || 0);
  stats.classGames[result.cls] = (stats.classGames[result.cls] || 0) + 1;
  if (result.outcome === 'win') {
    stats.wins += 1;
    stats.streak += 1;
    stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
    stats.classWins[result.cls] = (stats.classWins[result.cls] || 0) + 1;
  } else if (result.outcome === 'loss') {
    stats.losses += 1;
    stats.streak = 0;
  } else {
    stats.draws += 1;
    stats.streak = 0;
  }
  for (const cardId of result.cardsPlayed || []) {
    stats.cardPlays[cardId] = (stats.cardPlays[cardId] || 0) + 1;
  }
  save.xp += result.outcome === 'win' ? 30 : 12;
}
