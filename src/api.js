// Gemini Text + TTS Client with Fallback Chain, Per-Model 429/503 Cooldowns, Batch Room Preload & Diagnostics

const STORAGE_API_KEY = 'auberge_griffon_api_key';
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export const TEXT_MODEL_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-helium',
  'gemini-4-neon',
];

export const TTS_MODELS = {
  fast: 'gemini-3.8-flash-lite-tts',
  studio: 'gemini-3.8-flash-tts',
};

const STORAGE_STICKY_TTS = 'auberge_griffon_working_tts_model';
let stickyTextModel = null;
let stickyTtsModel = (localStorage.getItem(STORAGE_STICKY_TTS) || '').trim() || null;
const modelCooldownUntil = new Map();

export function getApiKey() {
  return (localStorage.getItem(STORAGE_API_KEY) || '').trim();
}

export function setApiKey(key) {
  const cleaned = (key || '').trim();
  if (cleaned) localStorage.setItem(STORAGE_API_KEY, cleaned);
  else localStorage.removeItem(STORAGE_API_KEY);
  stickyTextModel = null;
  stickyTtsModel = null;
  localStorage.removeItem(STORAGE_STICKY_TTS);
  modelCooldownUntil.clear();
}

function isBusyStatus(status, msg = '') {
  if (status === 429 || status === 503 || status === 500) return true;
  const low = String(msg).toLowerCase();
  return (
    low.includes('high demand') ||
    low.includes('overloaded') ||
    low.includes('resource_exhausted') ||
    low.includes('rate limit') ||
    low.includes('quota') ||
    low.includes('temporarily unavailable')
  );
}

function markModelBusy(model, ms = 30000) {
  modelCooldownUntil.set(model, Date.now() + ms);
  if (stickyTextModel === model) stickyTextModel = null;
  if (stickyTtsModel === model) stickyTtsModel = null;
}

function getOrderedAvailable(baseChain, preferred) {
  const now = Date.now();
  const ordered =
    preferred && baseChain.includes(preferred)
      ? [preferred, ...baseChain.filter((m) => m !== preferred)]
      : [...baseChain];
  const ready = ordered.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
  // If every model is on cooldown, still try the one whose cooldown expires soonest
  if (ready.length) return ready;
  return ordered.sort((a, b) => (modelCooldownUntil.get(a) || 0) - (modelCooldownUntil.get(b) || 0));
}

export function parseHardenedJson(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('Réponse JSON vide.');
  }
  let cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('JSON invalide retourné par le modèle.');
  }
}

async function fetchWithTimeout(url, options, timeoutMs = 11000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function generateStructuredJson({
  systemInstruction,
  prompt,
  responseSchema = null,
  temperature = 0.7,
  timeoutMs = 10500,
}) {
  const apiKey = getApiKey();
  if (!apiKey) {
    const e = new Error('Aucune clé API configurée.');
    e.code = 'NO_KEY';
    throw e;
  }

  const chain = getOrderedAvailable(TEXT_MODEL_CHAIN, stickyTextModel);
  let sawBusy = false;
  let lastShortReason = 'Service indisponible';

  for (const model of chain) {
    const start = performance.now();
    try {
      const body = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature,
          responseMimeType: 'application/json',
        },
      };
      if (systemInstruction) {
        body.systemInstruction = { parts: [{ text: systemInstruction }] };
      }
      if (responseSchema) {
        body.generationConfig.responseSchema = responseSchema;
      }

      const res = await fetchWithTimeout(
        `${API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
        timeoutMs
      );

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = payload?.error?.message || `HTTP ${res.status}`;
        if (isBusyStatus(res.status, msg)) {
          sawBusy = true;
          markModelBusy(model, 35000);
          lastShortReason = 'Serveurs Gemini très sollicités';
        } else {
          lastShortReason = msg.slice(0, 90);
        }
        continue;
      }

      const text =
        payload?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      const data = parseHardenedJson(text);
      stickyTextModel = model;
      return {
        data,
        model,
        latencyMs: Math.round(performance.now() - start),
      };
    } catch (err) {
      if (err.name === 'AbortError') {
        sawBusy = true;
        markModelBusy(model, 20000);
        lastShortReason = 'Délai dépassé';
      } else {
        lastShortReason = (err.message || 'Erreur réseau').slice(0, 90);
      }
    }
  }

  const finalErr = new Error(sawBusy ? 'Gemini est très sollicité en ce moment.' : lastShortReason);
  finalErr.isBusy = sawBusy;
  throw finalErr;
}

export async function synthesizeGeminiTts({ text, voiceName = 'Aoede', quality = 'fast', isFrenchTerm = false }) {
  const cleanText = String(text || '').trim();
  const wordCount = cleanText.split(/\s+/).filter(Boolean).length;
  // Prevent multilingual TTS from pronouncing isolated French words like 'ranger', 'place', 'table', 'chat' in English!
  const ttsText = isFrenchTerm || wordCount <= 2 ? `En français : « ${cleanText} ».` : cleanText;
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('Aucune clé API.');

  const defaultChain =
    quality === 'studio'
      ? [TTS_MODELS.studio, TTS_MODELS.fast]
      : [TTS_MODELS.fast, TTS_MODELS.studio];
  const chain = getOrderedAvailable(defaultChain, stickyTtsModel);

  for (const model of chain) {
    const start = performance.now();
    try {
      const body = {
        contents: [{ role: 'user', parts: [{ text: ttsText }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      };

      const res = await fetchWithTimeout(
        `${API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
        9500
      );

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = payload?.error?.message || `HTTP ${res.status}`;
        if (res.status === 404 || msg.toLowerCase().includes('not found')) {
          markModelBusy(model, 10 * 60 * 1000);
        } else if (isBusyStatus(res.status, msg)) {
          markModelBusy(model, 18000);
        }
        continue;
      }

      const inlineData = payload?.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData
      )?.inlineData;
      if (!inlineData?.data) continue;

      const binary = atob(inlineData.data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

      stickyTtsModel = model;
      try { localStorage.setItem(STORAGE_STICKY_TTS, model); } catch (_) {}
      return {
        bytes,
        mimeType: inlineData.mimeType || 'audio/L16;rate=24000',
        model,
        latencyMs: Math.round(performance.now() - start),
      };
    } catch (_) {
      markModelBusy(model, 20000);
    }
  }

  const err = new Error('TTS Gemini occupé');
  err.isBusy = true;
  throw err;
}

/**
 * Exact dictionary/idiom lookup on-demand (zero generic placeholder definitions).
 */
export async function defineWordWithGemini({ word, sentence = '' }) {
  const systemInstruction =
    'You are an exact French-English dictionary for a fantasy RPG language learner. ' +
    'Return ONLY valid JSON with a concise, accurate English definition for the exact French word or idiom in context. ' +
    'Never output vague placeholders like "contextual word" or "French expression".';

  const prompt = JSON.stringify({
    task: 'define_french_term',
    term: word,
    sentenceContext: sentence,
    requiredOutput: {
      surface: word,
      lemma: 'dictionary/infinitive base form in French (include le/la for nouns)',
      translation: 'exact concise English meaning (2-6 words)',
      partOfSpeech: 'noun | verb | adj | adv | idiom | expr | pron | prep',
      isIdiom: 'boolean',
      note: 'brief helpful nuance or tense note in English (max 12 words, or empty string)',
    },
  });

  const { data } = await generateStructuredJson({
    systemInstruction,
    prompt,
    temperature: 0.15,
    timeoutMs: 8000,
  });

  return {
    surface: data.surface || word,
    lemma: (data.lemma || word).toLowerCase(),
    translation: data.translation || '',
    partOfSpeech: data.partOfSpeech || '',
    isIdiom: Boolean(data.isIdiom),
    note: data.note || '',
  };
}

/**
 * Generates fresh multi-step Tavern Quest Board missions weaving in flagged vocabulary.
 */
export async function generateDynamicQuest({
  unlockedRegions,
  flaggedWords = [],
  activeTitles = [],
  chapter = 1,
}) {
  const systemInstruction =
    'Tu es le maître du jeu du RPG 16-bit "L\'Auberge du Griffon : Le Serment Silencieux". ' +
    'Crée une quête secondaire vivante en français naturel (niveau 7-8 ans natif, passé/futur en contexte). ' +
    'Réponds uniquement en JSON valide.';

  const prompt = JSON.stringify({
    task: 'create_tavern_quest',
    chapter,
    availableRegions: unlockedRegions,
    availableNpcs: [
      { id: 'gaspard', name: 'Gaspard', region: 'auberge', role: 'aubergiste' },
      { id: 'leo', name: 'Léo', region: 'auberge', role: 'barde' },
      { id: 'pipo', name: 'Pipo', region: 'auberge', role: 'chat parlant' },
      { id: 'mireille', name: 'Mireille', region: 'village', role: 'forgeronne' },
      { id: 'helene', name: 'Hélène', region: 'village', role: 'herboriste' },
      { id: 'sybille', name: 'Sybille', region: 'village', role: 'érudite' },
      { id: 'margot', name: 'Capitaine Margot', region: 'foret', role: 'éclaireuse' },
      { id: 'thibault', name: 'Passeur Thibault', region: 'port', role: 'capitaine du port' },
      { id: 'elara', name: 'Gardienne Élara', region: 'ruines', role: 'gardienne du sceau' },
    ].filter((n) => unlockedRegions.includes(n.region)),
    avoidDuplicateTitles: activeTitles,
    targetVocabToWeaveIn: flaggedWords.slice(0, 4),
    requiredJsonFormat: {
      title: 'Titre court et évocateur en français',
      summary: 'Description claire de 1-2 phrases en français naturel',
      targetWords: ['mot1', 'mot2'],
      rewardGold: 28,
      rewardXp: 35,
      steps: [
        { npcId: 'one of availableNpcs ids', regionId: 'matching region', objective: 'Objectif court en français' },
        { npcId: 'another npcId', regionId: 'matching region', objective: 'Deuxième étape en français' },
      ],
    },
  });

  const { data } = await generateStructuredJson({
    systemInstruction,
    prompt,
    temperature: 0.85,
  });

  const steps = Array.isArray(data.steps) && data.steps.length ? data.steps.slice(0, 3) : [
    { npcId: 'helene', regionId: 'village', objective: "Demander des nouvelles des herbes à Hélène sur la Place du Village." },
    { npcId: 'margot', regionId: 'foret', objective: "Avertir Capitaine Margot dans la Forêt d'Émeraude." },
  ];

  return {
    id: `q_${Date.now()}`,
    title: data.title || 'Un murmure dans la brume',
    summary: data.summary || "Plusieurs villageois ont remarqué d'étranges traces près de la forêt.",
    targetWords: Array.isArray(data.targetWords) ? data.targetWords : flaggedWords.slice(0, 2),
    rewardGold: Number(data.rewardGold) || 28,
    rewardXp: Number(data.rewardXp) || 35,
    steps: steps.map((s) => ({
      npcId: s.npcId || 'gaspard',
      regionId: s.regionId || 'auberge',
      objective: s.objective || 'Parler au personnage indiqué.',
      done: false,
    })),
    completed: false,
  };
}

export async function runApiDiagnostics({ quality = 'fast', audioManager = null } = {}) {
  const report = [];
  if (!getApiKey()) {
    return '❌ Aucune clé enregistrée. Collez votre clé API Gemini puis cliquez sur Enregistrer.';
  }

  report.push('🔎 Test 1/2 : Modèle texte & JSON…');
  try {
    const res = await generateStructuredJson({
      systemInstruction: 'Réponds uniquement en JSON valide.',
      prompt: 'Retourne {"ok": true, "greeting": "Bienvenue à l\'Auberge du Griffon !"}',
      temperature: 0.1,
    });
    report.push(`✅ Texte OK — ${res.model} (${res.latencyMs} ms)`);
    report.push(`   Réponse : "${res.data.greeting || JSON.stringify(res.data)}"`);
  } catch (err) {
    report.push(`❌ Texte ÉCHEC — ${err.message}`);
  }

  report.push('\n🔎 Test 2/2 : Synthèse vocale (TTS) française…');
  try {
    const tts = await synthesizeGeminiTts({
      text: "Bienvenue à l'Auberge du Griffon !",
      voiceName: 'Charon',
      quality,
    });
    report.push(`✅ TTS OK — ${tts.model} (${tts.latencyMs} ms, ${tts.mimeType})`);
    if (audioManager) {
      await audioManager.playRawBytes(tts.bytes, tts.mimeType, { rate: 1.0 });
      report.push('🔊 Lecture audio confirmée.');
    }
  } catch (err) {
    report.push(`⚠️ TTS Gemini indisponible — ${err.message}`);
    report.push('   → Repli navigateur fr-FR actif.');
  }
  return report.join('\n');
}
