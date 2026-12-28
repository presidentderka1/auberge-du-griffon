// Single-Channel Voice/TTS Manager, Distinct Character Voices, Region Preloader, BGM Ducking & 16-bit SFX
import { synthesizeGeminiTts, getApiKey } from './api.js';

const DB_NAME = 'AubergeVoiceCache';
const STORE_NAME = 'clips';

export const BGM_TRACKS = {
  auberge: './assets/bgm/04. Peaceful Village.mp3',
  village: './assets/bgm/02. Lively City.mp3',
  foret: './assets/bgm/07. Spirits Forest (loop).mp3',
  port: './assets/bgm/17. Unknown Island.mp3',
  ruines: './assets/bgm/13. Magic Temple.mp3',
  cime: './assets/bgm/26. Demon King Castle (loop).mp3',
  battle: './assets/bgm/01. Battle Theme I (loop).mp3',
  boss: './assets/bgm/24. Battle Theme IV (loop).mp3',
};

// Distinct character voice profiles (Gemini TTS voice + offline browser pitch/rate differentiation)
export const VOICE_PROFILES = {
  Charon: { gemini: 'Charon', pitch: 0.78, rateMul: 0.94, gender: 'male' },   // Gaspard (warm deep innkeeper)
  Puck:   { gemini: 'Puck',   pitch: 1.08, rateMul: 1.04, gender: 'male' },   // Léo (lively bard)
  Fenrir: { gemini: 'Fenrir', pitch: 1.32, rateMul: 1.08, gender: 'quirky' }, // Pipo (talking cat)
  Kore:   { gemini: 'Kore',   pitch: 0.92, rateMul: 0.98, gender: 'female' }, // Mireille (strong blacksmith)
  Aoede:  { gemini: 'Aoede',  pitch: 1.12, rateMul: 0.97, gender: 'female' }, // Hélène (gentle herbalist)
  Leda:   { gemini: 'Leda',   pitch: 1.02, rateMul: 0.95, gender: 'female' }, // Sybille (scholar)
  Orus:   { gemini: 'Orus',   pitch: 0.86, rateMul: 1.02, gender: 'female' }, // Capitaine Margot (scout)
};

function openVoiceDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getCachedClip(key) {
  try {
    const db = await openVoiceDb();
    return await new Promise((resolve) => {
      const req = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch (_) {
    return null;
  }
}

async function putCachedClip(key, val) {
  try {
    const db = await openVoiceDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (_) {}
}

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.bgmGain = null;
    this.voiceGain = null;
    this.sfxGain = null;
    this.bgmElement = null;
    this.bgmSourceNode = null;
    this.currentBgmKey = null;

    this.bgmVolume = 0.55;
    this.voiceVolume = 1.0;
    this.ttsQuality = 'fast';

    // Strict single-channel monotonic lock (prevents overlapping voices)
    this.playSessionId = 0;
    this.activeVoiceSource = null;
    this.inFlightFetches = new Map();
    this.lastEngine = null;
  }

  async unlockAudio() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.bgmGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmVolume;
      this.voiceGain.gain.value = this.voiceVolume;
      this.sfxGain.gain.value = 0.25;
      this.bgmGain.connect(this.ctx.destination);
      this.voiceGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }

  setVolumes({ bgm, voice } = {}) {
    if (typeof bgm === 'number') {
      this.bgmVolume = Math.max(0, Math.min(1, bgm));
      if (this.bgmGain && this.ctx) {
        this.bgmGain.gain.setTargetAtTime(this.bgmVolume, this.ctx.currentTime, 0.05);
      }
    }
    if (typeof voice === 'number') {
      this.voiceVolume = Math.max(0, Math.min(1, voice));
      if (this.voiceGain && this.ctx) {
        this.voiceGain.gain.setTargetAtTime(this.voiceVolume, this.ctx.currentTime, 0.05);
      }
    }
  }

  duckBgm(isSpeaking) {
    if (!this.bgmGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const target = isSpeaking ? this.bgmVolume * 0.22 : this.bgmVolume;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
    this.bgmGain.gain.linearRampToValueAtTime(target, now + (isSpeaking ? 0.16 : 0.45));
  }

  playSfx(type = 'blip') {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.connect(g);
    g.connect(this.sfxGain);

    if (type === 'blip') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);
      g.gain.setValueAtTime(0.38, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === 'portal') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.18);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (type === 'heal' || type === 'chime') {
      osc.type = 'triangle';
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => osc.frequency.setValueAtTime(freq, now + i * 0.075));
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.42);
    } else if (type === 'inn') {
      osc.type = 'sine';
      const notes = [392, 493.88, 587.33, 783.99, 659.25, 783.99];
      notes.forEach((freq, i) => osc.frequency.setValueAtTime(freq, now + i * 0.14));
      g.gain.setValueAtTime(0.48, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.95);
      osc.start(now);
      osc.stop(now + 0.98);
    } else if (type === 'miss') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.21);
    }
  }

  async playBgm(trackKey) {
    try {
      await this.unlockAudio();
      const url = BGM_TRACKS[trackKey];
      if (!url) return;
      if (this.currentBgmKey === trackKey && this.bgmElement && !this.bgmElement.paused) return;

      if (this.bgmElement) this.bgmElement.pause();
      const audio = new Audio(url);
      audio.loop = true;
      audio.crossOrigin = 'anonymous';
      if (this.bgmSourceNode) {
        try { this.bgmSourceNode.disconnect(); } catch (_) {}
      }
      this.bgmSourceNode = this.ctx.createMediaElementSource(audio);
      this.bgmSourceNode.connect(this.bgmGain);
      this.bgmElement = audio;
      this.currentBgmKey = trackKey;
      await audio.play();
    } catch (_) {}
  }

  stopVoice() {
    this.playSessionId += 1;
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
      } catch (_) {}
      this.activeVoiceSource = null;
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    this.duckBgm(false);
  }

  async fetchOrLoadClip(text, voiceName = 'Aoede') {
    const profile = VOICE_PROFILES[voiceName] || VOICE_PROFILES.Aoede;
    const cacheKey = `v2::${this.ttsQuality}::${profile.gemini}::${text}`;
    const cached = await getCachedClip(cacheKey);
    if (cached?.bytes) return cached;
    if (this.inFlightFetches.has(cacheKey)) return this.inFlightFetches.get(cacheKey);

    const promise = synthesizeGeminiTts({
      text,
      voiceName: profile.gemini,
      quality: this.ttsQuality,
    })
      .then(async (res) => {
        const record = { bytes: res.bytes, mimeType: res.mimeType };
        await putCachedClip(cacheKey, record);
        return record;
      })
      .finally(() => this.inFlightFetches.delete(cacheKey));

    this.inFlightFetches.set(cacheKey, promise);
    return promise;
  }

  async decodeAudioBytes(bytes, mimeType) {
    await this.unlockAudio();
    const lower = (mimeType || '').toLowerCase();
    if (lower.includes('l16') || lower.includes('pcm')) {
      const m = lower.match(/rate=(\d+)/);
      const rate = m ? parseInt(m[1], 10) : 24000;
      const count = Math.floor(bytes.byteLength / 2);
      const buf = this.ctx.createBuffer(1, count, rate);
      const ch = buf.getChannelData(0);
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      for (let i = 0; i < count; i++) ch[i] = view.getInt16(i * 2, true) / 32768;
      return buf;
    }
    const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    return await this.ctx.decodeAudioData(copy);
  }

  async playRawBytes(bytes, mimeType, { rate = 1.0 } = {}) {
    this.stopVoice();
    const session = this.playSessionId;
    const buffer = await this.decodeAudioBytes(bytes, mimeType);
    if (session !== this.playSessionId) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.connect(this.voiceGain);
    this.activeVoiceSource = src;
    this.duckBgm(true);
    return new Promise((resolve) => {
      src.onended = () => {
        if (session === this.playSessionId) {
          this.activeVoiceSource = null;
          this.duckBgm(false);
        }
        resolve();
      };
      src.start(0);
    });
  }

  pickBrowserVoice(voiceName) {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis
      .getVoices()
      .filter((v) => v.lang && v.lang.toLowerCase().startsWith('fr'));
    if (!voices.length) return null;
    // Deterministically spread characters across available French voices
    const names = Object.keys(VOICE_PROFILES);
    const idx = Math.max(0, names.indexOf(voiceName));
    return voices[idx % voices.length];
  }

  async speak(text, { voiceName = 'Aoede', rate = 1.0, onEngine = null } = {}) {
    await this.unlockAudio();
    this.stopVoice();
    const session = this.playSessionId;

    if (getApiKey()) {
      try {
        onEngine?.('loading');
        const clip = await this.fetchOrLoadClip(text, voiceName);
        if (session !== this.playSessionId) return { engine: 'cancelled' };
        const buffer = await this.decodeAudioBytes(clip.bytes, clip.mimeType);
        if (session !== this.playSessionId) return { engine: 'cancelled' };
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.playbackRate.value = rate;
        src.connect(this.voiceGain);
        this.activeVoiceSource = src;
        this.lastEngine = 'gemini-tts';
        onEngine?.('gemini-tts');
        this.duckBgm(true);
        await new Promise((resolve) => {
          src.onended = () => {
            if (session === this.playSessionId) {
              this.activeVoiceSource = null;
              this.duckBgm(false);
            }
            resolve();
          };
          src.start(0);
        });
        return { engine: 'gemini-tts' };
      } catch (_) {
        if (session !== this.playSessionId) return { engine: 'cancelled' };
      }
    }

    // Distinct-pitch fr-FR browser fallback
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) return resolve({ engine: 'none' });
      const profile = VOICE_PROFILES[voiceName] || VOICE_PROFILES.Aoede;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'fr-FR';
      const picked = this.pickBrowserVoice(voiceName);
      if (picked) u.voice = picked;
      u.pitch = profile.pitch;
      u.rate = Math.max(0.65, Math.min(1.4, rate * profile.rateMul));
      u.volume = this.voiceVolume;
      this.lastEngine = 'browser-fr-FR';
      onEngine?.('browser-fr-FR');
      this.duckBgm(true);
      u.onend = () => {
        if (session === this.playSessionId) this.duckBgm(false);
        resolve({ engine: 'browser-fr-FR' });
      };
      u.onerror = () => {
        if (session === this.playSessionId) this.duckBgm(false);
        resolve({ engine: 'browser-error' });
      };
      window.speechSynthesis.speak(u);
    });
  }

  async preloadRegionVoices(items, onProgress) {
    let done = 0;
    const total = items.length;
    onProgress?.(done, total);
    if (!total || !getApiKey()) return;
    const queue = [...items];
    const worker = async () => {
      while (queue.length) {
        const item = queue.shift();
        try {
          await this.fetchOrLoadClip(item.text, item.voiceName || 'Aoede');
        } catch (_) {}
        finally {
          done += 1;
          onProgress?.(done, total);
        }
      }
    };
    await Promise.all([worker(), worker()]);
  }
}
