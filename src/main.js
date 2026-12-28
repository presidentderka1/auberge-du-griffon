// Entry Point: Save State, HUD, Smart Dialogue, Running Log, Dynamic Quest Board, Healing & Phaser 4.3 World
import { getApiKey, setApiKey, runApiDiagnostics, generateDynamicQuest } from './api.js';
import { AudioManager } from './audio.js';
import { createWorldScene, REGIONS, CAST } from './world.js';
import { DialogueController } from './dialogue.js';
import { getActiveFlaggedWords } from './vocab.js';

const SAVE_KEY = 'auberge_griffon_save_v1';

function createDefaultSave() {
  return {
    schemaVersion: 2,
    chapter: 1,
    region: 'auberge',
    player: { hp: 28, maxHp: 40, mp: 12, maxMp: 20, gold: 35, level: 1, xp: 0 },
    linguistics: { xp: 0, pace: 'normal', flaggedVocab: {} },
    settings: { ttsQuality: 'fast', bgmVolume: 0.55, voiceVolume: 1.0 },
    inventory: { potion: 2, ether: 1 },
    unlockedRegions: ['auberge', 'village', 'foret'],
    quests: [],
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
      quests: Array.isArray(parsed.quests) ? parsed.quests : [],
      dialogueLog: Array.isArray(parsed.dialogueLog) ? parsed.dialogueLog : [],
    };
  } catch (err) {
    showErrorBanner(`Sauvegarde réinitialisée : ${err.message}`);
    return createDefaultSave();
  }
}

function persistSaveState() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(saveState));
}

// Global Visible Error Banner
const errorBanner = document.getElementById('error-banner');
const errorText = document.getElementById('error-banner-text');
document.getElementById('error-banner-close').addEventListener('click', () => errorBanner.classList.add('hidden'));
function showErrorBanner(msg) {
  errorText.textContent = `⚠️ ${msg}`;
  errorBanner.classList.remove('hidden');
}
window.addEventListener('error', (e) => showErrorBanner(e.message || 'Erreur inattendue'));
window.addEventListener('unhandledrejection', (e) => showErrorBanner(e.reason?.message || String(e.reason)));

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
}

const saveState = loadSaveState();
const audio = new AudioManager();
audio.ttsQuality = saveState.settings.ttsQuality;
audio.setVolumes({ bgm: saveState.settings.bgmVolume, voice: saveState.settings.voiceVolume });

let activeScene = null;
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

function clearDpad() {
  dpad.up = dpad.down = dpad.left = dpad.right = false;
  document.querySelectorAll('.dpad-btn').forEach((b) => b.classList.remove('active'));
}

function performInnRest() {
  audio.playSfx('inn');
  activeScene?.playInnRestFade(() => {
    saveState.player.hp = saveState.player.maxHp;
    saveState.player.mp = saveState.player.maxMp;
    persistSaveState();
    updateHud();
    showToast("✨ Vous avez bien dormi à l'Auberge du Griffon !");
  });
}

// Phase 2 Smart Dialogue Controller
const dialogue = new DialogueController({
  saveState,
  persist: persistSaveState,
  audio,
  showToast,
  showErrorBanner,
  onInnRest: performInnRest,
  onQuestUpdated: () => updateHud(),
  onXpChanged: (delta) => activeScene?.showFloatingText(`+${delta} XP Ling.`, '#ffd86b'),
});

function isModalOpen() {
  return (
    dialogue.isOpen() ||
    !document.getElementById('settings-modal').classList.contains('hidden') ||
    !document.getElementById('bag-modal').classList.contains('hidden') ||
    !document.getElementById('map-modal').classList.contains('hidden') ||
    !document.getElementById('log-modal').classList.contains('hidden') ||
    !document.getElementById('quest-modal').classList.contains('hidden')
  );
}

// ============================================================
// Dynamic Tavern Quest Board Modal
// ============================================================
const questModal = document.getElementById('quest-modal');

function renderQuestList() {
  const list = document.getElementById('quest-list');
  list.innerHTML = '';
  const quests = saveState.quests || [];
  if (!quests.length) {
    list.innerHTML = '<p class="item-desc">Aucune quête affichée pour le moment. Touchez « ✨ Générer une nouvelle quête » pour obtenir une mission sur mesure avec vos mots à pratiquer !</p>';
    return;
  }
  for (const q of [...quests].reverse()) {
    const card = document.createElement('div');
    card.className = q.completed ? 'quest-card quest-done' : 'quest-card';
    const stepsHtml = q.steps
      .map((s) => {
        const npcName = CAST[s.npcId]?.name || s.npcId;
        const regName = REGIONS[s.regionId]?.name || s.regionId;
        return `<li class="${s.done ? 'step-done' : ''}">${s.done ? '✅' : '⬜'} <strong>${npcName}</strong> (${regName}) : ${s.objective}</li>`;
      })
      .join('');
    const vocabTags = (q.targetWords || []).length
      ? `<div class="quest-vocab">Mots ciblés : ${q.targetWords.join(', ')}</div>`
      : '';
    card.innerHTML = `
      <div class="quest-head">
        <strong>${q.completed ? '🏆 ' : '📋 '}${q.title}</strong>
        <span class="quest-reward">🪙 ${q.rewardGold} · +${q.rewardXp} XP</span>
      </div>
      <p class="item-desc">${q.summary}</p>
      <ul class="quest-steps">${stepsHtml}</ul>
      ${vocabTags}
    `;
    list.appendChild(card);
  }
}

function openQuestBoard() {
  clearDpad();
  audio.playSfx('blip');
  renderQuestList();
  questModal.classList.remove('hidden');
}

document.getElementById('btn-close-quest').addEventListener('click', () => questModal.classList.add('hidden'));
document.getElementById('btn-new-quest').addEventListener('click', async () => {
  const btn = document.getElementById('btn-new-quest');
  if (!getApiKey()) {
    showErrorBanner('Configurez votre clé API dans ⚙️ Réglages pour générer des quêtes dynamiques.');
    return;
  }
  btn.disabled = true;
  btn.textContent = '⏳ Création de la quête…';
  try {
    const flagged = getActiveFlaggedWords(saveState, 4).map((w) => w.lemma);
    const quest = await generateDynamicQuest({
      unlockedRegions: saveState.unlockedRegions,
      flaggedWords: flagged,
      activeTitles: (saveState.quests || []).map((q) => q.title),
      chapter: saveState.chapter,
    });
    saveState.quests.push(quest);
    persistSaveState();
    audio.playSfx('chime');
    renderQuestList();
    showToast(`📋 Nouvelle quête : ${quest.title}`);
  } catch (err) {
    showErrorBanner(`Quête impossible : ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = '✨ Générer une nouvelle quête';
  }
});

// Bridge between DOM UI and Phaser WorldScene
const bridge = {
  saveState,
  audio,
  dpad,
  isModalOpen,
  clearDpad,
  openDialogue: (npcInfo) => {
    clearDpad();
    dialogue.open(npcInfo);
  },
  openQuestBoard,
  showToast,
  setActiveScene(scene) { activeScene = scene; },
  onRegionEntered(region) {
    saveState.region = region.id;
    persistSaveState();
    document.getElementById('hud-region').textContent = `${region.icon} ${region.name}`;
    audio.playBgm(region.bgm);
  },
  preloadVoices(items) {
    const el = document.getElementById('hud-voices');
    if (!getApiKey()) {
      el.textContent = '🔊 Voix fr-FR';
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

// 📜 Running Dialogue Log button in HUD
document.getElementById('btn-log').addEventListener('click', () => {
  clearDpad();
  audio.playSfx('blip');
  dialogue.openLogModal();
});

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
  persistSaveState();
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
  persistSaveState();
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
  saveState.settings.ttsQuality = e.target.value; audio.ttsQuality = e.target.value; persistSaveState();
});
document.getElementById('select-pace').addEventListener('change', (e) => {
  saveState.linguistics.pace = e.target.value; persistSaveState();
});
document.getElementById('vol-bgm').addEventListener('input', (e) => {
  const v = parseFloat(e.target.value); saveState.settings.bgmVolume = v; audio.setVolumes({ bgm: v }); persistSaveState();
});
document.getElementById('vol-voice').addEventListener('input', (e) => {
  const v = parseFloat(e.target.value); saveState.settings.voiceVolume = v; audio.setVolumes({ voice: v }); persistSaveState();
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
    persistSaveState(); updateHud(); showToast('📥 Sauvegarde importée !');
  } catch (err) { showErrorBanner(`Import impossible : ${err.message}`); }
});

// Start Game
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
