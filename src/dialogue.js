// Phase 2+3: Instant Room-Preloaded Gemini Dialogue, Walk-Over Prefetch, Shop/Inn Hooks & High-Usage Rescue Mode
import { generateStructuredJson, getApiKey } from './api.js';
import {
  renderTappableFrench,
  resolveTokenDefinition,
  flagWord,
  getActiveFlaggedWords,
  recordCleanEncounters,
} from './vocab.js';

const TIER_WEIGHTS = [
  { tier: 1,  mcq: 85, tiles: 15, free: 0 },
  { tier: 2,  mcq: 75, tiles: 20, free: 5 },
  { tier: 3,  mcq: 65, tiles: 25, free: 10 },
  { tier: 4,  mcq: 55, tiles: 30, free: 15 },
  { tier: 5,  mcq: 48, tiles: 32, free: 20 },
  { tier: 6,  mcq: 40, tiles: 35, free: 25 },
  { tier: 7,  mcq: 34, tiles: 36, free: 30 },
  { tier: 8,  mcq: 28, tiles: 36, free: 36 },
  { tier: 9,  mcq: 24, tiles: 34, free: 42 },
  { tier: 10, mcq: 20, tiles: 32, free: 48 },
];

export function getTierInfo(xp = 0, pace = 'normal') {
  const clampedXp = Math.max(0, Math.min(1000, Number(xp) || 0));
  const rawTier = Math.min(10, Math.floor(clampedXp / 100) + 1);
  const paceShift = pace === 'lent' ? -1 : pace === 'rapide' ? 2 : 0;
  const effectiveTier = Math.max(1, Math.min(10, rawTier + paceShift));
  const weights = TIER_WEIGHTS[effectiveTier - 1];
  return { xp: clampedXp, tier: rawTier, effectiveTier, weights };
}

export function pickAdaptiveMode(xp, pace) {
  const { weights } = getTierInfo(xp, pace);
  const roll = Math.random() * 100;
  if (roll < weights.mcq) return 'mcq';
  if (roll < weights.mcq + weights.tiles) return 'tiles';
  return 'free';
}

function normalizeForMatch(s) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

export function forgivingEquals(input, expected) {
  const a = normalizeForMatch(input);
  const b = normalizeForMatch(expected);
  if (!a || !b) return false;
  if (a === b) return true;
  return levenshtein(a, b) <= (b.length >= 6 ? 2 : 1);
}


const FAREWELL_REGEX = /\b(au revoir|à bientôt|a bientot|à plus|a plus|j'y vais|je m'en vais|je dois y aller|bonne journée|bonne soirée|merci,?\s*(je vais|j'irai)|je vais (y )?(aller|vérifier|voir|explorer|regarder|me reposer|acheter))\b/i;

function isFarewellChoice(choice) {
  if (!choice) return false;
  if (choice.isFarewell) return true;
  return FAREWELL_REGEX.test(String(choice.french || ''));
}

const NPC_PERSONAS = {
  gaspard: "Aubergiste chaleureux et paternel de L'Auberge du Griffon. Connaît toutes les rumeurs et propose le repos près du feu.",
  leo: "Barde enthousiaste qui compose une ballade sur Le Serment Silencieux et collectionne les histoires étranges.",
  pipo: "Chat roux parlant de la taverne, espiègle, fier et observateur. Glisse parfois un « Miaou ».",
  mireille: "Forgeronne énergique et franche. Vend des épées et armures forgées sur son enclume.",
  helene: "Herboriste douce et curieuse. Vend des potions et éthers préparés avec les plantes de la Forêt d'Émeraude.",
  sybille: "Érudite attentive du village qui étudie les vieux blasons et les archives sur Seigneur Malakor.",
  margot: "Capitaine éclaireuse postée dans la Forêt d'Émeraude. Met en garde contre les slimes et la brume.",
  thibault: "Vieux passeur expérimenté du Port de Brume-Lac. Parle de ses barques, de la marée, du Léviathan de Brume et du sentier vers les ruines.",
  elara: "Gardienne sage et mystérieuse des Ruines de Val-Sombre. Connaît la vérité sur Le Serment Silencieux et le Sceau du Griffon.",
  malakor: "Seigneur Malakor, sorcier en armure d'obsidienne au sommet de La Cime du Griffon. Fier, théâtral et convaincu que sa brume doit couvrir le royaume.",
};

// Character-specific contextual rescue beats (ONLY used if all Gemini models are overloaded—never generic!)
const RESCUE_BEATS = {
  gaspard: [
    {
      npcLine: "La cheminée crépite bien ce soir ! Dis-moi, as-tu déjà jeté un œil du côté de la Place du Village ?",
      choices: [
        { french: "Pas encore, qu'est-ce qu'il s'y passe ?" },
        { french: "Oui, j'ai parlé aux habitants près de la fontaine." },
        { french: "Je vais aller voir la forge et l'herboristerie." },
      ],
      tileChallenge: { template: "Je vais ___ un œil sur la ___ du village.", answers: ["jeter", "place"], distractors: ["dormir", "forêt", "manger"] },
      freePromptHint: "Dis à Gaspard où tu comptes aller maintenant.",
    },
    {
      npcLine: "Les voyageurs disent que la brume s'épaissit à l'est. Si tu pars vers la forêt, prends bien soin de ton équipement !",
      choices: [
        { french: "Merci Gaspard, je resterai sur mes gardes !" },
        { french: "Sais-tu qui a vu la brume en premier ?" },
        { french: "Je vais d'abord me reposer un instant." },
      ],
      tileChallenge: { template: "Ne t'inquiète pas, je vais ___ sur mes ___.", answers: ["rester", "gardes"], distractors: ["courir", "potions", "chants"] },
      freePromptHint: "Rassure Gaspard sur ta préparation avant de partir.",
    },
  ],
  leo: [
    {
      npcLine: "J'ai presque fini mon refrain sur le Serment Silencieux ! Tu veux entendre le dernier couplet que j'ai écrit hier ?",
      choices: [
        { french: "Oui, j'ai hâte de l'écouter !" },
        { french: "De quoi parle exactement ce serment ?" },
        { french: "Une autre fois, je cherche des indices sur la brume." },
      ],
      tileChallenge: { template: "Oui, j'ai ___ d'écouter ta nouvelle ___ !", answers: ["hâte", "chanson"], distractors: ["faim", "épée", "pluie"] },
      freePromptHint: "Réponds à Léo à propos de sa ballade.",
    },
  ],
  pipo: [
    {
      npcLine: "Miaou ! Ne me regarde pas comme ça, j'ai de très bonnes oreilles. Tout à coup, l'eau de la fontaine s'est mise à briller dehors.",
      choices: [
        { french: "Vraiment ? Tu as vu autre chose près de la place ?" },
        { french: "Un chat qui parle, je ne m'y habitue toujours pas !" },
        { french: "Merci Pipo, j'irai vérifier tout de suite." },
      ],
      tileChallenge: { template: "Merci Pipo, je vais ___ vérifier tout de ___ !", answers: ["aller", "suite"], distractors: ["dormir", "hier", "loin"] },
      freePromptHint: "Réponds à Pipo sur ce qu'il a observé.",
    },
  ],
  mireille: [
    {
      npcLine: "Mon enclume chante encore ! Si tu comptes affronter les slimes de la Forêt d'Émeraude, une lame neuve te changera la vie.",
      choices: [
        { french: "Qu'est-ce que tu me conseilles pour bien débuter ?" },
        { french: "Les slimes sont-ils vraiment dangereux ?" },
        { french: "Je vais regarder ce que tu as à la forge." },
      ],
      tileChallenge: { template: "J'ai besoin d'une ___ plus solide pour la ___.", answers: ["lame", "forêt"], distractors: ["chanson", "table", "soupe"] },
      freePromptHint: "Demande conseil à Mireille sur tes armes ou armures.",
    },
  ],
  helene: [
    {
      npcLine: "Bonjour ! J'ai cueilli ces herbes tôt ce matin, mais la brume commence déjà à faner les fleurs près du sentier.",
      choices: [
        { french: "Est-ce que tes potions fonctionnent toujours aussi bien ?" },
        { french: "Où poussent ces herbes exactement ?" },
        { french: "Je vais acheter quelques provisions avant de partir." },
      ],
      tileChallenge: { template: "Je voudrais ___ des potions avant d'___ en forêt.", answers: ["acheter", "aller"], distractors: ["chanter", "perdre", "nager"] },
      freePromptHint: "Parle à Hélène de ses herbes ou de ses potions.",
    },
  ],
  sybille: [
    {
      npcLine: "Regarde ces notes : les anciennes pierres à l'est portent exactement le même blason que L'Auberge du Griffon.",
      choices: [
        { french: "Quel est le lien avec Seigneur Malakor ?" },
        { french: "Tu as trouvé ces archives ici au village ?" },
        { french: "Je vais aller examiner les pierres dans la forêt." },
      ],
      tileChallenge: { template: "Ce vieux ___ cache sûrement un grand ___.", answers: ["blason", "secret"], distractors: ["chat", "repas", "nuage"] },
      freePromptHint: "Pose une question à Sybille sur le blason.",
    },
  ],
  margot: [
    {
      npcLine: "Reste sur tes gardes ! Les slimes deviennent nerveux dès que la brume avance, et un Roi Slime rôde près des ruines à l'est.",
      choices: [
        { french: "Comment esquiver leurs attaques les plus fortes ?" },
        { french: "Je suis prêt à nettoyer le sentier !" },
        { french: "D'où vient toute cette brume selon toi ?" },
      ],
      tileChallenge: { template: "Je vais ___ sur mes gardes et ___ les slimes.", answers: ["rester", "combattre"], distractors: ["oublier", "cuire", "dormir"] },
      freePromptHint: "Réponds à Capitaine Margot sur les monstres de la forêt.",
    },
  ],
  thibault: [
    {
      npcLine: "Ahoy voyageur ! La marée est calme, mais un Léviathan de Brume bloque le grand quai. Tant qu'il rôde ici, personne n'ose partir vers le nord.",
      choices: [
        { french: "Je vais m'occuper du monstre sur le quai !" },
        { french: "Où mène le chemin au nord du port ?" },
        { french: "Merci capitaine, je vais jeter un œil aux quais.", isFarewell: true },
      ],
      tileChallenge: { template: "Je vais ___ vers le grand ___ pour affronter la brume.", answers: ["aller", "quai"], distractors: ["dormir", "pain", "chat"] },
      freePromptHint: "Réponds à Passeur Thibault à propos du quai et du nord.",
    },
  ],
  elara: [
    {
      npcLine: "Bienvenue dans Les Ruines de Val-Sombre. Jadis, nos ancêtres ont prêté le Serment Silencieux pour sceller la brume, mais le Gardien du Sceau a été corrompu.",
      choices: [
        { french: "Comment briser le sort qui corrompt ces ruines ?" },
        { french: "Qui a réveillé Seigneur Malakor ?" },
        { french: "Je vais affronter le Gardien et libérer le Sceau !", isFarewell: true },
      ],
      tileChallenge: { template: "Je dois ___ le Gardien pour libérer le ___ ancien.", answers: ["vaincre", "sceau"], distractors: ["chanter", "repas", "bateau"] },
      freePromptHint: "Interroge Gardienne Élara sur le Serment Silencieux.",
    },
  ],
  malakor: [
    {
      npcLine: "Te voilà enfin à La Cime du Griffon ! Tu crois vraiment qu'un vieil serment oublié suffira à dissiper ma brume éternelle ?",
      choices: [
        { french: "Ton règne de brume s'arrête ici, Malakor !" },
        { french: "Pourquoi veux-tu plonger le village dans le silence ?" },
        { french: "Je reviendrai mieux préparé.", isFarewell: true },
      ],
      tileChallenge: { template: "Je suis venu ___ fin à ta ___ à tout prix !", answers: ["mettre", "brume"], distractors: ["manger", "chanson", "table"] },
      freePromptHint: "Défie Seigneur Malakor en français !",
    },
  ],
};

export class DialogueController {
  constructor({
    saveState,
    persist,
    audio,
    showToast,
    showErrorBanner,
    onInnRest,
    onOpenShop,
    onQuestUpdated,
    onXpChanged,
    getStoryContext,
    onAwakenOath,
    onChallengeMalakor,
  }) {
    this.saveState = saveState;
    this.persist = persist;
    this.audio = audio;
    this.showToast = showToast;
    this.showErrorBanner = showErrorBanner;
    this.onInnRest = onInnRest;
    this.onOpenShop = onOpenShop;
    this.onQuestUpdated = onQuestUpdated;
    this.onXpChanged = onXpChanged;
    this.getStoryContext = getStoryContext;
    this.onAwakenOath = onAwakenOath;
    this.onChallengeMalakor = onChallengeMalakor;

    this.currentNpc = null;
    this.currentTurn = null;
    this.textRevealed = false;
    this.lookedUpThisTurn = new Set();
    this.sessionHistory = [];
    this.isBusy = false;
    this.conversationId = 0;

    // Preloaded opening turns cache: npcId -> { turn, regionId, createdAt }
    this.preloadedOpenings = new Map();
    // In-flight walk-over prefetches: npcId -> Promise<turn>
    this.inFlightOpenings = new Map();
    this.rescueIdx = {};

    this.bindUi();
  }

  bindUi() {
    document.getElementById('btn-dlg-close').addEventListener('click', () => this.close());
    document.getElementById('btn-dlg-replay').addEventListener('click', () => this.replay(1.0));
    document.getElementById('btn-dlg-slow').addEventListener('click', () => this.replay(0.8));
    document.getElementById('btn-dlg-reveal').addEventListener('click', () => this.toggleReveal());
    document.getElementById('btn-dlg-log').addEventListener('click', () => this.openLogModal());

    document.getElementById('dlg-text').addEventListener('click', () => {
      if (!this.textRevealed && this.currentTurn) this.revealText();
    });

    document.getElementById('btn-close-vocab').addEventListener('click', () => this.hideVocabPopover());
    document.getElementById('vocab-popover-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'vocab-popover-backdrop') this.hideVocabPopover();
    });
    document.getElementById('btn-vocab-speak').addEventListener('click', () => {
      const term = document.getElementById('vocab-term').textContent;
      if (term) this.audio.speak(term, { voiceName: 'Aoede', rate: 0.92, isFrenchTerm: true });
    });

    document.getElementById('btn-close-log').addEventListener('click', () => {
      document.getElementById('log-modal').classList.add('hidden');
    });
    document.getElementById('tab-log-history').addEventListener('click', () => this.switchLogTab('history'));
    document.getElementById('tab-log-vocab').addEventListener('click', () => this.switchLogTab('vocab'));
  }

  isOpen() {
    return !document.getElementById('dialogue-box').classList.contains('hidden');
  }

  isClosingTurn() {
    return this.isOpen() && Boolean(this.currentTurn?.isClosing);
  }

  /**
   * Batch-preloads fresh contextual opening turns for ALL NPCs in a region on room entry,
   * then staggers their opening TTS clips so talking feels instant!
   */
  async preloadRoomOpenings(regionId, npcInfos, onVoiceProgress) {
    if (!npcInfos?.length) return;
    if (!getApiKey()) {
      onVoiceProgress?.(0, 0);
      return;
    }

    const needFetch = npcInfos.filter((n) => {
      const c = this.preloadedOpenings.get(n.id);
      return !c || c.regionId !== regionId || Date.now() - c.createdAt > 10 * 60 * 1000;
    });

    if (needFetch.length) {
      try {
        const tierInfo = getTierInfo(this.saveState.linguistics.xp, this.saveState.linguistics.pace);
        const flagged = getActiveFlaggedWords(this.saveState, 4).map((w) => w.lemma);
        const activeQuests = (this.saveState.quests || []).filter((q) => !q.completed);

        const systemInstruction = [
          "Tu écris les répliques d'ouverture des PNJ d'une salle du RPG fantasy 16-bit « L'Auberge du Griffon ».",
          "Français naturel et vivant (niveau enfant francophone 7-8 ans, passé/futur en contexte).",
          "RÈGLE CRITIQUE : Pour CHAQUE PNJ, les 3 choix et le tileChallenge doivent répondre DIRECTEMENT à sa réplique npcLine.",
          "Intègre naturellement si possible 1 mot de targetVocab.",
          "Réponds UNIQUEMENT en JSON valide.",
        ].join(' ');

        const prompt = JSON.stringify({
          region: regionId,
          chapter: this.saveState.chapter,
      storyContext: this.getStoryContext ? this.getStoryContext() : null,
          linguisticTier: tierInfo.effectiveTier,
          targetVocab: flagged,
          activeQuests: activeQuests.map((q) => ({ title: q.title, nextStep: q.steps.find((s) => !s.done) || null })),
          npcs: needFetch.map((n) => ({
            id: n.id,
            name: n.name,
            role: n.role,
            persona: NPC_PERSONAS[n.id] || n.role,
          })),
          requiredJsonFormat: {
            openings: {
              npcId_example: {
                npcLine: "2 phrases naturelles en français",
                choices: [{ french: "Réponse contextuelle 1" }, { french: "Réponse contextuelle 2" }, { french: "Réponse contextuelle 3" }],
                tileChallenge: { template: "Phrase contextuelle avec 2 trous ___ et ___.", answers: ["mot1", "mot2"], distractors: ["intrus1", "intrus2"] },
                freePromptHint: "Courte consigne en français",
              },
            },
          },
        });

        const { data } = await generateStructuredJson({
          systemInstruction,
          prompt,
          temperature: 0.78,
          timeoutMs: 11000,
        });

        const openings = data?.openings || data || {};
        for (const n of needFetch) {
          const item = openings[n.id];
          if (item?.npcLine && Array.isArray(item.choices) && item.choices.length >= 2) {
            this.preloadedOpenings.set(n.id, {
              regionId,
              createdAt: Date.now(),
              turn: this.normalizeTurn(item, false),
            });
          }
        }
      } catch (_) {
        // Silent background fail — we still have walk-over prefetch and rescue beats!
      }
    }

    // Stagger-preload the actual opening lines we just cached so TTS is 0ms on click!
    const voiceItems = npcInfos.map((n) => ({
      text: this.preloadedOpenings.get(n.id)?.turn?.npcLine || n.greeting,
      voiceName: n.voice || 'Aoede',
    }));
    this.audio.preloadRegionVoices(voiceItems, onVoiceProgress);
  }

  /**
   * Called the instant the player taps an NPC across the room — starts fetching WHILE walking over!
   */
  prefetchNpc(npcInfo) {
    if (!npcInfo || !getApiKey()) return;
    if (this.preloadedOpenings.has(npcInfo.id)) return;
    if (this.inFlightOpenings.has(npcInfo.id)) return;

    const promise = this.fetchSingleTurn({ npcInfo, playerMessage: null, history: [] })
      .then((turn) => {
        this.preloadedOpenings.set(npcInfo.id, {
          regionId: this.saveState.region,
          createdAt: Date.now(),
          turn,
        });
        // Warm up TTS right away too!
        this.audio.fetchOrLoadClip(turn.npcLine, npcInfo.voice || 'Aoede').catch(() => {});
        return turn;
      })
      .catch(() => null)
      .finally(() => this.inFlightOpenings.delete(npcInfo.id));

    this.inFlightOpenings.set(npcInfo.id, promise);
  }

  normalizeTurn(data, isRescue = false) {
    return {
      npcLine: String(data.npcLine).trim(),
      feedback: String(data.feedbackOnPlayerFrench || '').trim(),
      glossary: Array.isArray(data.glossary) ? data.glossary : [],
      choices: (data.choices || []).slice(0, 3).map((c) => ({
        french: String(c.french || c).trim(),
        isFarewell: Boolean(c.isFarewell),
      })),
      tileChallenge: data.tileChallenge || null,
      freePromptHint: String(data.freePromptHint || 'Répondez brièvement en français :').trim(),
      questProgress: data.questProgress || null,
      isClosing: Boolean(data.isClosing),
      isRescue,
    };
  }

  getRescueTurn(npcInfo) {
    const pool = RESCUE_BEATS[npcInfo.id] || RESCUE_BEATS.gaspard;
    const idx = this.rescueIdx[npcInfo.id] || 0;
    this.rescueIdx[npcInfo.id] = (idx + 1) % pool.length;
    return this.normalizeTurn(pool[idx], true);
  }

  async open(npcInfo) {
    this.conversationId += 1;
    const convId = this.conversationId;
    this.isBusy = false;
    this.currentNpc = npcInfo;
    this.currentTurn = null;
    this.sessionHistory = [];
    this.lookedUpThisTurn = new Set();
    this.textRevealed = false;
    this.audio.playSfx('blip');

    document.getElementById('dlg-speaker').textContent = npcInfo.name;
    document.getElementById('dlg-role').textContent = npcInfo.role;
    this.updateTierBadge();
    this.setVoiceBadge('loading');

    document.getElementById('dialogue-box').classList.remove('hidden');
    document.getElementById('touch-controls').classList.add('hidden');

    // 1. Instant path: room-preloaded opening already sitting in memory!
    const cached = this.preloadedOpenings.get(npcInfo.id);
    if (cached && cached.regionId === this.saveState.region) {
      this.preloadedOpenings.delete(npcInfo.id);
      this.presentTurn(cached.turn);
      return;
    }

    // 2. Walk-over prefetch already in flight!
    const inflight = this.inFlightOpenings.get(npcInfo.id);
    if (inflight) {
      this.isBusy = true;
      this.showThinkingState();
      try {
        const turn = await inflight;
        if (convId !== this.conversationId || !this.currentNpc) return;
        this.isBusy = false;
        this.preloadedOpenings.delete(npcInfo.id);
        if (turn) {
          this.presentTurn(turn);
          return;
        }
      } catch (_) {
        if (convId !== this.conversationId) return;
        this.isBusy = false;
      }
    }

    // 3. Otherwise request live turn now
    await this.requestTurn({ playerMessage: null });
  }

  close() {
    this.conversationId += 1;
    this.isBusy = false;
    this.audio.stopVoice();
    this.hideVocabPopover();
    this.currentNpc = null;
    this.currentTurn = null;
    document.getElementById('dialogue-box').classList.add('hidden');
    document.getElementById('touch-controls').classList.remove('hidden');
  }

  updateTierBadge() {
    const info = getTierInfo(this.saveState.linguistics.xp, this.saveState.linguistics.pace);
    document.getElementById('dlg-tier-badge').textContent = `Palier ${info.tier} · ${info.xp} XP`;
  }

  setVoiceBadge(engine) {
    const el = document.getElementById('dlg-voice-badge');
    if (engine === 'loading') el.textContent = '⏳ Voix…';
    else if (engine === 'gemini-tts') el.textContent = '✨ Gemini TTS';
    else if (engine === 'browser-fr-FR') el.textContent = '📱 fr-FR';
    else if (engine === 'rescue') el.textContent = '⚡ Secours';
    else el.textContent = '🔊';
  }

  async replay(rate = 1.0) {
    if (!this.currentTurn?.npcLine || !this.currentNpc) return;
    await this.audio.speak(this.currentTurn.npcLine, {
      voiceName: this.currentNpc.voice || 'Aoede',
      rate,
      onEngine: (e) => this.setVoiceBadge(e),
    });
  }

  toggleReveal() {
    if (!this.currentTurn) return;
    if (this.textRevealed) {
      this.textRevealed = false;
      const el = document.getElementById('dlg-text');
      el.classList.add('dlg-hidden-text');
      el.textContent = "🎧 Écoutez d'abord… (touchez ici ou 👁️ pour révéler le français)";
    } else {
      this.revealText();
    }
  }

  revealText() {
    if (!this.currentTurn) return;
    this.textRevealed = true;
    const el = document.getElementById('dlg-text');
    el.classList.remove('dlg-hidden-text');
    renderTappableFrench(
      el,
      this.currentTurn.npcLine,
      this.currentTurn.glossary,
      this.saveState.linguistics.flaggedVocab,
      (token, sentence) => this.handleWordTap(token, sentence)
    );
  }

  showThinkingState() {
    const textEl = document.getElementById('dlg-text');
    const actionsEl = document.getElementById('dlg-actions');
    document.getElementById('dlg-feedback').classList.add('hidden');
    textEl.classList.add('dlg-hidden-text');
    textEl.textContent = `⏳ ${this.currentNpc?.name || 'PNJ'} réfléchit…`;
    actionsEl.innerHTML = '';
  }

  async fetchSingleTurn({ npcInfo, playerMessage, history }) {
    const tierInfo = getTierInfo(this.saveState.linguistics.xp, this.saveState.linguistics.pace);
    const flagged = getActiveFlaggedWords(this.saveState, 4);
    const activeQuests = (this.saveState.quests || []).filter((q) => !q.completed);

    // Slimmer JSON prompt = ~2x faster response! Words resolve on-demand via local dict + defineWordWithGemini.
    const systemInstruction = [
      "Tu incarnes un PNJ du RPG 16-bit « L'Auberge du Griffon : Le Serment Silencieux ».",
      "Parle en français naturel et vivant (niveau enfant francophone 7-8 ans, passé/futur en contexte). 2 phrases max.",
      "RÈGLE CRITIQUE : Les 3 choix (choices) et tileChallenge doivent répondre DIRECTEMENT à ce que le PNJ vient de dire dans npcLine. Mets isFarewell:true sur le 3e choix pour permettre de conclure poliment. Si la discussion touche naturellement à sa fin (ou après 3 échanges), mets isClosing:true avec une courte phrase d'au revoir.",
      "Si targetVocab est non vide, glisse naturellement 1 mot dans npcLine ou choices.",
      "Si le joueur a une quête active pour ce PNJ, reconnais-la et mets questProgress.completedStep à true.",
      "Réponds UNIQUEMENT en JSON valide et concis.",
    ].join(' ');

    const promptObj = {
      npc: { id: npcInfo.id, name: npcInfo.name, role: npcInfo.role, persona: NPC_PERSONAS[npcInfo.id] || npcInfo.role },
      region: this.saveState.region,
      chapter: this.saveState.chapter,
      tier: tierInfo.effectiveTier,
      targetVocab: flagged.map((w) => w.lemma),
      activeQuests: activeQuests.map((q) => ({ id: q.id, title: q.title, nextStep: q.steps.find((s) => !s.done) || null })),
      recent: history.slice(-4),
      playerJustSaid: playerMessage || "(Le joueur approche.)",
      schema: {
        npcLine: "2 phrases naturelles en français.",
        feedbackOnPlayerFrench: "Courte reformulation douce si faute, sinon ''",
        choices: [{ french: "Réponse 1", isFarewell: false }, { french: "Réponse 2", isFarewell: false }, { french: "Réponse naturelle pour conclure et partir", isFarewell: true }],
        isClosing: false,
        tileChallenge: { template: "Phrase contextuelle avec 2 blancs ___ et ___.", answers: ["m1", "m2"], distractors: ["d1", "d2"] },
        freePromptHint: "Courte consigne en français",
        questProgress: { questId: "", completedStep: false },
      },
    };

    const { data } = await generateStructuredJson({
      systemInstruction,
      prompt: JSON.stringify(promptObj),
      temperature: 0.78,
      timeoutMs: 9500,
    });

    if (!data?.npcLine || !Array.isArray(data.choices) || data.choices.length < 2) {
      throw new Error('Réponse incomplète.');
    }
    return this.normalizeTurn(data, false);
  }

  async requestTurn({ playerMessage }) {
    if (!this.currentNpc) return;
    const convId = this.conversationId;
    const npcSnapshot = this.currentNpc;
    this.isBusy = true;
    this.lookedUpThisTurn = new Set();
    this.showThinkingState();

    try {
      if (!getApiKey()) {
        this.isBusy = false;
        this.presentTurn(this.getRescueTurn(npcSnapshot));
        return;
      }

      const turn = await this.fetchSingleTurn({
        npcInfo: npcSnapshot,
        playerMessage,
        history: this.sessionHistory,
      });
      if (convId !== this.conversationId || !this.currentNpc) return;
      this.isBusy = false;
      this.presentTurn(turn);
    } catch (err) {
      if (convId !== this.conversationId || !this.currentNpc) return;
      this.isBusy = false;
      this.showToast(err.isBusy ? '⚡ Gemini occupé — mode secours fluide activé' : '⚡ Connexion lente — mode secours activé');
      this.presentTurn(this.getRescueTurn(npcSnapshot));
    } finally {
      if (convId === this.conversationId) {
        this.isBusy = false;
      }
    }
  }

  presentTurn(turn) {
    this.isBusy = false;
    this.currentTurn = turn;
    this.applyQuestProgress(turn.questProgress);

    this.sessionHistory.push({ speaker: this.currentNpc.name, text: turn.npcLine });
    this.appendToLog({
      speaker: this.currentNpc.name,
      isPlayer: false,
      voice: this.currentNpc.voice || 'Aoede',
      text: turn.npcLine,
      glossary: turn.glossary,
    });

    const textEl = document.getElementById('dlg-text');
    const feedbackEl = document.getElementById('dlg-feedback');

    this.textRevealed = false;
    textEl.classList.add('dlg-hidden-text');
    textEl.textContent = "🎧 Écoutez d'abord… (touchez ici ou 👁️ pour révéler le français)";

    if (turn.feedback) {
      feedbackEl.textContent = `💡 ${turn.feedback}`;
      feedbackEl.classList.remove('hidden');
    } else if (turn.isRescue) {
      feedbackEl.textContent = '⚡ Mode secours local (Gemini reprendra automatiquement au prochain tour)';
      feedbackEl.classList.remove('hidden');
    } else {
      feedbackEl.classList.add('hidden');
    }

    const mode = pickAdaptiveMode(this.saveState.linguistics.xp, this.saveState.linguistics.pace);
    this.renderResponseArea(mode);

    this.audio.speak(turn.npcLine, {
      voiceName: this.currentNpc.voice || 'Aoede',
      rate: 1.0,
      onEngine: (e) => this.setVoiceBadge(turn.isRescue && e !== 'gemini-tts' ? 'rescue' : e),
    });
  }

  renderResponseArea(mode) {
    const actionsEl = document.getElementById('dlg-actions');
    actionsEl.innerHTML = '';

    // Natural closing line: single Continue button (no infinite loop!) + tap-map-to-exit enabled
    if (this.currentTurn.isClosing) {
      const doneBtn = document.createElement('button');
      doneBtn.className = 'snes-btn snes-btn-primary';
      doneBtn.textContent = "▶ Continuer l'aventure";
      doneBtn.addEventListener('click', () => this.close());
      actionsEl.appendChild(doneBtn);
      this.appendUtilityButtons(actionsEl, true);
      return;
    }

    const tc = this.currentTurn.tileChallenge;
    const validTiles =
      tc &&
      typeof tc.template === 'string' &&
      tc.template.includes('___') &&
      Array.isArray(tc.answers) &&
      tc.answers.length >= 1;

    const chosenMode = mode === 'tiles' && !validTiles ? 'mcq' : mode;

    const modeBadge = document.createElement('div');
    modeBadge.className = 'mode-indicator';
    if (chosenMode === 'mcq') modeBadge.textContent = '💬 Choisissez votre réponse :';
    else if (chosenMode === 'tiles') modeBadge.textContent = '🧩 Complétez la phrase (tuiles de mots) :';
    else modeBadge.textContent = `✍️ ${this.currentTurn.freePromptHint}`;
    actionsEl.appendChild(modeBadge);

    if (chosenMode === 'mcq') this.renderMcqChoices(actionsEl);
    else if (chosenMode === 'tiles') this.renderTileChallenge(actionsEl, tc);
    else this.renderFreeTyping(actionsEl);

    this.appendUtilityButtons(actionsEl);
  }

  renderMcqChoices(container) {
    const list = document.createElement('div');
    list.className = 'choice-stack';
    for (const ch of this.currentTurn.choices) {
      const farewell = isFarewellChoice(ch);
      const btn = document.createElement('button');
      btn.className = 'snes-btn choice-btn';
      btn.textContent = farewell ? `👋 ${ch.french}` : ch.french;
      btn.addEventListener('click', () => this.submitPlayerReply(ch.french, 12, { endsConversation: farewell }));
      list.appendChild(btn);
    }
    container.appendChild(list);
  }

  renderTileChallenge(container, tc) {
    const wrap = document.createElement('div');
    wrap.className = 'tiles-wrap';

    const parts = tc.template.split('___');
    const blankCount = Math.min(parts.length - 1, tc.answers.length);
    const filled = new Array(blankCount).fill(null);

    const sentenceBox = document.createElement('div');
    sentenceBox.className = 'tile-sentence';

    const renderSentence = () => {
      sentenceBox.innerHTML = '';
      for (let i = 0; i < parts.length; i++) {
        sentenceBox.appendChild(document.createTextNode(parts[i]));
        if (i < blankCount) {
          const slot = document.createElement('button');
          slot.type = 'button';
          slot.className = filled[i] ? 'tile-slot filled' : 'tile-slot';
          slot.textContent = filled[i] || '_____';
          slot.addEventListener('click', () => {
            if (filled[i]) {
              filled[i] = null;
              renderSentence();
              renderBank();
            }
          });
          sentenceBox.appendChild(slot);
        }
      }
    };

    const allWords = [...tc.answers.slice(0, blankCount), ...(tc.distractors || []).slice(0, 3)];
    for (let i = allWords.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allWords[i], allWords[j]] = [allWords[j], allWords[i]];
    }

    const bankBox = document.createElement('div');
    bankBox.className = 'tile-bank';

    const renderBank = () => {
      bankBox.innerHTML = '';
      const usedCounts = {};
      filled.forEach((w) => { if (w) usedCounts[w] = (usedCounts[w] || 0) + 1; });
      const seen = {};

      for (const word of allWords) {
        seen[word] = (seen[word] || 0) + 1;
        const isUsed = (usedCounts[word] || 0) >= seen[word];
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'tile-chip';
        chip.textContent = word;
        chip.disabled = isUsed;
        chip.addEventListener('click', () => {
          const emptyIdx = filled.indexOf(null);
          if (emptyIdx === -1) return;
          filled[emptyIdx] = word;
          this.audio.playSfx('blip');
          renderSentence();
          renderBank();
        });
        bankBox.appendChild(chip);
      }
    };

    renderSentence();
    renderBank();

    const controls = document.createElement('div');
    controls.className = 'btn-row';

    const submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.className = 'snes-btn snes-btn-primary';
    submitBtn.textContent = '✅ Valider';
    submitBtn.addEventListener('click', () => {
      if (filled.some((x) => !x)) return this.showToast('Complétez tous les espaces vides !');
      let allCorrect = true;
      for (let i = 0; i < blankCount; i++) {
        if (!forgivingEquals(filled[i], tc.answers[i])) {
          allCorrect = false;
          flagWord(this.saveState, { surface: tc.answers[i], lemma: tc.answers[i], translation: '' });
        }
      }
      if (!allCorrect) {
        this.audio.playSfx('miss');
        this.persist();
        return this.showToast('Presque ! Essayez encore ou passez en choix multiple.');
      }
      let finalSentence = '';
      for (let i = 0; i < parts.length; i++) {
        finalSentence += parts[i] + (i < blankCount ? filled[i] : '');
      }
      this.audio.playSfx('chime');
      this.submitPlayerReply(finalSentence.trim(), 20);
    });

    const fallbackBtn = document.createElement('button');
    fallbackBtn.type = 'button';
    fallbackBtn.className = 'snes-btn';
    fallbackBtn.textContent = '💡 Choix multiple';
    fallbackBtn.addEventListener('click', () => {
      tc.answers.slice(0, blankCount).forEach((ans) => {
        flagWord(this.saveState, { surface: ans, lemma: ans, translation: '' });
      });
      this.persist();
      this.renderResponseArea('mcq');
    });

    controls.appendChild(submitBtn);
    controls.appendChild(fallbackBtn);
    wrap.appendChild(sentenceBox);
    wrap.appendChild(bankBox);
    wrap.appendChild(controls);
    container.appendChild(wrap);
  }

  renderFreeTyping(container) {
    const wrap = document.createElement('div');
    wrap.className = 'free-wrap';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'free-input';
    input.placeholder = 'Écrivez votre réponse en français…';
    input.autocomplete = 'off';

    const accentRow = document.createElement('div');
    accentRow.className = 'accent-bar';
    for (const ch of ['é', 'è', 'ê', 'à', 'ç', 'ù', 'œ', "'"]) {
      const ab = document.createElement('button');
      ab.type = 'button';
      ab.className = 'accent-chip';
      ab.textContent = ch;
      ab.addEventListener('click', () => {
        const pos = input.selectionStart ?? input.value.length;
        input.value = input.value.slice(0, pos) + ch + input.value.slice(pos);
        input.focus();
        input.setSelectionRange(pos + 1, pos + 1);
      });
      accentRow.appendChild(ab);
    }

    const controls = document.createElement('div');
    controls.className = 'btn-row';

    const sendBtn = document.createElement('button');
    sendBtn.type = 'button';
    sendBtn.className = 'snes-btn snes-btn-primary';
    sendBtn.textContent = '📨 Envoyer';
    const doSend = () => {
      const val = input.value.trim();
      if (val.length < 2) return this.showToast('Écrivez au moins un mot en français !');
      this.audio.playSfx('chime');
      this.submitPlayerReply(val, 28);
    };
    sendBtn.addEventListener('click', doSend);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSend(); });

    const fallbackBtn = document.createElement('button');
    fallbackBtn.type = 'button';
    fallbackBtn.className = 'snes-btn';
    fallbackBtn.textContent = '💡 Choix multiple';
    fallbackBtn.addEventListener('click', () => this.renderResponseArea('mcq'));

    controls.appendChild(sendBtn);
    controls.appendChild(fallbackBtn);
    wrap.appendChild(input);
    wrap.appendChild(accentRow);
    wrap.appendChild(controls);
    container.appendChild(wrap);
  }

  appendUtilityButtons(container, hideBye = false) {
    const row = document.createElement('div');
    row.className = 'dlg-util-row';

    if (this.currentNpc?.canRest) {
      const restBtn = document.createElement('button');
      restBtn.className = 'snes-btn snes-btn-primary';
      restBtn.textContent = "🛏️ Se reposer à l'auberge";
      restBtn.addEventListener('click', () => {
        this.close();
        this.onInnRest?.();
      });
      row.appendChild(restBtn);
    }

    if (
      this.saveState.chapter === 4 &&
      !this.saveState.story?.oathAwakened &&
      (this.currentNpc?.id === 'sybille' || this.currentNpc?.id === 'gaspard')
    ) {
      const oathBtn = document.createElement('button');
      oathBtn.className = 'snes-btn snes-btn-gold';
      oathBtn.textContent = '✨ Éveiller le Serment du Griffon (Chapitre 5)';
      oathBtn.addEventListener('click', () => {
        this.close();
        this.onAwakenOath?.();
      });
      row.appendChild(oathBtn);
    }

    if (this.currentNpc?.isBossNpc) {
      const bossBtn = document.createElement('button');
      bossBtn.className = 'snes-btn snes-btn-danger';
      bossBtn.textContent = this.saveState.story?.completed
        ? '⚔️ Revanche : Seigneur Malakor'
        : '⚔️ Affronter Seigneur Malakor !';
      bossBtn.addEventListener('click', () => {
        this.close();
        this.onChallengeMalakor?.();
      });
      row.appendChild(bossBtn);
    }

    if (this.currentNpc?.shopType) {
      const shopBtn = document.createElement('button');
      shopBtn.className = 'snes-btn snes-btn-primary';
      shopBtn.textContent =
        this.currentNpc.shopType === 'potions'
          ? "🧪 Boutique d'Hélène"
          : '⚒️ Forge de Mireille';
      shopBtn.addEventListener('click', () => {
        const st = this.currentNpc.shopType;
        this.close();
        this.onOpenShop?.(st);
      });
      row.appendChild(shopBtn);
    }

    if (!hideBye) {
      const byeBtn = document.createElement('button');
      byeBtn.className = 'snes-btn';
      byeBtn.textContent = '👋 À bientôt';
      byeBtn.addEventListener('click', () => this.close());
      row.appendChild(byeBtn);
    }

    if (row.children.length) container.appendChild(row);
  }

  async submitPlayerReply(playerText, xpGain = 12, { endsConversation = false } = {}) {
    if (this.isBusy || !this.currentNpc) return;

    const npcName = this.currentNpc.name;
    this.sessionHistory.push({ speaker: 'Joueur', text: playerText });
    this.appendToLog({
      speaker: 'Vous',
      isPlayer: true,
      voice: 'Aoede',
      text: playerText,
      glossary: this.currentTurn?.glossary || [],
    });

    const mastered = recordCleanEncounters(
      this.saveState,
      [this.currentTurn?.npcLine || '', playerText],
      this.lookedUpThisTurn
    );
    for (const m of mastered) {
      this.showToast(`🌟 Mot maîtrisé : « ${m.lemma} » !`);
    }

    const paceMul = this.saveState.linguistics.pace === 'rapide' ? 1.35 : this.saveState.linguistics.pace === 'lent' ? 0.75 : 1.0;
    const bonus = this.textRevealed ? 1.0 : 1.25;
    const delta = Math.round(xpGain * paceMul * bonus);
    this.saveState.linguistics.xp = Math.min(1000, (this.saveState.linguistics.xp || 0) + delta);
    this.persist();
    this.updateTierBadge();
    this.onXpChanged?.(delta);

    // Farewell choice or typed goodbye -> auto-close dialogue cleanly so player can move immediately!
    if (endsConversation || isFarewellChoice({ french: playerText })) {
      this.audio.playSfx('blip');
      this.close();
      this.showToast(`👋 ${npcName} : « À bientôt, bonne route ! »`);
      return;
    }

    await this.requestTurn({ playerMessage: playerText });
  }

  applyQuestProgress(qp) {
    if (!qp || !qp.completedStep || !this.currentNpc) return;
    const quests = this.saveState.quests || [];
    const targetQuest = quests.find(
      (q) => !q.completed && (q.id === qp.questId || q.steps.some((s) => !s.done && s.npcId === this.currentNpc.id))
    );
    if (!targetQuest) return;

    const nextStep = targetQuest.steps.find((s) => !s.done && s.npcId === this.currentNpc.id);
    if (!nextStep) return;

    nextStep.done = true;
    if (targetQuest.steps.every((s) => s.done)) {
      targetQuest.completed = true;
      this.saveState.player.gold += targetQuest.rewardGold || 25;
      this.saveState.linguistics.xp = Math.min(1000, (this.saveState.linguistics.xp || 0) + (targetQuest.rewardXp || 35));
      this.audio.playSfx('chime');
      this.showToast(`🏆 Quête terminée : ${targetQuest.title} (+${targetQuest.rewardGold} or) !`);
    } else {
      this.audio.playSfx('chime');
      this.showToast(`📜 Étape accomplie (${targetQuest.title}) !`);
    }
    this.persist();
    this.onQuestUpdated?.();
  }

  async handleWordTap(token, sentenceContext) {
    const backdrop = document.getElementById('vocab-popover-backdrop');
    const termEl = document.getElementById('vocab-term');
    const lemmaEl = document.getElementById('vocab-lemma');
    const defEl = document.getElementById('vocab-def');
    const noteEl = document.getElementById('vocab-note');
    const flagEl = document.getElementById('vocab-flag-status');

    termEl.textContent = token.raw;
    lemmaEl.textContent = '⏳ Recherche exacte…';
    defEl.textContent = '';
    noteEl.textContent = '';
    flagEl.textContent = '';
    backdrop.classList.remove('hidden');

    try {
      const entry = await resolveTokenDefinition(token, sentenceContext);
      termEl.textContent = entry.surface || token.raw;
      lemmaEl.textContent = `${entry.lemma}${entry.partOfSpeech ? ` · ${entry.partOfSpeech}` : ''}${entry.isIdiom ? ' · ✨ Expression' : ''}`;
      defEl.textContent = entry.translation;
      noteEl.textContent = entry.note || '';

      const rec = flagWord(this.saveState, entry);
      if (rec) {
        this.lookedUpThisTurn.add(rec.lemma);
        this.lookedUpThisTurn.add((token.raw || '').toLowerCase());
        this.persist();
        flagEl.textContent = `📌 Mot suivi (${rec.mastery}/3) — reviendra dans les dialogues & combats`;
      }

      if (this.textRevealed && this.currentTurn) this.revealText();
    } catch (err) {
      lemmaEl.textContent = '⚠️ Définition indisponible';
      defEl.textContent = err.message;
    }
  }

  hideVocabPopover() {
    document.getElementById('vocab-popover-backdrop').classList.add('hidden');
  }

  appendToLog(entry) {
    if (!Array.isArray(this.saveState.dialogueLog)) this.saveState.dialogueLog = [];
    this.saveState.dialogueLog.push({
      id: Date.now() + Math.random(),
      ts: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      speaker: entry.speaker,
      isPlayer: Boolean(entry.isPlayer),
      voice: entry.voice || 'Aoede',
      text: entry.text,
      glossary: (entry.glossary || []).slice(0, 12),
    });
    if (this.saveState.dialogueLog.length > 150) {
      this.saveState.dialogueLog = this.saveState.dialogueLog.slice(-150);
    }
    this.persist();
  }

  openLogModal() {
    this.switchLogTab('history');
    document.getElementById('log-modal').classList.remove('hidden');
  }

  switchLogTab(tab) {
    const hBtn = document.getElementById('tab-log-history');
    const vBtn = document.getElementById('tab-log-vocab');
    const body = document.getElementById('log-body');

    hBtn.classList.toggle('snes-btn-primary', tab === 'history');
    vBtn.classList.toggle('snes-btn-primary', tab === 'vocab');
    body.innerHTML = '';

    if (tab === 'history') {
      const log = this.saveState.dialogueLog || [];
      if (!log.length) {
        body.innerHTML = '<p class="item-desc">Aucune conversation enregistrée. Parlez à un personnage !</p>';
        return;
      }
      const hint = document.createElement('p');
      hint.className = 'tiny-hint';
      hint.style.margin = '0 0 8px';
      hint.textContent = "Touchez n'importe quel mot (PNJ ou vos réponses) pour le définir et le pratiquer.";
      body.appendChild(hint);

      for (const item of log.slice(-60)) {
        const card = document.createElement('div');
        card.className = item.isPlayer ? 'log-entry log-player' : 'log-entry log-npc';
        const head = document.createElement('div');
        head.className = 'log-entry-head';
        head.innerHTML = `<strong>${item.speaker}</strong><span class="log-ts">${item.ts || ''}</span>`;

        if (!item.isPlayer) {
          const playBtn = document.createElement('button');
          playBtn.className = 'btn-mini log-play-btn';
          playBtn.textContent = '🔊';
          playBtn.addEventListener('click', () => {
            this.audio.speak(item.text, { voiceName: item.voice || 'Aoede', rate: 1.0 });
          });
          head.appendChild(playBtn);
        }

        const line = document.createElement('div');
        line.className = 'log-entry-text';
        renderTappableFrench(
          line,
          item.text,
          item.glossary || [],
          this.saveState.linguistics.flaggedVocab,
          (token, sentence) => this.handleWordTap(token, sentence)
        );
        card.appendChild(head);
        card.appendChild(line);
        body.appendChild(card);
      }
      body.scrollTop = body.scrollHeight;
    } else {
      const words = Object.values(this.saveState.linguistics.flaggedVocab || {});
      words.sort((a, b) => (a.mastery - b.mastery) || ((b.lastSeen || 0) - (a.lastSeen || 0)));
      if (!words.length) {
        body.innerHTML = "<p class='item-desc'>Aucun mot suivi. Touchez un mot inconnu dans un dialogue pour l'ajouter ici.</p>";
        return;
      }
      for (const w of words) {
        const row = document.createElement('div');
        row.className = 'item-row';
        const badge = w.mastery >= 3 ? '🌟 Maîtrisé' : `📌 En pratique (${w.mastery}/3)`;
        row.innerHTML = `<div><strong>${w.lemma}</strong>${w.isIdiom ? ' <span class="idiom-pill">Expression</span>' : ''}<div class="item-desc">${w.translation || '—'} · ${badge}</div></div>`;
        const speakBtn = document.createElement('button');
        speakBtn.className = 'btn-mini';
        speakBtn.textContent = '🔊';
        speakBtn.addEventListener('click', () => this.audio.speak(w.lemma, { voiceName: 'Aoede', rate: 0.92, isFrenchTerm: true }));
        row.appendChild(speakBtn);
        body.appendChild(row);
      }
    }
  }
}
