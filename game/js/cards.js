// Card pool, heroes and deck recipes for Starforge Duels.
// Cards are defined as compact design rows and expanded into full
// definitions (bilingual name, rules text, flavour, art seed) at load.
import { t } from './i18n.js';

export const CLASSES = {
  pyro: {
    color: '#e25822', dark: '#7a2410', icon: '🔥',
    name: { en: 'Pyromancer', zh: '炎术师' },
  },
  knight: {
    color: '#d9a441', dark: '#7a5510', icon: '⚔',
    name: { en: 'Knight', zh: '骑士' },
  },
  verdant: {
    color: '#3f9e4d', dark: '#1d5527', icon: '🌿',
    name: { en: 'Verdant Druid', zh: '翠绿德鲁伊' },
  },
  shadow: {
    color: '#7b4bb7', dark: '#3c2066', icon: '🗡',
    name: { en: 'Shadow Rogue', zh: '暗影潜行者' },
  },
  radiant: {
    color: '#e8d44d', dark: '#8a7a14', icon: '☀',
    name: { en: 'Radiant Priest', zh: '圣光祭司' },
  },
  neutral: {
    color: '#8d99ae', dark: '#47536b', icon: '✦',
    name: { en: 'Neutral', zh: '中立' },
  },
};

export const HEROES = [
  {
    id: 'kael', cls: 'pyro', glyph: '🔥',
    name: { en: 'Kael Emberhand', zh: '凯尔·烬手' },
    title: { en: 'Voice of the Forge', zh: '熔炉之声' },
    power: {
      kind: 'damage', amount: 1, target: 'any',
      name: { en: 'Ember Spark', zh: '余烬火花' },
      text: { en: 'Deal 1 damage.', zh: '造成 1 点伤害。' },
    },
    bio: {
      en: 'Burn first, count ashes later.',
      zh: '先烧再说，灰烬慢慢数。',
    },
  },
  {
    id: 'branna', cls: 'knight', glyph: '🛡',
    name: { en: 'Ser Branna', zh: '布兰娜爵士' },
    title: { en: 'Oath of Dawn', zh: '黎明之誓' },
    power: {
      kind: 'summon', atk: 1, hp: 1, target: 'none',
      name: { en: 'Call Squire', zh: '召唤侍从' },
      text: { en: 'Summon a 1/1 Squire.', zh: '召唤一个 1/1 侍从。' },
    },
    bio: {
      en: 'A wall of shields, a heart of dawn.',
      zh: '盾墙如山，心向黎明。',
    },
  },
  {
    id: 'moss', cls: 'verdant', glyph: '🌿',
    name: { en: 'Elder Moss', zh: '苔翁长老' },
    title: { en: 'Root and Star', zh: '根与星辰' },
    power: {
      kind: 'grow', amount: 1, target: 'none',
      name: { en: 'Starroot Growth', zh: '星根滋长' },
      text: {
        en: 'Give a random friendly minion +1/+1 (or heal 2).',
        zh: '使一个随机友方随从 +1/+1（或恢复 2 点生命）。',
      },
    },
    bio: {
      en: 'The forest grows toward the stars.',
      zh: '森林向着星辰生长。',
    },
  },
  {
    id: 'vesper', cls: 'shadow', glyph: '🌙',
    name: { en: 'Vesper Nyx', zh: '维斯珀·尼克斯' },
    title: { en: 'Knife in the Dark', zh: '暗夜之刃' },
    power: {
      kind: 'weapon', atk: 1, hp: 2, target: 'none',
      name: { en: 'Shadow Dagger', zh: '暗影匕首' },
      text: { en: 'Equip a 1/2 dagger.', zh: '装备一把 1/2 匕首。' },
    },
    bio: {
      en: 'You will hear the coin, not the knife.',
      zh: '你只会听见硬币，听不见刀。',
    },
  },
  {
    id: 'solenne', cls: 'radiant', glyph: '☀',
    name: { en: 'Solenne Dawn', zh: '索伦·黎明' },
    title: { en: 'Keeper of Light', zh: '守光者' },
    power: {
      kind: 'heal', amount: 2, target: 'any',
      name: { en: 'Mend', zh: '治愈' },
      text: { en: 'Restore 2 Health.', zh: '恢复 2 点生命。' },
    },
    bio: {
      en: 'Every dawn is a second chance.',
      zh: '每个黎明都是一次重生。',
    },
  },
];

export function heroById(id) {
  return HEROES.find((h) => h.id === id) || HEROES[0];
}
export function heroByClass(cls) {
  return HEROES.find((h) => h.cls === cls) || HEROES[0];
}

// Design rows: [type, cost, atk, hp, rarity, keywords, effect, bc, dr]
// type m=minion s=spell w=weapon; rarity c/r/e/l; keywords comma list.
// effect codes are resolved by engine.js (dmg, aoe, draw, heal, buff,
// summon, freeze, armor, mana, destroy, buffAll, face, healAll, rand).
const CLASS_ROWS = {
  pyro: [
    ['m', 1, 2, 1, 'c', '', '', '', ''],
    ['s', 1, 0, 0, 'c', '', 'dmg:2:t', '', ''],
    ['m', 2, 3, 2, 'c', 'battlecry', '', 'rand:1', ''],
    ['m', 2, 2, 3, 'c', '', '', '', ''],
    ['s', 2, 0, 0, 'r', 'freeze', 'dmg:1:t+freeze', '', ''],
    ['m', 3, 4, 3, 'c', '', '', '', ''],
    ['s', 3, 0, 0, 'c', '', 'dmg:4:t', '', ''],
    ['m', 3, 3, 4, 'r', 'battlecry', '', 'draw:1', ''],
    ['m', 4, 5, 4, 'c', '', '', '', ''],
    ['s', 4, 0, 0, 'r', '', 'aoe:2', '', ''],
    ['m', 4, 4, 5, 'r', 'deathrattle', '', '', 'face:2'],
    ['w', 3, 3, 2, 'r', '', '', '', ''],
    ['m', 5, 6, 5, 'c', '', '', '', ''],
    ['s', 5, 0, 0, 'e', '', 'dmg:6:t', '', ''],
    ['m', 5, 5, 6, 'e', 'battlecry', '', 'aoe:1', ''],
    ['m', 6, 7, 6, 'r', 'charge', '', '', ''],
    ['s', 7, 0, 0, 'e', '', 'aoe:4', '', ''],
    ['m', 8, 8, 8, 'l', 'battlecry', '', 'aoe:3', ''],
  ],
  knight: [
    ['m', 1, 1, 2, 'c', 'shield', '', '', ''],
    ['m', 1, 2, 1, 'c', '', '', '', ''],
    ['s', 1, 0, 0, 'c', '', 'buff:1,2:t', '', ''],
    ['m', 2, 2, 3, 'c', 'taunt', '', '', ''],
    ['m', 2, 3, 2, 'c', '', '', '', ''],
    ['s', 2, 0, 0, 'r', '', 'summon:2,2+summon:2,2', '', ''],
    ['m', 3, 3, 4, 'c', 'taunt', '', '', ''],
    ['w', 3, 2, 3, 'c', '', '', '', ''],
    ['m', 3, 4, 3, 'r', 'shield', '', '', ''],
    ['s', 3, 0, 0, 'r', '', 'buffAll:1,1', '', ''],
    ['m', 4, 4, 5, 'c', 'taunt', '', '', ''],
    ['m', 4, 5, 4, 'r', 'battlecry', '', 'armor:4', ''],
    ['s', 4, 0, 0, 'e', '', 'buff:3,3:t', '', ''],
    ['m', 5, 5, 6, 'c', 'shield,taunt', '', '', ''],
    ['w', 5, 4, 3, 'e', '', '', '', ''],
    ['m', 6, 6, 7, 'r', 'taunt', '', '', ''],
    ['s', 6, 0, 0, 'e', '', 'heal:8+armor:4', '', ''],
    ['m', 8, 7, 9, 'l', 'shield,taunt,battlecry', '', 'summon:2,2', ''],
  ],
  verdant: [
    ['m', 1, 1, 3, 'c', '', '', '', ''],
    ['s', 1, 0, 0, 'c', '', 'mana:2', '', ''],
    ['m', 2, 2, 3, 'c', '', '', '', ''],
    ['m', 2, 3, 2, 'c', 'stealth', '', '', ''],
    ['s', 2, 0, 0, 'r', '', 'buff:2,2:t', '', ''],
    ['m', 3, 3, 4, 'c', '', '', '', ''],
    ['m', 3, 2, 5, 'r', 'taunt', '', '', ''],
    ['s', 3, 0, 0, 'c', '', 'draw:2', '', ''],
    ['m', 4, 4, 5, 'c', '', '', '', ''],
    ['m', 4, 5, 4, 'r', 'deathrattle', '', '', 'summon:2,3'],
    ['s', 4, 0, 0, 'r', '', 'healAll:4', '', ''],
    ['w', 4, 3, 3, 'r', '', '', '', ''],
    ['m', 5, 6, 6, 'c', '', '', '', ''],
    ['m', 5, 4, 7, 'e', 'taunt,deathrattle', '', '', 'heal:4'],
    ['s', 5, 0, 0, 'e', '', 'buffAll:2,2', '', ''],
    ['m', 6, 7, 7, 'r', '', '', '', ''],
    ['m', 7, 8, 8, 'e', 'battlecry', '', 'summon:3,3', ''],
    ['m', 9, 10, 10, 'l', 'taunt,battlecry', '', 'heal:6', ''],
  ],
  shadow: [
    ['m', 1, 2, 1, 'c', 'stealth', '', '', ''],
    ['s', 1, 0, 0, 'c', '', 'dmg:2:t', '', ''],
    ['m', 2, 3, 2, 'c', '', '', '', ''],
    ['m', 2, 2, 2, 'r', 'poisonous', '', '', ''],
    ['s', 2, 0, 0, 'c', '', 'draw:1+face:1', '', ''],
    ['m', 3, 4, 2, 'c', 'charge', '', '', ''],
    ['w', 2, 2, 2, 'c', '', '', '', ''],
    ['m', 3, 3, 3, 'r', 'stealth', '', '', ''],
    ['s', 3, 0, 0, 'r', '', 'destroy:t', '', ''],
    ['m', 4, 5, 3, 'c', '', '', '', ''],
    ['m', 4, 4, 4, 'r', 'windfury', '', '', ''],
    ['s', 4, 0, 0, 'e', '', 'dmg:3:t+draw:1', '', ''],
    ['m', 5, 6, 4, 'c', 'stealth', '', '', ''],
    ['m', 5, 5, 5, 'e', 'deathrattle', '', '', 'draw:2'],
    ['w', 4, 3, 2, 'e', 'poisonous', '', '', ''],
    ['m', 6, 7, 5, 'r', 'charge', '', '', ''],
    ['s', 6, 0, 0, 'e', '', 'aoe:3+draw:1', '', ''],
    ['m', 8, 8, 6, 'l', 'stealth,windfury', '', '', ''],
  ],
  radiant: [
    ['m', 1, 1, 3, 'c', '', '', '', ''],
    ['s', 1, 0, 0, 'c', '', 'heal:4+draw:1', '', ''],
    ['m', 2, 2, 3, 'c', 'lifesteal', '', '', ''],
    ['m', 2, 3, 2, 'c', '', '', '', ''],
    ['s', 2, 0, 0, 'r', '', 'dmg:2:t+heal:2', '', ''],
    ['m', 3, 3, 4, 'c', '', '', '', ''],
    ['m', 3, 2, 4, 'r', 'shield', '', '', ''],
    ['s', 3, 0, 0, 'c', '', 'buff:2,3:t', '', ''],
    ['m', 4, 4, 5, 'c', 'lifesteal', '', '', ''],
    ['s', 4, 0, 0, 'r', '', 'aoe:2+healAll:2', '', ''],
    ['m', 4, 5, 4, 'r', 'battlecry', '', 'heal:4', ''],
    ['w', 3, 2, 3, 'r', 'lifesteal', '', '', ''],
    ['m', 5, 5, 6, 'c', 'shield', '', '', ''],
    ['s', 5, 0, 0, 'e', '', 'destroy:t+heal:4', '', ''],
    ['m', 5, 6, 5, 'e', 'lifesteal,shield', '', '', ''],
    ['m', 6, 6, 8, 'r', 'taunt', '', '', ''],
    ['s', 7, 0, 0, 'e', '', 'healAll:6+draw:2', '', ''],
    ['m', 8, 8, 8, 'l', 'shield,lifesteal,battlecry', '', 'healAll:4', ''],
  ],
};

const CLASS_NAMES = {
  pyro: [
    'Cinder Imp|灰烬小鬼', 'Ember Bolt|余烬箭', 'Spark Acolyte|火花侍僧',
    'Ash Runner|灰烬疾行者', 'Frostfire Hex|霜火咒', 'Magma Brute|熔岩蛮兽',
    'Pyre Lance|焚火长矛', 'Flame Seer|火焰先知', 'Coal Giant|煤巨人',
    'Meteor Shower|流星雨', 'Living Bomb|活体炸弹', 'Forgebrand Blade|铸痕之刃',
    'Cinder Colossus|灰烬巨像', 'Starfall Lance|坠星长矛',
    'Phoenix Herald|凤凰使者', 'Inferno Rider|炼狱骑士',
    'Worldfire|焚世之火', 'Ignivar, Forge Dragon|铸龙伊格尼瓦',
  ],
  knight: [
    'Dawn Squire|黎明侍从', 'Oath Recruit|誓言新兵', 'Blessing of Dawn|黎明祝福',
    'Shieldwall Guard|盾墙守卫', 'Lance Corporal|长矛伍长', 'Rally the Guard|集结卫队',
    'Tower Sentinel|高塔哨兵', 'Oathkeeper Sword|守誓之剑', 'Sunplate Knight|日铠骑士',
    'Banner of Courage|勇气战旗', 'Gate Captain|城门队长', 'Armorer of Dawn|黎明军械师',
    'Giant\'s Blessing|巨人祝福', 'Aegis Champion|神盾冠军',
    'Dawnbreaker|破晓者', 'Bastion Warden|堡垒守望者',
    'Second Dawn|第二次黎明', 'Branna\'s Shield|布兰娜之盾',
  ],
  verdant: [
    'Sprout Tender|嫩芽照料者', 'Starlight Surge|星光涌动', 'Thorn Cub|荆棘幼兽',
    'Mist Panther|雾豹', 'Barkskin Blessing|树皮祝福', 'Grove Stalker|林地潜猎者',
    'Ancient Treant|远古树人', 'Deep Roots|深根汲取', 'Canopy Crusher|树冠碾压者',
    'Seedkeeper|守种者', 'Rain of Renewal|复苏之雨', 'Thornwood Staff|荆木法杖',
    'Elder Stag|长老雄鹿', 'Heartwood Guardian|心木守卫',
    'Verdant Roar|翠绿咆哮', 'Mountain Bear|山岳巨熊',
    'Worldroot Titan|世界根泰坦', 'Yggra, First Tree|第一棵树伊格拉',
  ],
  shadow: [
    'Alley Cutpurse|巷子扒手', 'Throwing Knives|飞刀', 'Night Market Thug|夜市打手',
    'Venom Adept|毒液行家', 'Sleight of Hand|手法', 'Rooftop Runner|屋顶疾行者',
    'Quiet Dagger|无声匕首', 'Veiled Assassin|面纱刺客', 'Silent End|无声终结',
    'Gutter Kingpin|贫民窟头目', 'Blade Dancer|刃舞者', 'Shadow Contract|暗影契约',
    'Moonlit Stalker|月下潜猎者', 'Guild Informant|公会线人',
    'Widowmaker Fang|寡妇獠牙', 'Dusk Charger|黄昏冲锋者',
    'Fan of Stars|星辰之扇', 'Nyx, Unseen|无形者尼克斯',
  ],
  radiant: [
    'Candle Keeper|烛火守护者', 'Mending Light|治愈之光', 'Dawn Acolyte|黎明侍僧',
    'Choir Singer|唱诗者', 'Smite|惩击', 'Temple Guard|神殿守卫',
    'Radiant Cleric|圣光牧师', 'Inner Fire|内心之火', 'Lightwarden|守光者',
    'Holy Nova|神圣新星', 'Field Medic|战地医者', 'Mace of Dawn|黎明钉锤',
    'Sunpriest|太阳祭司', 'Judgement|审判', 'Seraphim Blade|炽天使之刃',
    'Cathedral Guardian|大教堂守卫', 'Morning of Miracles|奇迹之晨',
    'Solenne\'s Avatar|索伦化身',
  ],
};

const NEUTRAL_ROWS = [
  ['m', 1, 2, 1, 'c', '', '', '', ''],
  ['m', 1, 1, 2, 'c', '', '', '', ''],
  ['m', 1, 1, 1, 'r', 'shield', '', '', ''],
  ['m', 2, 2, 3, 'c', '', '', '', ''],
  ['m', 2, 3, 2, 'c', '', '', '', ''],
  ['m', 2, 2, 2, 'c', 'taunt', '', '', ''],
  ['m', 2, 1, 4, 'r', 'taunt', '', '', ''],
  ['m', 2, 3, 1, 'r', 'charge', '', '', ''],
  ['m', 3, 3, 4, 'c', '', '', '', ''],
  ['m', 3, 4, 3, 'c', '', '', '', ''],
  ['m', 3, 2, 4, 'r', 'shield', '', '', ''],
  ['m', 3, 3, 3, 'r', 'battlecry', '', 'draw:1', ''],
  ['m', 3, 4, 2, 'r', 'windfury', '', '', ''],
  ['m', 4, 4, 5, 'c', '', '', '', ''],
  ['m', 4, 5, 4, 'c', '', '', '', ''],
  ['m', 4, 3, 6, 'r', 'taunt', '', '', ''],
  ['m', 4, 4, 4, 'r', 'deathrattle', '', '', 'summon:2,2'],
  ['m', 4, 6, 3, 'e', 'charge', '', '', ''],
  ['m', 5, 5, 6, 'c', '', '', '', ''],
  ['m', 5, 6, 5, 'c', '', '', '', ''],
  ['m', 5, 4, 6, 'r', 'lifesteal', '', '', ''],
  ['m', 5, 5, 5, 'r', 'shield', '', '', ''],
  ['m', 5, 3, 7, 'e', 'taunt,deathrattle', '', '', 'draw:1'],
  ['m', 6, 6, 7, 'c', '', '', '', ''],
  ['m', 6, 7, 6, 'r', '', '', '', ''],
  ['m', 6, 5, 7, 'r', 'battlecry', '', 'rand:2', ''],
  ['m', 6, 6, 6, 'e', 'windfury', '', '', ''],
  ['m', 7, 7, 8, 'c', '', '', '', ''],
  ['m', 7, 8, 7, 'r', 'charge', '', '', ''],
  ['m', 7, 6, 9, 'e', 'taunt,shield', '', '', ''],
  ['m', 8, 8, 9, 'r', '', '', '', ''],
  ['m', 8, 9, 8, 'e', 'battlecry', '', 'aoe:2', ''],
  ['m', 9, 9, 10, 'e', 'taunt', '', '', ''],
  ['m', 10, 12, 12, 'l', '', '', '', ''],
  ['m', 3, 2, 3, 'r', 'poisonous', '', '', ''],
  ['m', 4, 3, 4, 'r', 'stealth', '', '', ''],
  ['m', 5, 7, 4, 'e', 'stealth', '', '', ''],
  ['m', 2, 2, 1, 'r', 'deathrattle', '', '', 'draw:1'],
  ['m', 3, 3, 2, 'r', 'deathrattle', '', '', 'face:2'],
  ['m', 6, 4, 8, 'e', 'deathrattle', '', '', 'summon:4,4'],
  ['m', 1, 1, 1, 'c', 'battlecry', '', 'heal:2', ''],
  ['m', 4, 4, 3, 'r', 'battlecry', '', 'armor:3', ''],
  ['m', 7, 7, 7, 'l', 'charge,shield', '', '', ''],
  ['m', 5, 5, 4, 'r', 'battlecry', '', 'freezeRand:1', ''],
];

const NEUTRAL_NAMES = [
  'Arena Squire|竞技场侍从', 'Stray Cat|流浪猫', 'Bubble Bot|泡泡机器人',
  'River Crocolisk|河鳄', 'Bloodfen Raptor|血沼迅猛龙', 'Frostwolf Grunt|霜狼步兵',
  'Shieldbearer|持盾者', 'Wolfrider|狼骑兵', 'Ironfur Grizzly|铁鬃灰熊',
  'Chillwind Yeti|冰风雪人', 'Scarlet Crusader|血色十字军', 'Gnomish Inventor|侏儒发明家',
  'Thrallmar Farseer|萨尔玛先知', 'Ogre Magi|食人魔法师', 'Sen\'jin Shieldmasta|森金持盾卫士',
  'Booty Bay Bodyguard|藏宝海湾保镖', 'Harvest Golem|收割傀儡', 'Leeroy\'s Cousin|李洛伊的表弟',
  'Boulderfist Ogre|石拳食人魔', 'War Golem|作战傀儡', 'Dread Corsair|恐怖海盗',
  'Silver Hand Knight|白银之手骑士', 'Ancient Brewmaster|熊猫人酒仙',
  'Stormwind Champion|暴风城勇士', 'Core Hound|熔火恶犬', 'Fire Elemental|火元素',
  'Windfury Harpy|风怒鹰身人', 'Ravenholdt Assassin|拉文霍德刺客',
  'Reckless Rocketeer|鲁莽的火箭兵', 'Sunwalker|烈日行者', 'Ironbark Protector|铁木保护者',
  'Starforge Colossus|星铸巨像', 'Ancient of War|战争古树', 'Deathwing\'s Echo|死亡之翼回响',
  'Emperor Cobra|帝王眼镜蛇', 'Jungle Panther|丛林猎豹', 'Stranglethorn Tiger|荆棘谷猛虎',
  'Loot Hoarder|战利品贮藏者', 'Leper Gnome|麻风侏儒', 'Cairne\'s Shadow|凯恩之影',
  'Voodoo Doctor|巫医', 'Earthen Ring Farseer|大地之环先知',
  'Al\'Akir\'s Herald|奥拉基尔使者', 'Frost Elemental|冰霜元素',
];

const FLAVOUR = {
  pyro: [
    { en: 'It only burns the careful.', zh: '它只烧小心翼翼的人。' },
    { en: 'Ashes make the best fertilizer.', zh: '灰烬是最好的肥料。' },
    { en: 'The forge approves.', zh: '熔炉表示赞许。' },
  ],
  knight: [
    { en: 'Oaths are heavier than armor.', zh: '誓言比铠甲更沉重。' },
    { en: 'Hold the line. Then hold it again.', zh: '守住防线。然后再守一次。' },
    { en: 'Dawn always collects its debts.', zh: '黎明从不欠债。' },
  ],
  verdant: [
    { en: 'Roots remember what stars forget.', zh: '根记得星辰遗忘的事。' },
    { en: 'Grow slow. Win anyway.', zh: '慢慢生长，照样获胜。' },
    { en: 'Every leaf is a small green shield.', zh: '每片叶子都是一面小绿盾。' },
  ],
  shadow: [
    { en: 'The price was negotiated in whispers.', zh: '价格是在耳语中谈妥的。' },
    { en: 'Check your pockets. Then check again.', zh: '摸摸口袋。再摸一次。' },
    { en: 'Darkness is just unlit opportunity.', zh: '黑暗只是没点灯的机会。' },
  ],
  radiant: [
    { en: 'Light, like hope, is stubborn.', zh: '光和希望一样固执。' },
    { en: 'She bandages first and judges later.', zh: '她先包扎，后审判。' },
    { en: 'The dawn shift never sleeps.', zh: '黎明班从不睡觉。' },
  ],
  neutral: [
    { en: 'Hired for the arena, stayed for the snacks.', zh: '为竞技场而来，为零食留下。' },
    { en: 'Every legend starts as a common card.', zh: '每个传说都从普通卡开始。' },
    { en: 'It has seen things. Mostly duels.', zh: '它见过世面。主要是对决。' },
  ],
};

const RARITY = { c: 'common', r: 'rare', e: 'epic', l: 'legendary' };
const TYPE = { m: 'minion', s: 'spell', w: 'weapon' };

export function effectText(lang, code, prefix) {
  if (!code) return '';
  const parts = code.split('+').map((part) => {
    const [kind, arg] = part.split(':');
    const n = arg ? arg.split(',').map(Number) : [];
    const targeted = part.endsWith(':t') || arg === 't';
    switch (kind) {
      case 'dmg':
        return lang === 'zh'
          ? `造成 ${n[0]} 点伤害${targeted ? '' : ''}。`
          : `Deal ${n[0]} damage.`;
      case 'aoe':
        return lang === 'zh'
          ? `对所有敌方随从造成 ${n[0]} 点伤害。`
          : `Deal ${n[0]} damage to all enemy minions.`;
      case 'draw':
        return lang === 'zh' ? `抽 ${n[0]} 张牌。` : `Draw ${n[0]} card${n[0] > 1 ? 's' : ''}.`;
      case 'heal':
        return lang === 'zh'
          ? `为你的英雄恢复 ${n[0]} 点生命。`
          : `Restore ${n[0]} Health to your hero.`;
      case 'healAll':
        return lang === 'zh'
          ? `为所有友方角色恢复 ${n[0]} 点生命。`
          : `Restore ${n[0]} Health to all friendly characters.`;
      case 'buff':
        return lang === 'zh'
          ? `使一个随从获得 +${n[0]}/+${n[1]}。`
          : `Give a minion +${n[0]}/+${n[1]}.`;
      case 'buffAll':
        return lang === 'zh'
          ? `使你的随从获得 +${n[0]}/+${n[1]}。`
          : `Give your minions +${n[0]}/+${n[1]}.`;
      case 'summon':
        return lang === 'zh'
          ? `召唤一个 ${n[0]}/${n[1]} 随从。`
          : `Summon a ${n[0]}/${n[1]} minion.`;
      case 'freeze':
        return lang === 'zh' ? '冻结一个角色。' : 'Freeze a character.';
      case 'freezeRand':
        return lang === 'zh'
          ? '冻结一个随机敌方随从。'
          : 'Freeze a random enemy minion.';
      case 'armor':
        return lang === 'zh' ? `获得 ${n[0]} 点护甲。` : `Gain ${n[0]} Armor.`;
      case 'mana':
        return lang === 'zh'
          ? `在本回合获得 ${n[0]} 点法力。`
          : `Gain ${n[0]} Mana this turn only.`;
      case 'destroy':
        return lang === 'zh' ? '消灭一个随从。' : 'Destroy a minion.';
      case 'face':
        return lang === 'zh'
          ? `对敌方英雄造成 ${n[0]} 点伤害。`
          : `Deal ${n[0]} damage to the enemy hero.`;
      case 'rand':
        return lang === 'zh'
          ? `对一个随机敌人造成 ${n[0]} 点伤害。`
          : `Deal ${n[0]} damage to a random enemy.`;
      default:
        return '';
    }
  });
  const body = parts.filter(Boolean).join(' ');
  return prefix ? `${prefix} ${body}` : body;
}

function buildCard(cls, row, namePair, index) {
  const [type, cost, atk, hp, rarity, kw, effect, bc, dr] = row;
  const [en, zh] = namePair.split('|');
  const keywords = kw ? kw.split(',') : [];
  const flavour = FLAVOUR[cls][index % FLAVOUR[cls].length];
  const card = {
    id: `${cls}-${index}`,
    cls,
    type: TYPE[type],
    cost,
    atk,
    hp,
    rarity: RARITY[rarity],
    keywords,
    effect: effect || '',
    battlecry: bc || '',
    deathrattle: dr || '',
    name: { en, zh },
    flavour,
    collectible: true,
    seed: (index * 37 + cls.length * 101 + cost * 13) % 360,
  };
  card.text = {
    en: cardText(card, 'en'),
    zh: cardText(card, 'zh'),
  };
  return card;
}

function cardText(card, lang) {
  const lines = [];
  for (const kw of card.keywords) {
    if (kw === 'battlecry' && card.battlecry) {
      lines.push(effectText(lang, card.battlecry, `${t(lang, 'kw_battlecry')}:`));
    } else if (kw === 'deathrattle' && card.deathrattle) {
      lines.push(effectText(lang, card.deathrattle, `${t(lang, 'kw_deathrattle')}:`));
    } else if (kw !== 'battlecry' && kw !== 'deathrattle') {
      lines.push(`${t(lang, 'kw_' + kw)}.`);
    }
  }
  if (card.effect) lines.push(effectText(lang, card.effect, ''));
  if (card.type === 'weapon' && card.keywords.length === 0) {
    lines.push(lang === 'zh' ? '你的英雄可以攻击。' : 'Your hero can attack.');
  }
  if (lines.length === 0) {
    lines.push(lang === 'zh'
      ? '竞技场的忠诚战士。'
      : 'A loyal fighter of the arena.');
  }
  return lines.join(' ');
}

export const CARDS = [];
for (const cls of Object.keys(CLASS_ROWS)) {
  CLASS_ROWS[cls].forEach((row, i) => {
    CARDS.push(buildCard(cls, row, CLASS_NAMES[cls][i], i));
  });
}
NEUTRAL_ROWS.forEach((row, i) => {
  CARDS.push(buildCard('neutral', row, NEUTRAL_NAMES[i], i));
});

// The Coin: second-player bonus, not collectible.
export const COIN = {
  id: 'coin', cls: 'neutral', type: 'spell', cost: 0, atk: 0, hp: 0,
  rarity: 'common', keywords: [], effect: 'mana:1', battlecry: '',
  deathrattle: '', collectible: false, seed: 45,
  name: { en: 'The Coin', zh: '幸运币' },
  text: {
    en: 'Gain 1 Mana this turn only.',
    zh: '在本回合获得 1 点法力。',
  },
  flavour: { en: 'Heads, you win tempo.', zh: '正面，你赢得节奏。' },
};
CARDS.push(COIN);

export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));
export function cardById(id) {
  return CARD_BY_ID.get(id);
}
export const COLLECTIBLE = CARDS.filter((c) => c.collectible);

export function cardsForClass(cls) {
  return COLLECTIBLE.filter((c) => c.cls === cls || c.cls === 'neutral');
}

// Prebuilt 30-card recipe per class: class cards x1-2 plus neutral curve.
export function prebuiltDeck(cls) {
  const deck = [];
  const classCards = COLLECTIBLE.filter((c) => c.cls === cls);
  for (const card of classCards) {
    deck.push(card.id);
    if (card.rarity !== 'legendary' && card.cost <= 4) deck.push(card.id);
  }
  const neutrals = COLLECTIBLE
    .filter((c) => c.cls === 'neutral' && c.cost >= 2 && c.cost <= 6)
    .sort((a, b) => a.cost - b.cost);
  let i = 0;
  while (deck.length < 30 && i < neutrals.length * 2) {
    const card = neutrals[i % neutrals.length];
    const copies = deck.filter((id) => id === card.id).length;
    if (copies < 2 && card.rarity !== 'legendary') deck.push(card.id);
    i += 1;
  }
  return deck.slice(0, 30);
}

export function deckCurve(deckIds) {
  const curve = [0, 0, 0, 0, 0, 0, 0, 0];
  for (const id of deckIds) {
    const card = cardById(id);
    if (card) curve[Math.min(7, card.cost)] += 1;
  }
  return curve;
}

export function validateDeck(deckIds, cls) {
  if (deckIds.length !== 30) return false;
  const counts = new Map();
  for (const id of deckIds) {
    const card = cardById(id);
    if (!card || !card.collectible) return false;
    if (card.cls !== cls && card.cls !== 'neutral') return false;
    counts.set(id, (counts.get(id) || 0) + 1);
    const max = card.rarity === 'legendary' ? 1 : 2;
    if (counts.get(id) > max) return false;
  }
  return true;
}
