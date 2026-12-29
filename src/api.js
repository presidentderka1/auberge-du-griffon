// Gemini Text + TTS Client with Fallback Chain, Per-Model 429/503 Cooldowns, Batch Room Preload & Diagnostics

const STORAGE_API_KEY = 'auberge_griffon_api_key';
const STORAGE_CLOUD_TTS_KEY = 'auberge_griffon_cloud_tts_key';
const STORAGE_CLOUD_TTS_USAGE = 'auberge_griffon_cloud_tts_usage';
export const CLOUD_TTS_SAFETY_CAP = 900000; // 100k buffer under 1,000,000 free Chirp 3: HD chars/month
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const CLOUD_TTS_URL = 'https://texttospeech.googleapis.com/v1/text:synthesize';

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

export function getCloudTtsKey() {
  return (localStorage.getItem(STORAGE_CLOUD_TTS_KEY) || '').trim();
}

export function setCloudTtsKey(key) {
  const cleaned = (key || '').trim();
  if (cleaned) localStorage.setItem(STORAGE_CLOUD_TTS_KEY, cleaned);
  else localStorage.removeItem(STORAGE_CLOUD_TTS_KEY);
}

export function getEffectiveCloudTtsKey() {
  return getCloudTtsKey() || getApiKey();
}

function currentMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getCloudTtsUsage() {
  const month = currentMonthKey();
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_CLOUD_TTS_USAGE) || '{}');
    if (raw.month !== month) {
      return { month, chars: 0, capEnabled: raw.capEnabled !== false, cap: CLOUD_TTS_SAFETY_CAP };
    }
    return {
      month,
      chars: Math.max(0, Number(raw.chars) || 0),
      capEnabled: raw.capEnabled !== false,
      cap: CLOUD_TTS_SAFETY_CAP,
    };
  } catch (_) {
    return { month, chars: 0, capEnabled: true, cap: CLOUD_TTS_SAFETY_CAP };
  }
}

export function saveCloudTtsUsage(usage) {
  try {
    localStorage.setItem(
      STORAGE_CLOUD_TTS_USAGE,
      JSON.stringify({
        month: usage.month || currentMonthKey(),
        chars: Math.max(0, Math.round(Number(usage.chars) || 0)),
        capEnabled: usage.capEnabled !== false,
      })
    );
  } catch (_) {}
}

export function recordCloudTtsChars(charCount) {
  const u = getCloudTtsUsage();
  u.chars += Math.max(0, Math.round(Number(charCount) || 0));
  saveCloudTtsUsage(u);
  return u;
}

export function setCloudTtsCapEnabled(enabled) {
  const u = getCloudTtsUsage();
  u.capEnabled = Boolean(enabled);
  saveCloudTtsUsage(u);
  return u;
}

export function resetCloudTtsUsage() {
  const u = getCloudTtsUsage();
  u.chars = 0;
  saveCloudTtsUsage(u);
  return u;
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

export async function synthesizeGeminiTts({ text, voiceName = 'Aoede', quality = 'fast', isFrenchTerm = false, timeoutMs = 4000 }) {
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
        timeoutMs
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
 * Fast dedicated Google Cloud Text-to-Speech (Neural2 fr-FR, ~250-500ms, MP3 output).
 * Uses optional dedicated Cloud TTS key or falls back to the main Gemini API key if enabled on the same project.
 */
export async function synthesizeCloudTts({
  text,
  cloudVoice = 'fr-FR-Chirp3-HD-Aoede',
  gender = 'FEMALE',
  pitch = 0.0,
  speakingRate = 1.0,
  timeoutMs = 5500,
}) {
  const apiKey = getEffectiveCloudTtsKey();
  if (!apiKey) throw new Error('Aucune clé API configurée.');

  const cleanText = String(text || '').trim();
  if (!cleanText) throw new Error('Texte vide.');

  const usage = getCloudTtsUsage();
  if (usage.capEnabled && usage.chars + cleanText.length > CLOUD_TTS_SAFETY_CAP) {
    const capErr = new Error(`Plafond de sécurité mensuel atteint (${usage.chars.toLocaleString('fr-FR')} / ${CLOUD_TTS_SAFETY_CAP.toLocaleString('fr-FR')} car.).`);
    capErr.isCapReached = true;
    throw capErr;
  }

  const ssmlGender = gender === 'MALE' ? 'MALE' : 'FEMALE';
  const start = performance.now();

  const makeRequest = async (voiceName) => {
    const isChirp = Boolean(voiceName && voiceName.includes('Chirp3-HD'));
    const voiceObj = voiceName
      ? { languageCode: 'fr-FR', name: voiceName, ssmlGender }
      : { languageCode: 'fr-FR', ssmlGender };
    // Chirp 3: HD voices do NOT support pitch adjustments (sending pitch causes HTTP 400!)
    const audioConfig = {
      audioEncoding: 'MP3',
      speakingRate: Math.max(0.5, Math.min(1.8, speakingRate)),
    };
    if (!isChirp && pitch !== 0) {
      audioConfig.pitch = Math.max(-10, Math.min(10, pitch));
    }
    const body = {
      input: { text: cleanText },
      voice: voiceObj,
      audioConfig,
    };
    const res = await fetchWithTimeout(
      `${CLOUD_TTS_URL}?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      timeoutMs
    );
    const payload = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, payload };
  };

  // Strictly gender-matched fallback chain (bearded men NEVER fall back to a female voice!)
  const fallbackChain =
    ssmlGender === 'MALE'
      ? [cloudVoice, 'fr-FR-Chirp3-HD-Charon', 'fr-FR-Neural2-D', null]
      : [cloudVoice, 'fr-FR-Chirp3-HD-Aoede', 'fr-FR-Neural2-A', null];

  const tried = new Set();
  let resp = { ok: false, status: 400, payload: {} };
  let usedVoice = cloudVoice || 'fr-FR';
  for (const candidate of fallbackChain) {
    const key = candidate || '__default__';
    if (tried.has(key)) continue;
    tried.add(key);
    usedVoice = candidate || `fr-FR (${ssmlGender})`;
    resp = await makeRequest(candidate);
    if (resp.ok || (resp.status !== 400 && resp.status !== 404)) break;
  }

  if (!resp.ok) {
    const msg = resp.payload?.error?.message || `HTTP ${resp.status}`;
    const err = new Error(msg);
    err.status = resp.status;
    throw err;
  }

  const b64 = resp.payload?.audioContent;
  if (!b64) throw new Error('Réponse audio Cloud TTS vide.');

  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

  recordCloudTtsChars(cleanText.length);

  return {
    bytes,
    mimeType: 'audio/mpeg',
    model: usedVoice,
    latencyMs: Math.round(performance.now() - start),
  };
}

/**
 * Exact dictionary/idiom lookup on-demand (zero generic placeholder definitions).
 */
export async function defineWordWithGemini({ word, sentence = '' }) {
  const systemInstruction =
    'You are an exact French-English dictionary focused on modern, everyday spoken French in France. ' +
    'Return ONLY valid JSON with a concise, accurate English definition for the exact French word or idiom in context. ' +
    'Prefer contemporary everyday meanings over archaic/medieval senses. Never output vague placeholders like "contextual word" or "French expression".';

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
    'Tu crées de petites missions sympas pour le jeu « L\'Auberge du Griffon : La Promesse Silencieuse ». ' +
    'Écris UNIQUEMENT en français moderne, naturel et de tous les jours (tutoiement amical, style discussion entre amis en France aujourd\'hui). ' +
    'Évite tout vocabulaire médiéval, fantasy ou soutenu (pas de serment, blason, parchemin, forge, enclume, barde, luth, seigneur, royaume, jadis). ' +
    'Réponds uniquement en JSON valide.';

  const prompt = JSON.stringify({
    task: 'create_modern_mission',
    chapter,
    availableRegions: unlockedRegions,
    availableNpcs: [
      { id: 'gaspard', name: 'Gaspard', region: 'auberge', role: 'patron du café' },
      { id: 'leo', name: 'Léo', region: 'auberge', role: 'musicien' },
      { id: 'pipo', name: 'Pipo', region: 'auberge', role: 'chat qui parle' },
      { id: 'meme', name: 'Mémé', region: 'auberge', role: 'mamie voyageuse' },
      { id: 'mireille', name: 'Mireille', region: 'village', role: 'pro du bricolage' },
      { id: 'helene', name: 'Hélène', region: 'village', role: 'pharmacienne' },
      { id: 'sybille', name: 'Sybille', region: 'village', role: 'chercheuse' },
      { id: 'margot', name: 'Margot', region: 'foret', role: 'guide de la forêt' },
      { id: 'thibault', name: 'Thibault', region: 'port', role: 'capitaine de bateau' },
      { id: 'elara', name: 'Élara', region: 'ruines', role: 'guide des ruines' },
    ].filter((n) => unlockedRegions.includes(n.region)),
    avoidDuplicateTitles: activeTitles,
    targetVocabToWeaveIn: flaggedWords.slice(0, 4),
    requiredJsonFormat: {
      title: 'Titre court et moderne en français',
      summary: 'Explication simple de 1-2 phrases en français courant',
      targetWords: ['mot1', 'mot2'],
      rewardGold: 28,
      rewardXp: 35,
      steps: [
        { npcId: 'one of availableNpcs ids', regionId: 'matching region', objective: 'Objectif court et concret en français moderne' },
        { npcId: 'another npcId', regionId: 'matching region', objective: 'Deuxième étape en français moderne' },
      ],
    },
  });

  const { data } = await generateStructuredJson({
    systemInstruction,
    prompt,
    temperature: 0.85,
  });

  const steps = Array.isArray(data.steps) && data.steps.length ? data.steps.slice(0, 3) : [
    { npcId: 'helene', regionId: 'village', objective: "Aller demander des nouvelles à Hélène sur la place du village." },
    { npcId: 'margot', regionId: 'foret', objective: "Prévenir Margot dans la Forêt d'Émeraude." },
  ];

  return {
    id: `q_${Date.now()}`,
    title: data.title || 'Un truc bizarre dans le brouillard',
    summary: data.summary || "Des gens du village ont vu des traces bizarres près de la forêt.",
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

export async function runApiDiagnostics({ quality = 'fast', voiceEngine = 'cloud', audioManager = null } = {}) {
  const report = [];
  if (!getApiKey()) {
    return '❌ Aucune clé Gemini enregistrée. Colle ta clé puis appuie sur Enregistrer.';
  }

  report.push('🔎 Test 1/2 : Modèle texte & JSON (Gemini)…');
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

  if (voiceEngine === 'cloud') {
    report.push('\n🔎 Test 2/2 : Google Cloud Chirp 3: HD (fr-FR-Chirp3-HD-Charon)…');
    try {
      const tts = await synthesizeCloudTts({
        text: "Salut ! Bienvenue à l'Auberge du Griffon ! Les voix rapides marchent super bien.",
        cloudVoice: 'fr-FR-Chirp3-HD-Charon',
        gender: 'MALE',
        speakingRate: 1.0,
      });
      const uNow = getCloudTtsUsage();
      report.push(`✅ Cloud TTS OK — ${tts.model} (${tts.latencyMs} ms, MP3)`);
      report.push(`   📊 Compteur mensuel : ${uNow.chars.toLocaleString('fr-FR')} / ${uNow.cap.toLocaleString('fr-FR')} car.`);
      if (audioManager) {
        await audioManager.playRawBytes(tts.bytes, tts.mimeType, { rate: 1.0 });
        report.push('🔊 Lecture audio confirmée !');
      }
    } catch (err) {
      report.push(`⚠️ Cloud TTS non actif — ${err.message}`);
      report.push('   → Active "Cloud Text-to-Speech API" dans Google Cloud Console, ou passe le moteur vocal sur "Appareil instantané" ou "Gemini TTS (3.5s)".');
    }
  } else if (voiceEngine === 'gemini-fast') {
    report.push('\n🔎 Test 2/2 : Gemini TTS (plafond 3.5s)…');
    try {
      const tts = await synthesizeGeminiTts({
        text: "Bienvenue à l'Auberge du Griffon !",
        voiceName: 'Charon',
        quality,
        timeoutMs: 6500,
      });
      report.push(`✅ Gemini TTS OK — ${tts.model} (${tts.latencyMs} ms)`);
      if (audioManager) {
        await audioManager.playRawBytes(tts.bytes, tts.mimeType, { rate: 1.0 });
        report.push('🔊 Lecture audio confirmée !');
      }
    } catch (err) {
      report.push(`⚠️ Gemini TTS occupé — ${err.message}`);
      report.push('   → Repli instantané appareil fr-FR actif.');
    }
  } else {
    const frVoices = ('speechSynthesis' in window)
      ? window.speechSynthesis.getVoices().filter((v) => v.lang && v.lang.toLowerCase().startsWith('fr'))
      : [];
    report.push(`\n🔎 Test 2/2 : Voix locales de l'appareil (0 ms)…`);
    report.push(`✅ ${frVoices.length} voix française(s) détectée(s) sur cet appareil.`);
    if (audioManager) {
      await audioManager.speak("Bienvenue à l'Auberge du Griffon !", { voiceName: 'Charon', rate: 1.0 });
    }
  }

  return report.join('\n');
}
