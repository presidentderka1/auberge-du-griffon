// Entry Point: Save State v3, HUD, Smart Dialogue, Tactical Battles, Shops (Hélène & Mireille), Quest Board & Phaser 4.3
import { getApiKey, setApiKey, getCloudTtsKey, setCloudTtsKey, getCloudTtsUsage, setCloudTtsCapEnabled, resetCloudTtsUsage, runApiDiagnostics, generateDynamicQuest } from './api.js';
import { AudioManager } from './audio.js';
import { createWorldScene, REGIONS, CAST, COLLECTIBLES, COMPANIONS, NPC_MISSIONS } from './world.js';
import { DialogueController, getRelationshipInfo } from './dialogue.js';
import { createBattleScene, CombatController } from './combat.js';
import { getActiveFlaggedWords } from './vocab.js';

const LEGACY_SAVE_KEY = 'auberge_griffon_save_v1';
const ACTIVE_PROFILE_KEY = 'auberge_griffon_active_profile';
const PROFILE_META_KEY = 'auberge_griffon_profiles_meta';
const PROFILE_IDS = ['slot1', 'slot2', 'slot3'];

const DEFAULT_PROFILE_NAMES = {
  slot1: 'Aventure Principale',
  slot2: 'Profil Test',
  slot3: 'Partie Libre',
};

const STORY_CHAPTERS = [
  {
    chapter: 1,
    title: "Chapitre 1 : Le brouillard bizarre",
    objective: "Va voir La Forêt d'Émeraude à l'est du village et bats le 👑 Chef Slime près des vieilles pierres.",
    unlockHint: "Bats le 👑 Chef Slime dans La Forêt d'Émeraude pour ouvrir la route vers ⚓ Le Port du Lac !",
  },
  {
    chapter: 2,
    title: "Chapitre 2 : Direction le port",
    objective: "Va au Port du Lac, parle à Thibault et bats le 👑 Monstre du Lac sur le grand quai.",
    unlockHint: "Bats le 👑 Monstre du Lac au Port du Lac pour ouvrir la route vers 🏚️ Les Vieilles Ruines !",
  },
  {
    chapter: 3,
    title: "Chapitre 3 : Le secret du symbole",
    objective: "Explore Les Vieilles Ruines, parle à Élara et bats le 👑 Gardien des ruines.",
    unlockHint: "Débloque le symbole dans Les Vieilles Ruines pour découvrir la suite de l'histoire.",
  },
  {
    chapter: 4,
    title: "Chapitre 4 : La promesse retrouvée",
    objective: "Retourne voir Sybille (au Village) ou Gaspard (à l'Auberge) pour activer la promesse du Griffon et ouvrir le sommet !",
    unlockHint: "Parle à Sybille ou Gaspard pour activer la promesse du Griffon et monter au Sommet !",
  },
  {
    chapter: 5,
    title: "Chapitre 5 : Le Sommet du Griffon",
    objective: "Monte tout en haut du Sommet du Griffon (au nord des Ruines ou via 🗺️ Carte) et bats 👑 Malakor !",
    unlockHint: "Le Sommet du Griffon est ouvert !",
  },
];

const SHOP_CATALOG = {
  potions: {
    title: "🧪 Boutique d'Hélène",
    subtitle: "Boissons et soins faits maison",
    items: [
      { id: 'potion',   kind: 'item', name: '🧪 Boisson soin',        price: 12, desc: 'Rend +25 PV (carte et combat)' },
      { id: 'hiPotion', kind: 'item', name: '🏺 Grande boisson soin', price: 28, desc: 'Rend +55 PV (carte et combat)' },
      { id: 'ether',    kind: 'item', name: '💧 Boisson énergie',     price: 15, desc: 'Rend +15 PM pour les coups spéciaux' },
    ],
  },
  forge: {
    title: '🔧 Boutique de Mireille',
    subtitle: 'Équipement solide fait à la main',
    items: [
      { id: 'w_iron',    kind: 'weapon', name: '🗡️ Épée solide',           price: 35,  bonus: 4,  desc: '+4 ATQ en combat' },
      { id: 'w_emerald', kind: 'weapon', name: '⚔️ Épée verte',             price: 80,  bonus: 9,  desc: '+9 ATQ en combat' },
      { id: 'w_griffon', kind: 'weapon', name: '🔱 Épée du Griffon',        price: 160, bonus: 15, desc: '+15 ATQ en combat' },
      { id: 'a_leather', kind: 'armor',  name: '🦺 Veste en cuir',          price: 30,  bonus: 3,  desc: '+3 DÉF contre les monstres' },
      { id: 'a_mail',    kind: 'armor',  name: '🛡️ Veste renforcée',       price: 75,  bonus: 7,  desc: '+7 DÉF contre les monstres' },
      { id: 'a_oath',    kind: 'armor',  name: '👑 Super veste du Griffon', price: 150, bonus: 12, desc: '+12 DÉF contre les monstres' },
    ],
  },
};

function profileStorageKey(slotId) {
  return `auberge_griffon_profile_${slotId}`;
}

function loadProfileMeta() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PROFILE_META_KEY) || '{}');
    return { ...DEFAULT_PROFILE_NAMES, ...parsed };
  } catch (_) {
    return { ...DEFAULT_PROFILE_NAMES };
  }
}

function saveProfileMeta(meta) {
  localStorage.setItem(PROFILE_META_KEY, JSON.stringify(meta));
}

// One-time seamless migration of legacy single-slot save into slot1 (leaves slot2 & slot3 completely fresh!)
(function migrateLegacySave() {
  try {
    const legacy = localStorage.getItem(LEGACY_SAVE_KEY);
    if (legacy && !localStorage.getItem(profileStorageKey('slot1'))) {
      localStorage.setItem(profileStorageKey('slot1'), legacy);
    }
  } catch (_) {}
})();

let activeProfileId = localStorage.getItem(ACTIVE_PROFILE_KEY) || 'slot1';
if (!PROFILE_IDS.includes(activeProfileId)) activeProfileId = 'slot1';

function createDefaultSave() {
  return {
    schemaVersion: 4,
    chapter: 1,
    region: 'auberge',
    player: { hp: 34, maxHp: 40, mp: 16, maxMp: 20, gold: 45, level: 1, xp: 0 },
    equipment: { weapon: null, armor: null, owned: [] },
    linguistics: { xp: 0, pace: 'normal', flaggedVocab: {}, listenStreak: 0, bestListenStreak: 0 },
    settings: { voiceEngine: 'cloud', ttsQuality: 'fast', bgmVolume: 0.55, voiceVolume: 1.0 },
    inventory: { potion: 2, hiPotion: 0, ether: 1 },
    relationships: {},
    collectibles: { found: [], returned: [] },
    party: { unlocked: [], active: [] },
    npcMissions: {},
    perks: { innPotion: false, mireilleUpgrade: false, vitalityApplied: false },
    unlockedRegions: ['auberge', 'village', 'foret'],
    story: { defeatedBosses: [], metNpcs: [], oathAwakened: false, completed: false, battlesWon: 0 },
    quests: [],
    dialogueLog: [],
  };
}

function hydrateSave(parsed) {
  const def = createDefaultSave();
  return {
    ...def,
    ...parsed,
    player: { ...def.player, ...(parsed.player || {}) },
    equipment: { ...def.equipment, ...(parsed.equipment || {}), owned: Array.isArray(parsed.equipment?.owned) ? parsed.equipment.owned : [] },
    linguistics: { ...def.linguistics, ...(parsed.linguistics || {}) },
    settings: { ...def.settings, ...(parsed.settings || {}) },
    inventory: { ...def.inventory, ...(parsed.inventory || {}) },
    relationships: { ...(parsed.relationships || {}) },
    collectibles: {
      found: Array.isArray(parsed.collectibles?.found) ? parsed.collectibles.found : [],
      returned: Array.isArray(parsed.collectibles?.returned) ? parsed.collectibles.returned : [],
    },
    party: {
      unlocked: Array.isArray(parsed.party?.unlocked) ? parsed.party.unlocked : [],
      active: Array.isArray(parsed.party?.active) ? parsed.party.active.slice(0, 2) : [],
    },
    npcMissions: { ...(parsed.npcMissions || {}) },
    perks: { ...def.perks, ...(parsed.perks || {}) },
    story: {
      ...def.story,
      ...(parsed.story || {}),
      defeatedBosses: Array.isArray(parsed.story?.defeatedBosses) ? parsed.story.defeatedBosses : [],
      metNpcs: Array.isArray(parsed.story?.metNpcs) ? parsed.story.metNpcs : [],
    },
    unlockedRegions: Array.isArray(parsed.unlockedRegions) && parsed.unlockedRegions.length ? parsed.unlockedRegions : def.unlockedRegions,
    quests: Array.isArray(parsed.quests) ? parsed.quests : [],
    dialogueLog: Array.isArray(parsed.dialogueLog) ? parsed.dialogueLog : [],
  };
}

function readRawProfile(slotId) {
  try {
    const raw = localStorage.getItem(profileStorageKey(slotId));
    return raw ? hydrateSave(JSON.parse(raw)) : null;
  } catch (_) {
    return null;
  }
}

function loadSaveState(slotId = activeProfileId) {
  const found = readRawProfile(slotId);
  return found || createDefaultSave();
}

function persistSaveState() {
  localStorage.setItem(profileStorageKey(activeProfileId), JSON.stringify(saveState));
}

// Persistent Error Log (last 25 errors in localStorage) + Tap-to-Pin Error Banner
const ERROR_LOG_KEY = window.__ERROR_LOG_KEY__ || 'auberge_griffon_error_log';
const errorBanner = document.getElementById('error-banner');
const errorText = document.getElementById('error-banner-text');
let errorTimer = null;
let errorPinned = false;
let lastBannerFullMessage = '';

function readErrorLog() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ERROR_LOG_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function formatErrorLogText(list) {
  if (!list.length) return '✅ Aucune erreur enregistrée.';
  return list
    .map((e, i) => {
      const head = `${i + 1}. [${e.ts || '?'}] (${e.source || 'app'}) ${e.message || ''}`;
      return e.detail ? `${head}\n   ↳ ${e.detail}` : head;
    })
    .join('\n\n');
}

function renderErrorLogUi() {
  const list = readErrorLog();
  const countEl = document.getElementById('error-log-count');
  const outEl = document.getElementById('error-log-output');
  if (countEl) countEl.textContent = String(list.length);
  if (outEl) outEl.textContent = formatErrorLogText(list);
}

function recordAppError(msg, detail = '', source = 'app') {
  if (typeof window.__recordError__ === 'function') {
    window.__recordError__(msg, detail, source);
  } else {
    try {
      const list = readErrorLog();
      list.unshift({
        ts: new Date().toLocaleString('fr-FR', { hour12: false }),
        source: String(source || 'app'),
        message: String(msg || 'Erreur inattendue').trim(),
        detail: String(detail || '').trim().slice(0, 500),
      });
      localStorage.setItem(ERROR_LOG_KEY, JSON.stringify(list.slice(0, 25)));
    } catch (_) {}
  }
  renderErrorLogUi();
}

function hideErrorBanner() {
  errorPinned = false;
  errorBanner.classList.add('hidden');
  errorBanner.classList.remove('error-banner-pinned');
  clearTimeout(errorTimer);
}

document.getElementById('error-banner-close').addEventListener('click', hideErrorBanner);
errorText.addEventListener('click', () => {
  if (!lastBannerFullMessage) return;
  errorPinned = !errorPinned;
  if (errorPinned) {
    clearTimeout(errorTimer);
    errorBanner.classList.add('error-banner-pinned');
    errorText.textContent = `📌 ${lastBannerFullMessage}`;
  } else {
    errorBanner.classList.remove('error-banner-pinned');
    const shortMsg = lastBannerFullMessage.replace(/\s+/g, ' ').slice(0, 140);
    errorText.textContent = `⚠️ ${shortMsg} (appuie pour épingler)`;
    errorTimer = setTimeout(hideErrorBanner, 6000);
  }
});

function showErrorBanner(msg, detail = '', source = 'app') {
  const full = String(msg || 'Erreur inattendue').trim();
  recordAppError(full, detail, source);
  lastBannerFullMessage = detail ? `${full} — ${detail}` : full;
  errorPinned = false;
  errorBanner.classList.remove('error-banner-pinned');
  const shortMsg = full.replace(/\s+/g, ' ').slice(0, 130);
  errorText.textContent = `⚠️ ${shortMsg} (appuie pour épingler)`;
  errorBanner.classList.remove('hidden');
  clearTimeout(errorTimer);
  errorTimer = setTimeout(() => {
    if (!errorPinned) hideErrorBanner();
  }, 6000);
}

window.addEventListener('error', (e) => {
  const loc = e.filename ? `${e.filename.split('/').pop()}:${e.lineno}:${e.colno}` : '';
  const st = e.error?.stack ? String(e.error.stack).split('\n').slice(0, 3).join(' | ') : '';
  showErrorBanner(e.message || 'Erreur script', [loc, st].filter(Boolean).join(' — '), 'runtime');
});
window.addEventListener('unhandledrejection', (e) => {
  const r = e.reason;
  const msg = r?.message || String(r || 'Promesse rejetée');
  const st = r?.stack ? String(r.stack).split('\n').slice(0, 3).join(' | ') : '';
  showErrorBanner(msg, st, 'promise');
});

let toastTimer = null;
function showToast(msg, durationMs = 3400) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), durationMs);
}

const saveState = loadSaveState();
const audio = new AudioManager();
audio.voiceEngine = saveState.settings.voiceEngine || 'cloud';
audio.ttsQuality = saveState.settings.ttsQuality;
audio.setVolumes({ bgm: saveState.settings.bgmVolume, voice: saveState.settings.voiceVolume });
audio.onCapReached = (usage) => {
  showToast(`🛡️ Limite Cloud TTS atteinte (${usage.chars.toLocaleString('fr-FR')} car.) — retour auto aux voix gratuites.`);
};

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
  const masterBonusAtk = saveState.perks?.mireilleUpgrade ? 4 : 0;
  const masterBonusDef = saveState.perks?.mireilleUpgrade ? 3 : 0;
  return {
    atk: 9 + (p.level - 1) * 2 + (w ? w.bonus : 0) + (saveState.story.oathAwakened ? 4 : 0) + masterBonusAtk,
    def: 1 + Math.floor((p.level - 1) / 2) + (a ? a.bonus : 0) + masterBonusDef,
    weaponName: w ? w.name : 'Bâton simple',
    armorName: a ? a.name : 'Veste simple',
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
    syncPhase7Progress();
    persistSaveState();
    updateHud();
    updateStoryHud();
    updateMissionsHud();
    if (saveState.perks?.innPotion) {
      saveState.inventory.potion = (saveState.inventory.potion || 0) + 1;
      persistSaveState();
      updateHud();
      showToast("✨ Super repos ! Gaspard t'offre +1 🧪 Boisson soin (Fève dorée) !", 3800);
    } else {
      showToast("✨ Tu as super bien dormi à l'Auberge du Griffon !");
    }
  });
}


function renderCloudTtsMeter() {
  const usage = getCloudTtsUsage();
  const pct = Math.min(100, (usage.chars / usage.cap) * 100);
  const txt = document.getElementById('cloud-tts-usage-text');
  const fill = document.getElementById('cloud-tts-usage-fill');
  const chk = document.getElementById('chk-cloud-cap');
  if (txt) {
    const stateIcon = usage.capEnabled && usage.chars >= usage.cap ? '🛑' : pct >= 75 ? '⚠️' : '☁️';
    txt.textContent = `${stateIcon} Chirp 3: HD (${usage.month}) : ${usage.chars.toLocaleString('fr-FR')} / ${usage.cap.toLocaleString('fr-FR')} car. (${pct.toFixed(1)}%)`;
  }
  if (fill) {
    fill.style.width = `${pct.toFixed(1)}%`;
    fill.style.background = pct >= 90 ? '#ff6b7a' : pct >= 70 ? '#ffd86b' : 'linear-gradient(90deg, #43b5ff, #6bff9c)';
  }
  if (chk) chk.checked = usage.capEnabled;
}


// ============================================================
// Phase 7: Party System, Collectible Milestones & Tracked NPC Missions
// ============================================================
function syncPhase7Progress() {
  if (!saveState.party) saveState.party = { unlocked: [], active: [] };
  if (!saveState.npcMissions) saveState.npcMissions = {};
  if (!saveState.perks) saveState.perks = { innPotion: false, mireilleUpgrade: false, vitalityApplied: false };

  const returned = saveState.collectibles?.returned || [];
  const found = saveState.collectibles?.found || [];

  // Retroactively unlock companions & perks from already-returned relics or >=50 friendship!
  for (const c of COLLECTIBLES) {
    if (returned.includes(c.id)) {
      if (c.unlocksCompanion && !saveState.party.unlocked.includes(c.unlocksCompanion)) {
        saveState.party.unlocked.push(c.unlocksCompanion);
      }
      if (c.perk === 'inn_potion') saveState.perks.innPotion = true;
      if (c.perk === 'mireille_masterwork') saveState.perks.mireilleUpgrade = true;
    }
  }
  for (const compId of Object.keys(COMPANIONS)) {
    if ((saveState.relationships?.[compId] || 0) >= 50 && !saveState.party.unlocked.includes(compId)) {
      saveState.party.unlocked.push(compId);
    }
  }

  // 4/6 Collectibles Milestone: permanent +10 maxHp & +6 maxMp!
  if (found.length >= 4 && !saveState.perks.vitalityApplied) {
    saveState.perks.vitalityApplied = true;
    saveState.player.maxHp += 10;
    saveState.player.maxMp += 6;
    saveState.player.hp = Math.min(saveState.player.maxHp, saveState.player.hp + 10);
    saveState.player.mp = Math.min(saveState.player.maxMp, saveState.player.mp + 6);
  }

  // Credit any already-defeated bosses for active/accepted boss missions
  const bosses = saveState.story?.defeatedBosses || [];
  for (const m of NPC_MISSIONS) {
    const st = saveState.npcMissions[m.id];
    if (st && st.status === 'active' && m.kind === 'boss' && bosses.includes(m.targetBoss)) {
      st.status = 'ready';
      st.progress = 1;
    }
  }
}

function unlockCompanion(compId, announce = true) {
  if (!COMPANIONS[compId]) return;
  if (!saveState.party) saveState.party = { unlocked: [], active: [] };
  if (saveState.party.unlocked.includes(compId)) return;
  saveState.party.unlocked.push(compId);
  // Auto-join if there's an open slot in your 2-companion party!
  if (saveState.party.active.length < 2 && !saveState.party.active.includes(compId)) {
    saveState.party.active.push(compId);
    if (announce) {
      showToast(`🤝 ${COMPANIONS[compId].icon} ${COMPANIONS[compId].name} rejoint ton groupe !`, 4200);
    }
  } else if (announce) {
    showToast(`🤝 ${COMPANIONS[compId].icon} ${COMPANIONS[compId].name} peut rejoindre ton groupe (voir 🧪 Sac) !`, 4200);
  }
  persistSaveState();
}

function toggleCompanionInParty(compId) {
  if (!saveState.party) saveState.party = { unlocked: [], active: [] };
  const idx = saveState.party.active.indexOf(compId);
  const meta = COMPANIONS[compId];
  if (!meta) return;
  if (idx !== -1) {
    saveState.party.active.splice(idx, 1);
    showToast(`👋 ${meta.name} se repose à l'auberge.`);
  } else {
    if (saveState.party.active.length >= 2) {
      const removed = saveState.party.active.shift();
      showToast(`🔄 ${meta.name} remplace ${COMPANIONS[removed]?.name || removed} dans le groupe !`);
    } else {
      showToast(`🤝 ${meta.icon} ${meta.name} rejoint ton groupe !`);
    }
    saveState.party.active.push(compId);
  }
  persistSaveState();
  renderPartyInBag();
}

function getCompanionActionForNpc(npcId) {
  if (!COMPANIONS[npcId]) return null;
  syncPhase7Progress();
  if (!saveState.party.unlocked.includes(npcId)) return null;
  const inParty = saveState.party.active.includes(npcId);
  return {
    inParty,
    label: inParty ? `✅ ${COMPANIONS[npcId].name} est dans ton groupe (Retirer)` : `🤝 Inviter ${COMPANIONS[npcId].name} dans le groupe`,
  };
}

function getActiveCompanionNames(excludeNpcId = null) {
  return (saveState.party?.active || [])
    .filter((id) => id !== excludeNpcId)
    .map((id) => COMPANIONS[id]?.name)
    .filter(Boolean);
}

function getLocalCollectibleHint(regionId) {
  const found = saveState.collectibles?.found || [];
  const item = COLLECTIBLES.find((c) => c.regionId === regionId && !found.includes(c.id));
  if (!item) return null;
  return `${item.name} (${item.desc})`;
}

function updateMissionsHud() {
  const btn = document.getElementById('btn-missions');
  if (!btn) return;
  const npcActive = NPC_MISSIONS.filter((m) => {
    const s = saveState.npcMissions?.[m.id]?.status;
    return s === 'active' || s === 'ready';
  });
  const readyCount = npcActive.filter((m) => saveState.npcMissions?.[m.id]?.status === 'ready').length;
  const boardActive = (saveState.quests || []).filter((q) => !q.completed).length;
  const total = npcActive.length + boardActive;
  btn.textContent = readyCount > 0 ? `📋 ${total} (${readyCount} ✅)` : `📋 ${total}`;
  btn.classList.toggle('has-ready', readyCount > 0);
}

function handleNpcTalkedForMissions(npcInfo) {
  if (!npcInfo) return;
  if (!saveState.npcMissions) saveState.npcMissions = {};
  let changed = false;

  // 1. Check if talking to this NPC completes any 'talk' mission (e.g. Hélène's message to Gaspard!)
  for (const m of NPC_MISSIONS) {
    const st = saveState.npcMissions[m.id];
    if (st && st.status === 'active' && m.kind === 'talk' && m.targetNpc === npcInfo.id) {
      st.status = 'ready';
      st.progress = 1;
      changed = true;
      audio.playSfx('chime');
      showToast(`✅ Mission « ${m.title} » prête ! Retourne voir ${CAST[m.giverNpc]?.name || m.giverNpc} !`, 4200);
    }
  }

  // 2. Auto-assign any new NPC mission offered by this character!
  const bosses = saveState.story?.defeatedBosses || [];
  for (const m of NPC_MISSIONS) {
    if (m.giverNpc !== npcInfo.id) continue;
    if (saveState.npcMissions[m.id]) continue;
    // Wait until m_slimes is done before auto-giving m_chef_slime? No—allow both if Chef Slime isn't beaten, or auto-ready if beaten!
    const alreadyBeatBoss = m.kind === 'boss' && bosses.includes(m.targetBoss);
    saveState.npcMissions[m.id] = {
      status: alreadyBeatBoss ? 'ready' : 'active',
      progress: alreadyBeatBoss ? 1 : 0,
    };
    changed = true;
    showToast(
      alreadyBeatBoss
        ? `📋 Mission accomplie : ${m.title} — valide ta récompense !`
        : `📋 Nouvelle mission : ${m.title}`,
      3800
    );
  }

  if (changed) {
    persistSaveState();
    updateMissionsHud();
    activeScene?.refreshNpcMarkers?.();
  }
}

function getTurnInMissionsForNpc(npcId) {
  return NPC_MISSIONS.filter((m) => m.giverNpc === npcId && saveState.npcMissions?.[m.id]?.status === 'ready');
}

function turnInNpcMission(mis) {
  if (!saveState.npcMissions) saveState.npcMissions = {};
  saveState.npcMissions[mis.id] = { status: 'completed', progress: mis.targetCount || 1 };
  saveState.player.gold += mis.rewardGold || 0;
  saveState.linguistics.xp = Math.min(1000, (saveState.linguistics.xp || 0) + (mis.rewardXp || 0));
  const extras = [`+${mis.rewardGold} pièces`, `+${mis.rewardXp} XP`];
  if (mis.rewardItem) {
    saveState.inventory[mis.rewardItem.key] = (saveState.inventory[mis.rewardItem.key] || 0) + (mis.rewardItem.qty || 1);
    extras.push(`+${mis.rewardItem.qty || 1} ${mis.rewardItem.name}`);
  }
  if (mis.unlocksCompanion) {
    unlockCompanion(mis.unlocksCompanion, false);
    extras.push(`🤝 ${COMPANIONS[mis.unlocksCompanion]?.name || mis.unlocksCompanion} recruté !`);
  }
  persistSaveState();
  updateHud();
  updateMissionsHud();
  activeScene?.refreshNpcMarkers?.();
  return { summary: `🎁 Récompense : ${extras.join(' · ')}` };
}

function recordMissionEnemyKill(enemyId, storyBoss) {
  if (!saveState.npcMissions) saveState.npcMissions = {};
  const notes = [];
  let changed = false;
  for (const m of NPC_MISSIONS) {
    const st = saveState.npcMissions[m.id];
    if (!st || st.status !== 'active') continue;
    if (m.kind === 'kill' && (m.targetEnemies || []).includes(enemyId)) {
      st.progress = Math.min(m.targetCount, (st.progress || 0) + 1);
      changed = true;
      if (st.progress >= m.targetCount) {
        st.status = 'ready';
        notes.push(`Mission « ${m.title} » terminée — retourne voir ${CAST[m.giverNpc]?.name} !`);
      } else {
        notes.push(`${m.title} (${st.progress}/${m.targetCount})`);
      }
    } else if (m.kind === 'boss' && storyBoss && m.targetBoss === storyBoss) {
      st.status = 'ready';
      st.progress = 1;
      changed = true;
      notes.push(`Mission « ${m.title} » terminée — retourne voir ${CAST[m.giverNpc]?.name} !`);
    }
  }
  if (changed) {
    persistSaveState();
    updateMissionsHud();
  }
  return notes;
}

function checkMissionSpot(regionId, px, py) {
  for (const m of NPC_MISSIONS) {
    if (m.kind !== 'spot' || m.targetRegion !== regionId) continue;
    const st = saveState.npcMissions?.[m.id];
    if (!st || st.status !== 'active') continue;
    const dist = Math.hypot(px - m.targetX, py - m.targetY);
    if (dist <= (m.targetRadius || 36)) {
      st.status = 'ready';
      st.progress = 1;
      persistSaveState();
      updateMissionsHud();
      audio.playSfx('relic');
      showToast(m.spotToast || `✅ Mission « ${m.title} » prête !`, 4500);
      return m.spotToast || m.title;
    }
  }
  return null;
}

function renderPartyInBag() {
  const box = document.getElementById('bag-party-list');
  const title = document.getElementById('bag-party-title');
  if (!box) return;
  syncPhase7Progress();
  const active = saveState.party.active || [];
  const unlocked = saveState.party.unlocked || [];
  if (title) title.textContent = `👥 Mon groupe (${active.length}/2 actifs · ${unlocked.length}/6 recrutés)`;
  box.innerHTML = '';

  for (const meta of Object.values(COMPANIONS)) {
    const isUnlocked = unlocked.includes(meta.id);
    const isActive = active.includes(meta.id);
    const row = document.createElement('div');
    row.className = isActive ? 'party-row party-active' : 'party-row';
    row.style.opacity = isUnlocked ? '1' : '0.58';
    row.innerHTML = `<div><strong>${meta.icon} ${meta.name} · ${meta.role}</strong><div class="item-desc">${isUnlocked ? meta.perkDesc : `🔒 ${meta.unlockHint}`}</div></div>`;

    if (isUnlocked) {
      const btn = document.createElement('button');
      btn.className = isActive ? 'snes-btn' : 'snes-btn snes-btn-primary';
      btn.textContent = isActive ? 'Retirer' : 'Ajouter';
      btn.addEventListener('click', () => {
        audio.playSfx('blip');
        toggleCompanionInParty(meta.id);
      });
      row.appendChild(btn);
    }
    box.appendChild(row);
  }
}

function getHeldRelicsForNpc(npcId) {
  const found = saveState.collectibles?.found || [];
  const returned = saveState.collectibles?.returned || [];
  return COLLECTIBLES.filter(
    (c) => (c.ownerNpc === npcId || c.altOwnerNpc === npcId) && found.includes(c.id) && !returned.includes(c.id)
  );
}

function getNpcMarker(npcId) {
  if (getTurnInMissionsForNpc(npcId).length > 0 || getHeldRelicsForNpc(npcId).length > 0) {
    return { symbol: '?', color: '#6bff9c' };
  }
  if (saveState.chapter === 4 && !saveState.story?.oathAwakened && (npcId === 'sybille' || npcId === 'gaspard')) {
    return { symbol: '?', color: '#ffe46b' };
  }
  const hasTalkMissionTarget = NPC_MISSIONS.some(
    (m) => m.kind === 'talk' && m.targetNpc === npcId && saveState.npcMissions?.[m.id]?.status === 'active'
  );
  const hasNewNpcMission = NPC_MISSIONS.some(
    (m) => m.giverNpc === npcId && !saveState.npcMissions?.[m.id]
  );
  const hasQuestStep = (saveState.quests || []).some(
    (q) => !q.completed && q.steps.some((s) => !s.done && s.npcId === npcId)
  );
  if (hasTalkMissionTarget || hasNewNpcMission || hasQuestStep) {
    return { symbol: '!', color: '#ffe46b' };
  }
  if (saveState.chapter === 2 && npcId === 'thibault') return { symbol: '!', color: '#ffe46b' };
  if (saveState.chapter === 3 && npcId === 'elara') return { symbol: '!', color: '#ffe46b' };
  if (saveState.chapter === 5 && !saveState.story?.completed && npcId === 'malakor') return { symbol: '!', color: '#ff8c9a' };
  const met = saveState.story?.metNpcs || [];
  if (!met.includes(npcId) && npcId !== 'malakor') {
    return { symbol: '✨', color: '#9de8ff' };
  }
  return null;
}

function renderRelicsInBag() {
  renderPartyInBag();
  const box = document.getElementById('bag-relics-list');
  const title = document.getElementById('bag-relics-title');
  const mileBox = document.getElementById('bag-milestones-list');
  if (!box) return;
  const found = saveState.collectibles?.found || [];
  const returned = saveState.collectibles?.returned || [];
  if (title) title.textContent = `🏺 Objets trouvés (${found.length}/${COLLECTIBLES.length})`;

  if (mileBox) {
    const milestones = [
      { need: 2, label: '🍀 2/6 · +15% butin combat' },
      { need: 4, label: '💪 4/6 · +10 PV & +6 PM max' },
      { need: 6, label: '👑 6/6 · +20% pièces & XP' },
    ];
    mileBox.innerHTML = milestones
      .map((ms) => `<div class="${found.length >= ms.need ? 'milestone-chip milestone-done' : 'milestone-chip'}">${found.length >= ms.need ? '✅ ' : '🔒 '}${ms.label}</div>`)
      .join('');
  }
  box.innerHTML = '';
  for (const c of COLLECTIBLES) {
    const isFound = found.includes(c.id);
    const isReturned = returned.includes(c.id);
    const row = document.createElement('div');
    row.className = 'item-row';
    row.style.opacity = isFound ? '1' : '0.52';
    const regName = REGIONS[c.regionId]?.name || c.regionId;
    const status = isReturned
      ? ' · ✅ Donné'
      : isFound
      ? (c.ownerNpc ? ` · À donner à ${CAST[c.ownerNpc]?.name || c.ownerNpc}` : ' · Trouvé')
      : ` · Pas encore trouvé : ${regName}`;
    row.innerHTML = `<div><strong>${isFound ? c.icon : '❓'} ${isFound ? c.name : 'Objet mystère'}</strong><div class="item-desc">${isFound ? c.desc : 'Regarde bien dans tous les coins de cet endroit !'}${status}</div></div>`;
    box.appendChild(row);
  }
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
  const shopNpcId = activeShopType === 'potions' ? 'helene' : activeShopType === 'forge' ? 'mireille' : null;
  const rel = getRelationshipInfo(shopNpcId ? (saveState.relationships?.[shopNpcId] || 0) : 0);
  const discPct = Math.round(rel.discount * 100);
  const discTag = discPct > 0 ? ` · ${rel.hearts} Réduc ami -${discPct}%` : '';
  document.getElementById('shop-title').textContent = shop.title;
  document.getElementById('shop-gold-line').textContent = `${shop.subtitle} · Argent : 🪙 ${saveState.player.gold} pièces${discTag}`;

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
      const finalPrice = Math.max(1, Math.round(item.price * (1 - rel.discount)));
      btn.className = 'snes-btn snes-btn-primary';
      btn.disabled = saveState.player.gold < finalPrice;
      btn.textContent = finalPrice < item.price ? `🪙 ${finalPrice} (au lieu de ${item.price})` : `🪙 ${finalPrice}`;
      btn.addEventListener('click', () => {
        if (saveState.player.gold < finalPrice) return showToast("Pas assez de pièces !");
        saveState.player.gold -= finalPrice;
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


// ============================================================
// 5-Chapter Storyline Engine (Le Serment Silencieux)
// ============================================================
function isRegionUnlocked(regionId) {
  return (saveState.unlockedRegions || ['auberge', 'village', 'foret']).includes(regionId);
}

function unlockRegion(regionId) {
  if (!saveState.unlockedRegions.includes(regionId)) {
    saveState.unlockedRegions.push(regionId);
  }
}

function getStoryContext() {
  if (saveState.story.completed) {
    return {
      chapter: 5,
      title: "Épilogue : Le soleil est revenu",
      objective: "Le brouillard de Malakor a disparu ! Tu peux continuer à explorer, faire des missions et pratiquer ton français.",
      completed: true,
    };
  }
  const ch = STORY_CHAPTERS[Math.max(0, Math.min(4, (saveState.chapter || 1) - 1))];
  return { chapter: ch.chapter, title: ch.title, objective: ch.objective, completed: false };
}

function showLockedRegionHint(targetMap) {
  const hints = {
    port: STORY_CHAPTERS[0].unlockHint,
    ruines: STORY_CHAPTERS[1].unlockHint,
    cime: STORY_CHAPTERS[3].unlockHint,
  };
  audio.playSfx('miss');
  showToast(`🔒 ${hints[targetMap] || 'Continue l\'histoire principale pour ouvrir cet endroit !'}`);
}

function advanceStoryFromBoss(storyBoss) {
  if (!storyBoss) return;
  if (!saveState.story.defeatedBosses.includes(storyBoss)) {
    saveState.story.defeatedBosses.push(storyBoss);
  }

  if (storyBoss === 'king_slime' && saveState.chapter < 2) {
    saveState.chapter = 2;
    unlockRegion('port');
    audio.playSfx('fanfare');
    showToast('📖 Chapitre 2 ouvert ! Direction ⚓ Le Port du Lac !');
  } else if (storyBoss === 'abyssal_boss' && saveState.chapter < 3) {
    saveState.chapter = 3;
    unlockRegion('ruines');
    audio.playSfx('fanfare');
    showToast('📖 Chapitre 3 ouvert ! Direction 🏚️ Les Vieilles Ruines !');
  } else if (storyBoss === 'ruin_knight' && saveState.chapter < 4) {
    saveState.chapter = 4;
    audio.playSfx('fanfare');
    showToast("📖 Chapitre 4 ! Va voir Sybille ou Gaspard pour activer la promesse du Griffon !");
  } else if (storyBoss === 'malakor') {
    const firstWin = !saveState.story.completed;
    saveState.story.completed = true;
    saveState.chapter = 5;
    audio.playSfx('fanfare');
    setTimeout(() => openVictoryChronicle(firstWin), 350);
  }
  persistSaveState();
  updateStoryHud();
}

function awakenGriffonOath() {
  if (saveState.story.oathAwakened) return;
  saveState.story.oathAwakened = true;
  saveState.chapter = 5;
  unlockRegion('cime');
  saveState.player.maxHp += 15;
  saveState.player.maxMp += 10;
  saveState.player.hp = saveState.player.maxHp;
  saveState.player.mp = saveState.player.maxMp;
  persistSaveState();
  updateHud();
  updateStoryHud();
  audio.playSfx('fanfare');
  activeScene?.showFloatingText('✨ PROMESSE ACTIVÉE ! +15 PV, +10 PM, +4 ATQ', '#ffe46b');
  showToast('⛰️ Chapitre 5 ouvert ! Le Sommet du Griffon est accessible sur 🗺️ Carte et au nord des Ruines !');
}

function updateStoryHud() {
  const ctx = getStoryContext();
  const pill = document.getElementById('hud-chapter');
  if (pill) {
    pill.textContent = ctx.completed ? '🏆 Épilogue' : `📖 Ch.${ctx.chapter}/5`;
  }
}

const storyModal = document.getElementById('story-modal');
function openStoryModal() {
  clearDpad();
  audio.playSfx('blip');
  const body = document.getElementById('story-body');
  body.innerHTML = '';

  const cur = getStoryContext();
  const banner = document.createElement('div');
  banner.className = 'quest-card';
  banner.innerHTML = `<strong style="color:var(--snes-gold)">${cur.title}</strong><p class="item-desc" style="margin:6px 0 0">${cur.objective}</p>`;
  body.appendChild(banner);

  for (const ch of STORY_CHAPTERS) {
    const done = saveState.story.completed || saveState.chapter > ch.chapter;
    const active = !saveState.story.completed && saveState.chapter === ch.chapter;
    const row = document.createElement('div');
    row.className = done ? 'quest-card quest-done' : 'quest-card';
    row.style.opacity = (!done && !active) ? '0.52' : '1';
    const icon = done ? '✅' : active ? '🔥' : '🔒';
    row.innerHTML = `<strong>${icon} ${ch.title}</strong><div class="item-desc">${done || active ? ch.objective : 'Chapitre verrouillé'}</div>`;
    body.appendChild(row);
  }
  storyModal.classList.remove('hidden');
}
document.getElementById('btn-close-story').addEventListener('click', () => storyModal.classList.add('hidden'));
document.getElementById('hud-chapter').addEventListener('click', openStoryModal);

const epilogueModal = document.getElementById('epilogue-modal');
function openVictoryChronicle(firstWin) {
  const vocab = Object.values(saveState.linguistics.flaggedVocab || {});
  const masteredCount = vocab.filter((w) => (w.mastery || 0) >= 3).length;
  document.getElementById('epilogue-stats').innerHTML = `
    <div class="item-row"><span>⭐ Niveau du Héros</span><strong>Niveau ${saveState.player.level}</strong></div>
    <div class="item-row"><span>🗣️ XP Linguistique</span><strong>${saveState.linguistics.xp} / 1000</strong></div>
    <div class="item-row"><span>🌟 Mots &amp; expressions maîtrisés</span><strong>${masteredCount} (${vocab.length} suivis)</strong></div>
    <div class="item-row"><span>⚔️ Combats remportés</span><strong>${saveState.story.battlesWon || 1}</strong></div>
    <div class="item-row"><span>🔥 Meilleure série d'écoute</span><strong>×${saveState.linguistics.bestListenStreak || 0}</strong></div>
    <div class="item-row"><span>🏺 Objets trouvés</span><strong>${(saveState.collectibles?.found || []).length} / ${COLLECTIBLES.length}</strong></div>
  `;
  document.getElementById('epilogue-subtitle').textContent = firstWin
    ? "Le brouillard a disparu et la Promesse Silencieuse est enfin réalisée !"
    : "Encore une super victoire en haut du Sommet du Griffon !";
  epilogueModal.classList.remove('hidden');
}
document.getElementById('btn-close-epilogue').addEventListener('click', () => epilogueModal.classList.add('hidden'));
document.getElementById('btn-epilogue-continue').addEventListener('click', () => epilogueModal.classList.add('hidden'));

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
  onXpChanged: (delta) => activeScene?.showFloatingText(`+${delta} XP`, '#ffd86b'),
  getStoryContext,
  onAwakenOath: awakenGriffonOath,
  onChallengeMalakor: () => activeScene?.startMalakorBossFight?.(),
  getHeldRelicsForNpc,
  onTurnInRelic: (relic) => {
    if (!saveState.collectibles) saveState.collectibles = { found: [], returned: [] };
    if (!saveState.collectibles.returned.includes(relic.id)) {
      saveState.collectibles.returned.push(relic.id);
    }
    const g = relic.turnInGold || 30;
    const x = relic.turnInXp || 30;
    saveState.player.gold += g;
    saveState.linguistics.xp = Math.min(1000, (saveState.linguistics.xp || 0) + x);
    const notes = [`+${g} pièces`, `+${x} XP`];
    if (relic.perk === 'inn_potion') {
      saveState.perks.innPotion = true;
      notes.push('🧪 +1 Boisson offerte au repos');
    }
    if (relic.perk === 'mireille_masterwork') {
      saveState.perks.mireilleUpgrade = true;
      notes.push('⚔️ +4 ATQ · +3 DÉF permanent !');
    }
    if (relic.unlocksCompanion) {
      unlockCompanion(relic.unlocksCompanion, false);
      notes.push(`🤝 ${COMPANIONS[relic.unlocksCompanion]?.name} disponible !`);
    }
    persistSaveState();
    updateHud();
    return { summary: `🎁 Cadeau : ${notes.join(' · ')}` };
  },
  onRelationshipChanged: (npcId, score, delta) => {
    if (score >= 50 && COMPANIONS[npcId]) {
      unlockCompanion(npcId, true);
    }
    activeScene?.refreshNpcMarkers?.();
    if (delta > 0) activeScene?.showFloatingText(`💖 +${delta}`, '#ff9ec4');
    else if (delta < 0) activeScene?.showFloatingText(`💔 ${delta}`, '#ff7c8a');
  },
  onMarkersDirty: () => activeScene?.refreshNpcMarkers?.(),
  onDialogueOpen: (npcInfo) => activeScene?.fanOutParty?.(npcInfo),
  onDialogueClose: () => activeScene?.tuckInParty?.(false),
  onNpcTalked: handleNpcTalkedForMissions,
  getTurnInMissionsForNpc,
  onTurnInMission: turnInNpcMission,
  getCompanionActionForNpc,
  onToggleCompanion: toggleCompanionInParty,
  getActiveCompanionNames,
  getLocalCollectibleHint,
});

const combat = new CombatController({
  saveState,
  persist: persistSaveState,
  audio,
  showToast,
  getPlayerStats,
  onRecordKill: recordMissionEnemyKill,
  onBattleEnd: (res) => {
    if (res.won) {
      saveState.story.battlesWon = (saveState.story.battlesWon || 0) + 1;
      if (res.enemyKey) defeatedInSession.add(res.enemyKey);
      if (res.storyBoss) advanceStoryFromBoss(res.storyBoss);
      persistSaveState();
    }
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
    !document.getElementById('quest-modal').classList.contains('hidden') ||
    !storyModal.classList.contains('hidden') ||
    !epilogueModal.classList.contains('hidden')
  );
}

// Dynamic Tavern Quest Board
const questModal = document.getElementById('quest-modal');
function renderNpcMissionsList() {
  const box = document.getElementById('npc-missions-list');
  if (!box) return;
  box.innerHTML = '';
  const visible = NPC_MISSIONS.filter((m) => saveState.npcMissions?.[m.id]);
  if (!visible.length) {
    box.innerHTML = `<p class="item-desc">Parle aux habitants (Pipo, Hélène, Margot, Thibault, Élara) pour recevoir leurs missions !</p>`;
    return;
  }
  // Sort: ready first, then active, then completed
  const order = { ready: 0, active: 1, completed: 2 };
  visible.sort((a, b) => (order[saveState.npcMissions[a.id]?.status] ?? 9) - (order[saveState.npcMissions[b.id]?.status] ?? 9));

  for (const m of visible) {
    const st = saveState.npcMissions[m.id];
    const giverName = CAST[m.giverNpc]?.name || m.giverNpc;
    const card = document.createElement('div');
    card.className = st.status === 'completed' ? 'quest-card quest-done' : 'quest-card';
    const badge =
      st.status === 'completed' ? '✅ Terminée'
      : st.status === 'ready' ? `🎁 Prête ! Va voir ${giverName}`
      : m.kind === 'kill' ? `🔥 En cours (${st.progress || 0}/${m.targetCount})`
      : '🔥 En cours';
    card.innerHTML = `
      <div class="quest-head">
        <strong>${st.status === 'ready' ? '🎁 ' : st.status === 'completed' ? '✅ ' : '🎯 '}${m.title}</strong>
        <span class="quest-reward">🪙 ${m.rewardGold} · +${m.rewardXp} XP</span>
      </div>
      <p class="item-desc">${m.summary}</p>
      <div class="quest-vocab">${badge}</div>
    `;
    box.appendChild(card);
  }
}

function renderQuestList() {
  renderNpcMissionsList();
  const list = document.getElementById('quest-list');
  list.innerHTML = '';
  const quests = saveState.quests || [];
  if (!quests.length) {
    list.innerHTML = `<p class="item-desc">Aucune mission pour l'instant. Appuie sur « ✨ Nouvelle mission » pour en créer une avec tes mots à pratiquer !</p>`;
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
  if (!getApiKey()) return showErrorBanner('Mets ta clé API dans ⚙️ Réglages.');
  btn.disabled = true;
  btn.textContent = '⏳ Création…';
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
    activeScene?.refreshNpcMarkers?.();
    showToast(`📋 Nouvelle mission : ${quest.title}`);
  } catch (err) {
    showErrorBanner(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '✨ Nouvelle mission';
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
  getDefeatedKeys: () => [...defeatedInSession],
  openDialogue: (npcInfo) => { clearDpad(); dialogue.open(npcInfo); },
  tryCloseEndingDialogue: () => {
    if (dialogue.isClosingTurn()) { dialogue.close(); return true; }
    return false;
  },
  prefetchNpc: (npcInfo) => dialogue.prefetchNpc(npcInfo),
  openQuestBoard,
  isRegionUnlocked,
  showLockedRegionHint,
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
  getNpcMarker,
  checkMissionSpot,
  onCollectibleFound(meta) {
    if (!saveState.collectibles) saveState.collectibles = { found: [], returned: [] };
    if (saveState.collectibles.found.includes(meta.id)) return;
    saveState.collectibles.found.push(meta.id);
    if (meta.rewardGold) saveState.player.gold += meta.rewardGold;
    if (meta.rewardXp) saveState.linguistics.xp = Math.min(1000, (saveState.linguistics.xp || 0) + meta.rewardXp);
    const count = saveState.collectibles.found.length;
    syncPhase7Progress();
    persistSaveState();
    updateHud();
    audio.playSfx('relic');
    const extra = meta.ownerNpc ? ` · À donner à ${CAST[meta.ownerNpc]?.name || meta.ownerNpc} !` : '';
    showToast(`${meta.icon} Trouvé : ${meta.name} (+${meta.rewardGold || 0} pièces)${extra}`, 4000);
    if (count === 2) setTimeout(() => showToast('🍀 Palier 2/6 débloqué : +15% chances de butin en combat !', 4000), 2600);
    else if (count === 4) setTimeout(() => showToast('💪 Palier 4/6 débloqué : +10 PV max et +6 PM max permanents !', 4200), 2600);
    else if (count === 6) setTimeout(() => showToast('👑 Palier 6/6 Maître Explorateur : +20% pièces & XP en combat !', 4500), 2600);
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
document.getElementById('btn-missions').addEventListener('click', () => openQuestBoard());
document.getElementById('btn-log').addEventListener('click', () => { clearDpad(); audio.playSfx('blip'); dialogue.openLogModal(); });

const bagModal = document.getElementById('bag-modal');
document.getElementById('btn-bag').addEventListener('click', () => { clearDpad(); audio.playSfx('blip'); updateHud(); renderRelicsInBag(); bagModal.classList.remove('hidden'); });
document.getElementById('btn-close-bag').addEventListener('click', () => bagModal.classList.add('hidden'));

function drinkOverworldHeal(key, hpAmt, mpAmt) {
  const p = saveState.player;
  if ((saveState.inventory[key] || 0) <= 0) return showToast('Stock épuisé !');
  if (hpAmt && p.hp >= p.maxHp) return showToast('Tes PV sont déjà au max !');
  if (mpAmt && p.mp >= p.maxMp) return showToast('Tes PM sont déjà au max !');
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
    const unlocked = isRegionUnlocked(r.id);
    const btn = document.createElement('button');
    btn.className = isHere ? 'snes-btn' : 'snes-btn snes-btn-primary';
    btn.disabled = !unlocked || isHere;
    btn.textContent = isHere ? 'Ici' : (unlocked ? 'Voyager' : `🔒 Ch.${r.minChapter}`);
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
  document.getElementById('input-cloud-tts-key').value = getCloudTtsKey();
  document.getElementById('select-voice-engine').value = saveState.settings.voiceEngine || 'cloud';
  document.getElementById('select-tts-quality').value = saveState.settings.ttsQuality;
  document.getElementById('select-pace').value = saveState.linguistics.pace;
  document.getElementById('vol-bgm').value = saveState.settings.bgmVolume;
  document.getElementById('vol-voice').value = saveState.settings.voiceVolume;
  renderCloudTtsMeter();
  renderErrorLogUi();
  settingsModal.classList.remove('hidden');
});
document.getElementById('error-banner-log').addEventListener('click', () => {
  hideErrorBanner();
  document.getElementById('btn-settings').click();
  setTimeout(() => {
    document.getElementById('error-log-section')?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, 80);
});
document.getElementById('btn-copy-errors').addEventListener('click', async () => {
  const text = formatErrorLogText(readErrorLog());
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast('📋 Journal d\'erreurs copié !');
      return;
    }
  } catch (_) {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast('📋 Journal d\'erreurs copié !');
  } catch (_) {
    showToast('⚠️ Sélectionne le texte manuellement pour copier.');
  }
});
document.getElementById('btn-clear-errors').addEventListener('click', () => {
  localStorage.removeItem(ERROR_LOG_KEY);
  renderErrorLogUi();
  showToast('🗑️ Journal d\'erreurs effacé.');
});
document.getElementById('btn-close-settings').addEventListener('click', () => settingsModal.classList.add('hidden'));
document.getElementById('btn-toggle-key').addEventListener('click', () => {
  const i = document.getElementById('input-api-key'); i.type = i.type === 'password' ? 'text' : 'password';
});
document.getElementById('btn-save-key').addEventListener('click', () => {
  setApiKey(document.getElementById('input-api-key').value);
  setCloudTtsKey(document.getElementById('input-cloud-tts-key').value);
  audio.cloudTtsCooldownUntil = 0;
  audio.capToastShown = false;
  showToast('💾 Clés API enregistrées localement.');
});
document.getElementById('btn-test-api').addEventListener('click', async () => {
  setApiKey(document.getElementById('input-api-key').value);
  setCloudTtsKey(document.getElementById('input-cloud-tts-key').value);
  audio.cloudTtsCooldownUntil = 0;
  const out = document.getElementById('api-diag-output');
  out.classList.remove('hidden');
  out.textContent = '⏳ Diagnostic en cours (texte + moteur vocal + latence)…';
  out.textContent = await runApiDiagnostics({
    quality: saveState.settings.ttsQuality,
    voiceEngine: saveState.settings.voiceEngine || 'cloud',
    audioManager: audio,
  });
  renderCloudTtsMeter();
});
document.getElementById('select-voice-engine').addEventListener('change', (e) => {
  saveState.settings.voiceEngine = e.target.value;
  audio.voiceEngine = e.target.value;
  audio.cloudTtsCooldownUntil = 0;
  persistSaveState();
  showToast('🔊 Moteur vocal mis à jour !');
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
document.getElementById('chk-cloud-cap').addEventListener('change', (e) => {
  setCloudTtsCapEnabled(e.target.checked);
  audio.capToastShown = false;
  renderCloudTtsMeter();
});
document.getElementById('btn-reset-cloud-usage').addEventListener('click', () => {
  if (!window.confirm('Remettre le compteur mensuel local Chirp 3: HD à 0 ? (Ne réinitialise pas le compteur chez Google Cloud.)')) return;
  resetCloudTtsUsage();
  audio.capToastShown = false;
  renderCloudTtsMeter();
  showToast('↺ Compteur local remis à 0.');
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
    const hydrated = hydrateSave(JSON.parse(await file.text()));
    Object.keys(saveState).forEach((k) => delete saveState[k]);
    Object.assign(saveState, hydrated);
    audio.voiceEngine = saveState.settings.voiceEngine || 'cloud';
    audio.ttsQuality = saveState.settings.ttsQuality;
    audio.setVolumes({ bgm: saveState.settings.bgmVolume, voice: saveState.settings.voiceVolume });
    persistSaveState();
    syncPhase7Progress();
    persistSaveState();
    updateHud();
    updateStoryHud();
    updateMissionsHud();
    renderRelicsInBag();
    activeScene?.refreshNpcMarkers?.();
    showToast('📥 Sauvegarde importée !');
  } catch (err) {
    showErrorBanner(`Import impossible : ${err.message}`);
  } finally {
    e.target.value = '';
  }
});

// ============================================================
// Multi-Profile Picker on Title Screen + Settings Profile Controls
// ============================================================
let profileMeta = loadProfileMeta();

function renderProfileList() {
  const container = document.getElementById('profile-list');
  if (!container) return;
  container.innerHTML = '';

  for (const slotId of PROFILE_IDS) {
    const data = readRawProfile(slotId);
    const name = profileMeta[slotId] || DEFAULT_PROFILE_NAMES[slotId];
    const isSelected = slotId === activeProfileId;

    const card = document.createElement('div');
    card.className = isSelected ? 'profile-card profile-active' : 'profile-card';

    let metaText = '✨ Nouvelle partie · Niv. 1 · Ch. 1/5';
    if (data) {
      const vocabCount = Object.keys(data.linguistics?.flaggedVocab || {}).length;
      const chLbl = data.story?.completed ? '🏆 Épilogue' : `Ch. ${data.chapter || 1}/5`;
      metaText = `${chLbl} · Niv.${data.player.level} · 🪙 ${data.player.gold} · ${data.linguistics.xp} XP · ${vocabCount} mots`;
    }

    const info = document.createElement('div');
    info.className = 'profile-info';
    info.innerHTML = `<strong>${name}</strong><div class="item-desc">${metaText}</div>`;

    const actions = document.createElement('div');
    actions.className = 'profile-actions';

    const playBtn = document.createElement('button');
    playBtn.className = 'snes-btn snes-btn-primary profile-play-btn';
    playBtn.textContent = '▶ Jouer';
    playBtn.addEventListener('click', () => launchProfile(slotId));

    const renameBtn = document.createElement('button');
    renameBtn.className = 'btn-mini';
    renameBtn.title = 'Renommer';
    renameBtn.textContent = '✏️';
    renameBtn.addEventListener('click', () => {
      const next = window.prompt('Nom de ce profil :', name);
      if (next && next.trim()) {
        profileMeta[slotId] = next.trim().slice(0, 26);
        saveProfileMeta(profileMeta);
        renderProfileList();
      }
    });

    const resetBtn = document.createElement('button');
    resetBtn.className = 'btn-mini';
    resetBtn.title = 'Réinitialiser ce profil';
    resetBtn.textContent = '🗑️';
    resetBtn.disabled = !data;
    resetBtn.addEventListener('click', () => {
      if (!window.confirm(`Réinitialiser « ${name} » à zéro ? (Ta clé API et tes autres profils seront gardés.)`)) return;
      localStorage.removeItem(profileStorageKey(slotId));
      renderProfileList();
      showToast(`🗑️ « ${name} » réinitialisé !`);
    });

    actions.appendChild(playBtn);
    actions.appendChild(renameBtn);
    actions.appendChild(resetBtn);
    card.appendChild(info);
    card.appendChild(actions);
    container.appendChild(card);
  }
}

async function launchProfile(slotId) {
  try {
    activeProfileId = slotId;
    localStorage.setItem(ACTIVE_PROFILE_KEY, slotId);

    // Mutate saveState in-place so DialogueController, CombatController, and bridge all share the loaded profile!
    const fresh = loadSaveState(slotId);
    Object.keys(saveState).forEach((k) => delete saveState[k]);
    Object.assign(saveState, fresh);
    persistSaveState();

    audio.voiceEngine = saveState.settings.voiceEngine || 'cloud';
audio.ttsQuality = saveState.settings.ttsQuality;
    audio.setVolumes({ bgm: saveState.settings.bgmVolume, voice: saveState.settings.voiceVolume });
    await audio.unlockAudio();
    audio.playSfx('blip');

    const activeName = profileMeta[slotId] || DEFAULT_PROFILE_NAMES[slotId];
    const lbl = document.getElementById('settings-profile-label');
    if (lbl) lbl.textContent = `Profil actif : ${activeName} (clé API partagée)`;

    document.getElementById('title-overlay').classList.add('hidden');
    document.getElementById('hud-bar').classList.remove('hidden');
    document.getElementById('touch-controls').classList.remove('hidden');
    updateHud();
    updateStoryHud();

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
}

renderProfileList();

document.getElementById('btn-switch-profile').addEventListener('click', () => {
  persistSaveState();
  window.location.reload();
});

document.getElementById('btn-reset-save').addEventListener('click', () => {
  const activeName = profileMeta[activeProfileId] || DEFAULT_PROFILE_NAMES[activeProfileId];
  if (!window.confirm(`Réinitialiser « ${activeName} » à zéro ? (Ta clé API et tes autres profils seront gardés.)`)) return;
  localStorage.removeItem(profileStorageKey(activeProfileId));
  window.location.reload();
});
