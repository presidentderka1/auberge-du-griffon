// Phase 3: Animated SNES Side-View Quiz Battle Scene, Combo Gauge, Spoken French Enemy Telegraphs & Loot/XP
import { getBattleVocabQuestion, flagWord, recordCleanEncounters } from './vocab.js';
import { forgivingEquals } from './dialogue.js';

export const ENEMIES = {
  slime: {
    id: 'slime', name: 'Slime Émeraude', sprite: 'slime', anim: 'slime-hop',
    maxHp: 46, atk: 8, xp: 22, gold: 16, tint: 0xffffff, scale: 1.55, isBoss: false,
  },
  mist_slime: {
    id: 'mist_slime', name: 'Slime de Brume', sprite: 'slime', anim: 'slime-hop',
    maxHp: 62, atk: 11, xp: 32, gold: 24, tint: 0x9fa8ff, scale: 1.75, isBoss: false,
  },
  king_slime: {
    id: 'king_slime', name: 'Roi Slime de la Brume', sprite: 'slime', anim: 'slime-hop',
    maxHp: 110, atk: 14, xp: 75, gold: 65, tint: 0xd980ff, scale: 2.35, isBoss: true, storyBoss: 'king_slime',
  },
  harbor_slime: {
    id: 'harbor_slime', name: 'Slime des Quais', sprite: 'slime', anim: 'slime-hop',
    maxHp: 78, atk: 13, xp: 40, gold: 30, tint: 0x6ce5ff, scale: 1.8, isBoss: false,
  },
  abyssal_boss: {
    id: 'abyssal_boss', name: 'Léviathan de Brume', sprite: 'slime', anim: 'slime-hop',
    maxHp: 145, atk: 17, xp: 95, gold: 85, tint: 0x3ad1ff, scale: 2.55, isBoss: true, storyBoss: 'abyssal_boss',
  },
  shadow_wraith: {
    id: 'shadow_wraith', name: 'Ombre de Val-Sombre', sprite: 'shadow', anim: 'shadow-float',
    maxHp: 96, atk: 16, xp: 52, gold: 42, tint: 0xffffff, scale: 2.0, isBoss: false,
  },
  ruin_knight: {
    id: 'ruin_knight', name: 'Gardien du Sceau', sprite: 'shadow', anim: 'shadow-float',
    maxHp: 175, atk: 20, xp: 120, gold: 110, tint: 0xff9ec4, scale: 2.55, isBoss: true, storyBoss: 'ruin_knight',
  },
  summit_shade: {
    id: 'summit_shade', name: 'Sentinelle de la Cime', sprite: 'shadow', anim: 'shadow-float',
    maxHp: 120, atk: 19, xp: 68, gold: 55, tint: 0x9ef0ff, scale: 2.2, isBoss: false,
  },
  malakor: {
    id: 'malakor', name: 'Seigneur Malakor', sprite: 'malakor', anim: 'malakor-idle',
    maxHp: 250, atk: 23, xp: 200, gold: 250, tint: 0xffffff, scale: 2.7, isBoss: true, isFinalBoss: true, storyBoss: 'malakor',
  },
};

// Incantation Challenges (Fill-in-the-blank natural French phrases)
const INCANTATION_POOL = [
  { template: "Je ___ la flamme contre cette ___ !", answers: ["lance", "brume"], distractors: ["mange", "chambre", "dors"] },
  { template: "Que la lumière ___ et ___ le monstre !", answers: ["brille", "chasse"], distractors: ["tombe", "cuisine", "écoute"] },
  { template: "Nous ___ vite pour ___ le village.", answers: ["agissons", "protéger"], distractors: ["dormons", "perdre", "oublier"] },
  { template: "Mon épée ___ prête, je n'ai pas ___ !", answers: ["est", "peur"], distractors: ["faim", "sommeil", "sont"] },
  { template: "Le vent glacial ___ sur le ___ de la forêt.", answers: ["souffle", "sentier"], distractors: ["chante", "lit", "pain"] },
  { template: "Je ___ un sort ancien pour ___ mes forces.", answers: ["prononce", "retrouver"], distractors: ["casse", "vendre", "cacher"] },
  { template: "Reste sur tes ___, l'ennemi ___ déjà !", answers: ["gardes", "approche"], distractors: ["tables", "dort", "mange"] },
  { template: "Grâce à ce ___, la nuit ___ bientôt.", answers: ["serment", "reculera"], distractors: ["chat", "pluie", "fleur"] },
  { template: "Je tiens ma ___ pour ___ le royaume !", answers: ["parole", "sauver"], distractors: ["chaise", "perdre", "boire"] },
  { template: "Au ___ de la montagne, la brume va ___ !", answers: ["sommet", "disparaître"], distractors: ["jardin", "manger", "dormir"] },
];

// Spoken-French-ONLY Enemy Telegraphs for 🛡️ Parry / Guard Listening Check!
// Three clear stances: 'high' (Garde Haute), 'jump' (Esquive Saut), 'counter' (Contre Bouclier)
const TELEGRAPH_POOL = [
  { speech: "Attention ! Je vais sauter très haut et tomber sur ta tête !", stance: 'high', hint: "Attaque venant du ciel" },
  { speech: "Je bondis par-dessus toi pour frapper d'en haut !", stance: 'high', hint: "Plongeon aérien" },
  { speech: "Des pierres glacées vont pleuvoir du ciel sur toi !", stance: 'high', hint: "Pluie venue du haut" },
  { speech: "Je crache une vague d'acide brûlant juste sur le sol !", stance: 'jump', hint: "Attaque au ras du sol" },
  { speech: "Des racines rampent sous tes pieds, tu ne peux pas rester au sol !", stance: 'jump', hint: "Piège au sol" },
  { speech: "Une onde de choc glacée glisse sur l'herbe vers tes bottes !", stance: 'jump', hint: "Onde au ras du sol" },
  { speech: "Je fonce tout droit devant moi pour percer ton bouclier !", stance: 'counter', hint: "Charge frontale" },
  { speech: "Garde-toi bien, j'arrive droit sur toi à toute vitesse !", stance: 'counter', hint: "Ruée en ligne droite" },
  { speech: "Je charge droit devant moi de toutes mes forces !", stance: 'counter', hint: "Charge directe" },
  { speech: "Un éclair violet va tomber droit du ciel sur ta tête !", stance: 'high', hint: "Foudre céleste" },
  { speech: "Les ombres rampent sous tes bottes, saute vite !", stance: 'jump', hint: "Ombres au sol" },
  { speech: "Mon rayon d'obsidienne fonce droit devant toi !", stance: 'counter', hint: "Rayon frontal" },
];

const SPELLS = [
  { id: 'fire',  name: '🔥 Flamme',   mp: 5, power: 1.75, color: 0xff7b38, minCombo: 0, desc: 'Dégâts de feu' },
  { id: 'ice',   name: '❄️ Givre',    mp: 6, power: 2.0,  color: 0x76d6ff, minCombo: 0, desc: 'Dégâts de glace' },
  { id: 'heal',  name: '💚 Soin',     mp: 5, power: 0,    color: 0x6bff9c, minCombo: 0, desc: 'Restaure +28 PV' },
  { id: 'storm', name: '⚡ Tempête',  mp: 9, power: 2.8,  color: 0xffe46b, minCombo: 2, desc: 'Combo x2+ · Dégâts massifs' },
];

export function createBattleScene(bridge) {
  return class BattleScene extends window.Phaser.Scene {
    constructor() {
      super('BattleScene');
    }

    init(data = {}) {
      this.enemySpec = ENEMIES[data.enemyId] || ENEMIES.slime;
      this.returnRegion = data.returnRegion || 'foret';
      this.returnSpawn = data.returnSpawn || null;
      this.enemyKey = data.enemyKey || null;
    }

    create() {
      const { width, height } = this.scale;
      this.buildArena(width, height);
      this.scale.on('resize', (sz) => this.layoutSprites(sz.width, sz.height));

      // Animated Hero on right (facing left, row 7 idle = frame 24)
      this.heroSprite = this.add.sprite(0, 0, 'hero', 24).setScale(2.3).setDepth(10);
      // Animated Enemy / Boss on left
      const sprKey = this.enemySpec.sprite || 'slime';
      this.enemySprite = this.add.sprite(0, 0, sprKey, 0)
        .setScale(this.enemySpec.scale)
        .setTint(this.enemySpec.tint)
        .setFlipX(sprKey === 'slime')
        .setDepth(10);
      if (this.enemySpec.anim && this.anims.exists(this.enemySpec.anim)) {
        this.enemySprite.play(this.enemySpec.anim);
      }

      this.layoutSprites(width, height);
      this.cameras.main.fadeIn(260, 10, 12, 28);

      // Start Battle or Boss BGM
      bridge.audio.playBgm(this.enemySpec.isBoss ? 'boss' : 'battle');

      // Hand off scene animation hooks to CombatController
      bridge.combat.attachScene(this, {
        enemySpec: this.enemySpec,
        returnRegion: this.returnRegion,
        returnSpawn: this.returnSpawn,
        enemyKey: this.enemyKey,
      });
    }

    buildArena(w, h) {
      const reg = this.returnRegion || 'foret';
      const palettes = {
        foret:  { skyTop: 0x16224a, skyBot: 0x2a4a5e, moon: 0xfff8dc, sill: 0x173138, floor: 0x2d6140, pad: 0x3f824e },
        port:   { skyTop: 0x142646, skyBot: 0x2c5678, moon: 0xdff6ff, sill: 0x183854, floor: 0x265978, pad: 0x8e6240 },
        ruines: { skyTop: 0x19122e, skyBot: 0x3a2258, moon: 0xd9a8ff, sill: 0x251a3d, floor: 0x312c46, pad: 0x484066 },
        cime:   { skyTop: 0x120b24, skyBot: 0x4b1f5e, moon: 0xffd0e8, sill: 0x241c38, floor: 0x4d536e, pad: 0x73799c },
      };
      const pal = palettes[reg] || palettes.foret;

      const sky = this.add.graphics().setDepth(0);
      sky.fillGradientStyle(pal.skyTop, pal.skyTop, pal.skyBot, pal.skyBot, 1);
      sky.fillRect(0, 0, Math.max(w, 1600), Math.max(h, 1200));

      this.add.circle(w * 0.22, h * 0.16, 28, pal.moon, 0.22).setDepth(1);
      this.add.circle(w * 0.22, h * 0.16, 18, pal.moon, 0.88).setDepth(1);

      const bg = this.add.graphics().setDepth(2);
      bg.fillStyle(pal.sill, 1);
      if (reg === 'ruines' || reg === 'cime') {
        for (let x = 20; x < Math.max(w, 1400); x += 86) {
          const ph = 55 + ((x * 11) % 45);
          bg.fillRect(x, h * 0.44 - ph, 22, ph);
        }
      } else {
        for (let x = -20; x < Math.max(w, 1400); x += 48) {
          const th = 70 + ((x * 13) % 42);
          bg.fillTriangle(x, h * 0.44, x + 28, h * 0.44 - th, x + 56, h * 0.44);
        }
      }

      const ground = this.add.graphics().setDepth(3);
      ground.fillStyle(pal.floor, 1);
      ground.fillRect(0, h * 0.42, Math.max(w, 1600), h);
      ground.fillStyle(pal.pad, 1);
      ground.fillEllipse(w * 0.5, h * 0.47, w * 0.92, 92);

      this.enemyShadow = this.add.ellipse(0, 0, 68, 20, 0x091214, 0.45).setDepth(5);
      this.heroShadow = this.add.ellipse(0, 0, 52, 16, 0x091214, 0.45).setDepth(5);
    }

    playPhaseTwoAura() {
      bridge.audio.playSfx('boss_roar');
      this.cameras.main.flash(350, 210, 90, 255);
      this.cameras.main.shake(260, 0.014);
      this.spawnBurst('enemy', 0xd980ff, 26);
      this.enemySprite.setTint(0xff96d4);
      this.spawnDamageNumber('enemy', '⚡ PHASE 2 — DÉCHAÎNÉ !', '#ff96d4', true);
    }

    layoutSprites(w, h) {
      const groundY = Math.min(h * 0.38, 250);
      const ex = w * 0.27;
      const hx = w * 0.73;
      this.enemyHome = { x: ex, y: groundY };
      this.heroHome = { x: hx, y: groundY };
      if (this.enemySprite) this.enemySprite.setPosition(ex, groundY);
      if (this.heroSprite) this.heroSprite.setPosition(hx, groundY);
      if (this.enemyShadow) this.enemyShadow.setPosition(ex, groundY + 26);
      if (this.heroShadow) this.heroShadow.setPosition(hx, groundY + 24);
    }

    spawnDamageNumber(target, text, color = '#ffffff', big = false) {
      const pos = target === 'enemy' ? this.enemyHome : this.heroHome;
      const label = this.add.text(pos.x, pos.y - 28, text, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: big ? '22px' : '17px',
        fontStyle: 'bold',
        color,
        stroke: '#080b18',
        strokeThickness: 4,
      }).setOrigin(0.5).setDepth(40);
      this.tweens.add({
        targets: label,
        y: label.y - 42,
        alpha: 0,
        duration: 950,
        ease: 'Cubic.easeOut',
        onComplete: () => label.destroy(),
      });
    }

    spawnBurst(target, color = 0xffe46b, count = 12) {
      const pos = target === 'enemy' ? this.enemyHome : this.heroHome;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count;
        const p = this.add.circle(pos.x, pos.y, 4.5, color, 0.95).setDepth(35);
        this.tweens.add({
          targets: p,
          x: pos.x + Math.cos(angle) * (32 + Math.random() * 24),
          y: pos.y + Math.sin(angle) * (24 + Math.random() * 20),
          alpha: 0,
          scale: 0.2,
          duration: 420,
          onComplete: () => p.destroy(),
        });
      }
    }

    playHeroStrike({ damage, isCrit = false, spellColor = null, onDone }) {
      const hx = this.heroHome.x;
      this.tweens.add({
        targets: this.heroSprite,
        x: spellColor ? hx - 22 : this.enemyHome.x + 54,
        duration: 180,
        ease: 'Quad.easeOut',
        onComplete: () => {
          bridge.audio.playSfx(spellColor ? 'spell' : isCrit ? 'crit' : 'slash');
          this.spawnBurst('enemy', spellColor || (isCrit ? 0xffe46b : 0xffffff), isCrit ? 18 : 11);
          this.enemySprite.setTintFill(0xffffff);
          this.cameras.main.shake(isCrit ? 170 : 90, isCrit ? 0.01 : 0.004);
          this.spawnDamageNumber('enemy', isCrit ? `CRITIQUE ! -${damage}` : `-${damage}`, isCrit ? '#ffe46b' : '#ffffff', isCrit);

          // Classic 75ms SNES hit-stop flash
          this.time.delayedCall(95, () => {
            this.enemySprite.setTint(this.enemySpec.tint);
            this.tweens.add({
              targets: this.heroSprite,
              x: hx,
              duration: 210,
              ease: 'Quad.easeInOut',
              onComplete: () => onDone?.(),
            });
          });
        },
      });
    }

    playHeroHeal({ amount, label = null, color = '#6bff9c', onDone }) {
      bridge.audio.playSfx('heal');
      this.spawnBurst('hero', 0x6bff9c, 14);
      this.spawnDamageNumber('hero', label || `+${amount} PV`, color, false);
      this.time.delayedCall(420, () => onDone?.());
    }

    playEnemyAttack({ damage, parried = false, counterDamage = 0, onDone }) {
      const ex = this.enemyHome.x;
      this.tweens.add({
        targets: this.enemySprite,
        x: this.heroHome.x - 54,
        duration: 200,
        ease: 'Quad.easeIn',
        onComplete: () => {
          if (parried) {
            bridge.audio.playSfx('parry');
            this.spawnBurst('hero', 0x76d6ff, 14);
            this.spawnDamageNumber('hero', 'PARÉ ! 0', '#76d6ff', true);
            this.tweens.add({
              targets: this.enemySprite,
              x: ex,
              duration: 220,
              onComplete: () => {
                if (counterDamage > 0) {
                  this.playHeroStrike({ damage: counterDamage, isCrit: true, onDone });
                } else {
                  onDone?.();
                }
              },
            });
          } else {
            bridge.audio.playSfx('hit');
            this.heroSprite.setTintFill(0xff6b7a);
            this.cameras.main.shake(120, 0.007);
            this.spawnDamageNumber('hero', `-${damage}`, '#ff7c8a', false);
            this.time.delayedCall(110, () => {
              this.heroSprite.clearTint();
              this.tweens.add({
                targets: this.enemySprite,
                x: ex,
                duration: 220,
                onComplete: () => onDone?.(),
              });
            });
          }
        },
      });
    }

    playEnemyDefeat(onDone) {
      bridge.audio.playSfx('victory');
      this.spawnBurst('enemy', 0xffe46b, 22);
      this.tweens.add({
        targets: this.enemySprite,
        alpha: 0,
        scale: 0.2,
        duration: 550,
        onComplete: () => onDone?.(),
      });
    }
  };
}

export class CombatController {
  constructor({ saveState, persist, audio, showToast, getPlayerStats, onBattleEnd }) {
    this.saveState = saveState;
    this.persist = persist;
    this.audio = audio;
    this.showToast = showToast;
    this.getPlayerStats = getPlayerStats;
    this.onBattleEnd = onBattleEnd;

    this.scene = null;
    this.active = false;
    this.busy = false;
    this.enemySpec = null;
    this.enemyHp = 0;
    this.combo = 0;
    this.turnCount = 0;
    this.pendingTelegraph = null;
    this.returnInfo = null;
    this.cleanWordsThisBattle = [];
    this.usedWordsThisBattle = new Set();
    this.recentBattleWords = [];
    this.lastBattleWord = '';
    this.usedIncantations = new Set();
    this.usedTelegraphs = new Set();
    this.phaseTwoTriggered = false;

    this.bindUi();
  }

  bindUi() {
    document.getElementById('btn-cmd-attack').addEventListener('click', () => this.openAttackQuiz());
    document.getElementById('btn-cmd-magic').addEventListener('click', () => this.openMagicMenu());
    document.getElementById('btn-cmd-parry').addEventListener('click', () => this.openParryCheck());
    document.getElementById('btn-cmd-item').addEventListener('click', () => this.openItemMenu());
    document.getElementById('btn-cmd-flee').addEventListener('click', () => this.fleeBattle());
  }

  attachScene(scene, info) {
    this.scene = scene;
    this.active = true;
    this.busy = false;
    this.enemySpec = info.enemySpec;
    this.enemyHp = info.enemySpec.maxHp;
    this.combo = 0;
    this.turnCount = 0;
    this.pendingTelegraph = null;
    this.returnInfo = info;
    this.cleanWordsThisBattle = [];
    this.usedWordsThisBattle = new Set();
    this.usedIncantations = new Set();
    this.usedTelegraphs = new Set();
    this.phaseTwoTriggered = false;

    document.getElementById('hud-bar').classList.add('hidden');
    document.getElementById('touch-controls').classList.add('hidden');
    document.getElementById('battle-ui').classList.remove('hidden');

    this.updateBattleHud();
    this.showCommandDeck(`${this.enemySpec.name} surgit dans la clairière ! Choisissez votre action.`);
  }

  getComboMultiplier() {
    return 1 + Math.min(this.combo, 5) * 0.25; // x1.0 -> x2.25
  }

  updateBattleHud() {
    const p = this.saveState.player;
    document.getElementById('btl-enemy-name').textContent = this.enemySpec.name;
    document.getElementById('btl-enemy-hp-text').textContent = `${Math.max(0, this.enemyHp)}/${this.enemySpec.maxHp}`;
    document.getElementById('btl-enemy-hp-fill').style.width = `${Math.max(0, Math.round((this.enemyHp / this.enemySpec.maxHp) * 100))}%`;

    document.getElementById('btl-hero-lvl').textContent = `Héros · Niv. ${p.level}`;
    document.getElementById('btl-hero-hp-text').textContent = `${p.hp}/${p.maxHp}`;
    document.getElementById('btl-hero-hp-fill').style.width = `${Math.round((p.hp / p.maxHp) * 100)}%`;
    document.getElementById('btl-hero-mp-text').textContent = `${p.mp}/${p.maxMp}`;
    document.getElementById('btl-hero-mp-fill').style.width = `${Math.round((p.mp / p.maxMp) * 100)}%`;

    const mult = this.getComboMultiplier().toFixed(2).replace(/\.00$/, '');
    document.getElementById('btl-combo-text').textContent = `Combo x${mult} (${this.combo})`;
    document.getElementById('btl-combo-fill').style.width = `${Math.min(100, this.combo * 20)}%`;

    const teleEl = document.getElementById('btl-telegraph-badge');
    const parryBtn = document.getElementById('btn-cmd-parry');
    if (this.pendingTelegraph) {
      teleEl.classList.remove('hidden');
      parryBtn.classList.add('snes-btn-primary');
    } else {
      teleEl.classList.add('hidden');
      parryBtn.classList.remove('snes-btn-primary');
    }
  }

  showCommandDeck(promptText) {
    this.busy = false;
    document.getElementById('btl-banner').textContent = promptText;
    document.getElementById('btl-commands').classList.remove('hidden');
    document.getElementById('btl-challenge').classList.add('hidden');
    document.getElementById('btl-challenge').innerHTML = '';
    this.updateBattleHud();
  }

  showChallengeArea(title) {
    document.getElementById('btl-banner').textContent = title;
    document.getElementById('btl-commands').classList.add('hidden');
    const area = document.getElementById('btl-challenge');
    area.innerHTML = '';
    area.classList.remove('hidden');
    return area;
  }

  // ============================================================
  // 1. ⚔️ ATTACK (Vocab Strike — draws heavily from flagged vocab!)
  // ============================================================
  openAttackQuiz() {
    if (this.busy) return;
    this.audio.playSfx('blip');
    const excludeSet = new Set([...this.usedWordsThisBattle, ...this.recentBattleWords.slice(-5)]);
    const q = getBattleVocabQuestion(this.saveState, excludeSet, this.lastBattleWord);
    this.usedWordsThisBattle.add(q.fr);
    this.lastBattleWord = q.fr;
    this.recentBattleWords.push(q.fr);
    if (this.recentBattleWords.length > 10) this.recentBattleWords = this.recentBattleWords.slice(-10);

    const startedAt = performance.now();
    const spokenPrompt = `Que signifie « ${q.fr} » ?`;

    const area = this.showChallengeArea(
      q.fromFlagged ? '⚔️ Frappe Vocabulaire (📌 Mot suivi !)' : '⚔️ Frappe Vocabulaire'
    );

    const promptRow = document.createElement('div');
    promptRow.className = 'btl-word-prompt';
    promptRow.innerHTML = `<span>Que signifie « <strong>${q.fr}</strong> » ?</span>`;
    const spk = document.createElement('button');
    spk.className = 'btn-mini';
    spk.textContent = '🔊';
    spk.addEventListener('click', () => this.audio.speak(spokenPrompt, { voiceName: 'Aoede', rate: 0.92 }));
    promptRow.appendChild(spk);
    area.appendChild(promptRow);

    // Speak full French sentence so words like 'ranger' are NEVER pronounced in English!
    this.audio.speak(spokenPrompt, { voiceName: 'Aoede', rate: 1.0 });

    const grid = document.createElement('div');
    grid.className = 'btl-choice-grid';
    for (const opt of q.options) {
      const btn = document.createElement('button');
      btn.className = 'snes-btn';
      btn.textContent = opt;
      btn.addEventListener('click', () => {
        if (this.busy) return;
        this.busy = true;
        this.audio.stopVoice();
        const elapsed = performance.now() - startedAt;
        const stats = this.getPlayerStats();

        if (opt === q.correct) {
          this.combo += 1;
          this.cleanWordsThisBattle.push(q.fr);
          const fastBonus = elapsed < 4500 ? 1.15 : 1.0;
          const isCrit = Math.random() < 0.15 + this.combo * 0.08;
          const dmg = Math.max(
            6,
            Math.round((stats.atk + Math.floor(Math.random() * 4)) * this.getComboMultiplier() * fastBonus * (isCrit ? 1.45 : 1.0))
          );
          this.enemyHp = Math.max(0, this.enemyHp - dmg);
          this.updateBattleHud();
          this.scene.playHeroStrike({
            damage: dmg,
            isCrit,
            onDone: () => this.afterPlayerAction(),
          });
        } else {
          this.combo = 0;
          flagWord(this.saveState, { surface: q.fr, lemma: q.fr, translation: q.correct });
          this.persist();
          this.audio.playSfx('miss');
          this.updateBattleHud();
          this.showToast(`❌ « ${q.fr} » = ${q.correct} (ajouté aux mots suivis !)`);
          setTimeout(() => this.enemyTurn(), 750);
        }
      });
      grid.appendChild(btn);
    }
    area.appendChild(grid);
  }

  // ============================================================
  // 2. ✨ MAGIC (Incantation — Fill-in-the-Blank Phrase Construction)
  // ============================================================
  openMagicMenu() {
    if (this.busy) return;
    this.audio.playSfx('blip');
    const area = this.showChallengeArea('✨ Choisissez une Incantation');
    const p = this.saveState.player;

    const list = document.createElement('div');
    list.className = 'btl-choice-grid';

    for (const sp of SPELLS) {
      const locked = this.combo < sp.minCombo;
      const noMp = p.mp < sp.mp;
      const btn = document.createElement('button');
      btn.className = 'snes-btn';
      btn.disabled = locked || noMp;
      btn.innerHTML = `${sp.name} (${sp.mp} PM)<div class="item-desc">${locked ? `Combo x${sp.minCombo}+ requis` : sp.desc}</div>`;
      btn.addEventListener('click', () => this.openSpellChallenge(sp));
      list.appendChild(btn);
    }
    area.appendChild(list);

    const back = document.createElement('button');
    back.className = 'snes-btn';
    back.textContent = '↩ Retour';
    back.addEventListener('click', () => this.showCommandDeck('Choisissez votre action.'));
    area.appendChild(back);
  }

  openSpellChallenge(spell) {
    this.audio.playSfx('blip');
    let incPool = INCANTATION_POOL.filter((x) => !this.usedIncantations.has(x.template));
    if (!incPool.length) { this.usedIncantations.clear(); incPool = INCANTATION_POOL; }
    const tc = incPool[Math.floor(Math.random() * incPool.length)];
    this.usedIncantations.add(tc.template);
    const area = this.showChallengeArea(`✨ Incantation : ${spell.name} — Complétez la phrase !`);

    const parts = tc.template.split('___');
    const filled = [null, null];

    const sentenceBox = document.createElement('div');
    sentenceBox.className = 'tile-sentence';
    const bankBox = document.createElement('div');
    bankBox.className = 'tile-bank';

    const allWords = [...tc.answers, ...tc.distractors].sort(() => Math.random() - 0.5);

    const render = () => {
      sentenceBox.innerHTML = '';
      for (let i = 0; i < parts.length; i++) {
        sentenceBox.appendChild(document.createTextNode(parts[i]));
        if (i < 2) {
          const slot = document.createElement('button');
          slot.type = 'button';
          slot.className = filled[i] ? 'tile-slot filled' : 'tile-slot';
          slot.textContent = filled[i] || '_____';
          slot.addEventListener('click', () => { filled[i] = null; render(); });
          sentenceBox.appendChild(slot);
        }
      }
      bankBox.innerHTML = '';
      for (const w of allWords) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'tile-chip';
        chip.textContent = w;
        chip.disabled = filled.includes(w);
        chip.addEventListener('click', () => {
          const empty = filled.indexOf(null);
          if (empty !== -1) { filled[empty] = w; this.audio.playSfx('blip'); render(); }
        });
        bankBox.appendChild(chip);
      }
    };
    render();

    const row = document.createElement('div');
    row.className = 'btn-row';
    const castBtn = document.createElement('button');
    castBtn.className = 'snes-btn snes-btn-primary';
    castBtn.textContent = `✨ Lancer ${spell.name}`;
    castBtn.addEventListener('click', () => {
      if (filled.some((x) => !x)) return this.showToast('Placez les 2 mots !');
      if (this.busy) return;
      this.busy = true;
      this.saveState.player.mp = Math.max(0, this.saveState.player.mp - spell.mp);

      const ok = forgivingEquals(filled[0], tc.answers[0]) && forgivingEquals(filled[1], tc.answers[1]);
      if (ok) {
        this.combo += 1;
        this.updateBattleHud();
        if (spell.id === 'heal') {
          const gain = Math.min(28 + this.combo * 3, this.saveState.player.maxHp - this.saveState.player.hp);
          this.saveState.player.hp += gain;
          this.persist();
          this.updateBattleHud();
          this.scene.playHeroHeal({ amount: gain, onDone: () => this.enemyTurn() });
        } else {
          const stats = this.getPlayerStats();
          const dmg = Math.round((stats.atk + 5) * spell.power * this.getComboMultiplier());
          this.enemyHp = Math.max(0, this.enemyHp - dmg);
          this.persist();
          this.updateBattleHud();
          this.scene.playHeroStrike({
            damage: dmg,
            isCrit: this.combo >= 2,
            spellColor: spell.color,
            onDone: () => this.afterPlayerAction(),
          });
        }
      } else {
        this.combo = 0;
        this.audio.playSfx('miss');
        this.persist();
        this.updateBattleHud();
        this.showToast(`Sort manqué ! Réponse : « ${tc.answers[0]} … ${tc.answers[1]} »`);
        setTimeout(() => this.enemyTurn(), 800);
      }
    });

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'snes-btn';
    cancelBtn.textContent = '↩ Retour';
    cancelBtn.addEventListener('click', () => this.openMagicMenu());

    row.appendChild(castBtn);
    row.appendChild(cancelBtn);
    area.appendChild(sentenceBox);
    area.appendChild(bankBox);
    area.appendChild(row);
  }

  // ============================================================
  // 3. 🛡️ PARRY / GUARD (Spoken French ONLY Listening Check!)
  // ============================================================
  openParryCheck() {
    if (this.busy) return;
    this.audio.playSfx('blip');
    let tPool = TELEGRAPH_POOL.filter((x) => !this.usedTelegraphs.has(x.speech));
    if (!tPool.length) { this.usedTelegraphs.clear(); tPool = TELEGRAPH_POOL; }
    const tele = this.pendingTelegraph || tPool[Math.floor(Math.random() * tPool.length)];
    this.usedTelegraphs.add(tele.speech);
    this.pendingTelegraph = tele;

    const area = this.showChallengeArea("🛡️ Parade auditive — Écoutez la menace ennemie (texte caché) !");

    const audioBar = document.createElement('div');
    audioBar.className = 'btn-row';
    const replayBtn = document.createElement('button');
    replayBtn.className = 'snes-btn';
    replayBtn.textContent = '🔊 Réécouter (1x)';
    replayBtn.addEventListener('click', () => this.audio.speak(tele.speech, { voiceName: 'Boss', rate: 1.0 }));

    const slowBtn = document.createElement('button');
    slowBtn.className = 'snes-btn';
    slowBtn.textContent = '🐢 Lent (0.8x)';
    slowBtn.addEventListener('click', () => this.audio.speak(tele.speech, { voiceName: 'Boss', rate: 0.8 }));

    audioBar.appendChild(replayBtn);
    audioBar.appendChild(slowBtn);
    area.appendChild(audioBar);

    // Speak enemy telegraph immediately (audio-only!)
    this.audio.speak(tele.speech, { voiceName: 'Boss', rate: 1.0 });

    const stances = [
      { id: 'high',    label: '⬆️ Garde Haute',      sub: "Bloque une attaque d'en haut / du ciel" },
      { id: 'jump',    label: '🦘 Esquive Saut',     sub: 'Évite une attaque au ras du sol' },
      { id: 'counter', label: '🛡️ Contre Frontal',  sub: 'Stoppe une charge droit devant' },
    ];

    const grid = document.createElement('div');
    grid.className = 'choice-stack';
    for (const st of stances) {
      const btn = document.createElement('button');
      btn.className = 'snes-btn choice-btn';
      btn.innerHTML = `<strong>${st.label}</strong> <span class="item-desc">— ${st.sub}</span>`;
      btn.addEventListener('click', () => {
        if (this.busy) return;
        this.busy = true;
        this.audio.stopVoice();
        const ok = st.id === tele.stance;
        this.pendingTelegraph = null;

        if (ok) {
          this.combo += 2; // Big reward for listening check!
          const stats = this.getPlayerStats();
          const counterDmg = Math.round((stats.atk + 3) * this.getComboMultiplier());
          this.enemyHp = Math.max(0, this.enemyHp - counterDmg);
          this.updateBattleHud();
          this.showToast(`🛡️ Parade parfaite ! (« ${tele.speech} »)`);
          this.scene.playEnemyAttack({
            damage: 0,
            parried: true,
            counterDamage: counterDmg,
            onDone: () => this.afterPlayerAction(true),
          });
        } else {
          this.combo = 0;
          const stats = this.getPlayerStats();
          const dmg = Math.max(3, Math.round(this.enemySpec.atk * 1.35) - stats.def);
          this.saveState.player.hp = Math.max(0, this.saveState.player.hp - dmg);
          this.persist();
          this.updateBattleHud();
          this.showToast(`💥 Mauvaise posture ! Il a dit : « ${tele.speech} »`);
          this.scene.playEnemyAttack({
            damage: dmg,
            parried: false,
            onDone: () => this.checkHeroAlive(),
          });
        }
      });
      grid.appendChild(btn);
    }
    area.appendChild(grid);
  }

  // ============================================================
  // 4. 🧪 ITEMS IN BATTLE
  // ============================================================
  openItemMenu() {
    if (this.busy) return;
    this.audio.playSfx('blip');
    const area = this.showChallengeArea('🧪 Utiliser un objet');
    const inv = this.saveState.inventory;

    const items = [
      { key: 'potion',      label: '🧪 Potion de soin (+25 PV)',      qty: inv.potion || 0,      hp: 25, mp: 0 },
      { key: 'hiPotion',    label: '🏺 Grande Potion (+55 PV)',       qty: inv.hiPotion || 0,    hp: 55, mp: 0 },
      { key: 'ether',       label: '💧 Éther clair (+15 PM)',         qty: inv.ether || 0,       hp: 0,  mp: 15 },
    ];

    const list = document.createElement('div');
    list.className = 'choice-stack';
    for (const it of items) {
      const btn = document.createElement('button');
      btn.className = 'snes-btn choice-btn';
      btn.disabled = it.qty <= 0;
      btn.textContent = `${it.label} — Qté : ${it.qty}`;
      btn.addEventListener('click', () => {
        if (this.busy) return;
        this.busy = true;
        inv[it.key] -= 1;
        const p = this.saveState.player;
        if (it.hp) {
          const g = Math.min(it.hp, p.maxHp - p.hp);
          p.hp += g;
          this.persist();
          this.updateBattleHud();
          this.scene.playHeroHeal({ amount: g, onDone: () => this.enemyTurn() });
        } else {
          const g = Math.min(it.mp, p.maxMp - p.mp);
          p.mp += g;
          this.persist();
          this.updateBattleHud();
          this.scene.playHeroHeal({ amount: g, label: `+${g} PM`, color: '#7bc4ff', onDone: () => this.enemyTurn() });
        }
      });
      list.appendChild(btn);
    }
    area.appendChild(list);

    const back = document.createElement('button');
    back.className = 'snes-btn';
    back.textContent = '↩ Retour';
    back.addEventListener('click', () => this.showCommandDeck('Choisissez votre action.'));
    area.appendChild(back);
  }

  afterPlayerAction(skipEnemyTurn = false) {
    if (this.enemyHp <= 0) {
      this.handleVictory();
      return;
    }
    // Seigneur Malakor Phase 2 Transformation at 50% HP!
    if (this.enemySpec.isFinalBoss && !this.phaseTwoTriggered && this.enemyHp <= this.enemySpec.maxHp * 0.5) {
      this.phaseTwoTriggered = true;
      this.scene.playPhaseTwoAura();
      const taunt = "Tu oses braver la brume ?! Le Serment Silencieux ne te sauvera pas !";
      this.showToast(`⚡ Malakor Déchaîné : « ${taunt} »`);
      this.audio.speak(taunt, { voiceName: 'Malakor', rate: 1.0 });
      this.pendingTelegraph = TELEGRAPH_POOL[TELEGRAPH_POOL.length - 3];
      setTimeout(() => {
        this.showCommandDeck("⚠️ MALAKOR DÉCHAÎNÉ charge une attaque dévastatrice ! Utilisez 🛡️ Parer !");
      }, 900);
      return;
    }
    if (skipEnemyTurn) {
      this.prepareNextPlayerTurn();
    } else {
      this.enemyTurn();
    }
  }

  enemyTurn() {
    if (!this.active) return;
    this.turnCount += 1;

    // If enemy had charged a heavy attack and player didn't parry, it hits harder!
    const stats = this.getPlayerStats();
    const isHeavy = Boolean(this.pendingTelegraph);
    this.pendingTelegraph = null;

    const raw = isHeavy ? Math.round(this.enemySpec.atk * 1.45) : this.enemySpec.atk + Math.floor(Math.random() * 3);
    const dmg = Math.max(2, raw - stats.def);
    this.saveState.player.hp = Math.max(0, this.saveState.player.hp - dmg);
    this.persist();
    this.updateBattleHud();

    this.scene.playEnemyAttack({
      damage: dmg,
      parried: false,
      onDone: () => this.checkHeroAlive(),
    });
  }

  checkHeroAlive() {
    if (this.saveState.player.hp <= 0) {
      this.handleDefeat();
    } else {
      this.prepareNextPlayerTurn();
    }
  }

  prepareNextPlayerTurn() {
    // Every 2nd turn (or 45% chance), enemy telegraphs a heavy spoken French attack!
    if (this.turnCount % 2 === 1 || Math.random() < 0.4) {
      let tp = TELEGRAPH_POOL.filter((x) => !this.usedTelegraphs.has(x.speech));
      if (!tp.length) { this.usedTelegraphs.clear(); tp = TELEGRAPH_POOL; }
      this.pendingTelegraph = tp[Math.floor(Math.random() * tp.length)];
      this.showCommandDeck("⚠️ L'ennemi prépare une attaque puissante ! Utilisez 🛡️ Parer pour écouter sa menace !");
    } else {
      this.pendingTelegraph = null;
      this.showCommandDeck("À vous de jouer !");
    }
  }

  handleVictory() {
    this.busy = true;
    const p = this.saveState.player;
    p.gold += this.enemySpec.gold;
    p.xp += this.enemySpec.xp;
    this.saveState.linguistics.xp = Math.min(1000, (this.saveState.linguistics.xp || 0) + (this.enemySpec.isBoss ? 30 : 15));

    // Credit organic spaced repetition for clean vocab strikes!
    const mastered = recordCleanEncounters(this.saveState, this.cleanWordsThisBattle, new Set());

    // RPG Level-up check
    let leveledUp = false;
    while (p.xp >= p.level * 45) {
      p.xp -= p.level * 45;
      p.level += 1;
      p.maxHp += 6;
      p.maxMp += 3;
      p.hp = p.maxHp;
      p.mp = p.maxMp;
      leveledUp = true;
    }
    this.persist();

    this.scene.playEnemyDefeat(() => {
      const area = this.showChallengeArea(`🏆 Victoire contre ${this.enemySpec.name} !`);
      const summary = document.createElement('div');
      summary.className = 'tile-sentence';
      summary.innerHTML =
        `🪙 +${this.enemySpec.gold} or · ⭐ +${this.enemySpec.xp} XP Combat` +
        (leveledUp ? `<br><strong>🎉 NIVEAU ${p.level} ATTEINT ! (+6 PV max, +3 PM max, PV/PM restaurés)</strong>` : '') +
        (mastered.length ? `<br>🌟 Maîtrisé : ${mastered.map((m) => m.lemma).join(', ')}` : '');
      area.appendChild(summary);

      const cont = document.createElement('button');
      cont.className = 'snes-btn snes-btn-primary';
      cont.textContent = '▶ Retourner sur la carte';
      cont.addEventListener('click', () => this.exitBattle({ won: true, enemyId: this.enemySpec.id, storyBoss: this.enemySpec.storyBoss || null }));
      area.appendChild(cont);
    });
  }

  handleDefeat() {
    this.busy = true;
    const area = this.showChallengeArea('💫 Vous avez perdu connaissance…');
    const msg = document.createElement('div');
    msg.className = 'tile-sentence';
    msg.textContent = "Gaspard vous ramène sain et sauf à L'Auberge du Griffon pour récupérer vos forces.";
    area.appendChild(msg);

    const cont = document.createElement('button');
    cont.className = 'snes-btn snes-btn-primary';
    cont.textContent = "🏰 Retour à l'Auberge";
    cont.addEventListener('click', () => {
      this.saveState.player.hp = this.saveState.player.maxHp;
      this.saveState.player.mp = this.saveState.player.maxMp;
      this.persist();
      this.exitBattle({ won: false, rescuedToInn: true });
    });
    area.appendChild(cont);
  }

  fleeBattle() {
    if (this.busy) return;
    this.audio.stopVoice();
    this.audio.playSfx('portal');
    this.showToast('🏃 Vous prenez la fuite prudemment !');
    this.exitBattle({ won: false, fled: true });
  }

  exitBattle(result) {
    this.active = false;
    this.busy = false;
    this.audio.stopVoice();
    document.getElementById('battle-ui').classList.add('hidden');
    document.getElementById('hud-bar').classList.remove('hidden');
    document.getElementById('touch-controls').classList.remove('hidden');
    this.onBattleEnd?.({ ...result, ...this.returnInfo });
  }
}
