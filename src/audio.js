// Single-Channel Voice/TTS Manager, Region Preloader, BGM Looping, Smooth Ducking & 16-bit SFX
import { synthesizeGeminiTts } from './api.js';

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

function openVoiceDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) req.result.createObjectStore(STORE_NAME);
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
  } catch (_) { return null; }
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

    this.playSessionId = 0;
    this.activeVoiceSource = null;
    this.inFlightFetches = new Map();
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
      if (this.bgmGain && this.ctx) this.bgmGain.gain.setTargetAtTime(this.bgmVolume, this.ctx.currentTime, 0.05);
    }
    if (typeof voice === 'number') {
      this.voiceVolume = Math.max(0, Math.min(1, voice));
      if (this.voiceGain && this.ctx) this.voiceGain.gain.setTargetAtTime(this.voiceVolume, this.ctx.currentTime, 0.05);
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

  // Retro 16-bit Web Audio SFX (zero external files needed)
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
      g.gain.setValueAtTime(0.4, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
      osc.start(now); osc.stop(now + 0.09);
    } else if (type === 'portal') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.18);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
      osc.start(now); osc.stop(now + 0.23);
    } else if (type === 'heal') {
      osc.type = 'triangle';
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => osc.frequency.setValueAtTime(freq, now + i * 0.08));
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.42);
      osc.start(now); osc.stop(now + 0.44);
    } else if (type === 'inn') {
      osc.type = 'sine';
      const notes = [392, 493.88, 587.33, 783.99, 659.25, 783.99];
      notes.forEach((freq, i) => osc.frequency.setValueAtTime(freq, now + i * 0.14));
      g.gain.setValueAtTime(0.5, now);
      g.gain.exponentialRampToValueAtTime(0.01, now + 0.95);
      osc.start(now); osc.stop(now + 0.98);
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
      if (this.bgmSourceNode) { try { this.bgmSourceNode.disconnect(); } catch (_) {} }
      this.bgmSourceNode = this.ctx.createMediaElementSource(audio);
      this.bgmSourceNode.connect(this.bgmGain);
      this.bgmElement = audio;
      this.currentBgmKey = trackKey;
      await audio.play();
    } catch (_) {
      // Non-fatal if browser blocks autoplay or track not uploaded yet
    }
  }

  stopVoice() {
    this.playSessionId += 1;
    if (this.activeVoiceSource) {
      try { this.activeVoiceSource.onended = null; this.activeVoiceSource.stop(); } catch (_) {}
      this.activeVoiceSource = null;
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    this.duckBgm(false);
  }

  async fetchOrLoadClip(text, voiceName = 'Aoede') {
    const cacheKey = `${this.ttsQuality}::${voiceName}::${text}`;
    const cached = await getCachedClip(cacheKey);
    if (cached?.bytes) return cached;
    if (this.inFlightFetches.has(cacheKey)) return this.inFlightFetches.get(cacheKey);

    const promise = synthesizeGeminiTts({ text, voiceName, quality: this.ttsQuality })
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
        if (session === this.playSessionId) { this.activeVoiceSource = null; this.duckBgm(false); }
        resolve();
      };
      src.start(0);
    });
  }

  async speak(text, { voiceName = 'Aoede', rate = 1.0 } = {}) {
    await this.unlockAudio();
    this.stopVoice();
    const session = this.playSessionId;
    try {
      const clip = await this.fetchOrLoadClip(text, voiceName);
      if (session !== this.playSessionId) return { engine: 'cancelled' };
      const buffer = await this.decodeAudioBytes(clip.bytes, clip.mimeType);
      if (session !== this.playSessionId) return { engine: 'cancelled' };
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = rate;
      src.connect(this.voiceGain);
      this.activeVoiceSource = src;
      this.duckBgm(true);
      await new Promise((resolve) => {
        src.onended = () => {
          if (session === this.playSessionId) { this.activeVoiceSource = null; this.duckBgm(false); }
          resolve();
        };
        src.start(0);
      });
      return { engine: 'gemini-tts' };
    } catch (_) {
      if (session !== this.playSessionId) return { engine: 'cancelled' };
      return new Promise((resolve) => {
        if (!('speechSynthesis' in window)) return resolve({ engine: 'none' });
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'fr-FR'; u.rate = rate; u.volume = this.voiceVolume;
        this.duckBgm(true);
        u.onend = () => { if (session === this.playSessionId) this.duckBgm(false); resolve({ engine: 'browser-fr-FR' }); };
        u.onerror = () => { if (session === this.playSessionId) this.duckBgm(false); resolve({ engine: 'browser-error' }); };
        window.speechSynthesis.speak(u);
      });
    }
  }

  async preloadRegionVoices(items, onProgress) {
    let done = 0;
    const total = items.length;
    onProgress?.(done, total);
    if (!total) return;
    const queue = [...items];
    const worker = async () => {
      while (queue.length) {
        const item = queue.shift();
        try { await this.fetchOrLoadClip(item.text, item.voiceName || 'Aoede'); } catch (_) {}
        finally { done += 1; onProgress?.(done, total); }
      }
    };
    await Promise.all([worker(), worker()]);
  }
}
