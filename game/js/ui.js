// All screens and battle interaction for Starforge Duels.
// Rendering is string templates + event delegation; the engine in
// engine.js owns every rule, this file only presents and forwards.
import {
  CARDS, CLASSES, COLLECTIBLE, HEROES, cardById, cardsForClass,
  deckCurve, heroByClass, heroById, prebuiltDeck, validateDeck,
} from './cards.js';
import {
  attackTargets, canAttackWith, canPlayCard, canUseHeroPower, concede,
  createGame, effectiveCost, endTurn, faceDamageAvailable, hashSeed,
  heroAttack, heroCanAttack, legalTargets, makeRng, minionAttack,
  playCard, spellNeedsTarget, summonMinion, useHeroPower,
} from './engine.js';
import { aiTakeTurn, buildAiDeck } from './ai.js';
import {
  ACHIEVEMENTS, CAMPAIGN, PUZZLES, RANKS, dailySetup, todayKey,
} from './content.js';
import {
  checkAchievements, collectionProgress, exportSave, grantRandomCard,
  importSave, levelInfo, loadSave, recordGame, resetSave, storeSave,
} from './save.js';
import { KEYWORD_ICON, pick, t } from './i18n.js';
import { setAudioSettings, sfx, startMusic, stopMusic, unlockAudio } from './audio.js';

const RARITY_COLOR = {
  common: '#b8c0cc', rare: '#3d8bfd', epic: '#a55eea', legendary: '#f5a623',
};

function esc(text) {
  return String(text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function createApp(root) {
  const app = {
    root,
    save: loadSave(),
    screen: 'menu',
    params: {},
    game: null,
    gameMeta: null,
    selectedAttacker: null,
    targeting: null,
    busy: false,
    toast: '',
    toastTimer: null,
    previewCardId: null,
    floaters: [],
    filters: { q: '', cls: 'all', rarity: 'all', cost: 'all', sort: 'cost' },
    deckCls: 'pyro',
    deckDraft: null,
    heroChoice: null,
    difficulty: 'normal',
    deckChoice: 'prebuilt',
    resultRecorded: false,
    puzzleIndex: 0,
    puzzleAttempts: 0,
    confirmAction: null,
  };
  app.heroChoice = app.save.lastHero || 'kael';
  app.difficulty = app.save.lastDifficulty || 'normal';
  setAudioSettings(app.save.settings);

  const lang = () => app.save.settings.lang;
  const tr = (key) => t(lang(), key);
  const nm = (pair) => pick(lang(), pair);

  function persist() {
    storeSave(app.save);
  }

  function toast(message) {
    app.toast = message;
    render();
    clearTimeout(app.toastTimer);
    app.toastTimer = setTimeout(() => {
      app.toast = '';
      render();
    }, 2600);
  }

  function announceAchievements(list) {
    for (const item of list) {
      sfx.achievement();
      toast(`${tr('achievementUnlocked')}: ${item.icon} ${nm(item.name)}`);
    }
  }

  function afterProgressChange() {
    const newly = checkAchievements(app.save);
    persist();
    if (newly.length) announceAchievements(newly);
  }

  // ---------- procedural card art ----------
  function artSvg(card, big) {
    const cls = CLASSES[card.cls];
    const hue = card.seed;
    const stars = [];
    const rng = makeRng(hashSeed(card.id));
    for (let i = 0; i < (big ? 26 : 12); i += 1) {
      const x = Math.floor(rng() * 100);
      const y = Math.floor(rng() * 55);
      const r = (rng() * 1.4 + 0.5).toFixed(1);
      stars.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${(0.35 + rng() * 0.6).toFixed(2)}"/>`);
    }
    const peak = 30 + (hue % 25);
    const glyph = card.type === 'spell' ? '✦'
      : card.type === 'weapon' ? '⚔' : cls.icon;
    return `<svg viewBox="0 0 100 72" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="g-${card.id}-${big ? 'b' : 's'}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="hsl(${hue},62%,30%)"/>
      <stop offset="0.62" stop-color="${cls.dark}"/>
      <stop offset="1" stop-color="#10131f"/></linearGradient></defs>
      <rect width="100" height="72" fill="url(#g-${card.id}-${big ? 'b' : 's'})"/>
      ${stars.join('')}
      <circle cx="${18 + (hue % 60)}" cy="16" r="8" fill="${cls.color}" opacity="0.85"/>
      <polygon points="0,72 26,${peak} 48,72" fill="#0b0e18" opacity="0.75"/>
      <polygon points="34,72 62,${peak - 8} 100,72" fill="#05070f" opacity="0.85"/>
      <text x="50" y="46" font-size="26" text-anchor="middle">${glyph}</text>
    </svg>`;
  }

  function keywordBadges(card) {
    return card.keywords.map((kw) => (
      `<span class="kw" title="${esc(tr('kw_' + kw))}">${KEYWORD_ICON[kw] || ''} ${esc(tr('kw_' + kw))}</span>`
    )).join('');
  }

  function cardHtml(card, options) {
    const opts = options || {};
    const cls = CLASSES[card.cls];
    const playable = opts.playable ? ' playable' : '';
    const dim = opts.dim ? ' dim' : '';
    const owned = app.save.owned[card.id];
    const cost = opts.cost !== undefined ? opts.cost : card.cost;
    return `<div class="card rarity-${card.rarity}${playable}${dim}"
      data-action="${opts.action || 'preview'}" data-id="${card.id}"
      ${opts.index !== undefined ? `data-index="${opts.index}"` : ''}
      style="--cls:${cls.color};--cls-dark:${cls.dark};--rarity:${RARITY_COLOR[card.rarity]}"
      title="${esc(nm(card.name))}">
      <div class="card-cost">${cost}</div>
      <div class="card-name">${esc(nm(card.name))}</div>
      <div class="card-art">${artSvg(card, opts.big)}</div>
      <div class="card-type">${cls.icon} ${esc(tr(card.type === 'weapon' ? 'weaponCard' : card.type))} · ${esc(tr(card.rarity))}</div>
      <div class="card-text">${esc(nm(card.text))}</div>
      ${card.type !== 'spell'
        ? `<div class="card-atk">${card.atk}</div><div class="card-hp">${card.hp}</div>`
        : ''}
      <div class="card-gem"></div>
      ${opts.showOwned
        ? `<div class="card-owned">${owned ? `${tr('owned')} ×${owned}` : tr('notOwned')}</div>`
        : ''}
    </div>`;
  }

  function bigPreviewHtml() {
    if (!app.previewCardId || !app.save.settings.bigPreview) return '';
    const card = cardById(app.previewCardId);
    if (!card) return '';
    const kwHelp = card.keywords.map((kw) => (
      `<div class="kw-help">${KEYWORD_ICON[kw]} <b>${esc(tr('kw_' + kw))}</b> — ${esc(tr('kwd_' + kw))}</div>`
    )).join('');
    return `<div class="preview-panel">
      ${cardHtml(card, { big: true })}
      <div class="preview-flavour">${esc(nm(card.flavour))}</div>
      ${kwHelp}
      <div class="preview-source">${tr('source')}: ${tr('sourcePack')}</div>
    </div>`;
  }

  function topBar(title) {
    const level = levelInfo(app.save);
    return `<div class="topbar">
      <button class="btn ghost" data-action="nav" data-screen="menu">← ${tr('mainMenu')}</button>
      <div class="topbar-title">${esc(title)}</div>
      <div class="topbar-meta">
        <span>✨ ${app.save.shards}</span>
        <span>${tr('level')} ${level.level}</span>
        <button class="btn ghost" data-action="toggle-lang">${lang() === 'en' ? '中文' : 'EN'}</button>
      </div>
    </div>`;
  }

  // ---------- menu ----------
  function menuHtml() {
    const progress = collectionProgress(app.save);
    const level = levelInfo(app.save);
    const campaignDone = Object.keys(app.save.campaignWins).length;
    const puzzleDone = Object.keys(app.save.puzzleStars).length;
    const daily = dailySetup(todayKey());
    const dailyState = app.save.daily[todayKey()];
    const hero = heroById(app.heroChoice);
    const tip = tr(`tip${(new Date().getDate() % 5) + 1}`);
    const menuBtn = (screen, icon, label, sub) => `
      <button class="menu-btn" data-action="nav" data-screen="${screen}">
        <span class="menu-icon">${icon}</span>
        <span class="menu-label">${label}</span>
        <span class="menu-sub">${sub}</span>
      </button>`;
    return `<div class="screen menu-screen">
      <div class="starfield"></div>
      <div class="menu-head">
        <div class="menu-logo">✦</div>
        <h1 class="game-title">${tr('title')}</h1>
        <div class="game-subtitle">${tr('subtitle')}</div>
        <div class="menu-meta">
          <span>${app.save.stats.games ? tr('welcomeBack') : tr('firstTime')}</span>
          <span>✨ ${app.save.shards} ${tr('gold')}</span>
          <span>${tr('level')} ${level.level} · ${level.intoLevel}/${level.needed} ${tr('xp')}</span>
          <button class="btn ghost" data-action="toggle-lang">${lang() === 'en' ? '中文' : 'EN'}</button>
        </div>
        <div class="level-bar"><div style="width:${level.percent}%"></div></div>
      </div>
      <div class="menu-grid">
        ${menuBtn('heroes', '⚔', tr('play'), `${nm(hero.name)} · ${tr(app.difficulty)}`)}
        ${menuBtn('campaign', '🏰', tr('campaign'), `${campaignDone}/30 · ${tr('campaignProgress')}`)}
        ${menuBtn('puzzles', '🧩', tr('puzzles'), `${puzzleDone}/20`)}
        ${menuBtn('daily', '📅', tr('daily'), dailyState ? tr('dailyDone') : tr('twist_' + daily.twist))}
        ${menuBtn('deckbuilder', '🛠', tr('deckbuilder'), '30 ' + tr('cardsInDeck'))}
        ${menuBtn('collection', '📚', tr('collection'), `${progress.owned}/${progress.total} · ${progress.percent}%`)}
        ${menuBtn('achievements', '🏆', tr('achievements'), `${app.save.achievements.length}/${ACHIEVEMENTS.length}`)}
        ${menuBtn('stats', '📊', tr('stats'), `${app.save.stats.wins} ${tr('wins')} · ${app.save.stats.games} ${tr('totalGames')}`)}
        ${menuBtn('settings', '⚙', tr('settings'), lang() === 'en' ? 'English' : '中文')}
      </div>
      <div class="menu-heroes">
        ${HEROES.map((h) => `
          <button class="hero-chip ${h.id === app.heroChoice ? 'active' : ''}"
            data-action="pick-hero" data-id="${h.id}"
            style="--cls:${CLASSES[h.cls].color}">
            <span class="hero-chip-glyph">${h.glyph}</span>
            <span>${esc(nm(h.name))}</span>
            <small>${esc(nm(CLASSES[h.cls].name))}</small>
          </button>`).join('')}
      </div>
      <div class="menu-tip">${esc(tip)}</div>
      <div class="menu-progress">
        <span>${tr('campaignProgress')} ${campaignDone}/30</span>
        <span>${tr('collectionProgress')} ${progress.percent}%</span>
        <span>${tr('achievementProgress')} ${app.save.achievements.length}/${ACHIEVEMENTS.length}</span>
        <span>${tr('puzzleStars')} ${Object.values(app.save.puzzleStars).reduce((a, b) => a + b, 0)}/60</span>
      </div>
    </div>`;
  }

  // ---------- hero select ----------
  function heroesHtml() {
    const meta = app.params;
    const foeText = meta.mode === 'campaign'
      ? `${tr('versus')} ${nm(CAMPAIGN[meta.opponent].name)}`
      : meta.mode === 'daily'
        ? tr('daily')
        : tr('play');
    return `<div class="screen">
      ${topBar(`${tr('chooseHero')} · ${foeText}`)}
      <div class="hero-grid">
        ${HEROES.map((h) => {
          const cls = CLASSES[h.cls];
          const custom = app.save.decks[h.cls];
          return `<div class="hero-card ${h.id === app.heroChoice ? 'active' : ''}"
            data-action="pick-hero" data-id="${h.id}"
            style="--cls:${cls.color};--cls-dark:${cls.dark}">
            <div class="hero-portrait">${h.glyph}</div>
            <div class="hero-name">${esc(nm(h.name))}</div>
            <div class="hero-title">${esc(nm(h.title))} · ${esc(nm(cls.name))}</div>
            <div class="hero-bio">${esc(nm(h.bio))}</div>
            <div class="hero-power-box">
              <b>◆ ${esc(nm(h.power.name))}</b> (2 ${tr('mana')})<br>
              ${esc(nm(h.power.text))}
            </div>
            <div class="hero-wins">${tr('wins')}: ${app.save.stats.classWins[h.cls] || 0}${custom ? ' · 🛠' : ''}</div>
          </div>`;
        }).join('')}
      </div>
      <div class="setup-row">
        <div class="setup-group">
          <div class="setup-label">${tr('chooseOpponent')}</div>
          ${['easy', 'normal', 'hard', 'legend'].map((d) => `
            <button class="btn ${app.difficulty === d ? 'primary' : ''}"
              data-action="pick-difficulty" data-id="${d}"
              title="${esc(tr(d + 'Desc'))}">${tr(d)}</button>`).join('')}
        </div>
        <div class="setup-group">
          <div class="setup-label">${tr('deck')}</div>
          <button class="btn ${app.deckChoice === 'prebuilt' ? 'primary' : ''}"
            data-action="deck-choice" data-id="prebuilt">${tr('usePrebuilt')}</button>
          <button class="btn ${app.deckChoice === 'custom' ? 'primary' : ''}"
            data-action="deck-choice" data-id="custom">${tr('useCustom')}</button>
        </div>
        <button class="btn big primary" data-action="start-duel">⚔ ${tr('startDuel')}</button>
      </div>
    </div>`;
  }

  // ---------- campaign ----------
  function campaignHtml() {
    const sections = RANKS.map((rank, rankIndex) => {
      const foes = CAMPAIGN.filter((c) => Math.floor(c.index / 5) === rankIndex);
      return `<div class="rank-section">
        <h2>${rank.icon} ${nm(rank.name)}</h2>
        <div class="campaign-grid">
          ${foes.map((foe) => {
            const locked = foe.index > app.save.campaignUnlocked;
            const beaten = app.save.campaignWins[foe.index];
            const hero = heroByClass(foe.cls);
            return `<div class="foe-card ${locked ? 'locked' : ''} ${beaten ? 'beaten' : ''}"
              style="--cls:${CLASSES[foe.cls].color}">
              <div class="foe-glyph">${locked ? '🔒' : hero.glyph}</div>
              <div class="foe-name">${locked ? '???' : esc(nm(foe.name))}</div>
              <div class="foe-meta">${esc(nm(CLASSES[foe.cls].name))} · ${esc(nm(foe.style))}</div>
              <div class="foe-stars">${'★'.repeat(foe.stars)}${'☆'.repeat(5 - foe.stars)} · ${tr(foe.difficulty)}</div>
              <div class="foe-reward">✨ ${foe.reward}${beaten ? ` · ✓ ${tr('defeated')} ×${beaten}` : ''}</div>
              ${locked
                ? `<div class="foe-locked">${tr('locked')}</div>`
                : `<button class="btn primary" data-action="challenge" data-id="${foe.index}">${tr('challenge')}</button>`}
            </div>`;
          }).join('')}
        </div>
      </div>`;
    }).join('');
    return `<div class="screen scroll">
      ${topBar(tr('campaign'))}
      <p class="screen-intro">${tr('campaignIntro')}</p>
      ${sections}
    </div>`;
  }

  // ---------- puzzles ----------
  function puzzlesHtml() {
    const totalStars = Object.values(app.save.puzzleStars)
      .reduce((a, b) => a + b, 0);
    return `<div class="screen scroll">
      ${topBar(tr('puzzles'))}
      <p class="screen-intro">${tr('puzzleIntro')} · ${tr('puzzleStars')}: ${totalStars}/60</p>
      <div class="puzzle-grid">
        ${PUZZLES.map((puzzle, i) => {
          const stars = app.save.puzzleStars[i] || 0;
          return `<button class="puzzle-card ${stars ? 'solved' : ''}"
            data-action="play-puzzle" data-id="${i}">
            <div class="puzzle-num">#${i + 1}</div>
            <div class="puzzle-meta">❤ ${puzzle.enemyHp} · 💎 ${puzzle.mana}</div>
            <div class="puzzle-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
            <div class="puzzle-cls">${CLASSES[puzzle.cls].icon} ${esc(nm(CLASSES[puzzle.cls].name))}</div>
          </button>`;
        }).join('')}
      </div>
    </div>`;
  }

  // ---------- daily ----------
  function dailyHtml() {
    const today = todayKey();
    const setup = dailySetup(today);
    const foeHero = heroByClass(setup.cls);
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const cells = [];
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const state = app.save.daily[key];
      cells.push(`<div class="cal-cell ${key === today ? 'today' : ''} ${state || ''}">
        ${d}${state === 'win' ? ' ✓' : state === 'loss' ? ' ✗' : ''}
      </div>`);
    }
    return `<div class="screen scroll">
      ${topBar(tr('daily'))}
      <p class="screen-intro">${tr('dailyIntro')}</p>
      <div class="daily-card">
        <div class="daily-date">📅 ${today}</div>
        <div class="daily-foe">${foeHero.glyph} ${esc(nm(foeHero.name))} · ${tr(setup.difficulty)}</div>
        <div class="daily-twist"><b>${tr('todaysTwist')}:</b> ${tr('twist_' + setup.twist)}</div>
        ${app.save.daily[today]
          ? `<div class="daily-done">${tr('dailyDone')}: ${app.save.daily[today] === 'win' ? tr('victory') : tr('defeat')}</div>`
          : ''}
        <button class="btn big primary" data-action="play-daily">⚔ ${tr('playDaily')}</button>
      </div>
      <h3>${tr('dailyCalendar')}</h3>
      <div class="calendar">${cells.join('')}</div>
    </div>`;
  }

  // ---------- collection ----------
  function filteredCards() {
    const f = app.filters;
    let list = COLLECTIBLE.slice();
    if (f.cls !== 'all') list = list.filter((c) => c.cls === f.cls);
    if (f.rarity !== 'all') list = list.filter((c) => c.rarity === f.rarity);
    if (f.cost !== 'all') {
      const cost = Number(f.cost);
      list = list.filter((c) => (cost >= 7 ? c.cost >= 7 : c.cost === cost));
    }
    if (f.q) {
      const q = f.q.toLowerCase();
      list = list.filter((c) => c.name.en.toLowerCase().includes(q)
        || c.name.zh.includes(f.q)
        || c.text.en.toLowerCase().includes(q));
    }
    const rarityRank = { common: 0, rare: 1, epic: 2, legendary: 3 };
    if (f.sort === 'cost') {
      list.sort((a, b) => a.cost - b.cost || a.name.en.localeCompare(b.name.en));
    } else if (f.sort === 'name') {
      list.sort((a, b) => nm(a.name).localeCompare(nm(b.name)));
    } else {
      list.sort((a, b) => rarityRank[b.rarity] - rarityRank[a.rarity]
        || a.cost - b.cost);
    }
    return list;
  }

  function filterBarHtml() {
    const f = app.filters;
    const clsOptions = ['all', 'pyro', 'knight', 'verdant', 'shadow', 'radiant', 'neutral']
      .map((c) => `<option value="${c}" ${f.cls === c ? 'selected' : ''}>${
        c === 'all' ? tr('allClasses') : nm(CLASSES[c].name)}</option>`).join('');
    const rarityOptions = ['all', 'common', 'rare', 'epic', 'legendary']
      .map((r) => `<option value="${r}" ${f.rarity === r ? 'selected' : ''}>${
        r === 'all' ? tr('allRarities') : tr(r)}</option>`).join('');
    const costOptions = ['all', '0', '1', '2', '3', '4', '5', '6', '7']
      .map((c) => `<option value="${c}" ${f.cost === c ? 'selected' : ''}>${
        c === 'all' ? tr('allCosts') : `💎 ${c}${c === '7' ? '+' : ''}`}</option>`).join('');
    return `<div class="filter-bar">
      <input class="search-input" data-filter="q" placeholder="${tr('search')}"
        value="${esc(f.q)}">
      <select data-filter="cls">${clsOptions}</select>
      <select data-filter="rarity">${rarityOptions}</select>
      <select data-filter="cost">${costOptions}</select>
      <select data-filter="sort">
        <option value="cost" ${f.sort === 'cost' ? 'selected' : ''}>${tr('sortCost')}</option>
        <option value="name" ${f.sort === 'name' ? 'selected' : ''}>${tr('sortName')}</option>
        <option value="rarity" ${f.sort === 'rarity' ? 'selected' : ''}>${tr('sortRarity')}</option>
      </select>
    </div>`;
  }

  function collectionHtml() {
    const progress = collectionProgress(app.save);
    const list = filteredCards();
    return `<div class="screen scroll">
      ${topBar(tr('collection'))}
      <div class="progress-line">
        <span>${tr('collected')}: ${progress.owned}/${progress.total} (${progress.percent}%)</span>
        <div class="progress-bar"><div style="width:${progress.percent}%"></div></div>
        <span>${list.length} ${tr('cardsInDeck')}</span>
      </div>
      ${filterBarHtml()}
      <div class="card-grid">
        ${list.map((card) => cardHtml(card, {
          showOwned: true,
          dim: !app.save.owned[card.id],
        })).join('')}
      </div>
      ${bigPreviewHtml()}
    </div>`;
  }

  // ---------- deck builder ----------
  function ensureDraft() {
    if (!app.deckDraft || app.deckDraft.cls !== app.deckCls) {
      const saved = app.save.decks[app.deckCls];
      app.deckDraft = {
        cls: app.deckCls,
        cards: saved ? saved.slice() : prebuiltDeck(app.deckCls),
      };
    }
    return app.deckDraft;
  }

  function deckbuilderHtml() {
    const draft = ensureDraft();
    const curve = deckCurve(draft.cards);
    const maxCurve = Math.max(1, ...curve);
    const counts = new Map();
    for (const id of draft.cards) counts.set(id, (counts.get(id) || 0) + 1);
    const pool = cardsForClass(app.deckCls)
      .slice()
      .sort((a, b) => a.cost - b.cost || a.name.en.localeCompare(b.name.en));
    const deckRows = [...counts.entries()]
      .map(([id, count]) => ({ card: cardById(id), count }))
      .sort((a, b) => a.card.cost - b.card.cost)
      .map(({ card, count }) => `
        <button class="deck-row" data-action="deck-remove" data-id="${card.id}"
          style="--cls:${CLASSES[card.cls].color}">
          <span class="deck-row-cost">${card.cost}</span>
          <span class="deck-row-name">${esc(nm(card.name))}</span>
          <span class="deck-row-count">×${count}</span>
        </button>`).join('');
    const valid = validateDeck(draft.cards, app.deckCls);
    return `<div class="screen deck-screen">
      ${topBar(tr('deckbuilder'))}
      <div class="class-tabs">
        ${HEROES.map((h) => `
          <button class="btn ${app.deckCls === h.cls ? 'primary' : ''}"
            data-action="deck-class" data-id="${h.cls}">
            ${h.glyph} ${esc(nm(CLASSES[h.cls].name))}
          </button>`).join('')}
        <span class="deck-count ${valid ? 'ok' : 'bad'}">
          ${draft.cards.length}/30 ${tr('cardsInDeck')}
        </span>
      </div>
      <p class="screen-intro small">${tr('addCard')} ${valid ? '' : tr('needCards')}</p>
      <div class="deck-layout">
        <div class="deck-pool card-grid small-grid">
          ${pool.map((card) => {
            const count = counts.get(card.id) || 0;
            const max = card.rarity === 'legendary' ? 1 : 2;
            return cardHtml(card, {
              action: 'deck-add',
              dim: count >= max,
              showOwned: false,
            });
          }).join('')}
        </div>
        <div class="deck-side">
          <h3>${tr('curve')}</h3>
          <div class="curve">
            ${curve.map((n, cost) => `
              <div class="curve-col">
                <div class="curve-num">${n || ''}</div>
                <div class="curve-bar" style="height:${Math.round((n / maxCurve) * 64)}px"></div>
                <div class="curve-cost">${cost === 7 ? '7+' : cost}</div>
              </div>`).join('')}
          </div>
          <div class="deck-actions">
            <button class="btn" data-action="deck-auto">${tr('autoFill')}</button>
            <button class="btn" data-action="deck-random">${tr('randomDeck')}</button>
            <button class="btn" data-action="deck-clear">${tr('clearDeck')}</button>
            <button class="btn primary" data-action="deck-save" ${valid ? '' : 'disabled'}>${tr('saveDeck')}</button>
          </div>
          <div class="deck-list">${deckRows}</div>
        </div>
      </div>
      ${bigPreviewHtml()}
    </div>`;
  }

  // ---------- achievements / stats / settings ----------
  function achievementsHtml() {
    return `<div class="screen scroll">
      ${topBar(tr('achievements'))}
      <p class="screen-intro">${app.save.achievements.length}/${ACHIEVEMENTS.length}</p>
      <div class="achievement-grid">
        ${ACHIEVEMENTS.map((item) => {
          const unlocked = app.save.achievements.includes(item.id);
          return `<div class="achievement ${unlocked ? 'unlocked' : 'locked-ach'}">
            <div class="ach-icon">${unlocked ? item.icon : '🔒'}</div>
            <div>
              <div class="ach-name">${esc(nm(item.name))}</div>
              <div class="ach-desc">${esc(nm(item.desc))}</div>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }

  function statsHtml() {
    const s = app.save.stats;
    const winRate = s.games ? Math.round((s.wins / s.games) * 100) : 0;
    const avgTurns = s.games ? (s.totalTurns / s.games).toFixed(1) : '0';
    const favourite = Object.entries(s.cardPlays)
      .sort((a, b) => b[1] - a[1])[0];
    const favCard = favourite ? cardById(favourite[0]) : null;
    const statCard = (label, value) => `
      <div class="stat-card"><div class="stat-value">${value}</div>
      <div class="stat-label">${label}</div></div>`;
    return `<div class="screen scroll">
      ${topBar(tr('stats'))}
      ${s.games === 0 ? `<p class="screen-intro">${tr('noGames')}</p>` : ''}
      <div class="stats-grid">
        ${statCard(tr('totalGames'), s.games)}
        ${statCard(tr('wins'), s.wins)}
        ${statCard(tr('winRate'), `${winRate}%`)}
        ${statCard(tr('bestStreak'), s.bestStreak)}
        ${statCard(tr('avgTurns'), avgTurns)}
        ${statCard(tr('damageDealt'), s.damageDealt)}
        ${statCard(tr('biggestTurn'), s.biggestTurn)}
        ${statCard(tr('favouriteCard'), favCard ? esc(nm(favCard.name)) : '—')}
      </div>
      <h3>${tr('classWins')}</h3>
      <div class="class-stats">
        ${HEROES.map((h) => {
          const wins = s.classWins[h.cls] || 0;
          const games = s.classGames[h.cls] || 0;
          const pct = games ? Math.round((wins / games) * 100) : 0;
          return `<div class="class-stat" style="--cls:${CLASSES[h.cls].color}">
            <span>${h.glyph} ${esc(nm(CLASSES[h.cls].name))}</span>
            <div class="progress-bar"><div style="width:${pct}%"></div></div>
            <span>${wins}/${games} · ${pct}%</span>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }

  function settingsHtml() {
    const st = app.save.settings;
    return `<div class="screen scroll">
      ${topBar(tr('settings'))}
      <div class="settings-panel">
        <label class="setting-row">
          <span>${tr('language')}</span>
          <select data-setting="lang">
            <option value="en" ${st.lang === 'en' ? 'selected' : ''}>English</option>
            <option value="zh" ${st.lang === 'zh' ? 'selected' : ''}>中文</option>
          </select>
        </label>
        <label class="setting-row">
          <span>${tr('volume')}</span>
          <input type="range" min="0" max="100" value="${Math.round(st.volume * 100)}"
            data-setting="volume">
        </label>
        <label class="setting-row">
          <span>${tr('sound')}</span>
          <input type="checkbox" data-setting="sound" ${st.sound ? 'checked' : ''}>
        </label>
        <label class="setting-row">
          <span>${tr('music')}</span>
          <input type="checkbox" data-setting="music" ${st.music ? 'checked' : ''}>
        </label>
        <label class="setting-row">
          <span>${tr('animSpeed')}</span>
          <select data-setting="animSpeed">
            <option value="0.5" ${st.animSpeed === 0.5 ? 'selected' : ''}>0.5×</option>
            <option value="1" ${st.animSpeed === 1 ? 'selected' : ''}>1×</option>
            <option value="2" ${st.animSpeed === 2 ? 'selected' : ''}>2×</option>
            <option value="0" ${st.animSpeed === 0 ? 'selected' : ''}>Off</option>
          </select>
        </label>
        <label class="setting-row">
          <span>${tr('bigPreview')}</span>
          <input type="checkbox" data-setting="bigPreview" ${st.bigPreview ? 'checked' : ''}>
        </label>
        <hr>
        <h3>${tr('exportSave')}</h3>
        <p class="small-note">${tr('exportHint')}</p>
        <textarea class="save-text" id="export-text" readonly>${esc(exportSave(app.save))}</textarea>
        <h3>${tr('importSave')}</h3>
        <p class="small-note">${tr('importHint')}</p>
        <textarea class="save-text" id="import-text"></textarea>
        <div class="settings-actions">
          <button class="btn primary" data-action="import-save">${tr('importSave')}</button>
          <button class="btn danger" data-action="reset-save">${tr('resetSave')}</button>
        </div>
        ${app.confirmAction === 'reset' ? `
          <div class="confirm-box">
            <p>${tr('resetConfirm')}</p>
            <button class="btn danger" data-action="reset-confirm">${tr('yes')}</button>
            <button class="btn" data-action="confirm-cancel">${tr('cancel')}</button>
          </div>` : ''}
      </div>
    </div>`;
  }

  // ---------- battle ----------
  function minionHtml(game, side, minion) {
    const card = cardById(minion.cardId);
    const cls = CLASSES[card.cls];
    const ready = side === 0 && canAttackWith(game, 0, minion)
      && game.active === 0 && !app.busy;
    const selected = app.selectedAttacker
      && app.selectedAttacker.uid === minion.uid;
    const targetable = isTargetable({ side, uid: minion.uid });
    const hurt = minion.hp < minion.maxHp;
    const kwIcons = minion.keywords
      .map((kw) => `<span title="${esc(tr('kw_' + kw))}">${KEYWORD_ICON[kw]}</span>`)
      .join('');
    return `<div class="minion ${ready ? 'ready' : ''} ${selected ? 'selected' : ''}
        ${targetable ? 'targetable' : ''} ${minion.sick ? 'sick' : ''}
        ${minion.frozen ? 'frozen' : ''} ${minion.stealthUp ? 'stealth' : ''}"
      data-action="minion" data-side="${side}" data-uid="${minion.uid}"
      data-card="${minion.cardId}"
      style="--cls:${cls.color};--cls-dark:${cls.dark};--rarity:${RARITY_COLOR[card.rarity]}">
      <div class="minion-art">${artSvg(card, false)}</div>
      <div class="minion-name">${esc(nm(card.name))}</div>
      <div class="minion-kw">${kwIcons}</div>
      ${minion.shieldUp ? '<div class="minion-shield">✦</div>' : ''}
      ${minion.frozen ? '<div class="minion-frozen">❄</div>' : ''}
      <div class="minion-atk">${minion.atk}</div>
      <div class="minion-hp ${hurt ? 'hurt' : ''}">${minion.hp}</div>
    </div>`;
  }

  function heroHtml(game, side) {
    const p = game.players[side];
    const hero = heroByClass(p.cls);
    const cls = CLASSES[p.cls];
    const targetable = isTargetable({ side, hero: true });
    const canSwing = side === 0 && heroCanAttack(game, 0) && !app.busy;
    const selected = app.selectedAttacker && app.selectedAttacker.hero;
    return `<div class="hero-frame ${targetable ? 'targetable' : ''}
        ${canSwing ? 'ready' : ''} ${selected ? 'selected' : ''}"
      data-action="hero" data-side="${side}"
      style="--cls:${cls.color};--cls-dark:${cls.dark}">
      <div class="hero-face">${hero.glyph}</div>
      <div class="hero-frame-name">${esc(nm(hero.name))}</div>
      <div class="hero-hp">❤ ${p.hp}</div>
      ${p.armor > 0 ? `<div class="hero-armor">🛡 ${p.armor}</div>` : ''}
      ${p.weapon ? `<div class="hero-weapon" title="${esc(nm(cardById(p.weapon.cardId).name))}">
        ⚔ ${p.weapon.atk}/${p.weapon.durability}</div>` : ''}
      ${p.fatigue > 0 ? `<div class="hero-fatigue">${tr('fatigue')} ${p.fatigue}</div>` : ''}
    </div>`;
  }

  function manaHtml(p) {
    const crystals = [];
    for (let i = 0; i < 10; i += 1) {
      const state = i < p.mana ? 'full' : i < p.maxMana ? 'spent' : 'locked';
      crystals.push(`<span class="crystal ${state}">◆</span>`);
    }
    return `<div class="mana-bar" title="${tr('mana')}">
      ${crystals.join('')}<span class="mana-num">${p.mana}/${p.maxMana}</span>
    </div>`;
  }

  function isTargetable(target) {
    if (!app.targeting && !app.selectedAttacker) return false;
    const game = app.game;
    if (!game || game.over) return false;
    if (app.targeting) {
      const kind = app.targeting.kind;
      const legal = kind === 'anyOrMinion'
        ? [...legalTargets(game, 0, 'any')]
        : legalTargets(game, 0, kind);
      return legal.some((tgt) => tgt.side === target.side
        && Boolean(tgt.hero) === Boolean(target.hero)
        && tgt.uid === target.uid);
    }
    if (app.selectedAttacker) {
      return attackTargets(game, 0).some((tgt) => tgt.side === target.side
        && Boolean(tgt.hero) === Boolean(target.hero)
        && tgt.uid === target.uid);
    }
    return false;
  }

  function logHtml(game) {
    const lines = game.log.slice(-9).map((entry) => {
      const who = entry.side === 0 ? tr('log_you') : tr('log_enemy');
      let detail = entry.detail;
      const card = cardById(detail);
      if (card) detail = nm(card.name);
      const hero = HEROES.find((h) => h.id === detail);
      if (hero) detail = nm(hero.power.name);
      return `<div class="log-line side-${entry.side}">
        <span>${who}</span> ${esc(tr(entry.key))} ${esc(detail)}
      </div>`;
    }).join('');
    return `<div class="battle-log">
      <div class="log-title">${tr('battleLog')}</div>${lines}
    </div>`;
  }

  function handHtml(game) {
    const p = game.players[0];
    const count = p.hand.length;
    return `<div class="hand">
      ${p.hand.map((cardId, index) => {
        const card = cardById(cardId);
        const check = canPlayCard(game, 0, index);
        const playable = check.ok && game.active === 0 && !app.busy;
        const angle = count > 1 ? (index - (count - 1) / 2) * 3 : 0;
        const lift = count > 1
          ? Math.abs(index - (count - 1) / 2) * 2 : 0;
        return `<div class="hand-slot" style="transform:rotate(${angle}deg) translateY(${lift}px)">
          ${cardHtml(card, {
            action: 'hand-card',
            index,
            playable,
            dim: !playable && game.active === 0,
            cost: effectiveCost(game, 0, card),
          })}
        </div>`;
      }).join('')}
    </div>`;
  }

  function resultHtml(game) {
    if (!game.over) return '';
    const meta = app.gameMeta || {};
    const won = game.winner === 0;
    const draw = game.winner === 'draw';
    const seconds = Math.max(1, Math.round((Date.now() - game.startedAt) / 1000));
    const timeText = seconds >= 60
      ? `${Math.floor(seconds / 60)}${tr('minutes')} ${seconds % 60}${tr('seconds')}`
      : `${seconds}${tr('seconds')}`;
    const title = draw ? tr('drawGame') : won ? `🏆 ${tr('victory')}` : `💀 ${tr('defeat')}`;
    const sub = meta.mode === 'puzzle'
      ? (won ? tr('puzzleWinText') : tr('puzzleFail'))
      : won ? tr('victoryText') : tr('defeatText');
    return `<div class="result-overlay">
      <div class="result-box ${won ? 'won' : 'lost'}">
        <div class="result-title">${title}</div>
        <div class="result-sub">${esc(sub)}</div>
        <div class="result-stats">
          <div><b>${game.turn}</b><span>${tr('turns')}</span></div>
          <div><b>${game.players[0].damageDealt}</b><span>${tr('damageDealt')}</span></div>
          <div><b>${game.players[0].biggestTurn}</b><span>${tr('biggestTurn')}</span></div>
          <div><b>${timeText}</b><span>${tr('timePlayed')}</span></div>
        </div>
        ${meta.rewardText ? `<div class="result-reward">${esc(meta.rewardText)}</div>` : ''}
        ${meta.newCard ? `<div class="result-newcard">
          <div>${tr('newCard')}:</div>
          ${cardHtml(meta.newCard, {})}
        </div>` : ''}
        <div class="result-actions">
          ${meta.mode === 'puzzle'
            ? `<button class="btn" data-action="puzzle-retry">${tr('retry')}</button>
               <button class="btn primary" data-action="nav" data-screen="puzzles">${tr('puzzles')}</button>`
            : `<button class="btn" data-action="play-again">${tr('playAgain')}</button>
               <button class="btn primary" data-action="nav" data-screen="menu">${tr('mainMenu')}</button>`}
        </div>
      </div>
    </div>`;
  }

  function battleHtml() {
    const game = app.game;
    const me = game.players[0];
    const foe = game.players[1];
    const meta = app.gameMeta || {};
    const myTurn = game.active === 0 && !game.over && !app.busy;
    const powerCheck = canUseHeroPower(game, 0);
    const power = heroByClass(me.cls).power;
    const banner = game.over ? ''
      : app.busy || game.active === 1
        ? `<div class="turn-banner enemy">${tr('enemyTurn')}</div>`
        : `<div class="turn-banner yours">${tr('yourTurn')}</div>`;
    const enemyHandBacks = foe.hand.map(
      () => '<div class="card-back">✦</div>',
    ).join('');
    return `<div class="screen battle-screen">
      <div class="battle-top">
        <button class="btn ghost small" data-action="concede">${tr('concede')}</button>
        <div class="battle-title">
          ${esc(meta.title || tr('play'))} · ${tr('log_turn')} ${game.turn}
          ${meta.twist ? `· ${esc(tr('twist_' + meta.twist))}` : ''}
        </div>
        <button class="btn ghost small" data-action="toggle-lang">${lang() === 'en' ? '中文' : 'EN'}</button>
      </div>
      <div class="enemy-row">
        <div class="side-info">
          <div class="deck-count">🂠 ${foe.deck.length}</div>
          ${manaHtml(foe)}
        </div>
        <div class="enemy-hand">${enemyHandBacks}</div>
        ${heroHtml(game, 1)}
        <div class="side-info">
          <div class="hand-count">${tr('hand')} ${foe.hand.length}</div>
        </div>
      </div>
      <div class="board-row enemy-board">
        ${foe.board.map((m) => minionHtml(game, 1, m)).join('')
          || '<div class="board-empty">·</div>'}
      </div>
      <div class="board-divider">
        ${banner}
        ${app.targeting
          ? `<div class="target-prompt">${tr('selectTarget')}
              <button class="btn small" data-action="cancel-target">${tr('cancelTarget')}</button></div>`
          : ''}
        ${meta.mode === 'puzzle'
          ? `<div class="puzzle-goal">🎯 ${tr('puzzleGoal')} (❤ ${foe.hp})</div>`
          : ''}
      </div>
      <div class="board-row player-board">
        ${me.board.map((m) => minionHtml(game, 0, m)).join('')
          || '<div class="board-empty">·</div>'}
      </div>
      <div class="player-row">
        <div class="side-info">
          <div class="deck-count">🂠 ${me.deck.length}</div>
          ${manaHtml(me)}
        </div>
        ${heroHtml(game, 0)}
        <button class="hero-power ${powerCheck.ok && myTurn ? 'ready' : ''} ${me.powerUsed ? 'used' : ''}"
          data-action="hero-power" title="${esc(nm(power.text))}">
          <span class="power-cost">2</span>
          <span class="power-name">◆ ${esc(nm(power.name))}</span>
          <span class="power-text">${esc(nm(power.text))}</span>
        </button>
        <button class="btn big end-turn ${myTurn ? 'primary glow' : ''}"
          data-action="end-turn" ${myTurn ? '' : 'disabled'}>
          ${tr('endTurn')} ⏭
        </button>
        ${meta.mode === 'puzzle'
          ? `<button class="btn" data-action="puzzle-hint">💡 ${tr('hint')}</button>
             <button class="btn" data-action="puzzle-retry">${tr('retry')}</button>`
          : ''}
      </div>
      ${handHtml(game)}
      ${logHtml(game)}
      ${bigPreviewHtml()}
      ${resultHtml(game)}
      ${app.confirmAction === 'concede' ? `
        <div class="confirm-overlay"><div class="confirm-box">
          <p>${tr('concedeConfirm')}</p>
          <button class="btn danger" data-action="concede-confirm">${tr('concede')}</button>
          <button class="btn" data-action="confirm-cancel">${tr('cancel')}</button>
        </div></div>` : ''}
    </div>`;
  }

  // ---------- game flow ----------
  function playerDeckFor(cls) {
    if (app.deckChoice === 'custom') {
      const custom = app.save.decks[cls];
      if (custom && validateDeck(custom, cls)) return custom.slice();
      toast(tr('needCards'));
    }
    return prebuiltDeck(cls);
  }

  function startDuel(meta) {
    const hero = heroById(app.heroChoice);
    const playerCls = meta.playerCls || hero.cls;
    const rng = makeRng(meta.seed || (Date.now() % 2147483647));
    const enemyDeck = meta.enemyDeck
      || buildAiDeck(meta.enemyCls, meta.difficulty, rng, COLLECTIBLE);
    app.game = createGame({
      seed: meta.seed || Math.floor(Math.random() * 2147483647),
      playerCls,
      enemyCls: meta.enemyCls,
      playerDeck: meta.playerDeck || playerDeckFor(playerCls),
      enemyDeck,
      twist: meta.twist || null,
      mode: meta.mode,
    });
    app.gameMeta = meta;
    app.selectedAttacker = null;
    app.targeting = null;
    app.busy = false;
    app.resultRecorded = false;
    app.screen = 'battle';
    app.save.lastHero = app.heroChoice;
    app.save.lastDifficulty = app.difficulty;
    persist();
    sfx.turn();
    render();
  }

  function startPuzzle(index) {
    const puzzle = PUZZLES[index];
    app.puzzleIndex = index;
    const game = createGame({
      seed: 4242 + index,
      playerCls: puzzle.cls,
      enemyCls: puzzle.foeCls,
      playerDeck: prebuiltDeck(puzzle.cls),
      enemyDeck: prebuiltDeck(puzzle.foeCls),
      mode: 'puzzle',
    });
    // Replace the dealt position with the puzzle's fixed position.
    game.players[0].hand = puzzle.hand.slice();
    game.players[0].deck = [];
    game.players[0].maxMana = puzzle.mana;
    game.players[0].mana = puzzle.mana;
    game.players[0].hp = 30;
    game.players[0].board = [];
    game.players[1].hand = [];
    game.players[1].deck = [];
    game.players[1].hp = puzzle.enemyHp;
    game.players[1].maxHp = Math.max(30, puzzle.enemyHp);
    game.players[1].armor = 0;
    game.players[1].board = [];
    game.turn = 1;
    game.active = 0;
    game.log = [];
    game.events = [];
    for (const [cardId, atk, hp] of puzzle.board) {
      const m = summonMinion(game, 0, cardId, { atk, hp });
      if (m) {
        m.sick = false;
        m.attacksLeft = m.keywords.includes('windfury') ? 2 : 1;
      }
    }
    if (puzzle.boardBoost && game.players[0].board[0]) {
      game.players[0].board[0].atk += puzzle.boardBoost;
    }
    for (const [cardId, atk, hp] of puzzle.enemyBoard) {
      const m = summonMinion(game, 1, cardId, { atk, hp });
      if (m) {
        m.sick = false;
        m.attacksLeft = 1;
      }
    }
    game.events = [];
    app.game = game;
    app.gameMeta = {
      mode: 'puzzle',
      title: `${tr('puzzles')} #${index + 1}`,
      puzzleIndex: index,
    };
    app.selectedAttacker = null;
    app.targeting = null;
    app.busy = false;
    app.resultRecorded = false;
    app.screen = 'battle';
    render();
  }

  function playEventSounds(events) {
    for (const event of events.slice(-14)) {
      if (event.type === 'play') sfx.play();
      else if (event.type === 'summon') sfx.summon();
      else if (event.type === 'attack' || event.type === 'heroAttack') sfx.attack();
      else if (event.type === 'death') sfx.death();
      else if (event.type === 'shieldPop') sfx.shield();
      else if (event.type === 'heal') sfx.heal();
      else if (event.type === 'draw' && event.side === 0) sfx.draw();
      else if (event.type === 'weapon') sfx.weapon();
      else if (event.type === 'heroDamage' && event.side === 0) sfx.hurt();
    }
  }

  function afterAction() {
    const game = app.game;
    playEventSounds(game.events);
    game.events = [];
    app.selectedAttacker = null;
    app.targeting = null;
    if (game.over) {
      finishGame();
    }
    render();
  }

  function finishGame() {
    const game = app.game;
    const meta = app.gameMeta || {};
    if (app.resultRecorded) return;
    app.resultRecorded = true;
    const won = game.winner === 0;
    if (won) sfx.victory();
    else sfx.defeat();
    if (meta.shot) return;
    if (meta.mode === 'puzzle') {
      if (won) {
        const stars = app.puzzleAttempts === 0 ? 3
          : app.puzzleAttempts === 1 ? 2 : 1;
        const prev = app.save.puzzleStars[meta.puzzleIndex] || 0;
        app.save.puzzleStars[meta.puzzleIndex] = Math.max(prev, stars);
        app.save.shards += 5;
        meta.rewardText = `⭐ ${stars} · ✨ +5`;
      }
      afterProgressChange();
      return;
    }
    const outcome = game.winner === 'draw' ? 'draw' : won ? 'win' : 'loss';
    recordGame(app.save, {
      outcome,
      cls: game.players[0].cls,
      turns: game.turn,
      damageDealt: game.players[0].damageDealt,
      biggestTurn: game.players[0].biggestTurn,
      cardsPlayed: meta.cardsPlayed || [],
    });
    let reward = won ? 25 : 8;
    if (meta.mode === 'campaign' && won) {
      reward += CAMPAIGN[meta.opponent].reward;
      app.save.campaignWins[meta.opponent] = (
        app.save.campaignWins[meta.opponent] || 0) + 1;
      app.save.campaignUnlocked = Math.max(
        app.save.campaignUnlocked,
        Math.min(29, meta.opponent + 1),
      );
    }
    if (meta.mode === 'daily') {
      app.save.daily[todayKey()] = won ? 'win' : 'loss';
      if (won) reward += 20;
    }
    if (meta.difficulty === 'legend' && won) app.save.flags.legendWin = true;
    if (won && game.players[1].fatigue > 0) app.save.flags.fatigueWin = true;
    app.save.shards += reward;
    meta.rewardText = `${tr('reward')}: ✨ +${reward} ${tr('gold')}`;
    if (won && Math.random() < 0.65) {
      meta.newCard = grantRandomCard(app.save, Math.random);
    }
    afterProgressChange();
  }

  function runEnemyTurn() {
    const game = app.game;
    const meta = app.gameMeta || {};
    app.busy = true;
    render();
    const speed = app.save.settings.animSpeed;
    const delay = speed === 0 ? 60 : Math.round(750 / speed);
    setTimeout(() => {
      aiTakeTurn(game, 1, meta.difficulty || 'normal');
      playEventSounds(game.events);
      game.events = [];
      app.busy = false;
      if (game.over) {
        finishGame();
        render();
        return;
      }
      endTurn(game);
      game.events = [];
      if (game.over) finishGame();
      else sfx.turn();
      render();
    }, delay);
  }

  function playerEndTurn() {
    const game = app.game;
    const meta = app.gameMeta || {};
    if (meta.mode === 'puzzle') {
      // One turn only: ending the turn without lethal fails.
      app.puzzleAttempts += 1;
      game.winner = 1;
      game.over = true;
      finishGame();
      render();
      return;
    }
    app.selectedAttacker = null;
    app.targeting = null;
    endTurn(game);
    game.events = [];
    if (game.over) {
      finishGame();
      render();
      return;
    }
    runEnemyTurn();
  }

  // ---------- actions ----------
  function handleTargetClick(target) {
    const game = app.game;
    if (app.targeting) {
      const pending = app.targeting;
      if (!isTargetable(target)) {
        sfx.error();
        toast(tr('selectTarget'));
        return true;
      }
      if (pending.kind === 'heroPower') {
        const result = useHeroPower(game, 0, target);
        if (result.ok) afterAction();
      } else {
        const cardId = game.players[0].hand[pending.handIndex];
        const result = playCard(game, 0, pending.handIndex, target);
        if (result.ok) {
          (app.gameMeta.cardsPlayed = app.gameMeta.cardsPlayed || []).push(cardId);
          afterAction();
        }
      }
      return true;
    }
    if (app.selectedAttacker && target.side === 1) {
      if (!isTargetable(target)) {
        sfx.error();
        toast(tr('tauntBlock'));
        return true;
      }
      if (app.selectedAttacker.hero) {
        const result = heroAttack(game, 0, target);
        if (result.ok) afterAction();
      } else {
        const result = minionAttack(game, 0, app.selectedAttacker.uid, target);
        if (result.ok) afterAction();
      }
      return true;
    }
    return false;
  }

  const actions = {
    nav(el) {
      app.screen = el.dataset.screen;
      app.params = {};
      app.previewCardId = null;
      app.confirmAction = null;
      sfx.click();
      render();
    },
    'toggle-lang'() {
      app.save.settings.lang = lang() === 'en' ? 'zh' : 'en';
      persist();
      render();
    },
    'pick-hero'(el) {
      app.heroChoice = el.dataset.id;
      app.save.lastHero = app.heroChoice;
      persist();
      sfx.click();
      render();
    },
    'pick-difficulty'(el) {
      app.difficulty = el.dataset.id;
      sfx.click();
      render();
    },
    'deck-choice'(el) {
      app.deckChoice = el.dataset.id;
      render();
    },
    challenge(el) {
      const index = Number(el.dataset.id);
      app.params = { mode: 'campaign', opponent: index };
      app.difficulty = CAMPAIGN[index].difficulty;
      app.screen = 'heroes';
      render();
    },
    'play-daily'() {
      app.params = { mode: 'daily' };
      app.screen = 'heroes';
      render();
    },
    'start-duel'() {
      const meta = app.params || {};
      if (meta.mode === 'campaign') {
        const foe = CAMPAIGN[meta.opponent];
        startDuel({
          mode: 'campaign',
          opponent: foe.index,
          enemyCls: foe.cls,
          difficulty: foe.difficulty,
          seed: foe.seed + app.save.stats.games,
          title: `${tr('campaign')} · ${nm(foe.name)}`,
        });
      } else if (meta.mode === 'daily') {
        const setup = dailySetup(todayKey());
        startDuel({
          mode: 'daily',
          enemyCls: setup.cls,
          difficulty: setup.difficulty,
          seed: setup.seed,
          twist: setup.twist,
          title: tr('daily'),
        });
      } else {
        const classes = HEROES.map((h) => h.cls);
        const enemyCls = classes[Math.floor(Math.random() * classes.length)];
        startDuel({
          mode: 'quick',
          enemyCls,
          difficulty: app.difficulty,
          title: `${tr('play')} · ${tr(app.difficulty)}`,
        });
      }
    },
    'play-puzzle'(el) {
      app.puzzleAttempts = 0;
      startPuzzle(Number(el.dataset.id));
    },
    'puzzle-retry'() {
      app.puzzleAttempts += app.game && app.game.over ? 0 : 1;
      startPuzzle(app.puzzleIndex);
    },
    'puzzle-hint'() {
      const puzzle = PUZZLES[app.puzzleIndex];
      toast(nm(puzzle.hint));
    },
    'play-again'() {
      const meta = { ...(app.gameMeta || {}) };
      delete meta.rewardText;
      delete meta.newCard;
      meta.cardsPlayed = [];
      startDuel({
        ...meta,
        seed: Math.floor(Math.random() * 2147483647),
      });
    },
    preview(el) {
      app.previewCardId = app.previewCardId === el.dataset.id
        ? null : el.dataset.id;
      sfx.hover();
      render();
    },
    'deck-class'(el) {
      app.deckCls = el.dataset.id;
      app.deckDraft = null;
      render();
    },
    'deck-add'(el) {
      const draft = ensureDraft();
      const card = cardById(el.dataset.id);
      const count = draft.cards.filter((id) => id === card.id).length;
      const max = card.rarity === 'legendary' ? 1 : 2;
      if (draft.cards.length >= 30 || count >= max) {
        sfx.error();
        app.previewCardId = card.id;
        render();
        return;
      }
      draft.cards.push(card.id);
      sfx.click();
      render();
    },
    'deck-remove'(el) {
      const draft = ensureDraft();
      const at = draft.cards.indexOf(el.dataset.id);
      if (at >= 0) draft.cards.splice(at, 1);
      render();
    },
    'deck-auto'() {
      const draft = ensureDraft();
      const pool = cardsForClass(app.deckCls)
        .slice()
        .sort((a, b) => (b.atk + b.hp) - (a.atk + a.hp));
      for (const card of pool) {
        if (draft.cards.length >= 30) break;
        const max = card.rarity === 'legendary' ? 1 : 2;
        while (draft.cards.filter((id) => id === card.id).length < max
          && draft.cards.length < 30) {
          draft.cards.push(card.id);
        }
      }
      render();
    },
    'deck-random'() {
      const draft = ensureDraft();
      const rng = makeRng(Date.now() % 2147483647);
      draft.cards = buildAiDeck(app.deckCls, 'normal', rng, COLLECTIBLE);
      render();
    },
    'deck-clear'() {
      ensureDraft().cards = [];
      render();
    },
    'deck-save'() {
      const draft = ensureDraft();
      if (!validateDeck(draft.cards, app.deckCls)) {
        toast(tr('needCards'));
        return;
      }
      app.save.decks[app.deckCls] = draft.cards.slice();
      afterProgressChange();
      toast(tr('saved'));
      render();
    },
    'import-save'() {
      const text = root.querySelector('#import-text').value;
      const imported = importSave(text);
      if (!imported) {
        toast(tr('importBad'));
        return;
      }
      app.save = imported;
      setAudioSettings(app.save.settings);
      persist();
      toast(tr('importOk'));
      render();
    },
    'reset-save'() {
      app.confirmAction = 'reset';
      render();
    },
    'reset-confirm'() {
      app.save = resetSave();
      app.confirmAction = null;
      app.deckDraft = null;
      persist();
      app.screen = 'menu';
      render();
    },
    'confirm-cancel'() {
      app.confirmAction = null;
      render();
    },
    concede() {
      app.confirmAction = 'concede';
      render();
    },
    'concede-confirm'() {
      app.confirmAction = null;
      concede(app.game, 0);
      finishGame();
      render();
    },
    'end-turn'() {
      if (app.busy || !app.game || app.game.active !== 0) return;
      sfx.click();
      playerEndTurn();
    },
    'cancel-target'() {
      app.targeting = null;
      app.selectedAttacker = null;
      render();
    },
    'hand-card'(el) {
      const game = app.game;
      if (!game || app.busy || game.active !== 0 || game.over) return;
      const index = Number(el.dataset.index);
      const check = canPlayCard(game, 0, index);
      if (!check.ok) {
        sfx.error();
        toast(check.why === 'mana' ? tr('notEnoughMana')
          : check.why === 'board' ? tr('boardFull') : tr('selectTarget'));
        app.previewCardId = el.dataset.id;
        render();
        return;
      }
      if (check.needs) {
        app.targeting = { handIndex: index, kind: check.needs };
        app.selectedAttacker = null;
        sfx.click();
        render();
        return;
      }
      const cardId = game.players[0].hand[index];
      const result = playCard(game, 0, index, null);
      if (result.ok) {
        (app.gameMeta.cardsPlayed = app.gameMeta.cardsPlayed || []).push(cardId);
        if (check.card.type === 'spell') sfx.spell();
        afterAction();
      }
    },
    minion(el) {
      const game = app.game;
      if (!game || app.busy || game.over) return;
      const side = Number(el.dataset.side);
      const uid = Number(el.dataset.uid);
      if (handleTargetClick({ side, uid })) return;
      if (side === 0 && game.active === 0) {
        const minion = game.players[0].board.find((m) => m.uid === uid);
        if (minion && canAttackWith(game, 0, minion)) {
          app.selectedAttacker = { uid };
          sfx.click();
          render();
          return;
        }
        toast(tr('cannotAttack'));
      }
      app.previewCardId = el.dataset.card;
      render();
    },
    hero(el) {
      const game = app.game;
      if (!game || app.busy || game.over) return;
      const side = Number(el.dataset.side);
      if (handleTargetClick({ side, hero: true })) return;
      if (side === 0 && heroCanAttack(game, 0)) {
        app.selectedAttacker = { hero: true };
        sfx.click();
        render();
      }
    },
    'hero-power'() {
      const game = app.game;
      if (!game || app.busy || game.active !== 0 || game.over) return;
      const check = canUseHeroPower(game, 0);
      if (!check.ok) {
        sfx.error();
        toast(check.why === 'used' ? tr('heroPowerUsed')
          : check.why === 'board' ? tr('boardFull') : tr('notEnoughMana'));
        return;
      }
      if (check.power.target === 'any') {
        app.targeting = { kind: 'heroPower' };
        app.selectedAttacker = null;
        render();
        return;
      }
      const result = useHeroPower(game, 0, null);
      if (result.ok) {
        sfx.spell();
        afterAction();
      }
    },
  };

  function render() {
    let html = '';
    switch (app.screen) {
      case 'heroes': html = heroesHtml(); break;
      case 'campaign': html = campaignHtml(); break;
      case 'puzzles': html = puzzlesHtml(); break;
      case 'daily': html = dailyHtml(); break;
      case 'collection': html = collectionHtml(); break;
      case 'deckbuilder': html = deckbuilderHtml(); break;
      case 'achievements': html = achievementsHtml(); break;
      case 'stats': html = statsHtml(); break;
      case 'settings': html = settingsHtml(); break;
      case 'battle': html = battleHtml(); break;
      default: html = menuHtml();
    }
    root.innerHTML = html
      + (app.toast ? `<div class="toast">${esc(app.toast)}</div>` : '');
  }

  root.addEventListener('click', (event) => {
    unlockAudio();
    const el = event.target.closest('[data-action]');
    if (!el) return;
    const handler = actions[el.dataset.action];
    if (handler) handler(el, event);
  });
  root.addEventListener('mouseover', (event) => {
    const cardEl = event.target.closest('.card[data-id]');
    if (cardEl && app.save.settings.bigPreview
      && (app.screen === 'collection' || app.screen === 'battle')) {
      if (app.previewCardId !== cardEl.dataset.id) {
        app.previewCardId = cardEl.dataset.id;
        const existing = root.querySelector('.preview-panel');
        if (existing) {
          const wrap = document.createElement('div');
          wrap.innerHTML = bigPreviewHtml();
          existing.replaceWith(wrap.firstChild);
        }
      }
    }
  });
  root.addEventListener('input', (event) => {
    const filterEl = event.target.closest('[data-filter]');
    if (filterEl) {
      app.filters[filterEl.dataset.filter] = filterEl.value;
      const pos = filterEl.selectionStart;
      render();
      const next = root.querySelector(`[data-filter="${filterEl.dataset.filter}"]`);
      if (next) {
        next.focus();
        if (pos !== null && next.setSelectionRange) {
          next.setSelectionRange(pos, pos);
        }
      }
      return;
    }
    const settingEl = event.target.closest('[data-setting]');
    if (settingEl) {
      const key = settingEl.dataset.setting;
      if (key === 'volume') {
        app.save.settings.volume = Number(settingEl.value) / 100;
      } else if (key === 'animSpeed') {
        app.save.settings.animSpeed = Number(settingEl.value);
      } else if (settingEl.type === 'checkbox') {
        app.save.settings[key] = settingEl.checked;
      } else {
        app.save.settings[key] = settingEl.value;
      }
      setAudioSettings(app.save.settings);
      if (app.save.settings.music) startMusic();
      else stopMusic();
      persist();
      if (key === 'lang') render();
    }
  });

  // Deterministic screenshot scenes (?shot=battle|menu|collection|victory).
  function shotScene(name) {
    if (name === 'menu') {
      app.screen = 'menu';
      render();
      return;
    }
    if (name === 'collection') {
      app.screen = 'collection';
      app.filters = { q: '', cls: 'all', rarity: 'all', cost: 'all', sort: 'rarity' };
      app.previewCardId = 'pyro-17';
      render();
      return;
    }
    // Battle / victory share a rich mid-game position.
    app.heroChoice = 'kael';
    const game = createGame({
      seed: 20261218,
      playerCls: 'pyro',
      enemyCls: 'knight',
      playerDeck: prebuiltDeck('pyro'),
      enemyDeck: prebuiltDeck('knight'),
      mode: 'quick',
    });
    game.players[0].board = [];
    game.players[1].board = [];
    const mine = [
      ['knight-13', 5, 6], ['pyro-10', 4, 5],
      ['neutral-10', 2, 4], ['shadow-10', 4, 4],
    ];
    const theirs = [
      ['knight-10', 4, 5], ['neutral-15', 3, 6], ['radiant-12', 5, 6],
    ];
    for (const [id, atk, hp] of mine) {
      const m = summonMinion(game, 0, id, { atk, hp });
      m.sick = false;
      m.attacksLeft = m.keywords.includes('windfury') ? 2 : 1;
    }
    for (const [id, atk, hp] of theirs) {
      const m = summonMinion(game, 1, id, { atk, hp });
      m.sick = false;
      m.attacksLeft = 1;
    }
    game.players[0].hand = ['pyro-6', 'pyro-1', 'neutral-17', 'pyro-13', 'knight-9'];
    game.players[1].hand = ['knight-0', 'knight-3', 'knight-7', 'neutral-8'];
    game.players[0].hp = 24;
    game.players[1].hp = 18;
    game.players[1].armor = 4;
    game.players[0].maxMana = 7;
    game.players[0].mana = 7;
    game.players[1].maxMana = 7;
    game.players[1].mana = 0;
    game.players[0].weapon = {
      cardId: 'pyro-11', atk: 3, durability: 2, keywords: [],
    };
    game.turn = 7;
    game.active = 0;
    game.log = [
      { side: 1, key: 'log_play', detail: 'knight-10', turn: 6 },
      { side: 0, key: 'log_play', detail: 'pyro-10', turn: 7 },
      { side: 0, key: 'log_attack', detail: 'knight-13', turn: 7 },
    ];
    game.events = [];
    app.game = game;
    app.gameMeta = {
      mode: 'quick', difficulty: 'hard', shot: true,
      title: `${tr('campaign')} · ${nm(CAMPAIGN[12].name)}`,
    };
    app.screen = 'battle';
    if (name === 'victory') {
      game.players[1].hp = 0;
      game.players[0].damageDealt = 38;
      game.players[0].biggestTurn = 14;
      game.startedAt = Date.now() - 372000;
      game.winner = 0;
      game.over = true;
      app.gameMeta.rewardText = `${tr('reward')}: ✨ +60 ${tr('gold')}`;
      app.gameMeta.newCard = cardById('pyro-17');
    }
    render();
  }

  render();
  return { app, render, shotScene, startPuzzle, startDuel };
}

export { CARDS, faceDamageAvailable, spellNeedsTarget };
