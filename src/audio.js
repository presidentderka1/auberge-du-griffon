// Single-Channel Voice/TTS Manager, Distinct Voices, Rate-Safe Preloader, BGM Ducking & 16-bit Battle SFX
import { synthesizeGeminiTts, synthesizeCloudTts, getApiKey, getEffectiveCloudTtsKey, getCloudTtsUsage } from './api.js';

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

export const VOICE_PROFILES = {
  // MALE CAST (explicit gender: 'MALE' for both Cloud Chirp 3: HD and on-device fallback)
  Charon:       { gender: 'MALE',   gemini: 'Charon',       cloud: 'fr-FR-Chirp3-HD-Charon',       cloudRate: 0.97, label: 'Charon',       pitch: 0.72, rateMul: 0.94 }, // Gaspard (bearded innkeeper)
  Puck:         { gender: 'MALE',   gemini: 'Puck',         cloud: 'fr-FR-Chirp3-HD-Puck',         cloudRate: 1.03, label: 'Puck',         pitch: 0.95, rateMul: 1.04 }, // Léo (bard)
  Fenrir:       { gender: 'MALE',   gemini: 'Fenrir',       cloud: 'fr-FR-Chirp3-HD-Fenrir',       cloudRate: 1.05, label: 'Fenrir',       pitch: 1.12, rateMul: 1.08 }, // Pipo (talking cat)
  Orus:         { gender: 'MALE',   gemini: 'Orus',         cloud: 'fr-FR-Chirp3-HD-Orus',         cloudRate: 0.95, label: 'Orus',         pitch: 0.74, rateMul: 0.95 }, // Passeur Thibault (bearded sailor)
  Boss:         { gender: 'MALE',   gemini: 'Algenib',      cloud: 'fr-FR-Chirp3-HD-Algenib',      cloudRate: 0.93, label: 'Algenib',      pitch: 0.64, rateMul: 0.89 }, // Monsters / Bosses
  Malakor:      { gender: 'MALE',   gemini: 'Enceladus',    cloud: 'fr-FR-Chirp3-HD-Enceladus',    cloudRate: 0.91, label: 'Enceladus',    pitch: 0.58, rateMul: 0.86 }, // Seigneur Malakor
  // FEMALE CAST (explicit gender: 'FEMALE')
  Vindemiatrix: { gender: 'FEMALE', gemini: 'Vindemiatrix', cloud: 'fr-FR-Chirp3-HD-Vindemiatrix', cloudRate: 0.94, label: 'Vindemiatrix', pitch: 0.94, rateMul: 0.92 }, // Mémé (grandmother sloth)
  Kore:         { gender: 'FEMALE', gemini: 'Kore',         cloud: 'fr-FR-Chirp3-HD-Kore',         cloudRate: 1.00, label: 'Kore',         pitch: 0.96, rateMul: 0.98 }, // Mireille (blacksmith)
  Aoede:        { gender: 'FEMALE', gemini: 'Aoede',        cloud: 'fr-FR-Chirp3-HD-Aoede',        cloudRate: 1.00, label: 'Aoede',        pitch: 1.12, rateMul: 0.97 }, // Hélène (herbalist)
  Leda:         { gender: 'FEMALE', gemini: 'Leda',         cloud: 'fr-FR-Chirp3-HD-Leda',         cloudRate: 0.98, label: 'Leda',         pitch: 1.04, rateMul: 0.95 }, // Sybille & Élara (scholars)
  Zephyr:       { gender: 'FEMALE', gemini: 'Zephyr',       cloud: 'fr-FR-Chirp3-HD-Zephyr',       cloudRate: 1.03, label: 'Zephyr',       pitch: 1.00, rateMul: 1.03 }, // Capitaine Margot (scout)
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
    this.voiceEngine = 'cloud'; // 'cloud' | 'gemini-fast' | 'device'
    this.cloudTtsCooldownUntil = 0;
    this.onCapReached = null;
    this.capToastShown = false;

    this.playSessionId = 0;
    this.preloadGeneration = 0;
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
      this.sfxGain.gain.value = 0.28;
      this.bgmGain.connect(this.ctx.destination);
      this.voiceGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    if ('speechSynthesis' in window) window.speechSynthesis.getVoices();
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
      osc.start(now); osc.stop(now + 0.09);
    } else if (type === 'portal') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.18);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
      osc.start(now); osc.stop(now + 0.23);
    } else if (type === 'heal' || type === 'chime') {
      osc.type = 'triangle';
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => osc.frequency.setValueAtTime(f, now + i * 0.075));
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      osc.start(now); osc.stop(now + 0.42);
    } else if (type === 'inn') {
      osc.type = 'sine';
      [392, 493.88, 587.33, 783.99, 659.25, 783.99].forEach((f, i) => osc.frequency.setValueAtTime(f, now + i * 0.14));
      g.gain.setValueAtTime(0.48, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.95);
      osc.start(now); osc.stop(now + 0.98);
    } else if (type === 'slash') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.14);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.16);
      osc.start(now); osc.stop(now + 0.17);
    } else if (type === 'crit') {
      osc.type = 'square';
      [587.33, 880, 1174.66].forEach((f, i) => osc.frequency.setValueAtTime(f, now + i * 0.055));
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.26);
      osc.start(now); osc.stop(now + 0.28);
    } else if (type === 'spell') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.32);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.36);
      osc.start(now); osc.stop(now + 0.38);
    } else if (type === 'parry') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.setValueAtTime(1480, now + 0.06);
      g.gain.setValueAtTime(0.5, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
      osc.start(now); osc.stop(now + 0.24);
    } else if (type === 'hit' || type === 'miss') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.18);
      g.gain.setValueAtTime(0.4, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now); osc.stop(now + 0.21);
    } else if (type === 'victory') {
      osc.type = 'triangle';
      [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5].forEach((f, i) => osc.frequency.setValueAtTime(f, now + i * 0.11));
      g.gain.setValueAtTime(0.48, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.85);
      osc.start(now); osc.stop(now + 0.88);
    } else if (type === 'coin') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(988, now);
      osc.frequency.setValueAtTime(1318.5, now + 0.07);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now); osc.stop(now + 0.22);
    } else if (type === 'boss_roar') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.52);
      g.gain.setValueAtTime(0.5, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.56);
      osc.start(now); osc.stop(now + 0.58);
    } else if (type === 'relic') {
      osc.type = 'triangle';
      [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => osc.frequency.setValueAtTime(f, now + i * 0.07));
      g.gain.setValueAtTime(0.46, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.56);
      osc.start(now); osc.stop(now + 0.58);
    } else if (type === 'streak') {
      osc.type = 'sine';
      [659.25, 880, 1318.5].forEach((f, i) => osc.frequency.setValueAtTime(f, now + i * 0.06));
      g.gain.setValueAtTime(0.4, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.34);
      osc.start(now); osc.stop(now + 0.36);
    } else if (type === 'fanfare') {
      osc.type = 'triangle';
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => osc.frequency.setValueAtTime(f, now + i * 0.12));
      g.gain.setValueAtTime(0.5, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 1.05);
      osc.start(now); osc.stop(now + 1.08);
    }
  }

  async playBgm(trackKey) {
    try {
      await this.unlockAudio();
      const url = BGM_TRACKS[trackKey];
      if (!url) return;
      if (this.currentBgmKey === trackKey && this.bgmElement && !this.bgmElement.paused) return;

      if (this.bgmElement) {
        try {
          this.bgmElement.pause();
          this.bgmElement.src = '';
          this.bgmElement.load();
        } catch (_) {}
      }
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

  async fetchOrLoadClip(text, voiceName = 'Aoede', isFrenchTerm = false) {
    const profile = VOICE_PROFILES[voiceName] || VOICE_PROFILES.Aoede;
    const engine = this.voiceEngine || 'cloud';

    if (engine === 'device') {
      throw new Error('Mode appareil local');
    }

    if (engine === 'cloud') {
      if (!getEffectiveCloudTtsKey() || Date.now() < this.cloudTtsCooldownUntil) {
        throw new Error('Cloud TTS en pause');
      }
      const usage = getCloudTtsUsage();
      if (usage.capEnabled && usage.chars >= usage.cap) {
        if (!this.capToastShown) {
          this.capToastShown = true;
          this.onCapReached?.(usage);
        }
        throw new Error('Plafond mensuel Cloud TTS atteint');
      }
      const cacheKey = `chirp3g::${profile.gender}::${profile.cloud}::${text}`;
      const cached = await getCachedClip(cacheKey);
      if (cached?.bytes) return { ...cached, engineTag: `cloud:${profile.label}` };
      if (this.inFlightFetches.has(cacheKey)) return this.inFlightFetches.get(cacheKey);

      const promise = synthesizeCloudTts({
        text,
        cloudVoice: profile.cloud,
        gender: profile.gender || 'FEMALE',
        speakingRate: profile.cloudRate || 1.0,
        timeoutMs: 5500,
      })
        .then(async (res) => {
          const record = { bytes: res.bytes, mimeType: res.mimeType };
          await putCachedClip(cacheKey, record);
          return { ...record, engineTag: `cloud:${profile.label}` };
        })
        .catch((err) => {
          // If 403/disabled, pause Cloud TTS for 60s so every turn drops instantly to device voice (zero lag!)
          if (err.isCapReached && !this.capToastShown) {
            this.capToastShown = true;
            this.onCapReached?.(getCloudTtsUsage());
          } else {
            window.__recordError__?.(`Cloud TTS (${profile.label}) : ${err.message}`, err.status ? `HTTP ${err.status}` : '', 'tts');
            if (err.status === 403 || err.status === 401) {
              this.cloudTtsCooldownUntil = Date.now() + 60000;
            }
          }
          throw err;
        })
        .finally(() => this.inFlightFetches.delete(cacheKey));

      this.inFlightFetches.set(cacheKey, promise);
      return promise;
    }

    // 'gemini-fast': 3.5s hard cap so you NEVER wait 10+ seconds!
    const cacheKey = `v4::${this.ttsQuality}::${profile.gemini}::${isFrenchTerm ? 'term' : 'line'}::${text}`;
    const cached = await getCachedClip(cacheKey);
    if (cached?.bytes) return { ...cached, engineTag: `gemini-tts:${profile.gemini}` };
    if (this.inFlightFetches.has(cacheKey)) return this.inFlightFetches.get(cacheKey);

    const promise = synthesizeGeminiTts({
      text,
      voiceName: profile.gemini,
      quality: this.ttsQuality,
      isFrenchTerm,
      timeoutMs: 3500,
    })
      .then(async (res) => {
        const record = { bytes: res.bytes, mimeType: res.mimeType };
        await putCachedClip(cacheKey, record);
        return { ...record, engineTag: `gemini-tts:${profile.gemini}` };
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
    const allFr = window.speechSynthesis
      .getVoices()
      .filter((v) => v.lang && v.lang.toLowerCase().startsWith('fr'));
    if (!allFr.length) return null;

    const profile = VOICE_PROFILES[voiceName] || VOICE_PROFILES.Aoede;
    const wantMale = profile.gender === 'MALE';

    // Match known Android Google TTS (frb/frd = male, fra/frc/vlf = female) & macOS/ChromeOS/Windows French voice names
    const maleRe = /(frb|frd|fr-fr-x-frb|fr-fr-x-frd|thomas|henri|paul|claude|daniel|nicolas|remy|rémy|alain|antoine|mathieu|male|homme)/i;
    const femaleRe = /(fra|frc|vlf|fr-fr-x-fra|fr-fr-x-frc|am[eé]lie|audrey|denise|hortense|julie|c[eé]line|l[eé]a|marie|claire|virginie|female|femme)/i;

    const matched = allFr.filter((v) => {
      const id = `${v.name} ${v.voiceURI}`;
      return wantMale ? maleRe.test(id) : femaleRe.test(id);
    });

    const pool = matched.length ? matched : allFr;
    const sameGenderKeys = Object.keys(VOICE_PROFILES).filter(
      (k) => VOICE_PROFILES[k].gender === profile.gender
    );
    const idx = Math.max(0, sameGenderKeys.indexOf(voiceName));
    return pool[idx % pool.length];
  }

  async speak(text, { voiceName = 'Aoede', rate = 1.0, onEngine = null, isFrenchTerm = false } = {}) {
    await this.unlockAudio();
    this.stopVoice();
    const session = this.playSessionId;

    const canTryRemote =
      (this.voiceEngine === 'cloud' && getEffectiveCloudTtsKey() && Date.now() >= this.cloudTtsCooldownUntil) ||
      (this.voiceEngine === 'gemini-fast' && getApiKey());

    if (canTryRemote) {
      try {
        onEngine?.('loading');
        const clip = await this.fetchOrLoadClip(text, voiceName, isFrenchTerm);
        if (session !== this.playSessionId) return { engine: 'cancelled' };
        const buffer = await this.decodeAudioBytes(clip.bytes, clip.mimeType);
        if (session !== this.playSessionId) return { engine: 'cancelled' };
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.playbackRate.value = rate;
        src.connect(this.voiceGain);
        this.activeVoiceSource = src;
        this.lastEngine = clip.engineTag || 'cloud';
        onEngine?.(clip.engineTag || 'cloud');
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
        return { engine: this.lastEngine };
      } catch (_) {
        if (session !== this.playSessionId) return { engine: 'cancelled' };
      }
    }

    // Instant on-device French voice fallback (0 ms wait)
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) return resolve({ engine: 'none' });
      const profile = VOICE_PROFILES[voiceName] || VOICE_PROFILES.Aoede;
      const cleanT = String(text || '').trim();
      const spokenT = isFrenchTerm || cleanT.split(/\s+/).filter(Boolean).length <= 2
        ? `En français : ${cleanT}.`
        : cleanT;
      const u = new SpeechSynthesisUtterance(spokenT);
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

  /**
   * With Google Cloud TTS (high quota, ~0.3s), proactively preloads room opening clips cleanly!
   * With Gemini TTS or Device mode, checks cache only to protect Gemini RPM quota.
   */
  async preloadRegionVoices(items, onProgress) {
    this.preloadGeneration += 1;
    const gen = this.preloadGeneration;
    const total = items.length;
    if (!total) {
      onProgress?.(0, 0);
      return;
    }

    if (this.voiceEngine === 'device') {
      onProgress?.(total, total);
      return;
    }

    if (this.voiceEngine === 'cloud' && getEffectiveCloudTtsKey() && Date.now() >= this.cloudTtsCooldownUntil) {
      let done = 0;
      onProgress?.(done, total);
      for (const item of items) {
        if (gen !== this.preloadGeneration) return;
        try {
          await this.fetchOrLoadClip(item.text, item.voiceName || 'Aoede');
          done += 1;
          onProgress?.(done, total);
        } catch (_) {
          // Stop quietly if Cloud TTS isn't enabled yet
          onProgress?.(done, total);
          return;
        }
      }
      return;
    }

    // Gemini TTS mode: cache-check only
    let cachedCount = 0;
    for (const item of items) {
      if (gen !== this.preloadGeneration) return;
      const profile = VOICE_PROFILES[item.voiceName || 'Aoede'] || VOICE_PROFILES.Aoede;
      const key = `v4::${this.ttsQuality}::${profile.gemini}::line::${item.text}`;
      const hit = await getCachedClip(key);
      if (hit?.bytes) cachedCount += 1;
    }
    if (gen === this.preloadGeneration) onProgress?.(cachedCount, total);
  }
}
