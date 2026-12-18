// Campaign ladder, lethal puzzles, daily twists and achievements.
import { COLLECTIBLE } from './cards.js';
import { hashSeed } from './engine.js';

export const RANKS = [
  { id: 'bronze', icon: '🥉', name: { en: 'Bronze', zh: '青铜' } },
  { id: 'silver', icon: '🥈', name: { en: 'Silver', zh: '白银' } },
  { id: 'gold', icon: '🥇', name: { en: 'Gold', zh: '黄金' } },
  { id: 'platinum', icon: '💠', name: { en: 'Platinum', zh: '铂金' } },
  { id: 'diamond', icon: '💎', name: { en: 'Diamond', zh: '钻石' } },
  { id: 'legend', icon: '👑', name: { en: 'Legend', zh: '传说' } },
];

const OPPONENT_NAMES = [
  ['Pip the Squire', '侍从皮普'], ['Old Marta', '老玛尔塔'],
  ['Fenn the Lucky', '幸运芬恩'], ['Bram Coalhand', '布拉姆·煤手'],
  ['Sister Wren', '鹪鹩修女'],
  ['Captain Rook', '鲁克队长'], ['Vex Marlowe', '维克斯·马洛'],
  ['Thorn Mother', '荆棘之母'], ['Garrick Stone', '加里克·石头'],
  ['Lumen Adept', '流明行者'],
  ['The Ash Widow', '灰烬寡妇'], ['Sir Calloway', '卡洛韦爵士'],
  ['Mossback Elder', '苔背长老'], ['Knife Saint', '刀圣'],
  ['Dawn Confessor', '黎明忏悔者'],
  ['Pyre Lord Dain', '焚火领主戴恩'], ['Aegis Prime', '神盾首席'],
  ['Worldroot Voice', '世界根之声'], ['The Unseen Hand', '无形之手'],
  ['Seraph of Embers', '余烬炽天使'],
  ['Cinder Queen', '灰烬女王'], ['Bastion Eternal', '永恒堡垒'],
  ['Elder Yggra', '伊格拉长老'], ['Nyx Reborn', '尼克斯重生'],
  ['Solenne Ascendant', '升华的索伦'],
  ['Ignivar\'s Chosen', '铸龙选民'], ['The Last Knight', '最后的骑士'],
  ['First Tree\'s Wrath', '第一棵树的怒火'], ['Shadow of Nyx', '尼克斯之影'],
  ['Avatar of Dawn', '黎明化身'],
];

const STYLES = [
  { en: 'Aggro rush', zh: '快攻抢脸' },
  { en: 'Taunt wall', zh: '嘲讽墙' },
  { en: 'Big minions', zh: '大随从' },
  { en: 'Spell burst', zh: '法术爆发' },
  { en: 'Heal and outlast', zh: '治疗拖后期' },
];

const CLASS_ORDER = ['pyro', 'knight', 'verdant', 'shadow', 'radiant'];

export const CAMPAIGN = OPPONENT_NAMES.map((pair, i) => {
  const rankIndex = Math.floor(i / 5);
  const difficulty = rankIndex < 1 ? 'easy'
    : rankIndex < 3 ? 'normal'
      : rankIndex < 5 ? 'hard' : 'legend';
  return {
    index: i,
    name: { en: pair[0], zh: pair[1] },
    cls: CLASS_ORDER[i % 5],
    rank: RANKS[rankIndex],
    stars: (i % 5) + 1,
    difficulty,
    style: STYLES[i % 5],
    seed: 1000 + i * 7919,
    reward: 10 + i * 5,
  };
});

// Lethal puzzles: one turn, find exact lethal. Board entries are
// [cardId, atk, hp]; hand is card ids; mana is this turn's crystals.
export const PUZZLES = [
  {
    enemyHp: 6, mana: 3, hand: ['pyro-1'], board: [['neutral-9', 4, 3]],
    enemyBoard: [], cls: 'pyro', foeCls: 'knight',
    hint: { en: 'Bolt plus the Yeti is exactly 6.', zh: '火花箭加雪人正好 6 点。' },
  },
  {
    enemyHp: 8, mana: 5, hand: ['shadow-5'], board: [['neutral-8', 3, 4]],
    enemyBoard: [], cls: 'shadow', foeCls: 'verdant', heroPower: true,
    hint: { en: 'Charge in, then dagger up.', zh: '冲锋上场，再装备匕首。' },
  },
  {
    enemyHp: 10, mana: 6, hand: ['pyro-6', 'pyro-1'],
    board: [['neutral-13', 4, 5]], enemyBoard: [],
    cls: 'pyro', foeCls: 'shadow',
    hint: { en: 'Two spells and a swing: 4+2+4.', zh: '两个法术加一刀：4+2+4。' },
  },
  {
    enemyHp: 6, mana: 4, hand: ['neutral-7'],
    board: [['neutral-23', 6, 7]], enemyBoard: [['neutral-5', 2, 2]],
    cls: 'knight', foeCls: 'pyro',
    hint: { en: 'The Charge minion must trade into Taunt first.', zh: '冲锋随从先解掉嘲讽。' },
  },
  {
    enemyHp: 12, mana: 8, hand: ['pyro-13'],
    board: [['neutral-18', 5, 6]], enemyBoard: [],
    cls: 'pyro', foeCls: 'radiant', heroPower: true,
    hint: { en: 'Lance 6, minion 5, hero power 1.', zh: '长矛 6、随从 5、技能 1。' },
  },
  {
    enemyHp: 9, mana: 7, hand: ['neutral-17'],
    board: [['neutral-8', 3, 4]], enemyBoard: [],
    cls: 'verdant', foeCls: 'knight',
    hint: { en: 'Charge for 6, board for 3.', zh: '冲锋 6 点，场面 3 点。' },
  },
  {
    enemyHp: 5, mana: 2, hand: ['shadow-1'],
    board: [['neutral-8', 3, 4]], enemyBoard: [],
    cls: 'shadow', foeCls: 'pyro',
    hint: { en: 'Knives to the face.', zh: '飞刀直接打脸。' },
  },
  {
    enemyHp: 14, mana: 9, hand: ['neutral-28'],
    board: [['neutral-23', 6, 7]], enemyBoard: [],
    cls: 'knight', foeCls: 'shadow',
    hint: { en: '8 Charge plus 6 on board.', zh: '8 点冲锋加场上 6 点。' },
  },
  {
    enemyHp: 11, mana: 10, hand: ['pyro-6', 'pyro-13'],
    board: [['neutral-4', 2, 3]], enemyBoard: [],
    cls: 'pyro', foeCls: 'verdant',
    hint: { en: 'Burn spells total 10. The 2/3 finishes.', zh: '直伤共 10 点，2/3 收尾。' },
  },
  {
    enemyHp: 5, mana: 6, hand: ['knight-2'],
    board: [['neutral-23', 6, 7], ['neutral-9', 4, 3]],
    enemyBoard: [['neutral-15', 3, 6]],
    cls: 'knight', foeCls: 'radiant',
    hint: { en: 'Buff the 4/3 to 5/5, trade the 6/7 into Taunt, go face.', zh: '把 4/3 buff 成 5/5，6/7 解嘲讽，然后打脸。' },
  },
  {
    enemyHp: 6, mana: 5, hand: ['radiant-4'],
    board: [['neutral-13', 4, 5]], enemyBoard: [],
    cls: 'radiant', foeCls: 'shadow',
    hint: { en: 'Smite for 2, swing for 4.', zh: '惩击 2 点，攻击 4 点。' },
  },
  {
    enemyHp: 15, mana: 10, hand: ['neutral-42'],
    board: [['neutral-27', 7, 8]], enemyBoard: [],
    cls: 'verdant', foeCls: 'pyro', heroPower: true,
    hint: { en: 'Legendary Charge 7 + 7 + growth does not help. Count again: 7+7=14, need 1 more from… the board is bigger than it looks.', zh: '传说冲锋 7 加 7 还差 1 点，再数一遍。' },
    boardBoost: 1,
  },
  {
    enemyHp: 4, mana: 3, hand: ['coin', 'pyro-6'],
    board: [], enemyBoard: [],
    cls: 'pyro', foeCls: 'knight',
    hint: { en: 'The Coin unlocks the 4-damage lance.', zh: '幸运币让你能打出 4 点长矛。' },
  },
  {
    enemyHp: 13, mana: 8, hand: ['shadow-15'],
    board: [['neutral-18', 5, 6]], enemyBoard: [],
    cls: 'shadow', foeCls: 'radiant', heroPower: true,
    hint: { en: 'Charge 7, board 5, dagger 1.', zh: '冲锋 7、场面 5、匕首 1。' },
  },
  {
    enemyHp: 7, mana: 7, hand: ['verdant-4'],
    board: [['neutral-13', 4, 5]], enemyBoard: [],
    cls: 'verdant', foeCls: 'shadow',
    hint: { en: 'Buff to 6/7, hero power grows it to 7/8, swing.', zh: 'buff 成 6/7，技能滋长到 7/8，再攻击。' },
    heroPower: true,
  },
  {
    enemyHp: 7, mana: 6, hand: ['pyro-1', 'pyro-1'],
    board: [['neutral-8', 3, 4]], enemyBoard: [],
    cls: 'pyro', foeCls: 'knight',
    hint: { en: 'Two bolts and a swing.', zh: '两发火花箭加一刀。' },
  },
  {
    enemyHp: 16, mana: 10, hand: ['neutral-17', 'pyro-6'],
    board: [['neutral-23', 6, 7]], enemyBoard: [],
    cls: 'pyro', foeCls: 'verdant',
    hint: { en: '6 + 6 Charge + 4 burn.', zh: '6 加 6 点冲锋加 4 点直伤。' },
  },
  {
    enemyHp: 8, mana: 8, hand: ['shadow-8'],
    board: [['neutral-18', 5, 6], ['neutral-4', 2, 3]],
    enemyBoard: [['neutral-15', 3, 6]],
    cls: 'shadow', foeCls: 'knight',
    hint: { en: 'Destroy the Taunt, dagger up, everything goes face.', zh: '消灭嘲讽，装备匕首，全员打脸。' },
  },
  {
    enemyHp: 18, mana: 10, hand: ['neutral-28', 'pyro-1'],
    board: [['neutral-27', 7, 8]], enemyBoard: [],
    cls: 'pyro', foeCls: 'radiant', heroPower: true,
    hint: { en: '8 + 7 + 2 + 1 = 18. Every point counts.', zh: '8+7+2+1=18，一点都不能少。' },
  },
  {
    enemyHp: 16, mana: 10, hand: ['neutral-42', 'pyro-1'],
    board: [['neutral-23', 6, 7]], enemyBoard: [],
    cls: 'pyro', foeCls: 'shadow', heroPower: true,
    hint: { en: '7 Charge + 6 board + 2 bolt + 1 spark.', zh: '7 冲锋 + 6 场面 + 2 火花箭 + 1 技能。' },
  },
];

export const TWISTS = [
  'doubleMana', 'randomKw', 'bigHands',
  'fragile', 'armored', 'cheapSpells',
];

export function dailySetup(dateKey) {
  const seed = hashSeed(`starforge-${dateKey}`);
  const twist = TWISTS[seed % TWISTS.length];
  const cls = CLASS_ORDER[Math.floor(seed / 7) % 5];
  const difficulty = ['normal', 'hard', 'hard', 'legend'][seed % 4];
  return { seed, twist, cls, difficulty, dateKey };
}

export function todayKey(now) {
  const d = now || new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function ach(id, icon, en, zh, descEn, descZh, test) {
  return {
    id, icon,
    name: { en, zh },
    desc: { en: descEn, zh: descZh },
    test,
  };
}

export const ACHIEVEMENTS = [
  ach('first-win', '🏆', 'First Blood', '首胜', 'Win your first duel.', '赢下第一场对决。',
    (s) => s.stats.wins >= 1),
  ach('wins-5', '⭐', 'Getting Warm', '渐入佳境', 'Win 5 duels.', '赢下 5 场对决。',
    (s) => s.stats.wins >= 5),
  ach('wins-10', '🌟', 'Arena Regular', '竞技场常客', 'Win 10 duels.', '赢下 10 场对决。',
    (s) => s.stats.wins >= 10),
  ach('wins-25', '💫', 'Starforged', '星铸之人', 'Win 25 duels.', '赢下 25 场对决。',
    (s) => s.stats.wins >= 25),
  ach('wins-50', '👑', 'Living Legend', '活着的传说', 'Win 50 duels.', '赢下 50 场对决。',
    (s) => s.stats.wins >= 50),
  ach('games-10', '🎴', 'Card Sharp', '牌桌老手', 'Play 10 duels.', '进行 10 场对决。',
    (s) => s.stats.games >= 10),
  ach('games-30', '🃏', 'Marathon Duelist', '马拉松决斗者', 'Play 30 duels.', '进行 30 场对决。',
    (s) => s.stats.games >= 30),
  ach('streak-3', '🔥', 'On Fire', '手感火热', 'Win 3 in a row.', '三连胜。',
    (s) => s.stats.bestStreak >= 3),
  ach('streak-5', '🌋', 'Unstoppable', '势不可挡', 'Win 5 in a row.', '五连胜。',
    (s) => s.stats.bestStreak >= 5),
  ach('streak-8', '☄', 'Meteor Streak', '流星连胜', 'Win 8 in a row.', '八连胜。',
    (s) => s.stats.bestStreak >= 8),
  ach('campaign-5', '🥉', 'Bronze Breaker', '青铜突破者', 'Beat 5 campaign foes.', '击败 5 位战役对手。',
    (s) => Object.keys(s.campaignWins).length >= 5),
  ach('campaign-15', '🥇', 'Gold Standard', '黄金标准', 'Beat 15 campaign foes.', '击败 15 位战役对手。',
    (s) => Object.keys(s.campaignWins).length >= 15),
  ach('campaign-30', '🏰', 'Ladder Champion', '梯队冠军', 'Beat all 30 campaign foes.', '击败全部 30 位战役对手。',
    (s) => Object.keys(s.campaignWins).length >= 30),
  ach('puzzle-1', '🧩', 'Sharp Eye', '慧眼', 'Solve a lethal puzzle.', '解开一道残局。',
    (s) => Object.keys(s.puzzleStars).length >= 1),
  ach('puzzle-10', '🎯', 'Lethal Calculator', '斩杀计算器', 'Solve 10 puzzles.', '解开 10 道残局。',
    (s) => Object.keys(s.puzzleStars).length >= 10),
  ach('puzzle-20', '♟', 'Grandmaster', '棋圣', 'Solve all 20 puzzles.', '解开全部 20 道残局。',
    (s) => Object.keys(s.puzzleStars).length >= 20),
  ach('daily-1', '📅', 'Daily Ritual', '每日仪式', 'Win a daily duel.', '赢下一场每日对决。',
    (s) => Object.values(s.daily).some((v) => v === 'win')),
  ach('daily-7', '🗓', 'Week of Stars', '星辰一周', 'Win 7 daily duels.', '赢下 7 场每日对决。',
    (s) => Object.values(s.daily).filter((v) => v === 'win').length >= 7),
  ach('collect-50', '📚', 'Collector', '收藏家', 'Own 50 different cards.', '拥有 50 种不同卡牌。',
    (s) => Object.keys(s.owned).length >= 50),
  ach('collect-100', '🗄', 'Archivist', '档案员', 'Own 100 different cards.', '拥有 100 种不同卡牌。',
    (s) => Object.keys(s.owned).length >= 100),
  ach('collect-all', '💎', 'Completionist', '全收集', 'Own every card.', '集齐全部卡牌。',
    (s) => Object.keys(s.owned).length >= COLLECTIBLE.length),
  ach('damage-100', '💥', 'Heavy Hitter', '重炮手', 'Deal 100 total damage.', '累计造成 100 点伤害。',
    (s) => s.stats.damageDealt >= 100),
  ach('damage-500', '🌠', 'Starfall', '坠星', 'Deal 500 total damage.', '累计造成 500 点伤害。',
    (s) => s.stats.damageDealt >= 500),
  ach('big-turn', '⚡', 'One Big Turn', '爆发回合', 'Deal 15 damage in one turn.', '单回合造成 15 点伤害。',
    (s) => s.stats.biggestTurn >= 15),
  ach('fatigue-win', '⏳', 'Outlasted', '熬到最后', 'Win while the enemy fatigues.', '在对方疲劳时获胜。',
    (s) => Boolean(s.flags.fatigueWin)),
  ach('pyro-win', '🔥', 'Pyromancer', '炎术师', 'Win as Pyromancer.', '用炎术师获胜。',
    (s) => (s.stats.classWins.pyro || 0) >= 1),
  ach('knight-win', '⚔', 'Knight', '骑士', 'Win as Knight.', '用骑士获胜。',
    (s) => (s.stats.classWins.knight || 0) >= 1),
  ach('verdant-win', '🌿', 'Verdant Druid', '翠绿德鲁伊', 'Win as Verdant Druid.', '用翠绿德鲁伊获胜。',
    (s) => (s.stats.classWins.verdant || 0) >= 1),
  ach('shadow-win', '🗡', 'Shadow Rogue', '暗影潜行者', 'Win as Shadow Rogue.', '用暗影潜行者获胜。',
    (s) => (s.stats.classWins.shadow || 0) >= 1),
  ach('radiant-win', '☀', 'Radiant Priest', '圣光祭司', 'Win as Radiant Priest.', '用圣光祭司获胜。',
    (s) => (s.stats.classWins.radiant || 0) >= 1),
  ach('all-classes', '🌈', 'Fivefold Master', '五修大师', 'Win with all five classes.', '用五个职业各赢一场。',
    (s) => ['pyro', 'knight', 'verdant', 'shadow', 'radiant']
      .every((c) => (s.stats.classWins[c] || 0) >= 1)),
  ach('deck-builder', '🛠', 'Deck Architect', '构筑师', 'Save a custom deck.', '保存一套自定义牌组。',
    (s) => Object.keys(s.decks).length >= 1),
  ach('legend-win', '👑', 'Legend Slayer', '传说杀手', 'Beat a Legend AI.', '击败传说难度 AI。',
    (s) => Boolean(s.flags.legendWin)),
  ach('shards-200', '✨', 'Shard Hoarder', '星尘囤积者', 'Hold 200 star shards.', '持有 200 星尘。',
    (s) => s.shards >= 200),
];
