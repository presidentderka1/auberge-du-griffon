// Phase 2: Context-Aware Gemini Dialogue Controller, 10-Tier Adaptive Responses & Running Dialogue Log
import { generateStructuredJson, getApiKey } from './api.js';
import {
  renderTappableFrench,
  resolveTokenDefinition,
  flagWord,
  getActiveFlaggedWords,
  recordCleanEncounters,
} from './vocab.js';

// 10-Tier Adaptive Probability Weights (Multiple Choice NEVER drops to 0%)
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
  const dist = levenshtein(a, b);
  return dist <= (b.length >= 6 ? 2 : 1);
}

// Character-specific persona sheets so every NPC feels alive & distinct
const NPC_PERSONAS = {
  gaspard: "Aubergiste chaleureux et paternel de L'Auberge du Griffon. Connaît toutes les rumeurs du village et propose toujours le repos près du feu.",
  leo: "Barde enthousiaste et malicieux qui compose une ballade sur Le Serment Silencieux et collectionne les histoires étranges.",
  pipo: "Chat roux parlant de la taverne, espiègle, fier et observateur. Glisse parfois un « Miaou » et remarque les détails que les humains ratent.",
  mireille: "Forgeronne énergique, franche et fiable. Parle de son enclume, d'acier, d'équipement et des créatures qui rôdent à l'est.",
  helene: "Herboriste douce et curieuse. Cueille des plantes dans la Forêt d'Émeraude, prépare des potions et s'inquiète de l'effet de la brume sur la flore.",
  sybille: "Érudite attentive du village qui étudie les vieux blasons, les pierres anciennes et les archives oubliées sur Seigneur Malakor.",
  margot: "Capitaine éclaireuse vigilante postée dans la Forêt d'Émeraude. Rapporte l'avancée de la brume, des slimes et des traces vers le Port de Brume-Lac.",
};

export class DialogueController {
  constructor({ saveState, persist, audio, showToast, showErrorBanner, onInnRest, onQuestUpdated, onXpChanged }) {
    this.saveState = saveState;
    this.persist = persist;
    this.audio = audio;
    this.showToast = showToast;
    this.showErrorBanner = showErrorBanner;
    this.onInnRest = onInnRest;
    this.onQuestUpdated = onQuestUpdated;
    this.onXpChanged = onXpChanged;

    this.currentNpc = null;
    this.currentTurn = null;
    this.textRevealed = false;
    this.lookedUpThisTurn = new Set();
    this.sessionHistory = []; // per-conversation recent turns
    this.isBusy = false;

    this.bindUi();
  }

  bindUi() {
    document.getElementById('btn-dlg-close').addEventListener('click', () => this.close());
    document.getElementById('btn-dlg-replay').addEventListener('click', () => this.replay(1.0));
    document.getElementById('btn-dlg-slow').addEventListener('click', () => this.replay(0.8));
    document.getElementById('btn-dlg-reveal').addEventListener('click', () => this.toggleReveal());
    document.getElementById('btn-dlg-log').addEventListener('click', () => this.openLogModal());

    // Tapping the hidden French box reveals the text directly!
    document.getElementById('dlg-text').addEventListener('click', () => {
      if (!this.textRevealed && this.currentTurn) {
        this.revealText();
      }
    });

    // Word lookup popover controls
    document.getElementById('btn-close-vocab').addEventListener('click', () => this.hideVocabPopover());
    document.getElementById('vocab-popover-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'vocab-popover-backdrop') this.hideVocabPopover();
    });
    document.getElementById('btn-vocab-speak').addEventListener('click', () => {
      const term = document.getElementById('vocab-term').textContent;
      if (term) this.audio.speak(term, { voiceName: 'Aoede', rate: 0.92 });
    });

    // Running Dialogue Log modal controls
    document.getElementById('btn-close-log').addEventListener('click', () => {
      document.getElementById('log-modal').classList.add('hidden');
    });
    document.getElementById('tab-log-history').addEventListener('click', () => this.switchLogTab('history'));
    document.getElementById('tab-log-vocab').addEventListener('click', () => this.switchLogTab('vocab'));
  }

  isOpen() {
    return !document.getElementById('dialogue-box').classList.contains('hidden');
  }

  async open(npcInfo) {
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

    await this.requestTurn({ playerMessage: null });
  }

  close() {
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

  async requestTurn({ playerMessage }) {
    if (!this.currentNpc) return;
    this.isBusy = true;
    this.lookedUpThisTurn = new Set();

    const textEl = document.getElementById('dlg-text');
    const actionsEl = document.getElementById('dlg-actions');
    const feedbackEl = document.getElementById('dlg-feedback');
    feedbackEl.classList.add('hidden');
    textEl.classList.add('dlg-hidden-text');
    textEl.textContent = `⏳ ${this.currentNpc.name} réfléchit…`;
    actionsEl.innerHTML = '';

    const apiKey = getApiKey();
    if (!apiKey) {
      this.isBusy = false;
      this.showErrorBanner('Clé API Gemini manquante : ouvrez ⚙️ Réglages pour activer les dialogues vivants.');
      this.renderNoKeyFallback();
      return;
    }

    try {
      const tierInfo = getTierInfo(this.saveState.linguistics.xp, this.saveState.linguistics.pace);
      const flagged = getActiveFlaggedWords(this.saveState, 4);
      const activeQuests = (this.saveState.quests || []).filter((q) => !q.completed);

      const systemInstruction = [
        "Tu incarnes un personnage du RPG fantasy 16-bit « L'Auberge du Griffon : Le Serment Silencieux ».",
        "Parle en français naturel, vivant et idiomatique (niveau enfant francophone de 7-8 ans : récits du quotidien, passé composé, imparfait, futur proche/simple en contexte).",
        "RÈGLE CRITIQUE : Les 3 réponses proposées (choices) et le défi texte à trous (tileChallenge) DOIVENT être directement liés à ce que le PNJ vient tout juste de dire dans npcLine. Jamais de réponses génériques passe-partout.",
        "Si targetVocab contient des mots, intègre naturellement 1 ou 2 de ces mots dans npcLine ou dans les choix proposés.",
        "Fournis un tableau glossary complet (8 à 16 entrées) couvrant tous les mots importants et expressions idiomatiques (ex: « jeter un œil », « avoir hâte ») présents dans npcLine ET dans choices, avec leur traduction anglaise exacte (jamais de définition vague).",
        "Si le joueur a un objectif de quête actif qui concerne ce PNJ, reconnais-le dans la conversation et mets questProgress.completedStep à true si le joueur vient de lui parler de cette quête.",
        "Réponds UNIQUEMENT en JSON valide.",
      ].join(' ');

      const promptObj = {
        npc: {
          id: this.currentNpc.id,
          name: this.currentNpc.name,
          role: this.currentNpc.role,
          persona: NPC_PERSONAS[this.currentNpc.id] || this.currentNpc.role,
        },
        region: this.saveState.region,
        chapter: this.saveState.chapter,
        linguisticTier: tierInfo.effectiveTier,
        targetVocabToPractice: flagged.map((w) => w.lemma),
        activeQuests: activeQuests.map((q) => ({
          id: q.id,
          title: q.title,
          nextStep: q.steps.find((s) => !s.done) || null,
        })),
        recentConversation: this.sessionHistory.slice(-6),
        playerJustSaid: playerMessage || "(Le joueur vient d'approcher pour te parler.)",
        requiredJsonSchema: {
          npcLine: "Réplique naturelle du PNJ en français (2-3 phrases max, vivante et directe).",
          feedbackOnPlayerFrench: "Si le joueur a écrit librement avec une petite faute, reformulation douce et très courte en français (sinon chaîne vide '').",
          glossary: [
            { surface: "mot ou expression exacte dans le texte", lemma: "forme de base", translation: "exact English meaning", partOfSpeech: "noun|verb|adj|adv|idiom|expr", isIdiom: false, note: "short nuance or empty" }
          ],
          choices: [
            { french: "Réponse contextuelle 1 en français naturel", tone: "curieux|amical|prudent" },
            { french: "Réponse contextuelle 2 en français naturel", tone: "direct|malin" },
            { french: "Réponse contextuelle 3 en français naturel", tone: "pratique|suite" }
          ],
          tileChallenge: {
            template: "Une réponse contextuelle naturelle avec 2 mots remplacés par ___ (ex: Je vais ___ vers la ___ tout de suite.)",
            answers: ["mot1", "mot2"],
            distractors: ["intrus1", "intrus2", "intrus3"]
          },
          freePromptHint: "Courte consigne en français liée à ce que le PNJ vient de dire (ex: Demande à Gaspard depuis quand la brume arrive.)",
          questProgress: { questId: "", completedStep: false }
        }
      };

      const { data } = await generateStructuredJson({
        systemInstruction,
        prompt: JSON.stringify(promptObj),
        temperature: 0.78,
      });

      if (!data?.npcLine || !Array.isArray(data.choices) || data.choices.length < 2) {
        throw new Error('Réponse de dialogue incomplète reçue de Gemini.');
      }

      this.currentTurn = {
        npcLine: String(data.npcLine).trim(),
        feedback: String(data.feedbackOnPlayerFrench || '').trim(),
        glossary: Array.isArray(data.glossary) ? data.glossary : [],
        choices: data.choices.slice(0, 3).map((c) => ({
          french: String(c.french || c).trim(),
          tone: c.tone || '',
        })),
        tileChallenge: data.tileChallenge || null,
        freePromptHint: String(data.freePromptHint || 'Répondez brièvement en français :').trim(),
        questProgress: data.questProgress || null,
      };

      // Handle dynamic Tavern Quest step completion!
      this.applyQuestProgress(this.currentTurn.questProgress);

      // Push NPC line to session history & persistent Running Dialogue Log
      this.sessionHistory.push({ speaker: this.currentNpc.name, text: this.currentTurn.npcLine });
      this.appendToLog({
        speaker: this.currentNpc.name,
        isPlayer: false,
        voice: this.currentNpc.voice || 'Aoede',
        text: this.currentTurn.npcLine,
        glossary: this.currentTurn.glossary,
      });

      // Audio-first presentation: speak immediately while text stays hidden until tapped
      this.textRevealed = false;
      textEl.classList.add('dlg-hidden-text');
      textEl.textContent = "🎧 Écoutez d'abord… (touchez ici ou 👁️ pour révéler le français)";

      if (this.currentTurn.feedback) {
        feedbackEl.textContent = `💡 ${this.currentTurn.feedback}`;
        feedbackEl.classList.remove('hidden');
      }

      const mode = pickAdaptiveMode(this.saveState.linguistics.xp, this.saveState.linguistics.pace);
      this.renderResponseArea(mode);
      this.isBusy = false;

      // Play distinct character voice (single-channel lock + BGM ducking)
      this.audio.speak(this.currentTurn.npcLine, {
        voiceName: this.currentNpc.voice || 'Aoede',
        rate: 1.0,
        onEngine: (e) => this.setVoiceBadge(e),
      });
    } catch (err) {
      this.isBusy = false;
      this.showErrorBanner(`Dialogue Gemini : ${err.message}`);
      textEl.classList.remove('dlg-hidden-text');
      textEl.textContent = `⚠️ Impossible de joindre Gemini pour ${this.currentNpc.name}.`;
      actionsEl.innerHTML = '';
      const retry = document.createElement('button');
      retry.className = 'snes-btn snes-btn-primary';
      retry.textContent = '🔄 Réessayer';
      retry.addEventListener('click', () => this.requestTurn({ playerMessage }));
      actionsEl.appendChild(retry);
      this.appendUtilityButtons(actionsEl);
    }
  }

  renderNoKeyFallback() {
    const npc = this.currentNpc;
    this.currentTurn = {
      npcLine: npc.greeting,
      glossary: [],
      choices: [],
      tileChallenge: null,
      freePromptHint: '',
    };
    this.revealText();
    const actionsEl = document.getElementById('dlg-actions');
    actionsEl.innerHTML = '';
    this.appendUtilityButtons(actionsEl);
    this.audio.speak(npc.greeting, {
      voiceName: npc.voice || 'Aoede',
      rate: 1.0,
      onEngine: (e) => this.setVoiceBadge(e),
    });
  }

  renderResponseArea(mode) {
    const actionsEl = document.getElementById('dlg-actions');
    actionsEl.innerHTML = '';

    // Check tileChallenge validity before entering tiles mode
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

    if (chosenMode === 'mcq') {
      this.renderMcqChoices(actionsEl);
    } else if (chosenMode === 'tiles') {
      this.renderTileChallenge(actionsEl, tc);
    } else {
      this.renderFreeTyping(actionsEl);
    }

    this.appendUtilityButtons(actionsEl);
  }

  renderMcqChoices(container) {
    const list = document.createElement('div');
    list.className = 'choice-stack';

    for (const ch of this.currentTurn.choices) {
      const btn = document.createElement('button');
      btn.className = 'snes-btn choice-btn';
      btn.textContent = ch.french;
      btn.addEventListener('click', () => this.submitPlayerReply(ch.french, 12));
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

    const slotButtons = [];
    const renderSentence = () => {
      sentenceBox.innerHTML = '';
      slotButtons.length = 0;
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
          slotButtons.push(slot);
          sentenceBox.appendChild(slot);
        }
      }
    };

    const allWords = [...tc.answers.slice(0, blankCount), ...(tc.distractors || []).slice(0, 3)];
    // Deterministic Fisher-Yates shuffle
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
      if (filled.some((x) => !x)) {
        this.showToast('Complétez tous les espaces vides !');
        return;
      }
      let allCorrect = true;
      for (let i = 0; i < blankCount; i++) {
        if (!forgivingEquals(filled[i], tc.answers[i])) {
          allCorrect = false;
          // Organically flag missed word!
          flagWord(this.saveState, { surface: tc.answers[i], lemma: tc.answers[i], translation: '' });
        }
      }
      if (!allCorrect) {
        this.audio.playSfx('miss');
        this.persist();
        this.showToast('Presque ! Essayez encore ou passez en choix multiple.');
        return;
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
      // Flag the target answers organically since the player needed a hint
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

    // Quick French accent bar for Android Chrome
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
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') doSend();
    });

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

  appendUtilityButtons(container) {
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

    const byeBtn = document.createElement('button');
    byeBtn.className = 'snes-btn';
    byeBtn.textContent = '👋 À bientôt';
    byeBtn.addEventListener('click', () => this.close());
    row.appendChild(byeBtn);

    container.appendChild(row);
  }

  async submitPlayerReply(playerText, xpGain = 12) {
    if (this.isBusy) return;

    // 1. Log player's own reply so every word in it is also tappable in Running Dialogue Log!
    this.sessionHistory.push({ speaker: 'Joueur', text: playerText });
    this.appendToLog({
      speaker: 'Vous',
      isPlayer: true,
      voice: 'Aoede',
      text: playerText,
      glossary: this.currentTurn?.glossary || [],
    });

    // 2. Credit organic spaced repetition for flagged words encountered cleanly this turn
    const mastered = recordCleanEncounters(
      this.saveState,
      [this.currentTurn?.npcLine || '', playerText],
      this.lookedUpThisTurn
    );
    for (const m of mastered) {
      this.showToast(`🌟 Mot maîtrisé : « ${m.lemma} » !`);
    }

    // 3. Award Linguistic XP (scaled gently by pace)
    const paceMul = this.saveState.linguistics.pace === 'rapide' ? 1.35 : this.saveState.linguistics.pace === 'lent' ? 0.75 : 1.0;
    const bonus = this.textRevealed ? 1.0 : 1.25; // extra reward for audio-first comprehension!
    const delta = Math.round(xpGain * paceMul * bonus);
    this.saveState.linguistics.xp = Math.min(1000, (this.saveState.linguistics.xp || 0) + delta);
    this.persist();
    this.updateTierBadge();
    this.onXpChanged?.(delta);

    // 4. Request NPC's contextual reaction!
    await this.requestTurn({ playerMessage: playerText });
  }

  applyQuestProgress(qp) {
    if (!qp || !qp.completedStep || !this.currentNpc) return;
    const quests = this.saveState.quests || [];
    const targetQuest = quests.find((q) => !q.completed && (q.id === qp.questId || q.steps.some((s) => !s.done && s.npcId === this.currentNpc.id)));
    if (!targetQuest) return;

    const nextStep = targetQuest.steps.find((s) => !s.done && s.npcId === this.currentNpc.id);
    if (!nextStep) return;

    nextStep.done = true;
    const allDone = targetQuest.steps.every((s) => s.done);
    if (allDone) {
      targetQuest.completed = true;
      this.saveState.player.gold += targetQuest.rewardGold || 25;
      this.saveState.linguistics.xp = Math.min(1000, (this.saveState.linguistics.xp || 0) + (targetQuest.rewardXp || 35));
      this.audio.playSfx('chime');
      this.showToast(`🏆 Quête terminée : ${targetQuest.title} (+${targetQuest.rewardGold} or) !`);
    } else {
      this.audio.playSfx('chime');
      this.showToast(`📜 Étape de quête accomplie (${targetQuest.title}) !`);
    }
    this.persist();
    this.onQuestUpdated?.();
  }

  // ============================================================
  // Tap-Any-Word Lookup Popover (Works in Dialogue AND Log!)
  // ============================================================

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

      // Organically flag this word/idiom for future NPC dialogue practice
      const rec = flagWord(this.saveState, entry);
      if (rec) {
        this.lookedUpThisTurn.add(rec.lemma);
        this.lookedUpThisTurn.add((token.raw || '').toLowerCase());
        this.persist();
        flagEl.textContent = `📌 Mot suivi (${rec.mastery}/3) — reviendra naturellement dans les prochains dialogues`;
      }

      // Refresh underlined tokens if dialogue is currently revealed
      if (this.textRevealed && this.currentTurn) {
        this.revealText();
      }
    } catch (err) {
      lemmaEl.textContent = '⚠️ Définition indisponible';
      defEl.textContent = err.message;
    }
  }

  hideVocabPopover() {
    document.getElementById('vocab-popover-backdrop').classList.add('hidden');
  }

  // ============================================================
  // Running Dialogue Log + Passive Flagged Vocabulary View
  // ============================================================

  appendToLog(entry) {
    if (!Array.isArray(this.saveState.dialogueLog)) {
      this.saveState.dialogueLog = [];
    }
    this.saveState.dialogueLog.push({
      id: Date.now() + Math.random(),
      ts: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      speaker: entry.speaker,
      isPlayer: Boolean(entry.isPlayer),
      voice: entry.voice || 'Aoede',
      text: entry.text,
      glossary: (entry.glossary || []).slice(0, 18),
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
        body.innerHTML = '<p class="item-desc">Aucune conversation enregistrée pour le moment. Parlez à un personnage !</p>';
        return;
      }
      const hint = document.createElement('p');
      hint.className = 'tiny-hint';
      hint.style.margin = '0 0 8px';
      hint.textContent = 'Touchez n\'importe quel mot (PNJ ou vos propres réponses) pour voir sa définition et le pratiquer plus tard.';
      body.appendChild(hint);

      // Newest at bottom (classic RPG scroll)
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
          playBtn.title = 'Réécouter';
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
        body.innerHTML = '<p class="item-desc">Aucun mot suivi pour le moment. Touchez un mot inconnu dans un dialogue pour l\'ajouter automatiquement ici.</p>';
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
        speakBtn.addEventListener('click', () => this.audio.speak(w.lemma, { voiceName: 'Aoede', rate: 0.92 }));
        row.appendChild(speakBtn);
        body.appendChild(row);
      }
    }
  }
}
