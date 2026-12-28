// Gemini Text + TTS Client with Fallback Chain & Hardened JSON Parsing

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

export function getApiKey() {
  return (localStorage.getItem(STORAGE_API_KEY) || '').trim();
}

export function setApiKey(key) {
  const cleaned = (key || '').trim();
  if (cleaned) localStorage.setItem(STORAGE_API_KEY, cleaned);
  else localStorage.removeItem(STORAGE_API_KEY);
}

export function parseHardenedJson(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) throw new Error('Réponse JSON vide.');
  let cleaned = rawText.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try { return JSON.parse(cleaned); } catch (_) {
    const a = cleaned.indexOf('{'), b = cleaned.lastIndexOf('}');
    if (a !== -1 && b > a) return JSON.parse(cleaned.slice(a, b + 1));
    throw new Error('JSON invalide retourné par le modèle.');
  }
}

export async function generateStructuredJson({ systemInstruction, prompt, responseSchema = null, temperature = 0.7 }) {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('Aucune clé API Gemini configurée (ouvrez ⚙️ Réglages).');

  const errors = [];
  for (const model of TEXT_MODEL_CHAIN) {
    const start = performance.now();
    try {
      const body = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature, responseMimeType: 'application/json' },
      };
      if (systemInstruction) body.systemInstruction = { parts: [{ text: systemInstruction }] };
      if (responseSchema) body.generationConfig.responseSchema = responseSchema;

      const res = await fetch(`${API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) { errors.push(`${model}: ${payload?.error?.message || `HTTP ${res.status}`}`); continue; }

      const text = payload?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
      return { data: parseHardenedJson(text), model, latencyMs: Math.round(performance.now() - start) };
    } catch (err) {
      errors.push(`${model}: ${err.message}`);
    }
  }
  throw new Error(`Tous les modèles texte ont échoué — ${errors.join(' | ')}`);
}

export async function synthesizeGeminiTts({ text, voiceName = 'Aoede', quality = 'fast' }) {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('Aucune clé API Gemini configurée.');

  const chain = quality === 'studio'
    ? [TTS_MODELS.studio, TTS_MODELS.fast]
    : [TTS_MODELS.fast, TTS_MODELS.studio];

  const errors = [];
  for (const model of chain) {
    const start = performance.now();
    try {
      const body = {
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
        },
      };
      const res = await fetch(`${API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) { errors.push(`${model}: ${payload?.error?.message || `HTTP ${res.status}`}`); continue; }

      const inlineData = payload?.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData;
      if (!inlineData?.data) { errors.push(`${model}: aucune piste audio`); continue; }

      const binary = atob(inlineData.data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return { bytes, mimeType: inlineData.mimeType || 'audio/L16;rate=24000', model, latencyMs: Math.round(performance.now() - start) };
    } catch (err) {
      errors.push(`${model}: ${err.message}`);
    }
  }
  throw new Error(`TTS Gemini indisponible — ${errors.join(' | ')}`);
}

export async function runApiDiagnostics({ quality = 'fast', audioManager = null } = {}) {
  const report = [];
  if (!getApiKey()) return '❌ Aucune clé enregistrée. Collez votre clé API Gemini puis cliquez sur Enregistrer.';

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
    const tts = await synthesizeGeminiTts({ text: "Bienvenue à l'Auberge du Griffon !", quality });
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
