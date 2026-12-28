// Entry Point: Save State, HUD, Overworld Healing, Fast-Travel Map, Settings, Audio & Phaser 4.3 World Boot
import { getApiKey, setApiKey, runApiDiagnostics } from './api.js';
import { AudioManager } from './audio.js';
import { createWorldScene, REGIONS } from './world.js';

const SAVE_KEY = 'auberge_griffon_save_v1';

function createDefaultSave() {
  return {
    schemaVersion: 1,
    chapter: 1,
    region: 'auberge',
    player: { hp: 28, maxHp: 40, mp: 12, maxMp: 20, gold: 35, level: 1, xp: 0 },
    linguistics: { xp: 0, pace: 'normal', flaggedVocab: {} },
    settings: { ttsQuality: 'fast', bgmVolume: 0.55, voiceVolume: 1.0 },
    inventory: { potion: 2, ether: 1 },
    unlockedRegions: ['auberge', 'village', 'foret'],
    dialogueLog: [],
  };
}

function loadSaveState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw);
    const def = createDefaultSave();
    return {
      ...def,
      ...parsed,
      player: { ...def.player, ...(parsed.player || {}) },
      linguistics: { ...def.linguistics, ...(parsed.linguistics || {}) },
      settings: { ...def.settings, ...(parsed.settings || {}) },
      inventory: { ...def.inventory, ...(parsed.inventory || {}) },
    };
  } catch (err) {
    showErrorBanner(`Sauvegarde réinitialisée : ${err.message}`);
    return createDefaultSave();
  }
}

function persistSaveState(state) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

// Error Banner
const errorBanner = document.getElementById('error-banner');
const errorText = document.getElementById('error-banner-text');
document.getElementById('error-banner-close').addEventListener('click', () => errorBanner.classList.add('hidden'));
function showErrorBanner(msg) {
  errorText.textContent = `⚠️ ${msg}`;
  errorBanner.classList.remove('hidden');
}
window.addEventListener('error', (e) => showErrorBanner(e.message || 'Erreur inattendue'));
window.addEventListener('unhandledrejection', (e) => showErrorBanner(e.reason?.message || String(e.reason)));

// Toast helper
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

const saveState = loadSaveState();
const audio = new AudioManager();
audio.ttsQuality = saveState.settings.ttsQuality;
audio.setVolumes({ bgm: saveState.settings.bgmVolume, voice: saveState.settings.voiceVolume });

let activeScene = null;
let currentNpc = null;
let textRevealed = false;
const dpad = { up: false, down: false, left: false, right: false };

function updateHud() {
  const p = saveState.player;
  document.getElementById('hud-gold').textContent = `🪙 ${p.gold}`;
  document.getElementById('bar-hp-fill').style.width = `${Math.round((p.hp / p.maxHp) * 100)}%`;
  document.getElementById('bar-hp-text').textContent = `${p.hp}/${p.maxHp}`;
  document.getElementById('bar-mp-fill').style.width = `${Math.round((p.mp / p.maxMp) * 100)}%`;
  document.getElementById('bar-mp-text').textContent = `${p.mp}/${p.maxMp}`;
  document.getElementById('qty-potion').textContent = saveState.inventory.potion;
  document.getElementById('qty-ether').textContent = saveState.inventory.ether;
  document.getElementById('bag-stats-line').textContent = `PV : ${p.hp}/${p.maxHp} · PM : ${p.mp}/${p.maxMp} · Or : ${p.gold}`;
}

function isModalOpen() {
  return (
    !document.getElementById('settings-modal').classList.contains('hidden') ||
    !document.getElementById('bag-modal').classList.contains('hidden') ||
    !document.getElementById('map-modal').classList.contains('hidden') ||
    !document.getElementById('dialogue-box').classList.contains('hidden')
  );
}

function clearDpad() {
  dpad.up = dpad.down = dpad.left = dpad.right = false;
  document.querySelectorAll('.dpad-btn').forEach((b) => b.classList.remove('active'));
}

// Audio-First Dialogue Box (Phase 1 preview; Phase 2 replaces body with Gemini conversations)
function openDialogue(npcInfo) {
  currentNpc = npcInfo;
  textRevealed = false;
  clearDpad();
  audio.playSfx('blip');

  document.getElementById('dlg-speaker').textContent = npcInfo.name;
  document.getElementById('dlg-role').textContent = npcInfo.role;
  const textEl = document.getElementById('dlg-text');
  textEl.textContent = "🎧 Écoutez d'abord… (touchez 👁️ pour révéler le français)";
  textEl.classList.add('dlg-hidden-text');

  const actions = document.getElementById('dlg-actions');
  actions.innerHTML = '';

  if (npcInfo.canRest) {
    const restBtn = document.createElement('button');
    restBtn.className = 'snes-btn snes-btn-primary';
    restBtn.textContent = "🛏️ Se reposer à l'auberge (PV & PM 100%)";
    restBtn.addEventListener('click', () => {
      closeDialogue();
      audio.playSfx('inn');
      activeScene?.playInnRestFade(() => {
        saveState.player.hp = saveState.player.maxHp;
        saveState.player.mp = saveState.player.maxMp;
        persistSaveState(saveState);
        updateHud();
        showToast("✨ Vous avez bien dormi à l'Auberge du Griffon !");
      });
    });
    actions.appendChild(restBtn);
  }

  const okBtn = document.createElement('button');
  okBtn.className = 'snes-btn';
  okBtn.textContent = 'Fermer';
  okBtn.addEventListener('click', closeDialogue);
  actions.appendChild(okBtn);

  document.getElementById('dialogue-box').classList.remove('hidden');
  document.getElementById('touch-controls').classList.add('hidden');
  audio.speak(npcInfo.greeting, { voiceName: npcInfo.voice || 'Aoede', rate: 1.0 });
}

function closeDialogue() {
  audio.stopVoice();
  currentNpc = null;
  document.getElementById('dialogue-box').classList.add('hidden');
  document.getElementById('touch-controls').classList.remove('hidden');
}

document.getElementById('btn-dlg-close').addEventListener('click', closeDialogue);
document.getElementById('btn-dlg-replay').addEventListener('click', () => {
  if (currentNpc) audio.speak(currentNpc.greeting, { voiceName: currentNpc.voice || 'Aoede', rate: 1.0 });
});
document.getElementById('btn-dlg-slow').addEventListener('click', () => {
  if (currentNpc) audio.speak(currentNpc.greeting, { voiceName: currentNpc.voice || 'Aoede', rate: 0.8 });
});
document.getElementById('btn-dlg-reveal').addEventListener('click', () => {
  if (!currentNpc) return;
  textRevealed = !textRevealed;
  const el = document.getElementById('dlg-text');
  if (textRevealed) {
    el.textContent = currentNpc.greeting;
    el.classList.remove('dlg-hidden-text');
  } else {
    el.textContent = "🎧 Écoutez d'abord… (touchez 👁️ pour révéler le français)";
    el.classList.add('dlg-hidden-text');
  }
});

// Bridge between DOM UI and Phaser WorldScene
const bridge = {
  saveState,
  audio,
  dpad,
  isModalOpen,
  clearDpad,
  openDialogue,
  showToast,
  setActiveScene(scene) { activeScene = scene; },
  onRegionEntered(region) {
    saveState.region = region.id;
    persistSaveState(saveState);
    document.getElementById('hud-region').textContent = `${region.icon} ${region.name}`;
    audio.playBgm(region.bgm);
  },
  preloadVoices(items) {
    const el = document.getElementById('hud-voices');
    if (!getApiKey()) {
      el.textContent = '🔊 Voix navigateur fr-FR';
      return;
    }
    audio.preloadRegionVoices(items, (done, total) => {
      el.textContent = `🔊 Voix ${done}/${total} prêtes`;
    });
  },
  updateActionHint(label) {
    const btn = document.getElementById('btn-action');
    const hint = document.getElementById('action-hint');
    if (label) {
      btn.classList.add('ready');
      hint.textContent = label.slice(0, 10);
    } else {
      btn.classList.remove('ready');
      hint.textContent = 'Parler';
    }
  },
};

// Mobile D-Pad & A Button
document.querySelectorAll('.dpad-btn').forEach((btn) => {
  const dir = btn.dataset.dir;
  const on = (e) => { e.preventDefault(); dpad[dir] = true; btn.classList.add('active'); };
  const off = (e) => { e.preventDefault(); dpad[dir] = false; btn.classList.remove('active'); };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointerleave', off);
  btn.addEventListener('pointercancel', off);
});
document.getElementById('btn-action').addEventListener('click', () => activeScene?.tryInteract());

// 🧪 Overworld Bag / Healing
const bagModal = document.getElementById('bag-modal');
document.getElementById('btn-bag').addEventListener('click', () => {
  clearDpad(); audio.playSfx('blip'); updateHud(); bagModal.classList.remove('hidden');
});
document.getElementById('btn-close-bag').addEventListener('click', () => bagModal.classList.add('hidden'));

document.getElementById('btn-use-potion').addEventListener('click', () => {
  const p = saveState.player;
  if (saveState.inventory.potion <= 0) return showToast('Plus de potions !');
  if (p.hp >= p.maxHp) return showToast('Vos PV sont déjà au maximum.');
  saveState.inventory.potion -= 1;
  const gained = Math.min(25, p.maxHp - p.hp);
  p.hp += gained;
  persistSaveState(saveState);
  updateHud();
  audio.playSfx('heal');
  bagModal.classList.add('hidden');
  activeScene?.showFloatingText(`+${gained} PV`, '#6bff9c');
});

document.getElementById('btn-use-ether').addEventListener('click', () => {
  const p = saveState.player;
  if (saveState.inventory.ether <= 0) return showToast("Plus d'éthers !");
  if (p.mp >= p.maxMp) return showToast('Vos PM sont déjà au maximum.');
  saveState.inventory.ether -= 1;
  const gained = Math.min(15, p.maxMp - p.mp);
  p.mp += gained;
  persistSaveState(saveState);
  updateHud();
  audio.playSfx('heal');
  bagModal.classList.add('hidden');
  activeScene?.showFloatingText(`+${gained} PM`, '#7bc4ff');
});

// 🗺️ Fast-Travel Map Modal
const mapModal = document.getElementById('map-modal');
document.getElementById('btn-map').addEventListener('click', () => {
  clearDpad(); audio.playSfx('blip');
  const list = document.getElementById('map-list');
  list.innerHTML = '';
  for (const r of Object.values(REGIONS)) {
    const row = document.createElement('div');
    row.className = 'item-row';
    const isHere = saveState.region === r.id;
    row.innerHTML = `<div><strong>${r.icon} ${r.name}</strong><div class="item-desc">${r.desc}</div></div>`;
    const btn = document.createElement('button');
    btn.className = isHere ? 'snes-btn' : 'snes-btn snes-btn-primary';
    btn.disabled = !r.unlocked || isHere;
    btn.textContent = isHere ? 'Ici' : (r.unlocked ? 'Voyager' : '🔒');
    btn.addEventListener('click', () => {
      mapModal.classList.add('hidden');
      activeScene?.travelTo(r.id, r.defaultSpawn);
    });
    row.appendChild(btn);
    list.appendChild(row);
  }
  mapModal.classList.remove('hidden');
});
document.getElementById('btn-close-map').addEventListener('click', () => mapModal.classList.add('hidden'));

// ⚙️ Settings Modal
const settingsModal = document.getElementById('settings-modal');
document.getElementById('btn-settings').addEventListener('click', () => {
  clearDpad(); audio.playSfx('blip');
  document.getElementById('input-api-key').value = getApiKey();
  document.getElementById('select-tts-quality').value = saveState.settings.ttsQuality;
  document.getElementById('select-pace').value = saveState.linguistics.pace;
  document.getElementById('vol-bgm').value = saveState.settings.bgmVolume;
  document.getElementById('vol-voice').value = saveState.settings.voiceVolume;
  settingsModal.classList.remove('hidden');
});
document.getElementById('btn-close-settings').addEventListener('click', () => settingsModal.classList.add('hidden'));
document.getElementById('btn-toggle-key').addEventListener('click', () => {
  const i = document.getElementById('input-api-key');
  i.type = i.type === 'password' ? 'text' : 'password';
});
document.getElementById('btn-save-key').addEventListener('click', () => {
  setApiKey(document.getElementById('input-api-key').value);
  showToast('💾 Clé API enregistrée localement.');
});
document.getElementById('btn-test-api').addEventListener('click', async () => {
  setApiKey(document.getElementById('input-api-key').value);
  const out = document.getElementById('api-diag-output');
  out.classList.remove('hidden');
  out.textContent = '⏳ Diagnostic en cours (texte + TTS + latence)…';
  out.textContent = await runApiDiagnostics({ quality: saveState.settings.ttsQuality, audioManager: audio });
});
document.getElementById('select-tts-quality').addEventListener('change', (e) => {
  saveState.settings.ttsQuality = e.target.value; audio.ttsQuality = e.target.value; persistSaveState(saveState);
});
document.getElementById('select-pace').addEventListener('change', (e) => {
  saveState.linguistics.pace = e.target.value; persistSaveState(saveState);
});
document.getElementById('vol-bgm').addEventListener('input', (e) => {
  const v = parseFloat(e.target.value); saveState.settings.bgmVolume = v; audio.setVolumes({ bgm: v }); persistSaveState(saveState);
});
document.getElementById('vol-voice').addEventListener('input', (e) => {
  const v = parseFloat(e.target.value); saveState.settings.voiceVolume = v; audio.setVolumes({ voice: v }); persistSaveState(saveState);
});

document.getElementById('btn-export-save').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(saveState, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'auberge-du-griffon-save.json'; a.click();
});
document.getElementById('btn-import-save').addEventListener('click', () => document.getElementById('input-import-file').click());
document.getElementById('input-import-file').addEventListener('change', async (e) => {
  const file = e.target.files?.[0]; if (!file) return;
  try {
    Object.assign(saveState, createDefaultSave(), JSON.parse(await file.text()));
    persistSaveState(saveState); updateHud(); showToast('📥 Sauvegarde importée !');
  } catch (err) { showErrorBanner(`Import impossible : ${err.message}`); }
});

// Start Game (Unlocks Android Web Audio & Boots Phaser 4.3 World)
document.getElementById('btn-start-audio').addEventListener('click', async () => {
  try {
    await audio.unlockAudio();
    audio.playSfx('blip');
    document.getElementById('title-overlay').classList.add('hidden');
    document.getElementById('hud-bar').classList.remove('hidden');
    document.getElementById('touch-controls').classList.remove('hidden');
    updateHud();

    if (!window.Phaser) {
      showErrorBanner('Phaser 4.3 CDN indisponible (vérifiez la connexion).');
      return;
    }

    const WorldScene = createWorldScene(bridge);
    new window.Phaser.Game({
      type: window.Phaser.AUTO,
      parent: 'game-container',
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: '#0c1026',
      pixelArt: true,
      roundPixels: true,
      physics: { default: 'arcade', arcade: { gravity: { y: 0 }, debug: false } },
      scale: { mode: window.Phaser.Scale.RESIZE, autoCenter: window.Phaser.Scale.CENTER_BOTH },
      scene: [WorldScene],
    });
  } catch (err) {
    showErrorBanner(`Démarrage impossible : ${err.message}`);
  }
});
