// Phase 7: Ground-Up Elevated 3/4 Battle Arena (Chromebook + Phone), Dynamic FX, Autonomous Party, Audio-Only Lesson Parry & Victory Summary
import { getBattleVocabQuestion, flagWord, recordCleanEncounters } from './vocab.js';
import { forgivingEquals } from './dialogue.js';
import { COMPANIONS } from './world.js';

export const ENEMIES = {
  slime: {
    id: 'slime', name: 'Slime vert', sprite: 'slime', anim: 'slime-hop',
    maxHp: 46, atk: 8, xp: 22, gold: 16, tint: 0xffffff, scaleMul: 0.92, isBoss: false,
    drops: [{ key: 'potion', name: '🧪 Boisson soin', chance: 0.35 }],
  },
  mist_slime: {
    id: 'mist_slime', name: 'Slime gris', sprite: 'slime', anim: 'slime-hop',
    maxHp: 62, atk: 11, xp: 32, gold: 24, tint: 0x9fa8ff, scaleMul: 1.0, isBoss: false,
    drops: [{ key: 'potion', name: '🧪 Boisson soin', chance: 0.30 }, { key: 'ether', name: '💧 Boisson énergie', chance: 0.20 }],
  },
  king_slime: {
    id: 'king_slime', name: 'Chef Slime', sprite: 'slime', anim: 'slime-hop',
    maxHp: 110, atk: 14, xp: 75, gold: 65, tint: 0xd980ff, scaleMul: 1.32, isBoss: true, storyBoss: 'king_slime',
    drops: [{ key: 'hiPotion', name: '🏺 Grande boisson soin', chance: 1.0 }],
  },
  harbor_slime: {
    id: 'harbor_slime', name: 'Slime du port', sprite: 'slime', anim: 'slime-hop',
    maxHp: 78, atk: 13, xp: 40, gold: 30, tint: 0x6ce5ff, scaleMul: 1.02, isBoss: false,
    drops: [{ key: 'ether', name: '💧 Boisson énergie', chance: 0.35 }],
  },
  abyssal_boss: {
    id: 'abyssal_boss', name: 'Monstre du lac', sprite: 'slime', anim: 'slime-hop',
    maxHp: 145, atk: 17, xp: 95, gold: 85, tint: 0x3ad1ff, scaleMul: 1.4, isBoss: true, storyBoss: 'abyssal_boss',
    drops: [{ key: 'hiPotion', name: '🏺 Grande boisson soin', chance: 1.0 }],
  },
  shadow_wraith: {
    id: 'shadow_wraith', name: 'Ombre bizarre', sprite: 'shadow', anim: 'shadow-float',
    maxHp: 96, atk: 16, xp: 52, gold: 42, tint: 0xffffff, scaleMul: 1.06, isBoss: false,
    drops: [{ key: 'ether', name: '💧 Boisson énergie', chance: 0.38 }],
  },
  ruin_knight: {
    id: 'ruin_knight', name: 'Gardien des ruines', sprite: 'shadow', anim: 'shadow-float',
    maxHp: 175, atk: 20, xp: 120, gold: 110, tint: 0xff9ec4, scaleMul: 1.36, isBoss: true, storyBoss: 'ruin_knight',
    drops: [{ key: 'hiPotion', name: '🏺 Grande boisson soin', chance: 1.0 }],
  },
  summit_shade: {
    id: 'summit_shade', name: 'Ombre du sommet', sprite: 'shadow', anim: 'shadow-float',
    maxHp: 120, atk: 19, xp: 68, gold: 55, tint: 0x9ef0ff, scaleMul: 1.15, isBoss: false,
    drops: [{ key: 'hiPotion', name: '🏺 Grande boisson soin', chance: 0.30 }, { key: 'ether', name: '💧 Boisson énergie', chance: 0.30 }],
  },
  malakor: {
    id: 'malakor', name: 'Malakor', sprite: 'malakor', anim: 'malakor-idle',
    maxHp: 250, atk: 23, xp: 200, gold: 250, tint: 0xffffff, scaleMul: 1.42, isBoss: true, isFinalBoss: true, storyBoss: 'malakor',
    drops: [{ key: 'hiPotion', name: '🏺 Grande boisson soin', chance: 1.0 }],
  },
};

// Modern everyday French fill-in-the-blank challenges for Special Attacks
const INCANTATION_POOL = [
  { template: "Je ___ très fort pour chasser ce ___ !", answers: ["crie", "brouillard"], distractors: ["mange", "bureau", "dors"] },
  { template: "Il faut ___ vite pour ___ le village.", answers: ["agir", "aider"], distractors: ["dormir", "perdre", "oublier"] },
  { template: "Je suis ___ , je n'ai même pas ___ !", answers: ["prêt", "peur"], distractors: ["faim", "sommeil", "sont"] },
  { template: "Le vent froid ___ sur le ___ du parc.", answers: ["souffle", "chemin"], distractors: ["chante", "lit", "pain"] },
  { template: "Je ___ une idée pour ___ de l'énergie.", answers: ["trouve", "gagner"], distractors: ["casse", "vendre", "cacher"] },
  { template: "Fais bien ___ , le monstre ___ déjà !", answers: ["attention", "arrive"], distractors: ["table", "dort", "mange"] },
  { template: "Grâce à notre ___ , le soleil va ___ bientôt.", answers: ["promesse", "revenir"], distractors: ["chat", "pluie", "fleur"] },
  { template: "J'ai promis de ___ mes ___ jusqu'au bout !", answers: ["défendre", "amis"], distractors: ["chaises", "perdre", "boire"] },
  { template: "En ___ de la montagne, le brouillard va ___ !", answers: ["haut", "partir"], distractors: ["jardin", "manger", "dormir"] },
  { template: "Je ___ un grand coup pour ___ ce combat !", answers: ["donne", "gagner"], distractors: ["cuisine", "dormir", "perdre"] },
];

const SPELLS = [
  { id: 'fire',  name: '🔥 Coup de feu',   mp: 5, power: 1.75, color: 0xff7b38, minCombo: 0, desc: 'Dégâts de feu' },
  { id: 'ice',   name: '❄️ Coup de froid', mp: 6, power: 2.0,  color: 0x76d6ff, minCombo: 0, desc: 'Dégâts de froid' },
  { id: 'heal',  name: '💚 Pause soin',    mp: 5, power: 0,    color: 0x6bff9c, minCombo: 0, desc: 'Rend +28 PV' },
  { id: 'storm', name: '⚡ Super éclair',  mp: 9, power: 2.8,  color: 0xffe46b, minCombo: 2, desc: 'Combo x2+ · Gros dégâts' },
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
      this.arenaObjects = [];
      this.companionSprites = [];
      this.idleTweens = [];
    }

    create() {
      this.isShutDown = false;
      const { width, height } = this.scale;
      this.buildArena(width, height);

      this._onResize = (sz) => {
        if (this.isShutDown) return;
        this.buildArena(sz.width, sz.height);
        this.layoutSprites(sz.width, sz.height);
      };
      this.scale.on('resize', this._onResize);
      this.events.once('shutdown', () => {
        this.isShutDown = true;
        if (this._onResize) this.scale.off('resize', this._onResize);
      });

      // Animated Hero (facing left, row 7 idle = frame 24)
      this.heroSprite = this.add.sprite(0, 0, 'hero', 24).setDepth(14);

      // Animated Enemy / Boss
      const sprKey = this.enemySpec.sprite || 'slime';
      this.enemySprite = this.add.sprite(0, 0, sprKey, 0)
        .setTint(this.enemySpec.tint)
        .setFlipX(sprKey === 'slime')
        .setDepth(12);
      if (this.enemySpec.anim && this.anims.exists(this.enemySpec.anim)) {
        this.enemySprite.play(this.enemySpec.anim);
      }

      // Active Party Companions (up to 2, flanking the Hero in 3/4 diagonal formation!)
      this.companionSprites = [];
      const activeParty = (bridge.saveState.party?.active || []).slice(0, 2);
      for (const compId of activeParty) {
        const meta = COMPANIONS[compId];
        if (!meta || !this.textures.exists(meta.sprite)) continue;
        // Left-facing frame for 32x32 humanoids is 12; cats/sloth use frame 0 + flipX to face enemy on left!
        const startFrame = meta.isCat ? 0 : 12;
        const spr = this.add.sprite(0, 0, meta.sprite, startFrame).setDepth(13);
        if (meta.isCat) {
          spr.setFlipX(true);
          if (meta.idleAnim && this.anims.exists(meta.idleAnim)) spr.play(meta.idleAnim);
        }
        const shadow = this.add.ellipse(0, 0, 44, 14, 0x050912, 0.44).setDepth(6);
        const tag = this.add.text(0, 0, meta.name, {
          fontFamily: 'Trebuchet MS, sans-serif', fontSize: '11px', fontStyle: 'bold',
          color: '#d4ffe3', stroke: '#080b18', strokeThickness: 3,
        }).setOrigin(0.5).setDepth(18);
        this.companionSprites.push({ id: compId, meta, sprite: spr, shadow, tag, home: { x: 0, y: 0 } });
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

    computeStageMetrics(w, h) {
      const width = w || this.scale?.width || window.innerWidth || 360;
      const height = h || this.scale?.height || window.innerHeight || 640;
      const isWide = width >= 720;
      // Reserve clean space for top bars (~85px) and bottom command deck (~36% wide, ~42% tall phone)
      const stageTop = Math.max(76, height * 0.12);
      const stageBot = height * (isWide ? 0.62 : 0.56);
      const stageMidY = (stageTop + stageBot) * 0.52;
      const horizonY = stageTop + (stageBot - stageTop) * 0.26;
      // Scale sprites cleanly to viewport so Chromebook feels bold & phone stays crisp!
      const baseScale = Math.max(2.1, Math.min(3.9, (stageBot - stageTop) / 108));
      return { width, height, isWide, stageTop, stageBot, stageMidY, horizonY, baseScale };
    }

    buildArena(w, h) {
      if (Array.isArray(this.arenaObjects)) {
        for (const obj of this.arenaObjects) {
          try { obj.destroy(); } catch (_) {}
        }
      }
      this.arenaObjects = [];

      const m = this.computeStageMetrics(w, h);
      const reg = this.returnRegion || 'foret';
      const palettes = {
        foret: {
          skyTop: 0x0f1a3d, skyBot: 0x264c5e, moon: 0xfff5cc,
          farHill: 0x162f3b, nearHill: 0x1c4238,
          groundNear: 0x1f4931, groundFar: 0x2e6b43,
          ringOuter: 0x3b844e, ringInner: 0x4ca15d, rim: 0x8be68c,
          mote: 0xc8ff9e,
        },
        port: {
          skyTop: 0x0d1d3b, skyBot: 0x24557a, moon: 0xdff6ff,
          farHill: 0x143352, nearHill: 0x194266,
          groundNear: 0x1c4666, groundFar: 0x2a668a,
          ringOuter: 0x6f4d32, ringInner: 0x8d6342, rim: 0xd9b382,
          mote: 0xc9f2ff,
        },
        ruines: {
          skyTop: 0x120b24, skyBot: 0x391e59, moon: 0xe3b8ff,
          farHill: 0x211438, nearHill: 0x2f1d4d,
          groundNear: 0x241e38, groundFar: 0x382f54,
          ringOuter: 0x493f6b, ringInner: 0x5d5285, rim: 0xc79eff,
          mote: 0xd896ff,
        },
        cime: {
          skyTop: 0x0c0820, skyBot: 0x431c59, moon: 0xffd4eb,
          farHill: 0x1e1936, nearHill: 0x2c284a,
          groundNear: 0x3c4360, groundFar: 0x5d6688,
          ringOuter: 0x6e789c, ringInner: 0x8a95ba, rim: 0xdcf4ff,
          mote: 0xebf8ff,
        },
      };
      const pal = palettes[reg] || palettes.foret;
      const track = (obj) => { this.arenaObjects.push(obj); return obj; };

      // 1. Deep atmospheric sky gradient
      const sky = track(this.add.graphics().setDepth(0));
      sky.fillGradientStyle(pal.skyTop, pal.skyTop, pal.skyBot, pal.skyBot, 1);
      sky.fillRect(0, 0, m.width, m.height);

      // Subtle twinkling stars in upper sky
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 97 + 31) % 100) / 100 * m.width;
        const sy = ((i * 53 + 17) % 100) / 100 * (m.horizonY * 0.88);
        const st = track(this.add.circle(sx, sy, (i % 2) ? 1.4 : 2.1, pal.moon, 0.55).setDepth(1));
        this.tweens.add({ targets: st, alpha: 0.15, duration: 1400 + (i % 5) * 350, yoyo: true, repeat: -1 });
      }

      // Moon glow
      track(this.add.circle(m.width * 0.2, m.horizonY * 0.55, 42, pal.moon, 0.14).setDepth(1));
      track(this.add.circle(m.width * 0.2, m.horizonY * 0.55, 22, pal.moon, 0.86).setDepth(1));

      // 2. Layered parallax background silhouettes (elevated horizon!)
      const bg = track(this.add.graphics().setDepth(2));
      bg.fillStyle(pal.farHill, 1);
      for (let x = -40; x < m.width + 80; x += 90) {
        const hh = 34 + ((x * 7) % 28);
        bg.fillEllipse(x + 45, m.horizonY + 8, 120, hh * 2);
      }

      bg.fillStyle(pal.nearHill, 1);
      if (reg === 'ruines' || reg === 'cime') {
        for (let x = 18; x < m.width + 40; x += 78) {
          const ph = 42 + ((x * 13) % 44);
          bg.fillRect(x, m.horizonY - ph + 14, 20, ph);
          bg.fillRect(x - 4, m.horizonY - ph + 10, 28, 6);
        }
      } else {
        for (let x = -20; x < m.width + 40; x += 42) {
          const th = 44 + ((x * 17) % 34);
          bg.fillTriangle(x, m.horizonY + 12, x + 24, m.horizonY + 12 - th, x + 48, m.horizonY + 12);
        }
      }

      // 3. Elevated 3/4 Perspective Ground Plane (depth-graded from horizon down to bottom)
      const ground = track(this.add.graphics().setDepth(3));
      ground.fillGradientStyle(pal.groundFar, pal.groundFar, pal.groundNear, pal.groundNear, 1);
      ground.fillRect(0, m.horizonY, m.width, m.height - m.horizonY);

      // Subtle perspective horizon bands for true 3/4 depth!
      const bandCount = 6;
      for (let i = 0; i < bandCount; i++) {
        const t = i / bandCount;
        const by = m.horizonY + Math.pow(t, 1.45) * (m.height - m.horizonY);
        ground.fillStyle(0xffffff, 0.035);
        ground.fillRect(0, by, m.width, 2);
      }

      // Dramatic 3/4 tilted battleground arena oval right in the action zone!
      const arenaW = Math.min(m.width * 0.90, 820);
      const arenaH = Math.max(108, (m.stageBot - m.horizonY) * 0.72);
      const arenaY = m.stageMidY + 18;
      ground.fillStyle(0x060b14, 0.34);
      ground.fillEllipse(m.width * 0.5, arenaY + 8, arenaW + 14, arenaH + 10);
      ground.fillStyle(pal.ringOuter, 0.92);
      ground.fillEllipse(m.width * 0.5, arenaY, arenaW, arenaH);
      ground.fillStyle(pal.ringInner, 0.86);
      ground.fillEllipse(m.width * 0.5, arenaY - 2, arenaW * 0.82, arenaH * 0.72);
      ground.lineStyle(2, pal.rim, 0.32);
      ground.strokeEllipse(m.width * 0.5, arenaY, arenaW * 0.92, arenaH * 0.86);

      // 4. Region ambient battle particles (floating fireflies / mist / embers / snow)
      for (let i = 0; i < 14; i++) {
        const px = ((i * 83 + 19) % 100) / 100 * m.width;
        const py = m.stageTop + (((i * 61 + 29) % 100) / 100) * (m.stageBot - m.stageTop);
        const mote = track(this.add.circle(px, py, 2.2, pal.mote, 0.55).setDepth(16));
        this.tweens.add({
          targets: mote,
          x: px + (i % 2 ? 26 : -26),
          y: py + (reg === 'cime' ? 28 : -22),
          alpha: 0.12,
          duration: 2100 + (i % 4) * 500,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }

      // 5. Dynamic Shadows (positioned by layoutSprites)
      this.enemyShadow = track(this.add.ellipse(0, 0, 92, 26, 0x050912, 0.48).setDepth(6));
      this.heroShadow = track(this.add.ellipse(0, 0, 74, 22, 0x050912, 0.48).setDepth(6));
    }

    layoutSprites(w, h) {
      if (this.isShutDown) return;
      const m = this.computeStageMetrics(w, h);
      const spread = Math.min(m.width * 0.23, 230);
      const ex = m.width * 0.5 - spread;
      const ey = m.stageMidY - 8;
      const hx = m.width * 0.5 + spread * 0.88;
      const hy = m.stageMidY + 18;

      this.enemyHome = { x: ex, y: ey };
      this.heroHome = { x: hx, y: hy };

      const heroScale = m.baseScale;
      const enemyScale = m.baseScale * (this.enemySpec.scaleMul || 1.0);

      if (this.enemySprite?.active) {
        this.enemySprite.setPosition(ex, ey).setScale(enemyScale);
      }
      if (this.heroSprite?.active) {
        this.heroSprite.setPosition(hx, hy).setScale(heroScale);
      }
      if (this.enemyShadow?.active) {
        this.enemyShadow.setPosition(ex, ey + enemyScale * 14).setDisplaySize(enemyScale * 34, enemyScale * 10);
      }
      if (this.heroShadow?.active) {
        this.heroShadow.setPosition(hx, hy + heroScale * 12).setDisplaySize(heroScale * 26, heroScale * 8);
      }

      // Diagonal 3/4 flanking formation for active companions!
      const compScale = m.baseScale * 1.18; // 32x32 companion sprites match 64x64 hero nicely!
      const slots = [
        { dx: heroScale * 16, dy: -heroScale * 13 }, // slightly behind & up-right
        { dx: heroScale * 20, dy: heroScale * 11 },  // slightly behind & down-right
      ];
      this.companionSprites.forEach((c, idx) => {
        const sl = slots[idx] || slots[0];
        const cx = Math.min(m.width - 34, hx + sl.dx);
        const cy = hy + sl.dy;
        c.home = { x: cx, y: cy };
        if (c.sprite?.active) c.sprite.setPosition(cx, cy).setScale(compScale);
        if (c.shadow?.active) c.shadow.setPosition(cx, cy + compScale * 9).setDisplaySize(compScale * 14, compScale * 4.5);
        if (c.tag?.active) c.tag.setPosition(cx, cy - compScale * 15);
      });
    }

    ensureHomes() {
      if (!this.heroHome || !this.enemyHome) {
        this.layoutSprites(this.scale?.width, this.scale?.height);
      }
    }

    playPhaseTwoAura() {
      this.ensureHomes();
      bridge.audio.playSfx('boss_roar');
      this.cameras.main.flash(360, 210, 90, 255);
      this.cameras.main.shake(280, 0.015);
      this.spawnRing('enemy', 0xd980ff, 95);
      this.spawnBurst('enemy', 0xd980ff, 26);
      this.enemySprite.setTint(0xff96d4);
      this.spawnDamageNumber('enemy', '⚡ PHASE 2 — SUPER ÉNERVÉ !', '#ff96d4', true);
    }

    spawnDamageNumber(target, text, color = '#ffffff', big = false, customPos = null) {
      this.ensureHomes();
      const pos = customPos || (target === 'enemy' ? this.enemyHome : this.heroHome);
      const label = this.add.text(pos.x, pos.y - 34, text, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: big ? '24px' : '18px',
        fontStyle: 'bold',
        color,
        stroke: '#080b18',
        strokeThickness: 5,
      }).setOrigin(0.5).setDepth(42);
      this.tweens.add({
        targets: label,
        y: label.y - 46,
        alpha: 0,
        duration: 1000,
        ease: 'Cubic.easeOut',
        onComplete: () => label.destroy(),
      });
    }

    spawnQuipBubble(pos, text) {
      const bubble = this.add.text(pos.x, pos.y - 44, `« ${text} »`, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fff6d6',
        backgroundColor: 'rgba(14, 22, 54, 0.92)',
        padding: { x: 6, y: 3 },
      }).setOrigin(0.5).setDepth(44);
      this.tweens.add({
        targets: bubble,
        y: bubble.y - 16,
        alpha: 0,
        delay: 620,
        duration: 380,
        onComplete: () => bubble.destroy(),
      });
    }

    spawnBurst(target, color = 0xffe46b, count = 14, customPos = null) {
      this.ensureHomes();
      const pos = customPos || (target === 'enemy' ? this.enemyHome : this.heroHome);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count;
        const p = this.add.circle(pos.x, pos.y, 4.8, color, 0.95).setDepth(35);
        this.tweens.add({
          targets: p,
          x: pos.x + Math.cos(angle) * (36 + Math.random() * 28),
          y: pos.y + Math.sin(angle) * (26 + Math.random() * 22),
          alpha: 0,
          scale: 0.2,
          duration: 420,
          onComplete: () => p.destroy(),
        });
      }
    }

    spawnRing(target, color = 0x76d6ff, radius = 64, customPos = null) {
      this.ensureHomes();
      const pos = customPos || (target === 'enemy' ? this.enemyHome : this.heroHome);
      const ring = this.add.circle(pos.x, pos.y, 12, color, 0).setDepth(34);
      ring.setStrokeStyle(4, color, 0.95);
      this.tweens.add({
        targets: ring,
        scale: radius / 12,
        alpha: 0,
        duration: 360,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
    }

    spawnSlashArc(pos, color = 0xffffff, big = false) {
      const g = this.add.graphics().setDepth(36);
      g.lineStyle(big ? 7 : 5, color, 0.95);
      g.beginPath();
      g.arc(pos.x, pos.y, big ? 48 : 36, window.Phaser.Math.DegToRad(-125), window.Phaser.Math.DegToRad(35), false);
      g.strokePath();
      this.tweens.add({
        targets: g,
        alpha: 0,
        scaleX: 1.15,
        duration: 240,
        onComplete: () => g.destroy(),
      });
    }

    spawnLightningBolt(pos) {
      const g = this.add.graphics().setDepth(38);
      g.lineStyle(5, 0xffe46b, 1);
      g.beginPath();
      g.moveTo(pos.x + 12, 0);
      g.lineTo(pos.x - 14, pos.y * 0.35);
      g.lineTo(pos.x + 10, pos.y * 0.65);
      g.lineTo(pos.x - 4, pos.y + 8);
      g.strokePath();
      g.lineStyle(2, 0xffffff, 1);
      g.strokePath();
      this.cameras.main.flash(180, 255, 245, 190);
      this.tweens.add({ targets: g, alpha: 0, duration: 300, onComplete: () => g.destroy() });
    }

    spawnProjectile(fromPos, toPos, color, onHit) {
      const orb = this.add.circle(fromPos.x - 20, fromPos.y - 10, 10, color, 0.95).setDepth(37);
      const glow = this.add.circle(fromPos.x - 20, fromPos.y - 10, 18, color, 0.35).setDepth(36);
      this.tweens.add({
        targets: [orb, glow],
        x: toPos.x,
        y: toPos.y - 6,
        duration: 240,
        ease: 'Quad.easeIn',
        onComplete: () => {
          orb.destroy();
          glow.destroy();
          onHit?.();
        },
      });
    }

    playZoomPunch() {
      if (!this.cameras?.main) return;
      this.cameras.main.zoomTo(1.06, 100);
      this.time.delayedCall(140, () => {
        if (!this.isShutDown && this.cameras?.main) this.cameras.main.zoomTo(1.0, 180);
      });
    }

    playHeroStrike({ damage, isCrit = false, spellId = null, spellColor = null, onDone }) {
      this.ensureHomes();
      const hx = this.heroHome.x;
      const hy = this.heroHome.y;

      const triggerImpact = () => {
        bridge.audio.playSfx(spellColor ? 'spell' : isCrit ? 'crit' : 'slash');
        if (spellId === 'storm') this.spawnLightningBolt(this.enemyHome);
        else if (!spellColor) this.spawnSlashArc(this.enemyHome, isCrit ? 0xffe46b : 0xffffff, isCrit);
        this.spawnRing('enemy', spellColor || (isCrit ? 0xffe46b : 0xffffff), isCrit ? 74 : 52);
        this.spawnBurst('enemy', spellColor || (isCrit ? 0xffe46b : 0xffffff), isCrit ? 20 : 12);

        this.enemySprite.setTintFill(0xffffff);
        // Knockback recoil on enemy
        this.tweens.add({
          targets: this.enemySprite,
          x: this.enemyHome.x - (isCrit ? 18 : 10),
          duration: 85,
          yoyo: true,
        });
        this.cameras.main.shake(isCrit ? 190 : 95, isCrit ? 0.011 : 0.0045);
        if (isCrit) this.playZoomPunch();
        this.spawnDamageNumber('enemy', isCrit ? `CRITIQUE ! -${damage}` : `-${damage}`, isCrit ? '#ffe46b' : '#ffffff', isCrit);

        this.time.delayedCall(110, () => {
          if (this.enemySprite?.active) this.enemySprite.setTint(this.enemySpec.tint);
          this.tweens.add({
            targets: this.heroSprite,
            x: hx,
            y: hy,
            duration: 200,
            ease: 'Quad.easeInOut',
            onComplete: () => onDone?.(),
          });
        });
      };

      if (spellId === 'fire' || spellId === 'ice') {
        this.tweens.add({
          targets: this.heroSprite,
          x: hx - 22,
          duration: 140,
          ease: 'Quad.easeOut',
          onComplete: () => this.spawnProjectile(this.heroHome, this.enemyHome, spellColor, triggerImpact),
        });
      } else {
        this.tweens.add({
          targets: this.heroSprite,
          x: spellColor ? hx - 24 : this.enemyHome.x + 62,
          y: spellColor ? hy : this.enemyHome.y + 4,
          duration: 185,
          ease: 'Quad.easeOut',
          onComplete: triggerImpact,
        });
      }
    }

    playHeroHeal({ amount, label = null, color = '#6bff9c', onDone }) {
      this.ensureHomes();
      bridge.audio.playSfx('heal');
      this.spawnRing('hero', 0x6bff9c, 60);
      this.spawnBurst('hero', 0x6bff9c, 16);
      this.spawnDamageNumber('hero', label || `+${amount} PV`, color, false);
      this.time.delayedCall(420, () => onDone?.());
    }

    playCompanionAction({ compId, quip, kind = 'attack', amount = 0, color = 0xffe46b, onDone }) {
      this.ensureHomes();
      const entry = this.companionSprites.find((c) => c.id === compId);
      if (!entry?.sprite?.active) {
        onDone?.();
        return;
      }

      if (quip) this.spawnQuipBubble(entry.home, quip);

      if (kind === 'heal') {
        this.tweens.add({
          targets: entry.sprite,
          y: entry.home.y - 12,
          duration: 130,
          yoyo: true,
          onComplete: () => {
            bridge.audio.playSfx('heal');
            this.spawnRing('hero', 0x6bff9c, 54);
            this.spawnBurst('hero', 0x6bff9c, 12);
            this.spawnDamageNumber('hero', `+${amount} PV`, '#6bff9c', false);
            this.time.delayedCall(260, () => onDone?.());
          },
        });
        return;
      }

      // Fast lunge toward enemy + quick strike!
      this.tweens.add({
        targets: entry.sprite,
        x: entry.home.x - 36,
        y: entry.home.y - 6,
        duration: 130,
        ease: 'Quad.easeOut',
        onComplete: () => {
          bridge.audio.playSfx(kind === 'music' ? 'chime' : 'slash');
          this.spawnBurst('enemy', color, 10);
          if (this.enemySprite?.active) this.enemySprite.setTintFill(0xffffff);
          if (amount > 0) this.spawnDamageNumber('enemy', `-${amount}`, '#c8ffdc', false);
          if (kind === 'music') this.spawnDamageNumber('hero', '+3 PM', '#7bc4ff', false);

          this.time.delayedCall(85, () => {
            if (this.enemySprite?.active) this.enemySprite.setTint(this.enemySpec.tint);
            this.tweens.add({
              targets: entry.sprite,
              x: entry.home.x,
              y: entry.home.y,
              duration: 160,
              onComplete: () => onDone?.(),
            });
          });
        },
      });
    }

    playEnemyAttack({ damage, parried = false, counterDamage = 0, onDone }) {
      this.ensureHomes();
      const ex = this.enemyHome.x;
      const ey = this.enemyHome.y;
      this.tweens.add({
        targets: this.enemySprite,
        x: this.heroHome.x - 62,
        y: this.heroHome.y - 4,
        duration: 200,
        ease: 'Quad.easeIn',
        onComplete: () => {
          if (parried) {
            bridge.audio.playSfx('parry');
            this.spawnRing('hero', 0x76d6ff, 68);
            this.spawnBurst('hero', 0x76d6ff, 16);
            this.spawnDamageNumber('hero', 'BLOQUÉ ! 0', '#76d6ff', true);
            this.tweens.add({
              targets: this.enemySprite,
              x: ex,
              y: ey,
              duration: 210,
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
            this.tweens.add({ targets: this.heroSprite, x: this.heroHome.x + 14, duration: 85, yoyo: true });
            this.cameras.main.shake(130, 0.008);
            this.spawnDamageNumber('hero', `-${damage}`, '#ff7c8a', false);
            this.time.delayedCall(110, () => {
              if (this.heroSprite?.active) this.heroSprite.clearTint();
              this.tweens.add({
                targets: this.enemySprite,
                x: ex,
                y: ey,
                duration: 210,
                onComplete: () => onDone?.(),
              });
            });
          }
        },
      });
    }

    playEnemyDefeat(onDone) {
      this.ensureHomes();
      bridge.audio.playSfx('victory');
      this.spawnRing('enemy', 0xffe46b, 92);
      this.spawnBurst('enemy', 0xffe46b, 26);
      this.tweens.add({
        targets: this.enemySprite,
        alpha: 0,
        scale: 0.2,
        duration: 520,
        onComplete: () => onDone?.(),
      });
    }
  };
}

export class CombatController {
  constructor({ saveState, persist, audio, showToast, getPlayerStats, onBattleEnd, onRecordKill }) {
    this.saveState = saveState;
    this.persist = persist;
    this.audio = audio;
    this.showToast = showToast;
    this.getPlayerStats = getPlayerStats;
    this.onBattleEnd = onBattleEnd;
    this.onRecordKill = onRecordKill;

    this.scene = null;
    this.active = false;
    this.busy = false;
    this.enemySpec = null;
    this.enemyHp = 0;
    this.combo = 0;
    this.turnCount = 0;
    this.pendingTelegraph = false;
    this.enemyWeakened = false;
    this.lastHeroWasBigPlay = false;
    this.sybilleHintUsed = false;
    this.returnInfo = null;
    this.cleanWordsThisBattle = [];
    this.masteredThisBattle = [];
    this.usedWordsThisBattle = new Set();
    this.recentBattleWords = [];
    this.lastBattleWord = '';
    this.usedIncantations = new Set();
    this.phaseTwoTriggered = false;
    this.battleSessionId = 0;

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
    this.battleSessionId += 1;
    this.scene = scene;
    this.active = true;
    this.busy = false;
    this.enemySpec = info.enemySpec;
    this.enemyHp = info.enemySpec.maxHp;
    this.combo = 0;
    this.turnCount = 0;
    this.pendingTelegraph = false;
    this.enemyWeakened = false;
    this.lastHeroWasBigPlay = false;
    this.sybilleHintUsed = false;
    this.returnInfo = info;
    this.cleanWordsThisBattle = [];
    this.masteredThisBattle = [];
    this.usedWordsThisBattle = new Set();
    this.usedIncantations = new Set();
    this.phaseTwoTriggered = false;

    document.getElementById('hud-bar').classList.add('hidden');
    document.getElementById('touch-controls').classList.add('hidden');
    document.getElementById('battle-ui').classList.remove('hidden');

    this.updateBattleHud();
    const partyNames = this.getActiveParty().map((id) => COMPANIONS[id]?.name).filter(Boolean);
    const partyTag = partyNames.length ? ` (${partyNames.join(' & ')} à tes côtés !)` : '';
    this.showCommandDeck(`${this.enemySpec.name} arrive devant toi !${partyTag}`);
  }

  getActiveParty() {
    return (this.saveState.party?.active || []).slice(0, 2);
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

  maybePickSybilleCrossout(options, correct) {
    if (!this.getActiveParty().includes('sybille') || this.sybilleHintUsed) return null;
    const wrong = options.filter((o) => o !== correct);
    if (!wrong.length) return null;
    this.sybilleHintUsed = true;
    return wrong[Math.floor(Math.random() * wrong.length)];
  }

  // ============================================================
  // 1. ⚔️ ATTACK (Vocab Strike — draws heavily from flagged vocab!)
  // ============================================================
  openAttackQuiz() {
    if (!this.active || this.busy) return;
    this.audio.playSfx('blip');
    const excludeSet = new Set([...this.usedWordsThisBattle, ...this.recentBattleWords.slice(-5)]);
    const q = getBattleVocabQuestion(this.saveState, excludeSet, this.lastBattleWord);
    this.usedWordsThisBattle.add(q.fr);
    this.lastBattleWord = q.fr;
    this.recentBattleWords.push(q.fr);
    if (this.recentBattleWords.length > 10) this.recentBattleWords = this.recentBattleWords.slice(-10);

    const startedAt = performance.now();
    const spokenPrompt = `Ça veut dire quoi « ${q.fr} » ?`;
    const crossedOut = this.maybePickSybilleCrossout(q.options, q.correct);
    const sybTag = crossedOut ? ' · 📖 Indice de Sybille !' : '';

    const area = this.showChallengeArea(
      (q.fromFlagged ? '⚔️ Attaque vocabulaire (📌 Mot à revoir !)' : '⚔️ Attaque vocabulaire') + sybTag
    );

    const promptRow = document.createElement('div');
    promptRow.className = 'btl-word-prompt';
    promptRow.innerHTML = `<span>Ça veut dire quoi « <strong>${q.fr}</strong> » ?</span>`;
    const spk = document.createElement('button');
    spk.className = 'btn-mini';
    spk.textContent = '🔊';
    spk.addEventListener('click', () => this.audio.speak(spokenPrompt, { voiceName: 'Aoede', rate: 0.92 }));
    promptRow.appendChild(spk);
    area.appendChild(promptRow);

    this.audio.speak(spokenPrompt, { voiceName: 'Aoede', rate: 1.0 });

    const grid = document.createElement('div');
    grid.className = 'btl-choice-grid';
    for (const opt of q.options) {
      const btn = document.createElement('button');
      btn.className = 'snes-btn';
      if (opt === crossedOut) {
        btn.disabled = true;
        btn.textContent = `❌ ${opt}`;
        btn.style.textDecoration = 'line-through';
      } else {
        btn.textContent = opt;
      }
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
          this.lastHeroWasBigPlay = isCrit;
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
          this.lastHeroWasBigPlay = false;
          flagWord(this.saveState, { surface: q.fr, lemma: q.fr, translation: q.correct });
          this.persist();
          this.audio.playSfx('miss');
          this.updateBattleHud();
          this.showToast(`❌ « ${q.fr} » = ${q.correct} (ajouté à tes mots !)`);
          const sid = this.battleSessionId;
          setTimeout(() => { if (sid === this.battleSessionId && this.active) this.enemyTurn(); }, 750);
        }
      });
      grid.appendChild(btn);
    }
    area.appendChild(grid);
  }

  // ============================================================
  // 2. ✨ MAGIC (Special Phrase Construction)
  // ============================================================
  openMagicMenu() {
    if (!this.active || this.busy) return;
    this.audio.playSfx('blip');
    const area = this.showChallengeArea('✨ Choisis un coup spécial');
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
    back.addEventListener('click', () => this.showCommandDeck('À toi de jouer !'));
    area.appendChild(back);
  }

  openSpellChallenge(spell) {
    this.audio.playSfx('blip');
    let incPool = INCANTATION_POOL.filter((x) => !this.usedIncantations.has(x.template));
    if (!incPool.length) { this.usedIncantations.clear(); incPool = INCANTATION_POOL; }
    const tc = incPool[Math.floor(Math.random() * incPool.length)];
    this.usedIncantations.add(tc.template);
    const area = this.showChallengeArea(`✨ ${spell.name} — Complète la phrase !`);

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
      if (filled.some((x) => !x)) return this.showToast('Mets les 2 mots !');
      if (this.busy) return;
      this.busy = true;
      this.saveState.player.mp = Math.max(0, this.saveState.player.mp - spell.mp);

      const ok = forgivingEquals(filled[0], tc.answers[0]) && forgivingEquals(filled[1], tc.answers[1]);
      if (ok) {
        this.combo += 1;
        this.updateBattleHud();
        if (spell.id === 'heal') {
          this.lastHeroWasBigPlay = false;
          const gain = Math.min(28 + this.combo * 3, this.saveState.player.maxHp - this.saveState.player.hp);
          this.saveState.player.hp += gain;
          this.persist();
          this.updateBattleHud();
          this.scene.playHeroHeal({ amount: gain, onDone: () => this.afterPlayerAction() });
        } else {
          const stats = this.getPlayerStats();
          const isCrit = this.combo >= 2;
          this.lastHeroWasBigPlay = isCrit;
          const dmg = Math.round((stats.atk + 5) * spell.power * this.getComboMultiplier());
          this.enemyHp = Math.max(0, this.enemyHp - dmg);
          this.persist();
          this.updateBattleHud();
          this.scene.playHeroStrike({
            damage: dmg,
            isCrit,
            spellId: spell.id,
            spellColor: spell.color,
            onDone: () => this.afterPlayerAction(),
          });
        }
      } else {
        this.combo = 0;
        this.lastHeroWasBigPlay = false;
        this.audio.playSfx('miss');
        this.persist();
        this.updateBattleHud();
        this.showToast(`Raté ! Réponse : « ${tc.answers[0]} … ${tc.answers[1]} »`);
        const sid = this.battleSessionId;
        setTimeout(() => { if (sid === this.battleSessionId && this.active) this.enemyTurn(); }, 800);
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
  // 3. 🛡️ PARRY / COUNTER (Audio-Only Vocab & Idiom Recall — Text Hidden!)
  // ============================================================
  openParryCheck() {
    if (!this.active || this.busy) return;
    this.audio.playSfx('blip');

    const excludeSet = new Set([...this.usedWordsThisBattle, ...this.recentBattleWords.slice(-5)]);
    const q = getBattleVocabQuestion(this.saveState, excludeSet, this.lastBattleWord, 0.85);
    this.usedWordsThisBattle.add(q.fr);
    this.lastBattleWord = q.fr;
    this.recentBattleWords.push(q.fr);
    if (this.recentBattleWords.length > 10) this.recentBattleWords = this.recentBattleWords.slice(-10);

    const spokenPrompt = `Ça veut dire quoi « ${q.fr} » ?`;
    const crossedOut = this.maybePickSybilleCrossout(q.options, q.correct);
    const sybTag = crossedOut ? ' · 📖 Indice de Sybille !' : '';

    const area = this.showChallengeArea(
      (q.fromFlagged
        ? '🛡️ Contre audio (📌 Mot à revoir · texte caché !)'
        : '🛡️ Contre audio — Écoute et choisis le bon sens (texte caché !)') + sybTag
    );

    const audioBar = document.createElement('div');
    audioBar.className = 'btn-row';
    const replayBtn = document.createElement('button');
    replayBtn.className = 'snes-btn';
    replayBtn.textContent = '🔊 Réécouter (1x)';
    replayBtn.addEventListener('click', () => this.audio.speak(spokenPrompt, { voiceName: 'Aoede', rate: 1.0 }));

    const slowBtn = document.createElement('button');
    slowBtn.className = 'snes-btn';
    slowBtn.textContent = '🐢 Lent (0.8x)';
    slowBtn.addEventListener('click', () => this.audio.speak(spokenPrompt, { voiceName: 'Aoede', rate: 0.8 }));

    audioBar.appendChild(replayBtn);
    audioBar.appendChild(slowBtn);
    area.appendChild(audioBar);

    this.audio.speak(spokenPrompt, { voiceName: 'Aoede', rate: 1.0 });

    const grid = document.createElement('div');
    grid.className = 'btl-choice-grid';
    for (const opt of q.options) {
      const btn = document.createElement('button');
      btn.className = 'snes-btn';
      if (opt === crossedOut) {
        btn.disabled = true;
        btn.textContent = `❌ ${opt}`;
        btn.style.textDecoration = 'line-through';
      } else {
        btn.textContent = opt;
      }
      btn.addEventListener('click', () => {
        if (this.busy) return;
        this.busy = true;
        this.audio.stopVoice();
        const ok = opt === q.correct;
        this.pendingTelegraph = false;

        if (ok) {
          this.combo += 2;
          this.lastHeroWasBigPlay = true;
          const mastered = recordCleanEncounters(this.saveState, [q.fr], new Set());
          for (const m of mastered) this.masteredThisBattle.push(m.lemma);
          this.persist();

          const stats = this.getPlayerStats();
          const counterDmg = Math.round((stats.atk + 3) * this.getComboMultiplier());
          this.enemyHp = Math.max(0, this.enemyHp - counterDmg);
          this.updateBattleHud();
          const masteryTag = mastered.length ? ' · 🌟 Maîtrisé !' : '';
          this.showToast(`🛡️ Bien bloqué ! « ${q.fr} » = ${q.correct}${masteryTag}`, 4200);
          this.scene.playEnemyAttack({
            damage: 0,
            parried: true,
            counterDamage: counterDmg,
            onDone: () => this.afterPlayerAction(true),
          });
        } else {
          this.combo = 0;
          this.lastHeroWasBigPlay = false;
          flagWord(this.saveState, { surface: q.fr, lemma: q.fr, translation: q.correct });
          const stats = this.getPlayerStats();
          const dmg = Math.max(3, Math.round(this.enemySpec.atk * 1.35) - stats.def);
          this.saveState.player.hp = Math.max(0, this.saveState.player.hp - dmg);
          this.persist();
          this.updateBattleHud();
          this.showToast(`💥 Raté ! C'était « ${q.fr} » = ${q.correct} (ajouté à tes mots !)`, 4500);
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
    if (!this.active || this.busy) return;
    this.audio.playSfx('blip');
    const area = this.showChallengeArea('🧪 Utiliser un objet');
    const inv = this.saveState.inventory;

    const items = [
      { key: 'potion',      label: '🧪 Boisson soin (+25 PV)',        qty: inv.potion || 0,      hp: 25, mp: 0 },
      { key: 'hiPotion',    label: '🏺 Grande boisson soin (+55 PV)', qty: inv.hiPotion || 0,    hp: 55, mp: 0 },
      { key: 'ether',       label: '💧 Boisson énergie (+15 PM)',     qty: inv.ether || 0,       hp: 0,  mp: 15 },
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
        this.lastHeroWasBigPlay = false;
        inv[it.key] -= 1;
        const p = this.saveState.player;
        if (it.hp) {
          const g = Math.min(it.hp, p.maxHp - p.hp);
          p.hp += g;
          this.persist();
          this.updateBattleHud();
          this.scene.playHeroHeal({ amount: g, onDone: () => this.afterPlayerAction() });
        } else {
          const g = Math.min(it.mp, p.maxMp - p.mp);
          p.mp += g;
          this.persist();
          this.updateBattleHud();
          this.scene.playHeroHeal({ amount: g, label: `+${g} PM`, color: '#7bc4ff', onDone: () => this.afterPlayerAction() });
        }
      });
      list.appendChild(btn);
    }
    area.appendChild(list);

    const back = document.createElement('button');
    back.className = 'snes-btn';
    back.textContent = '↩ Retour';
    back.addEventListener('click', () => this.showCommandDeck('À toi de jouer !'));
    area.appendChild(back);
  }

  // ============================================================
  // 5. 👥 AUTONOMOUS, SNAPPY COMPANION TURNS (Zero Babysitting!)
  // ============================================================
  runCompanionTurns(skipEnemyTurn = false) {
    const party = this.getActiveParty();
    if (!party.length || !this.active || this.enemyHp <= 0) {
      if (this.enemyHp <= 0) this.handleVictory();
      else if (skipEnemyTurn) this.prepareNextPlayerTurn();
      else this.enemyTurn();
      return;
    }

    const sid = this.battleSessionId;
    const p = this.saveState.player;
    const baseAtk = this.getPlayerStats().atk;
    let idx = 0;

    const runNext = () => {
      if (sid !== this.battleSessionId || !this.active) return;
      if (this.enemyHp <= 0) {
        this.handleVictory();
        return;
      }
      if (idx >= party.length) {
        if (skipEnemyTurn) this.prepareNextPlayerTurn();
        else this.enemyTurn();
        return;
      }

      const compId = party[idx++];
      const meta = COMPANIONS[compId];
      if (!meta) { runNext(); return; }

      const pickQuip = (arr) => arr[Math.floor(Math.random() * arr.length)];

      if (compId === 'meme' && p.hp < p.maxHp * 0.85) {
        const healAmt = Math.min(10 + Math.floor(p.level * 1.5), p.maxHp - p.hp);
        p.hp += healAmt;
        this.persist();
        this.updateBattleHud();
        this.scene.playCompanionAction({
          compId,
          quip: pickQuip(meta.quipsHeal),
          kind: 'heal',
          amount: healAmt,
          color: 0x6bff9c,
          onDone: runNext,
        });
        return;
      }

      let dmg = Math.max(4, Math.round(baseAtk * 0.55) + Math.floor(Math.random() * 4));
      let kind = 'attack';
      let color = 0xffe46b;

      if (compId === 'meme') {
        dmg = Math.max(4, Math.round(baseAtk * 0.45));
        this.enemyWeakened = true;
        color = 0xffd08a;
      } else if (compId === 'pipo') {
        dmg = Math.max(5, Math.round(baseAtk * 0.62) + Math.floor(Math.random() * 3));
        color = 0xffa654;
      } else if (compId === 'leo') {
        dmg = Math.max(4, Math.round(baseAtk * 0.48));
        kind = 'music';
        color = 0x76d6ff;
        p.mp = Math.min(p.maxMp, p.mp + 3);
      } else if (compId === 'margot') {
        const mul = this.lastHeroWasBigPlay ? 1.05 : 0.72;
        dmg = Math.max(6, Math.round(baseAtk * mul));
        color = 0x6bff9c;
      } else if (compId === 'sybille') {
        dmg = Math.max(5, Math.round(baseAtk * 0.60));
        color = 0xc79eff;
      } else if (compId === 'thibault') {
        const lowHpBonus = this.enemyHp <= this.enemySpec.maxHp * 0.5 ? 1.1 : 0.68;
        dmg = Math.max(6, Math.round(baseAtk * lowHpBonus));
        color = 0x6ce5ff;
      }

      this.enemyHp = Math.max(0, this.enemyHp - dmg);
      this.persist();
      this.updateBattleHud();
      this.scene.playCompanionAction({
        compId,
        quip: pickQuip(meta.quipsHit),
        kind,
        amount: dmg,
        color,
        onDone: runNext,
      });
    };

    runNext();
  }

  afterPlayerAction(skipEnemyTurn = false) {
    if (!this.active) return;
    if (this.enemyHp <= 0) {
      this.handleVictory();
      return;
    }
    // Malakor Phase 2 Transformation at 50% HP!
    if (this.enemySpec.isFinalBoss && !this.phaseTwoTriggered && this.enemyHp <= this.enemySpec.maxHp * 0.5) {
      this.phaseTwoTriggered = true;
      this.scene.playPhaseTwoAura();
      const taunt = "Tu crois vraiment pouvoir gagner ? Mon brouillard va rester ici pour toujours !";
      this.showToast(`⚡ Malakor énervé : « ${taunt} »`);
      this.audio.speak(taunt, { voiceName: 'Malakor', rate: 1.0 });
      this.pendingTelegraph = true;
      const sid = this.battleSessionId;
      setTimeout(() => {
        if (sid !== this.battleSessionId || !this.active) return;
        this.showCommandDeck("⚠️ MALAKOR prépare une super attaque ! Appuie sur 🛡️ Bloquer !");
      }, 900);
      return;
    }
    // Let active party companions take their snappy autonomous turns before enemy moves!
    this.runCompanionTurns(skipEnemyTurn);
  }

  enemyTurn() {
    if (!this.active) return;
    this.turnCount += 1;

    const stats = this.getPlayerStats();
    const isHeavy = Boolean(this.pendingTelegraph);
    this.pendingTelegraph = false;

    let raw = isHeavy ? Math.round(this.enemySpec.atk * 1.45) : this.enemySpec.atk + Math.floor(Math.random() * 3);
    if (this.enemyWeakened) {
      raw = Math.round(raw * 0.75);
      this.enemyWeakened = false;
    }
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
    if (!this.active) return;
    if (this.saveState.player.hp <= 0) {
      this.handleDefeat();
    } else {
      this.prepareNextPlayerTurn();
    }
  }

  prepareNextPlayerTurn() {
    if (this.turnCount % 2 === 1 || Math.random() < 0.4) {
      this.pendingTelegraph = true;
      this.showCommandDeck("⚠️ L'ennemi prépare une grosse attaque ! Appuie sur 🛡️ Bloquer (vocab audio) pour contrer !");
    } else {
      this.pendingTelegraph = false;
      this.showCommandDeck("À toi de jouer !");
    }
  }

  handleVictory() {
    this.busy = true;
    const p = this.saveState.player;
    const party = this.getActiveParty();
    const foundRelics = (this.saveState.collectibles?.found || []).length;

    // Léo (+15%) and 6/6 Master Explorer Charm (+20%) bonuses!
    const rewardMul = (party.includes('leo') ? 1.15 : 1.0) * (foundRelics >= 6 ? 1.2 : 1.0);
    const goldEarned = Math.round(this.enemySpec.gold * rewardMul);
    const xpEarned = Math.round(this.enemySpec.xp * rewardMul);

    p.gold += goldEarned;
    p.xp += xpEarned;
    this.saveState.linguistics.xp = Math.min(1000, (this.saveState.linguistics.xp || 0) + (this.enemySpec.isBoss ? 30 : 15));

    // Chance-based Item Drops (boosted by Pipo +20% and 2/6 Porte-bonheur charm +15%!)
    const dropBonus = (party.includes('pipo') ? 0.20 : 0) + (foundRelics >= 2 ? 0.15 : 0);
    const droppedItems = [];
    for (const d of this.enemySpec.drops || []) {
      if (Math.random() < Math.min(1, d.chance + dropBonus)) {
        this.saveState.inventory[d.key] = (this.saveState.inventory[d.key] || 0) + 1;
        droppedItems.push(d.name);
        break; // Max 1 drop per enemy to keep loot rewarding & clean
      }
    }

    // Credit organic spaced repetition for clean vocab strikes!
    const newlyMastered = recordCleanEncounters(this.saveState, this.cleanWordsThisBattle, new Set());
    for (const m of newlyMastered) {
      if (!this.masteredThisBattle.includes(m.lemma)) this.masteredThisBattle.push(m.lemma);
    }

    // Credit tracked NPC Missions right away so the victory card can announce mission updates!
    const missionNotes = this.onRecordKill ? this.onRecordKill(this.enemySpec.id, this.enemySpec.storyBoss || null) : [];

    // RPG Level-up check
    let levelsGained = 0;
    while (p.xp >= p.level * 45) {
      p.xp -= p.level * 45;
      p.level += 1;
      p.maxHp += 6;
      p.maxMp += 3;
      p.hp = p.maxHp;
      p.mp = p.maxMp;
      levelsGained += 1;
    }
    const nextLvlXp = p.level * 45;
    const xpRemaining = Math.max(0, nextLvlXp - p.xp);
    const xpPct = Math.min(100, Math.round((p.xp / nextLvlXp) * 100));
    this.persist();

    this.scene.playEnemyDefeat(() => {
      const area = this.showChallengeArea(`🏆 Victoire contre ${this.enemySpec.name} !`);
      const card = document.createElement('div');
      card.className = 'btl-victory-card';

      const bonusTags = [];
      if (party.includes('leo')) bonusTags.push('🎸 Léo +15%');
      if (foundRelics >= 6) bonusTags.push('👑 Explorateur +20%');
      const bonusStr = bonusTags.length ? ` (${bonusTags.join(' · ')})` : '';

      const lootPills = [
        `<span class="loot-pill loot-pill-gold">🪙 +${goldEarned} pièces</span>`,
        `<span class="loot-pill">⭐ +${xpEarned} XP Combat</span>`,
        ...droppedItems.map((nm) => `<span class="loot-pill loot-pill-drop">🎁 Butin : ${nm}</span>`),
        ...(levelsGained > 0 ? [`<span class="loot-pill loot-pill-lvl">🎉 NIVEAU ${p.level} ! (+${levelsGained * 6} PV · +${levelsGained * 3} PM · +${levelsGained * 2} ATQ)</span>`] : []),
      ].join('');

      const masteryHtml = this.masteredThisBattle.length
        ? `<div class="item-desc" style="color:#a7f7c4;">🌟 Maîtrisé en français : <strong>${this.masteredThisBattle.join(', ')}</strong></div>`
        : '';

      const missionHtml = (missionNotes || []).length
        ? `<div class="item-desc" style="color:#ffe48f;">📋 ${missionNotes.join(' · ')}</div>`
        : '';

      card.innerHTML = `
        <div class="btl-xp-head">
          <span>⭐ Niveau ${p.level}${bonusStr}</span>
          <span>${p.xp} / ${nextLvlXp} XP (encore ${xpRemaining} XP avant Niv.${p.level + 1})</span>
        </div>
        <div class="xp-bar-track"><div class="xp-bar-fill" style="width:${xpPct}%"></div></div>
        <div class="btl-loot-row">${lootPills}</div>
        ${masteryHtml}
        ${missionHtml}
      `;
      area.appendChild(card);

      const cont = document.createElement('button');
      cont.className = 'snes-btn snes-btn-primary';
      cont.textContent = '▶ Retour sur la carte';
      cont.addEventListener('click', () => this.exitBattle({ won: true, enemyId: this.enemySpec.id, storyBoss: this.enemySpec.storyBoss || null }));
      area.appendChild(cont);
    });
  }

  handleDefeat() {
    this.busy = true;
    const area = this.showChallengeArea('💫 Tu es K.O.…');
    const msg = document.createElement('div');
    msg.className = 'tile-sentence';
    msg.textContent = "Gaspard te ramène à l'Auberge du Griffon pour que tu puisses te reposer.";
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
    if (!this.active || this.busy) return;
    this.audio.stopVoice();
    this.audio.playSfx('portal');
    this.showToast('🏃 Tu pars vite du combat !');
    this.exitBattle({ won: false, fled: true });
  }

  exitBattle(result) {
    this.battleSessionId += 1;
    this.active = false;
    this.busy = false;
    this.audio.stopVoice();
    document.getElementById('battle-ui').classList.add('hidden');
    document.getElementById('hud-bar').classList.remove('hidden');
    document.getElementById('touch-controls').classList.remove('hidden');
    this.onBattleEnd?.({ ...result, ...this.returnInfo });
  }
}
