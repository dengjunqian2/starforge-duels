// Boot: mount the app, honour ?shot= screenshot scenes, and expose
// a small debug surface the headless verifier uses to replay games.
import { createApp } from './ui.js';
import * as engine from './engine.js';
import * as cards from './cards.js';
import * as ai from './ai.js';
import * as content from './content.js';

const root = document.getElementById('app');
const handle = createApp(root);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) handle.shotScene(shot);
if (params.get('lang') === 'zh') {
  handle.app.save.settings.lang = 'zh';
  if (shot) handle.shotScene(shot);
  else handle.render();
}

window.__SF = { engine, cards, ai, content, handle };
