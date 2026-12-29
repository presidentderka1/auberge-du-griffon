// Entry Point: Save State v3, HUD, Smart Dialogue, Tactical Battles, Shops (Hélène & Mireille), Quest Board & Phaser 4.3
import { getApiKey, setApiKey, runApiDiagnostics, generateDynamicQuest } from './api.js';
import { AudioManager } from './audio.js';
import { createWorldScene, REGIONS, CAST } from './world.js';
import { DialogueController } from './dialogue.js';
import { createBattleScene, CombatController } from './combat.js';
import { getActiveFlaggedWords } from './vocab.js';

const SAVE_KEY = 'auberge_griffon_save_v1';

const SHOP_CATALOG = {
  potions: {
    title: "🧪 Boutique d'Hélène",
    subtitle: "Décoctions fraîches de la Forêt d'Émeraude",
    items: [
      { id: 'potion',   kind: 'item', name: '🧪 Potion de soin', price: 12, desc: 'Restaure +25 PV (carte & combat)' },
      { id: 'hiPotion', kind: 'item', name: '🏺 Grande Potion',  price: 28, desc: 'Restaure +55 PV (carte & combat)' },
      { id: 'ether',    kind: 'item', name: '💧 Éther clair',    price: 15, desc: 'Restaure +15 PM pour les incantations' },
    ],
  },
  forge: {
    title: '⚒️ Forge de Mireille',
    subtitle: 'Lames et armures trempées au feu du village',
    items: [
      { id: 'w_iron',    kind: 'weapon', name: '🗡️ Épée de Fer',        price: 35,  bonus: 4,  desc: '+4 ATQ en combat' },
      { id: 'w_emerald', kind: 'weapon', name: "⚔️ Lame d'Émeraude",   price: 80,  bonus: 9,  desc: '+9 ATQ en combat' },
      { id: 'w_griffon', kind: 'weapon', name: '🔱 Épée du Griffon',   price: 160, bonus: 15, desc: '+15 ATQ en combat' },
      { id: 'a_leather', kind: 'armor',  name: '🦺 Tunique de Cuir',    price: 30,  bonus: 3,  desc: '+3 DÉF contre les monstres' },
      { id: 'a_mail',    kind: 'armor',  name: '🛡️ Cotte de Mailles',  price: 75,  bonus: 7,  desc: '+7 DÉF contre les monstres' },
      { id: 'a_oath',    kind: 'armor',  name: '👑 Cuirasse du Serment', price: 150, bonus: 12, desc: '+12 DÉF contre les monstres' },
    ],
  },
};

function createDefaultSave() {
  return {
    schemaVersion: 3,
    chapter: 1,
    region: 'auberge',
    player: { hp: 34, maxHp: 40, mp: 16, maxMp: 20, gold: 45, level: 1, xp: 0 },
    equipment: { weapon: null, armor: null, owned: [] },
    linguistics: { xp: 0, pace: 'normal', flaggedVocab: {} },
    settings: { ttsQuality: 'fast', bgmVolume: 0.55, voiceVolume: 1.0 },
    inventory: { potion: 2, hiPotion: 0, ether: 1 },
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
      equipment: { ...def.equipment, ...(parsed.equipment || {}), owned: Array.isArray(parsed.equipment?.owned) ? parsed.equipment.owned : [] },
      linguistics: { ...def.linguistics, ...(parsed.linguistics || {}) },
      settings: { ...def.settings, ...(parsed.settings || {}) },
      inventory: { ...def.inventory, ...(parsed.inventory || {}) },
      quests: Array.isArray(parsed.quests) ? parsed.quests : [],
      dialogueLog: Array.isArray(parsed.dialogueLog) ? parsed.dialogueLog : [],
    };
  } catch (err) {
    showErrorBanner('Sauvegarde réinitialisée.');
    return createDefaultSave();
  }
}

function persistSaveState() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(saveState));
}

// Compact, auto-dismissing Error Banner (NEVER overwrites the whole screen!)
const errorBanner = document.getElementById('error-banner');
const errorText = document.getElementById('error-banner-text');
let errorTimer = null;
document.getElementById('error-banner-close').addEventListener('click', () => {
  errorBanner.classList.add('hidden');
  clearTimeout(errorTimer);
});
function showErrorBanner(msg) {
  const clean = String(msg || 'Erreur inattendue').replace(/\s+/g, ' ').slice(0, 120);
  errorText.textContent = `⚠️ ${clean}`;
  errorBanner.classList.remove('hidden');
  clearTimeout(errorTimer);
  errorTimer = setTimeout(() => errorBanner.classList.add('hidden'), 5000);
}
window.addEventListener('error', (e) => showErrorBanner(e.message));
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

let phaserGame = null;
let activeScene = null;
const defeatedInSession = new Set();
const dpad = { up: false, down: false, left: false, right: false };

function getGearItem(id) {
  return SHOP_CATALOG.forge.items.find((i) => i.id === id) || null;
}

function getPlayerStats() {
  const p = saveState.player;
  const w = getGearItem(saveState.equipment.weapon);
  const a = getGearItem(saveState.equipment.armor);
  return {
    atk: 9 + (p.level - 1) * 2 + (w ? w.bonus : 0),
    def: 1 + Math.floor((p.level - 1) / 2) + (a ? a.bonus : 0),
    weaponName: w ? w.name : 'Dague simple',
    armorName: a ? a.name : 'Tunique de voyage',
  };
}

function updateHud() {
  const p = saveState.player;
  const st = getPlayerStats();
  document.getElementById('hud-gold').textContent = `Niv.${p.level} · 🪙 ${p.gold}`;
  document.getElementById('bar-hp-fill').style.width = `${Math.round((p.hp / p.maxHp) * 100)}%`;
  document.getElementById('bar-hp-text').textContent = `${p.hp}/${p.maxHp}`;
  document.getElementById('bar-mp-fill').style.width = `${Math.round((p.mp / p.maxMp) * 100)}%`;
  document.getElementById('bar-mp-text').textContent = `${p.mp}/${p.maxMp}`;
  document.getElementById('qty-potion').textContent = saveState.inventory.potion || 0;
  document.getElementById('qty-hipotion').textContent = saveState.inventory.hiPotion || 0;
  document.getElementById('qty-ether').textContent = saveState.inventory.ether || 0;
  document.getElementById('bag-stats-line').textContent = `Niv.${p.level} · PV ${p.hp}/${p.maxHp} · PM ${p.mp}/${p.maxMp} · 🪙 ${p.gold}`;
  document.getElementById('bag-gear-line').textContent = `ATQ ${st.atk} (${st.weaponName}) · DÉF ${st.def} (${st.armorName})`;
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
    defeatedInSession.clear(); // Respawn forest slimes after resting at the Inn!
    persistSaveState();
    updateHud();
    showToast("✨ Vous avez bien dormi à l'Auberge du Griffon !");
  });
}

// ============================================================
// Working Shops Modal (Hélène's Apothecary & Mireille's Forge)
// ============================================================
const shopModal = document.getElementById('shop-modal');
let activeShopType = null;

function openShopModal(shopType) {
  activeShopType = shopType;
  clearDpad();
  audio.playSfx('blip');
  renderShopModal();
  shopModal.classList.remove('hidden');
}

function renderShopModal() {
  const shop = SHOP_CATALOG[activeShopType];
  if (!shop) return;
  document.getElementById('shop-title').textContent = shop.title;
  document.getElementById('shop-gold-line').textContent = `${shop.subtitle} · Votre bourse : 🪙 ${saveState.player.gold} or`;

  const list = document.getElementById('shop-list');
  list.innerHTML = '';

  for (const item of shop.items) {
    const row = document.createElement('div');
    row.className = 'item-row';
    const owned = item.kind !== 'item' && saveState.equipment.owned.includes(item.id);
    const equipped =
      (item.kind === 'weapon' && saveState.equipment.weapon === item.id) ||
      (item.kind === 'armor' && saveState.equipment.armor === item.id);

    const qtyNote = item.kind === 'item' ? ` · En sac : ${saveState.inventory[item.id] || 0}` : '';
    row.innerHTML = `<div><strong>${item.name}</strong><div class="item-desc">${item.desc}${qtyNote}</div></div>`;

    const btn = document.createElement('button');
    if (equipped) {
      btn.className = 'snes-btn';
      btn.disabled = true;
      btn.textContent = '✅ Équipé';
    } else if (owned) {
      btn.className = 'snes-btn snes-btn-primary';
      btn.textContent = 'Équiper';
      btn.addEventListener('click', () => {
        if (item.kind === 'weapon') saveState.equipment.weapon = item.id;
        else saveState.equipment.armor = item.id;
        persistSaveState();
        updateHud();
        audio.playSfx('chime');
        renderShopModal();
        showToast(`${item.name} équipé !`);
      });
    } else {
      btn.className = 'snes-btn snes-btn-primary';
      btn.disabled = saveState.player.gold < item.price;
      btn.textContent = `🪙 ${item.price}`;
      btn.addEventListener('click', () => {
        if (saveState.player.gold < item.price) return showToast("Pas assez d'or !");
        saveState.player.gold -= item.price;
        if (item.kind === 'item') {
          saveState.inventory[item.id] = (saveState.inventory[item.id] || 0) + 1;
        } else {
          saveState.equipment.owned.push(item.id);
          if (item.kind === 'weapon') saveState.equipment.weapon = item.id;
          else saveState.equipment.armor = item.id;
        }
        persistSaveState();
        updateHud();
        audio.playSfx('coin');
        renderShopModal();
        showToast(`Acheté : ${item.name} !`);
      });
    }

    row.appendChild(btn);
    list.appendChild(row);
  }
}
document.getElementById('btn-close-shop').addEventListener('click', () => shopModal.classList.add('hidden'));

// Controllers
const dialogue = new DialogueController({
  saveState,
  persist: persistSaveState,
  audio,
  showToast,
  showErrorBanner,
  onInnRest: performInnRest,
  onOpenShop: openShopModal,
  onQuestUpdated: () => updateHud(),
  onXpChanged: (delta) => activeScene?.showFloatingText(`+${delta} XP Ling.`, '#ffd86b'),
});

const combat = new CombatController({
  saveState,
  persist: persistSaveState,
  audio,
  showToast,
  getPlayerStats,
  onBattleEnd: (res) => {
    if (res.won && res.enemyKey) defeatedInSession.add(res.enemyKey);
    updateHud();
    if (!phaserGame) return;
    if (res.rescuedToInn) {
      phaserGame.scene.stop('BattleScene');
      phaserGame.scene.start('WorldScene', { regionId: 'auberge', spawn: REGIONS.auberge.defaultSpawn, defeatedKeys: [...defeatedInSession] });
    } else {
      phaserGame.scene.stop('BattleScene');
      phaserGame.scene.start('WorldScene', { regionId: res.returnRegion || 'foret', spawn: res.returnSpawn, defeatedKeys: [...defeatedInSession] });
    }
  },
});

function isModalOpen() {
  return (
    combat.active ||
    dialogue.isOpen() ||
    !shopModal.classList.contains('hidden') ||
    !document.getElementById('settings-modal').classList.contains('hidden') ||
    !document.getElementById('bag-modal').classList.contains('hidden') ||
    !document.getElementById('map-modal').classList.contains('hidden') ||
    !document.getElementById('log-modal').classList.contains('hidden') ||
    !document.getElementById('quest-modal').classList.contains('hidden')
  );
}

// Dynamic Tavern Quest Board
const questModal = document.getElementById('quest-modal');
function renderQuestList() {
  const list = document.getElementById('quest-list');
  list.innerHTML = '';
  const quests = saveState.quests || [];
  if (!quests.length) {
    list.innerHTML = '<p class="item-desc">Aucune quête affichée. Touchez « ✨ Générer une nouvelle quête » pour créer une mission avec vos mots à pratiquer !</p>';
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
  clearDpad(); audio.playSfx('blip'); renderQuestList(); questModal.classList.remove('hidden');
}
document.getElementById('btn-close-quest').addEventListener('click', () => questModal.classList.add('hidden'));
document.getElementById('btn-new-quest').addEventListener('click', async () => {
  const btn = document.getElementById('btn-new-quest');
  if (!getApiKey()) return showErrorBanner('Configurez votre clé API dans ⚙️ Réglages.');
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
    showErrorBanner(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '✨ Générer une nouvelle quête';
  }
});

// Bridge for Phaser WorldScene + BattleScene
const bridge = {
  saveState,
  audio,
  combat,
  dpad,
  isModalOpen,
  clearDpad,
  openDialogue: (npcInfo) => { clearDpad(); dialogue.open(npcInfo); },
  tryCloseEndingDialogue: () => {
    if (dialogue.isClosingTurn()) { dialogue.close(); return true; }
    return false;
  },
  prefetchNpc: (npcInfo) => dialogue.prefetchNpc(npcInfo),
  openQuestBoard,
  showToast,
  setActiveScene(scene) { activeScene = scene; },
  onRegionEntered(region) {
    saveState.region = region.id;
    persistSaveState();
    document.getElementById('hud-region').textContent = `${region.icon} ${region.name}`;
    audio.playBgm(region.bgm);
  },
  preloadRoom(regionId, npcInfos) {
    const el = document.getElementById('hud-voices');
    if (!getApiKey()) {
      el.textContent = '🔊 Voix fr-FR';
      return;
    }
    el.textContent = `⏳ Salle 0/${npcInfos.length}…`;
    dialogue.preloadRoomOpenings(regionId, npcInfos, (done, total) => {
      el.textContent = `🔊 Voix ${done}/${total} prêtes`;
    });
  },
  updateActionHint(label) {
    const btn = document.getElementById('btn-action');
    const hint = document.getElementById('action-hint');
    if (label) { btn.classList.add('ready'); hint.textContent = label.slice(0, 10); }
    else { btn.classList.remove('ready'); hint.textContent = 'Parler'; }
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

// HUD Buttons
document.getElementById('btn-log').addEventListener('click', () => { clearDpad(); audio.playSfx('blip'); dialogue.openLogModal(); });

const bagModal = document.getElementById('bag-modal');
document.getElementById('btn-bag').addEventListener('click', () => { clearDpad(); audio.playSfx('blip'); updateHud(); bagModal.classList.remove('hidden'); });
document.getElementById('btn-close-bag').addEventListener('click', () => bagModal.classList.add('hidden'));

function drinkOverworldHeal(key, hpAmt, mpAmt) {
  const p = saveState.player;
  if ((saveState.inventory[key] || 0) <= 0) return showToast('Stock épuisé !');
  if (hpAmt && p.hp >= p.maxHp) return showToast('Vos PV sont déjà au maximum.');
  if (mpAmt && p.mp >= p.maxMp) return showToast('Vos PM sont déjà au maximum.');
  saveState.inventory[key] -= 1;
  if (hpAmt) {
    const g = Math.min(hpAmt, p.maxHp - p.hp);
    p.hp += g;
    activeScene?.showFloatingText(`+${g} PV`, '#6bff9c');
  } else {
    const g = Math.min(mpAmt, p.maxMp - p.mp);
    p.mp += g;
    activeScene?.showFloatingText(`+${g} PM`, '#7bc4ff');
  }
  persistSaveState(); updateHud(); audio.playSfx('heal'); bagModal.classList.add('hidden');
}

document.getElementById('btn-use-potion').addEventListener('click', () => drinkOverworldHeal('potion', 25, 0));
document.getElementById('btn-use-hipotion').addEventListener('click', () => drinkOverworldHeal('hiPotion', 55, 0));
document.getElementById('btn-use-ether').addEventListener('click', () => drinkOverworldHeal('ether', 0, 15));

// 🗺️ Fast-Travel Map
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

// ⚙️ Settings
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
  const i = document.getElementById('input-api-key'); i.type = i.type === 'password' ? 'text' : 'password';
});
document.getElementById('btn-save-key').addEventListener('click', () => {
  setApiKey(document.getElementById('input-api-key').value); showToast('💾 Clé API enregistrée localement.');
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
      showErrorBanner('Phaser 4.3 CDN indisponible.');
      return;
    }

    const WorldScene = createWorldScene(bridge);
    const BattleScene = createBattleScene(bridge);
    phaserGame = new window.Phaser.Game({
      type: window.Phaser.AUTO,
      parent: 'game-container',
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: '#0c1026',
      pixelArt: true,
      roundPixels: true,
      physics: { default: 'arcade', arcade: { gravity: { y: 0 }, debug: false } },
      scale: { mode: window.Phaser.Scale.RESIZE, autoCenter: window.Phaser.Scale.CENTER_BOTH },
      scene: [WorldScene, BattleScene],
    });
  } catch (err) {
    showErrorBanner(`Démarrage impossible : ${err.message}`);
  }
});
