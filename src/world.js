// Phase 1+2+3: Living SNES Overworld Scene (Tiled Maps, Auto-Interact + Walk-Over Prefetch, Battle Encounters & Shops)

export const REGIONS = {
  auberge: {
    id: 'auberge', name: "L'Auberge du Griffon", icon: '🏰',
    mapUrl: './maps/auberge.json', bgm: 'auberge',
    defaultSpawn: { x: 9.5, y: 8.5, facing: 'down' }, minChapter: 1,
    desc: 'Un endroit sympa pour faire une pause : le comptoir de Gaspard, les missions et le salon.',
  },
  village: {
    id: 'village', name: 'La Place du Village', icon: '🏘️',
    mapUrl: './maps/village.json', bgm: 'village',
    defaultSpawn: { x: 15.5, y: 11.0, facing: 'down' }, minChapter: 1,
    desc: "La place avec la fontaine, la boutique de Mireille et la pharmacie d'Hélène.",
  },
  foret: {
    id: 'foret', name: "La Forêt d'Émeraude", icon: '🌲',
    mapUrl: './maps/foret.json', bgm: 'foret',
    defaultSpawn: { x: 4.5, y: 11.0, facing: 'right' }, minChapter: 1,
    desc: "Les sentiers dans les bois, des slimes et le Chef Slime qui bloque la route vers le port.",
  },
  port: {
    id: 'port', name: 'Le Port du Lac', icon: '⚓',
    mapUrl: './maps/port.json', bgm: 'port',
    defaultSpawn: { x: 4.5, y: 10.5, facing: 'right' }, minChapter: 2,
    desc: 'Les quais en bois, les bateaux, Thibault et le gros monstre du lac.',
  },
  ruines: {
    id: 'ruines', name: 'Les Vieilles Ruines', icon: '🏚️',
    mapUrl: './maps/ruines.json', bgm: 'ruines',
    defaultSpawn: { x: 14.5, y: 18.0, facing: 'up' }, minChapter: 3,
    desc: "Un vieil endroit en pierre, Élara, des ombres bizarres et le vieux symbole du Griffon.",
  },
  cime: {
    id: 'cime', name: 'Le Sommet du Griffon', icon: '⛰️',
    mapUrl: './maps/cime.json', bgm: 'cime',
    defaultSpawn: { x: 12.5, y: 18.0, facing: 'up' }, minChapter: 5,
    desc: "Tout en haut de la montagne, là où Malakor t'attend.",
  },
};


export const COLLECTIBLES = [
  {
    id: 'feve_auberge',
    regionId: 'auberge',
    icon: '👑',
    name: 'Fève dorée',
    desc: "Une petite fève brillante cachée près d'une table de l'auberge.",
    prefTile: { x: 16.5, y: 11.5 },
    rewardGold: 15,
    rewardXp: 20,
    ownerNpc: 'gaspard',
    altOwnerNpc: 'leo',
    unlocksCompanion: 'leo',
    perk: 'inn_potion',
    turnInLabel: '👑 Donner la Fève dorée (+30 pièces · Boisson offerte au repos + Léo)',
    turnInGold: 30,
    turnInXp: 30,
    turnInMsg: "Oh super, la fève porte-bonheur ! Désormais je te glisse une boisson soin à chaque repos, et Léo est prêt à te suivre !",
  },
  {
    id: 'canne_meme',
    regionId: 'village',
    icon: '🦯',
    name: 'Canne de Mémé',
    desc: "La petite canne rouge que Mémé a perdue sur la place du village !",
    prefTile: { x: 24.5, y: 14.5 },
    rewardGold: 10,
    rewardXp: 15,
    ownerNpc: 'meme',
    unlocksCompanion: 'meme',
    turnInLabel: '🦯 Rendre la canne à Mémé (+45 pièces · +50 XP · Recruter Mémé)',
    turnInGold: 45,
    turnInXp: 50,
    turnInMsg: "Oh super, ma canne ! Merci beaucoup ! Si tu veux, je peux venir avec toi pour te donner un coup de main en combat !",
  },
  {
    id: 'part_galette',
    regionId: 'foret',
    icon: '🥧',
    name: 'Part de galette',
    desc: "Une part de galette encore chaude — Pipo en raffole !",
    prefTile: { x: 10.5, y: 16.5 },
    rewardGold: 12,
    rewardXp: 20,
    ownerNpc: 'pipo',
    unlocksCompanion: 'pipo',
    turnInLabel: '🥧 Offrir la part de galette à Pipo (+30 pièces · Recruter Pipo)',
    turnInGold: 30,
    turnInXp: 35,
    turnInMsg: "Miaou ! Une part de galette rien que pour moi ?! OK, marché conclu : je viens avec toi dans ton groupe !",
  },
  {
    id: 'coquillage_port',
    regionId: 'port',
    icon: '🐚',
    name: 'Joli coquillage',
    desc: "Un beau coquillage trouvé tout près des bateaux.",
    prefTile: { x: 27.5, y: 12.5 },
    rewardGold: 15,
    rewardXp: 20,
    ownerNpc: 'thibault',
    unlocksCompanion: 'thibault',
    turnInLabel: '🐚 Donner le coquillage à Thibault (+35 pièces · Recruter Thibault)',
    turnInGold: 35,
    turnInXp: 35,
    turnInMsg: "Oh cool, un super coquillage ! Ça porte chance sur l'eau. Compte sur moi si tu veux que je vienne dans ton groupe !",
  },
  {
    id: 'sceau_ruines',
    regionId: 'ruines',
    icon: '📜',
    name: 'Vieille note du Griffon',
    desc: "Un vieux papier avec le logo du Griffon, caché dans un coin des ruines.",
    prefTile: { x: 4.5, y: 6.5 },
    rewardGold: 20,
    rewardXp: 25,
    ownerNpc: 'sybille',
    altOwnerNpc: 'elara',
    unlocksCompanion: 'sybille',
    turnInLabel: '📜 Montrer la vieille note (+40 pièces · Recruter Sybille)',
    turnInGold: 40,
    turnInXp: 40,
    turnInMsg: "Incroyable ! Cette vieille note confirme toutes mes recherches. Je viens avec toi si tu as besoin d'indices en combat !",
  },
  {
    id: 'cristal_cime',
    regionId: 'cime',
    icon: '💎',
    name: 'Cristal du Griffon',
    desc: "Un cristal super brillant caché dans la neige — Mireille peut renforcer ton équipement avec !",
    prefTile: { x: 6.5, y: 11.5 },
    rewardGold: 30,
    rewardXp: 40,
    ownerNpc: 'mireille',
    perk: 'mireille_masterwork',
    turnInLabel: '💎 Confier le Cristal à Mireille (+4 ATQ · +3 DÉF permanent !)',
    turnInGold: 60,
    turnInXp: 50,
    turnInMsg: "Waouh, un vrai cristal du sommet ! Laisse-moi deux secondes… Voilà, ton équipement est boosté pour de bon (+4 ATQ, +3 DÉF) !",
  },
];

export const COMPANIONS = {
  meme: {
    id: 'meme', name: 'Mémé', icon: '🦥', sprite: 'meme', isCat: true, idleAnim: 'meme-idle',
    role: 'Soutien & Soin',
    perkDesc: 'Te soigne en combat (+PV) ou affaiblit le prochain coup ennemi.',
    unlockHint: 'Rends la Canne de Mémé ou deviens Ami(e) (50 ♥).',
    quipsHeal: ['Tiens, reprends des forces !', 'Une petite part de galette !', 'Hop, ça va mieux !'],
    quipsHit: ['Prends ça, garnement !', 'Coup de canne !', 'Pas si vite !'],
  },
  pipo: {
    id: 'pipo', name: 'Pipo', icon: '🐱', sprite: 'pipo', isCat: true, idleAnim: 'pipo-idle',
    role: 'Rapide & Chance',
    perkDesc: 'Griffe vite en combat et augmente les chances de trouver des objets (+20%).',
    unlockHint: 'Offre la Part de galette à Pipo ou deviens Ami(e) (50 ♥).',
    quipsHit: ['Miaou, prends ça !', 'Trop lent pour moi !', 'Coup de patte éclair !'],
  },
  leo: {
    id: 'leo', name: 'Léo', icon: '🎸', sprite: 'leo', isCat: false,
    role: 'Énergie & Bonus',
    perkDesc: 'Rend +3 PM avec sa guitare et ajoute +15% pièces & XP après victoire.',
    unlockHint: 'Donne la Fève dorée à Gaspard/Léo ou deviens Ami(e) (50 ♥).',
    quipsHit: ['Un petit accord !', 'En rythme !', 'Celle-là va faire du bruit !'],
  },
  margot: {
    id: 'margot', name: 'Margot', icon: '🏹', sprite: 'margot', isCat: false,
    role: 'Attaque & Contre',
    perkDesc: 'Gros dégâts après tes coups critiques ou tes blocages audio.',
    unlockHint: 'Bats le Chef Slime pour Margot ou deviens Ami(e) (50 ♥).',
    quipsHit: ['À moi maintenant !', 'Bien joué, j’enchaîne !', 'En plein dans le mille !'],
  },
  sybille: {
    id: 'sybille', name: 'Sybille', icon: '📖', sprite: 'sybille', isCat: false,
    role: 'Indices & Magie',
    perkDesc: 'Élimine 1 mauvaise réponse par combat et lance une étincelle.',
    unlockHint: 'Montre la Vieille note à Sybille ou deviens Ami(e) (50 ♥).',
    quipsHit: ['J’ai trouvé son point faible !', 'Regarde ça !', 'Élémentaire !'],
  },
  thibault: {
    id: 'thibault', name: 'Thibault', icon: '⚓', sprite: 'thibault', isCat: false,
    role: 'Coup puissant',
    perkDesc: 'Frappe encore plus fort (+50%) quand l’ennemi a moins de la moitié de ses PV.',
    unlockHint: 'Donne le Joli coquillage à Thibault ou deviens Ami(e) (50 ♥).',
    quipsHit: ['À l’abordage !', 'On finit le boulot !', 'Tiens bon !'],
  },
};

export const NPC_MISSIONS = [
  {
    id: 'm_fontaine',
    giverNpc: 'pipo',
    regionId: 'village',
    title: 'La fontaine qui brille',
    summary: "Pipo a vu l'eau de la fontaine briller bizarrement. Va voir la fontaine sur La Place du Village, puis reviens lui raconter.",
    kind: 'spot',
    targetRegion: 'village',
    targetX: 16 * 16,
    targetY: 13.7 * 16,
    targetRadius: 34,
    spotToast: "✨ L'eau de la fontaine scintille d'une drôle de lueur ! Retourne prévenir Pipo.",
    rewardGold: 25,
    rewardXp: 25,
    rewardHearts: 20,
    turnInMsg: "Miaou ! Je savais bien que je n'avais pas rêvé ! Merci d'être allé vérifier pour moi.",
  },
  {
    id: 'm_herbes',
    giverNpc: 'helene',
    regionId: 'auberge',
    title: 'Un mot pour Gaspard',
    summary: "Hélène veut prévenir Gaspard que le brouillard abîme les plantes. Va parler à Gaspard à l'Auberge, puis reviens voir Hélène.",
    kind: 'talk',
    targetNpc: 'gaspard',
    rewardGold: 25,
    rewardXp: 25,
    rewardHearts: 20,
    rewardItem: { key: 'ether', name: '💧 Boisson énergie', qty: 1 },
    turnInMsg: "Super, merci d'avoir fait passer le message à Gaspard ! Tiens, prends cette boisson énergie.",
  },
  {
    id: 'm_slimes',
    giverNpc: 'margot',
    regionId: 'foret',
    title: 'Dégager le sentier',
    summary: "Les slimes bloquent la forêt. Bats 2 slimes dans La Forêt d'Émeraude, puis reviens voir Margot.",
    kind: 'kill',
    targetEnemies: ['slime', 'mist_slime', 'king_slime'],
    targetCount: 2,
    rewardGold: 35,
    rewardXp: 30,
    rewardHearts: 20,
    rewardItem: { key: 'potion', name: '🧪 Boisson soin', qty: 1 },
    turnInMsg: "Beau boulot ! Le sentier respire déjà mieux. Prends ça pour la suite !",
  },
  {
    id: 'm_chef_slime',
    giverNpc: 'margot',
    regionId: 'foret',
    title: 'Le Chef Slime de la forêt',
    summary: "Bats le 👑 Chef Slime à l'est de La Forêt d'Émeraude, puis reviens voir Margot pour ta récompense.",
    kind: 'boss',
    targetBoss: 'king_slime',
    rewardGold: 55,
    rewardXp: 45,
    rewardHearts: 25,
    unlocksCompanion: 'margot',
    turnInMsg: "Incroyable, tu as battu le Chef Slime ! La route du port est libre, et je peux maintenant rejoindre ton groupe !",
  },
  {
    id: 'm_port_boss',
    giverNpc: 'thibault',
    regionId: 'port',
    title: 'Libérer le grand quai',
    summary: "Un gros monstre bloque le port. Bats le 👑 Monstre du lac sur le quai, puis reviens voir Thibault.",
    kind: 'boss',
    targetBoss: 'abyssal_boss',
    rewardGold: 65,
    rewardXp: 50,
    rewardHearts: 25,
    unlocksCompanion: 'thibault',
    turnInMsg: "Bravo matelot ! Le port est enfin libre ! Appelle-moi quand tu veux dans ton groupe !",
  },
  {
    id: 'm_ruines_boss',
    giverNpc: 'elara',
    regionId: 'ruines',
    title: 'Le Gardien des ruines',
    summary: "Bats le 👑 Gardien des ruines au nord de cette salle, puis reviens voir Élara.",
    kind: 'boss',
    targetBoss: 'ruin_knight',
    rewardGold: 75,
    rewardXp: 60,
    rewardHearts: 25,
    turnInMsg: "Merci infiniment, le symbole est enfin libre ! Retourne voir Sybille ou Gaspard pour ouvrir le sommet.",
  },
];

export const CAST = {
  gaspard: {
    id: 'gaspard', name: 'Gaspard', role: 'Patron du café', sprite: 'gaspard', voice: 'Charon', canRest: true, interactRange: 48,
    greeting: "Salut, bienvenue à l'Auberge du Griffon ! Si tu es fatigué, pose-toi près du feu ou prends une chambre pour te reposer.",
  },
  leo: {
    id: 'leo', name: 'Léo', role: 'Musicien', sprite: 'leo', voice: 'Puck', interactRange: 38,
    greeting: "Salut ! J'accorde ma guitare pour écrire une chanson sur la Promesse Silencieuse. Il paraît que le brouillard devient vraiment bizarre vers la forêt.",
  },
  pipo: {
    id: 'pipo', name: 'Pipo', role: 'Chat qui parle', sprite: 'pipo', voice: 'Fenrir', isCat: true, interactRange: 36,
    greeting: "Miaou ! Ne me regarde pas comme ça, oui je parle français. Va jeter un œil dehors : la fontaine du village brille drôlement aujourd'hui.",
  },
  meme: {
    id: 'meme', name: 'Mémé', role: 'Mamie voyageuse', sprite: 'meme', voice: 'Vindemiatrix', isCat: true, idleAnim: 'meme-idle', interactRange: 38,
    greeting: "Oh salut ! On vient juste de me trouver dans la galette avec ma couronne, mais je ne sais plus où j'ai posé ma canne !",
  },
  mireille: {
    id: 'mireille', name: 'Mireille', role: 'Pro du bricolage', sprite: 'mireille', voice: 'Kore', shopType: 'forge', interactRange: 40,
    greeting: "Hé, salut ! Mon atelier est toujours ouvert. Passe voir ma boutique si tu veux un meilleur équipement pour aller dans la forêt.",
  },
  helene: {
    id: 'helene', name: 'Hélène', role: 'Pharmacienne', sprite: 'helene', voice: 'Aoede', shopType: 'potions', interactRange: 40,
    greeting: "Salut ! Je fais des boissons qui soignent avec les plantes de la forêt. Pense à en garder dans ton sac !",
  },
  sybille: {
    id: 'sybille', name: 'Sybille', role: 'Chercheuse', sprite: 'sybille', voice: 'Leda', interactRange: 38,
    greeting: "Tu as vu les vieilles pierres à l'est du village ? Elles ont exactement le même logo que celui au-dessus de l'auberge.",
  },
  margot: {
    id: 'margot', name: 'Margot', role: 'Guide de la forêt', sprite: 'margot', voice: 'Zephyr', interactRange: 38,
    greeting: "Fais attention par ici ! Les slimes sont super énervés, et un gros Chef Slime traîne près des vieilles pierres.",
  },
  thibault: {
    id: 'thibault', name: 'Thibault', role: 'Capitaine de bateau', sprite: 'thibault', voice: 'Orus', interactRange: 40,
    greeting: "Salut ! Le brouillard arrive du lac et un gros monstre bloque le grand quai. Tant qu'il est là, impossible d'aller vers les ruines !",
  },
  elara: {
    id: 'elara', name: 'Élara', role: 'Guide des ruines', sprite: 'elara', voice: 'Leda', interactRange: 40,
    greeting: "Salut et bienvenue dans les vieilles ruines. Avant, une promesse protégeait cet endroit. Bats le Gardien pour débloquer le symbole !",
  },
  malakor: {
    id: 'malakor', name: 'Malakor', role: 'Chef du brouillard', sprite: 'malakor', voice: 'Malakor', isBossNpc: true, interactRange: 52,
    greeting: "Te voilà enfin tout en haut ! Tu crois vraiment que ta petite promesse va faire partir mon brouillard ?",
  },
  quest_board: {
    id: 'quest_board', name: 'Tableau des missions', role: "Auberge du Griffon", isQuestBoard: true, interactRange: 40,
    greeting: "Tableau des missions de l'Auberge du Griffon.",
  },
};

function getProp(obj, name, fallback = null) {
  const found = obj.properties?.find((p) => p.name === name);
  return found !== undefined ? found.value : fallback;
}

export function createWorldScene(bridge) {
  return class WorldScene extends window.Phaser.Scene {
    constructor() {
      super('WorldScene');
      this.regionId = 'auberge';
      this.spawnOverride = null;
      this.portalCooldownUntil = 0;
      this.encounterCooldownUntil = 0;
      this.isTransitioning = false;
      this.tapTarget = null;
      this.pendingInteractTarget = null;
      this.lastPos = { x: 0, y: 0 };
      this.stuckMs = 0;
      this.facing = 'down';
      this.npcs = [];
      this.enemies = [];
      this.portals = [];
      this.interactables = [];
      this.collectibles = [];
      this.partySprites = [];
      this.nearestTarget = null;
      this.walkGrid = [];
      this.mapW = 0;
      this.mapH = 0;
      this.pathWaypoints = [];
      this.pathDots = [];
      this.repathTried = false;
    }

    init(data = {}) {
      this.regionId = data.regionId || bridge.saveState.region || 'auberge';
      this.spawnOverride = data.spawn || null;
      this.defeatedKeys = new Set(data.defeatedKeys || []);
      this.isTransitioning = false;
      this.tapTarget = null;
      this.pendingInteractTarget = null;
      this.pathWaypoints = [];
      this.pathDots = [];
      this.repathTried = false;
      this.stuckMs = 0;
    }

    preload() {
      if (!this.textures.exists('griffon_tileset')) {
        this.load.image('griffon_tileset', './assets/tiles/griffon_tileset.png');
      }
      if (!this.textures.exists('hero')) {
        this.load.spritesheet('hero', './assets/sprites/hero.png', { frameWidth: 64, frameHeight: 64 });
      }
      for (const key of ['gaspard', 'leo', 'helene', 'mireille', 'sybille', 'margot', 'thibault', 'elara']) {
        if (!this.textures.exists(key)) {
          this.load.spritesheet(key, `./assets/sprites/${key}.png`, { frameWidth: 32, frameHeight: 32 });
        }
      }
      for (const small of ['pipo', 'meme']) {
        if (!this.textures.exists(small)) {
          this.load.spritesheet(small, `./assets/sprites/${small}.png`, { frameWidth: 32, frameHeight: 32 });
        }
      }
      for (const mon of ['slime', 'shadow', 'malakor']) {
        if (!this.textures.exists(mon)) {
          this.load.spritesheet(mon, `./assets/sprites/${mon}.png`, { frameWidth: 64, frameHeight: 64 });
        }
      }
      for (const id of ['auberge', 'village', 'foret', 'port', 'ruines', 'cime']) {
        if (!this.cache.tilemap.exists(id)) {
          this.load.tilemapTiledJSON(id, REGIONS[id].mapUrl);
        }
      }
    }

    createAnimations() {
      if (this.anims.exists('hero-walk-down')) return;
      const dirs = [
        { k: 'down', row: 4 },
        { k: 'up', row: 5 },
        { k: 'right', row: 6 },
        { k: 'left', row: 7 },
      ];
      for (const d of dirs) {
        this.anims.create({
          key: `hero-walk-${d.k}`,
          frames: this.anims.generateFrameNumbers('hero', { start: d.row * 8, end: d.row * 8 + 5 }),
          frameRate: 8,
          repeat: -1,
        });
      }
      this.anims.create({
        key: 'pipo-idle',
        frames: this.anims.generateFrameNumbers('pipo', { start: 0, end: 1 }),
        frameRate: 1.8,
        repeat: -1,
      });
      this.anims.create({
        key: 'meme-idle',
        frames: this.anims.generateFrameNumbers('meme', { start: 0, end: 1 }),
        frameRate: 1.5,
        repeat: -1,
      });
      this.anims.create({
        key: 'slime-hop',
        frames: this.anims.generateFrameNumbers('slime', { start: 0, end: 3 }),
        frameRate: 5,
        repeat: -1,
      });
      this.anims.create({
        key: 'shadow-float',
        frames: this.anims.generateFrameNumbers('shadow', { start: 0, end: 3 }),
        frameRate: 4.5,
        repeat: -1,
      });
      this.anims.create({
        key: 'malakor-idle',
        frames: this.anims.generateFrameNumbers('malakor', { start: 0, end: 3 }),
        frameRate: 3.5,
        repeat: -1,
      });
    }

    create() {
      this.createAnimations();
      const region = REGIONS[this.regionId] || REGIONS.auberge;
      bridge.onRegionEntered(region);

      const map = this.make.tilemap({ key: this.regionId });
      const tileset = map.addTilesetImage('griffon_tileset', 'griffon_tileset');

      const groundLayer = map.createLayer('ground', tileset, 0, 0);
      const propsLayer = map.createLayer('props', tileset, 0, 0);
      const canopyLayer = map.createLayer('canopy', tileset, 0, 0);
      const colLayer = map.createLayer('collisions', tileset, 0, 0);

      groundLayer.setDepth(0);
      propsLayer.setDepth(2);
      canopyLayer.setDepth(20);
      colLayer.setVisible(false);
      this.upgradeMapTrees(map, propsLayer, canopyLayer);
      colLayer.setCollisionByExclusion([-1, 0]);

      this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
      this.colLayer = colLayer;
      this.mapW = map.width;
      this.mapH = map.height;
      this.walkGrid = [];
      for (let ty = 0; ty < map.height; ty++) {
        const row = [];
        for (let tx = 0; tx < map.width; tx++) {
          const tile = colLayer.getTileAt(tx, ty);
          row.push(!(tile && tile.index > 0));
        }
        this.walkGrid.push(row);
      }

      const sp = this.spawnOverride || region.defaultSpawn;
      this.facing = sp.facing || 'down';
      this.player = this.physics.add.sprite(sp.x * 16, sp.y * 16, 'hero', this.getIdleFrame(this.facing));
      this.player.setDepth(10);
      this.player.setCollideWorldBounds(true);
      this.player.body.setSize(12, 10);
      this.player.body.setOffset(26, 34);
      this.physics.add.collider(this.player, colLayer);

      const htx = Math.floor(this.player.x / 16);
      const hty = Math.floor((this.player.y + 7) / 16);
      if (this.walkGrid[hty] && this.walkGrid[hty][htx] !== undefined) this.walkGrid[hty][htx] = true;
      this.lastPos = { x: this.player.x, y: this.player.y };
      this.tapMarker = this.add.circle(0, 0, 6, 0xf2c96b, 0.55).setDepth(5).setVisible(false);
      this.pathDots = [];

      this.npcs = [];
      this.enemies = [];
      this.portals = [];
      this.interactables = [];
      this.collectibles = [];
      this.partySprites = [];

      const triggerLayer = map.getObjectLayer('triggers');
      let enemyIdx = 0;
      for (const obj of triggerLayer?.objects || []) {
        const cx = obj.x + (obj.width || 16) / 2;
        const cy = obj.y + (obj.height || 16) / 2;

        if (obj.type === 'portal') {
          const zone = this.add.zone(cx, cy, obj.width || 16, obj.height || 16);
          this.physics.add.existing(zone, true);
          this.portals.push({
            zone,
            targetMap: getProp(obj, 'targetMap'),
            spawnX: getProp(obj, 'spawnX', 10),
            spawnY: getProp(obj, 'spawnY', 10),
            facing: getProp(obj, 'facing', 'down'),
          });
        } else if (obj.type === 'npc') {
          const npcId = getProp(obj, 'npcId');
          const info = CAST[npcId];
          if (!info) continue;
          const f = getProp(obj, 'facing', 'down');
          const sprite = this.physics.add.sprite(cx, cy, info.sprite, (info.isCat || info.isBossNpc) ? 0 : this.getNpcFrame(f));
          sprite.setImmovable(true);
          sprite.setDepth(9);
          if (info.isBossNpc) {
            sprite.setScale(1.15);
            sprite.body.setSize(20, 16);
            sprite.body.setOffset(22, 34);
            sprite.play('malakor-idle');
          } else {
            sprite.body.setSize(14, 12);
            sprite.body.setOffset(9, 18);
            if (info.isCat) sprite.play(info.idleAnim || 'pipo-idle');
          }
          this.physics.add.collider(this.player, sprite);

          const tagText = info.shopType === 'potions'
            ? `${info.name} 🧪`
            : info.shopType === 'forge'
            ? `${info.name} ⚒️`
            : info.id === 'meme'
            ? `🦥 ${info.name} 👑`
            : info.isBossNpc
            ? `👑 ${info.name}`
            : info.name;
          const label = this.add.text(cx, cy - (info.isBossNpc ? 28 : 19), tagText, {
            fontFamily: 'Trebuchet MS, sans-serif', fontSize: '8px', color: '#f6f1dc',
            backgroundColor: 'rgba(12,16,38,0.78)', padding: { x: 3, y: 1 },
          }).setOrigin(0.5).setDepth(25);

          const ntx = Math.floor(cx / 16);
          const nty = Math.floor(cy / 16);
          if (this.walkGrid[nty] && this.walkGrid[nty][ntx] !== undefined) {
            this.walkGrid[nty][ntx] = false;
          }
          const marker = this.add.text(cx, cy - (info.isBossNpc ? 39 : 30), '', {
            fontFamily: 'Trebuchet MS, sans-serif', fontSize: '10px', fontStyle: 'bold',
            color: '#ffe46b', stroke: '#080b18', strokeThickness: 3,
          }).setOrigin(0.5).setDepth(26).setVisible(false);
          this.tweens.add({
            targets: marker,
            y: marker.y - 3.5,
            duration: 720,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
          this.npcs.push({ id: npcId, info, sprite, label, marker, x: cx, y: cy });
        } else if (obj.type === 'interactable') {
          const interactId = getProp(obj, 'interactId');
          const info = CAST[interactId];
          if (info) {
            this.add.text(cx, cy - 14, '📋 Missions', {
              fontFamily: 'Trebuchet MS, sans-serif', fontSize: '7px', color: '#f2c96b',
              backgroundColor: 'rgba(12,16,38,0.78)', padding: { x: 2, y: 1 },
            }).setOrigin(0.5).setDepth(25);
            this.interactables.push({ id: interactId, info, x: cx, y: cy });
          }
        } else if (obj.type === 'enemy') {
          enemyIdx += 1;
          const rawId = getProp(obj, 'enemyId', 'slime');
          const enemyId = (this.regionId === 'foret' && rawId === 'slime' && enemyIdx === 2) ? 'mist_slime' : rawId;
          const key = `${this.regionId}_${enemyId}_${enemyIdx}`;
          if (this.defeatedKeys.has(key)) continue;
          const presets = {
            slime:         { sprite: 'slime',  anim: 'slime-hop',    name: 'Slime vert',     tint: 0xffffff, scale: 1.0 },
            mist_slime:    { sprite: 'slime',  anim: 'slime-hop',    name: 'Slime gris',     tint: 0x9fa8ff, scale: 1.05 },
            harbor_slime:  { sprite: 'slime',  anim: 'slime-hop',    name: 'Slime du port',    tint: 0x6ce5ff, scale: 1.05 },
            abyssal_boss:  { sprite: 'slime',  anim: 'slime-hop',    name: '👑 Monstre du lac',       tint: 0x3ad1ff, scale: 1.4 },
            shadow_wraith: { sprite: 'shadow', anim: 'shadow-float', name: 'Ombre bizarre',   tint: 0xffffff, scale: 0.95 },
            ruin_knight:   { sprite: 'shadow', anim: 'shadow-float', name: '👑 Gardien des ruines', tint: 0xff9ec4, scale: 1.3 },
            summit_shade:  { sprite: 'shadow', anim: 'shadow-float', name: 'Ombre du sommet',    tint: 0x9ef0ff, scale: 1.05 },
          };
          const pr = presets[enemyId] || presets.slime;
          this.spawnEnemy({ key, enemyId, x: cx, y: cy, ...pr });
        }
      }

      // Bonus Forest Mini-Boss near the ancient mossy pillars!
      if (this.regionId === 'foret' && !this.defeatedKeys.has('foret_boss')) {
        this.spawnEnemy({
          key: 'foret_boss',
          enemyId: 'king_slime',
          name: '👑 Chef Slime',
          x: 27.5 * 16,
          y: 10.5 * 16,
          tint: 0xd980ff,
          scale: 1.35,
        });
      }

      this.spawnAtmosphere(map);
      this.spawnRegionCollectibles();
      this.refreshNpcMarkers();

      this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
      this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
      this.applyResponsiveZoom();
      this._onResize = () => this.applyResponsiveZoom();
      this.scale.on('resize', this._onResize);
      this.events.once('shutdown', () => {
        if (this._onResize) this.scale.off('resize', this._onResize);
      });
      this.cameras.main.fadeIn(260, 10, 12, 28);

      // Non-negotiable: 800ms portal cooldown + 1400ms post-battle grace period
      this.portalCooldownUntil = this.time.now + 800;
      this.encounterCooldownUntil = this.time.now + 1400;
      bridge.clearDpad();

      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = this.input.keyboard.addKeys('W,A,S,D,E,SPACE,ENTER');
      this.input.keyboard.on('keydown-E', () => this.tryInteract());
      this.input.keyboard.on('keydown-SPACE', () => this.tryInteract());

      // Tap-to-Walk with A* Pathfinding + Auto-Interact + Walk-Over Prefetch + Collectibles + Tap-to-Battle!
      this.input.on('pointerdown', (pointer) => {
        if (this.isTransitioning) return;
        if (bridge.isModalOpen()) {
          if (!bridge.tryCloseEndingDialogue?.()) return;
        }
        const wx = pointer.worldX;
        const wy = pointer.worldY;
        this.stuckMs = 0;
        this.repathTried = false;

        // 1. Tap on an Enemy -> pathfind to enemy & engage
        for (const en of this.enemies) {
          if (window.Phaser.Math.Distance.Between(wx, wy, en.sprite.x, en.sprite.y) < 26) {
            if (window.Phaser.Math.Distance.Between(this.player.x, this.player.y, en.sprite.x, en.sprite.y) <= 36) {
              this.engageEnemy(en);
              return;
            }
            this.pendingInteractTarget = { isEnemy: true, enemy: en, x: en.sprite.x, y: en.sprite.y, info: { name: en.name, interactRange: 34 } };
            this.setPathToWorld(en.sprite.x, en.sprite.y, 0xff6b7a);
            return;
          }
        }

        // 2. Tap on an NPC or Quest Board -> prefetch immediately & A*-route to closest reachable open tile!
        const allTargets = [...this.npcs, ...this.interactables];
        for (const t of allTargets) {
          const tx = t.sprite ? t.sprite.x : t.x;
          const ty = t.sprite ? t.sprite.y : t.y;
          if (window.Phaser.Math.Distance.Between(wx, wy, tx, ty) < 26) {
            if (!t.info.isQuestBoard) {
              bridge.prefetchNpc(t.info);
            }
            const reach = t.info.interactRange || 38;
            if (window.Phaser.Math.Distance.Between(this.player.x, this.player.y, tx, ty) <= reach) {
              this.interactWith(t);
              return;
            }
            this.pendingInteractTarget = t;
            this.setPathToTarget(tx, ty, reach, 0x7bff9e);
            return;
          }
        }

        // 3. Tap on a sparkling Collectible -> route straight to it
        for (const col of this.collectibles) {
          if (window.Phaser.Math.Distance.Between(wx, wy, col.x, col.y) < 22) {
            this.pendingInteractTarget = null;
            this.setPathToWorld(col.x, col.y, 0xffe46b);
            return;
          }
        }

        // 4. Regular tap-to-walk around obstacles using A*
        this.pendingInteractTarget = null;
        this.setPathToWorld(wx, wy, 0xf2c96b);
      });

      bridge.setActiveScene(this);

      // Batch-preload contextual openings & voices for all NPCs in this room on entrance!
      bridge.preloadRoom(this.regionId, this.npcs.map((n) => n.info));
    }

    ensureTreeTextures() {
      if (this.textures.exists('snestree_oak_trunk')) return;

      const makeCanvasTex = (key, w, h, drawFn) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        drawFn(ctx);
        this.textures.addCanvas(key, c);
      };

      const fillEllipse = (ctx, cx, cy, rx, ry, color) => {
        ctx.fillStyle = color;
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
          for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
            const nx = (x - cx) / rx;
            const ny = (y - cy) / ry;
            if (nx * nx + ny * ny <= 1.0) ctx.fillRect(x, y, 1, 1);
          }
        }
      };

      // 1. Lush 16-bit SNES Oak Trunk (24x24, centered on collision tile, extends up so zero gap!)
      makeCanvasTex('snestree_oak_trunk', 24, 24, (ctx) => {
        fillEllipse(ctx, 12, 18.5, 9, 4, 'rgba(14, 34, 18, 0.42)');
        fillEllipse(ctx, 12, 18.5, 6.5, 2.8, 'rgba(12, 28, 14, 0.45)');
        // Dark bark outline
        ctx.fillStyle = '#382112';
        ctx.fillRect(8, 1, 8, 18);
        ctx.fillRect(7, 16, 10, 4);
        ctx.fillRect(6, 18, 12, 2);
        // Warm mid bark
        ctx.fillStyle = '#7c4b28';
        ctx.fillRect(9, 1, 6, 17);
        ctx.fillRect(8, 16, 8, 3);
        ctx.fillRect(7, 18, 10, 1);
        // Sunlit left bark highlight
        ctx.fillStyle = '#9f653a';
        ctx.fillRect(9, 3, 2, 15);
        ctx.fillRect(8, 17, 2, 2);
        // Shaded right bark + grain
        ctx.fillStyle = '#5a341b';
        ctx.fillRect(13, 3, 2, 15);
        ctx.fillRect(11, 7, 1, 2);
        ctx.fillRect(12, 11, 1, 3);
        ctx.fillRect(11, 15, 1, 2);
        // Deep overhang shadow where canopy meets trunk
        ctx.fillStyle = '#472814';
        ctx.fillRect(9, 1, 6, 5);
      });

      // 2. Lush 16-bit SNES Oak Canopy (36x34, multi-lobed foliage with 4 emerald shades)
      makeCanvasTex('snestree_oak_canopy', 36, 34, (ctx) => {
        const lobes = [
          [18, 16, 11.5], [11, 14, 7.8], [25, 14, 7.8], [18, 8.5, 7.6],
          [9.5, 21.5, 6.8], [26.5, 21.5, 6.8], [18, 23.5, 8.6],
        ];
        for (const [cx, cy, r] of lobes) fillEllipse(ctx, cx, cy, r + 1.1, r + 1.0, '#16361c');
        for (const [cx, cy, r] of lobes) fillEllipse(ctx, cx, cy, r, r - 0.2, '#275e2c');
        const mid = [
          [17, 14, 9.8], [11, 12.5, 6.5], [24, 13, 6.4], [18, 8.5, 6.5],
          [10, 19.5, 5.4], [25, 19.5, 5.0], [17, 20.5, 6.8],
        ];
        for (const [cx, cy, r] of mid) fillEllipse(ctx, cx, cy, r, r - 0.3, '#3c853a');
        const hi = [
          [15, 8.5, 4.8], [10.5, 12, 3.8], [21, 9.5, 3.6], [15, 15, 3.8], [23, 14.5, 3.0], [11, 18, 2.8],
        ];
        for (const [cx, cy, r] of hi) fillEllipse(ctx, cx, cy, r, r - 0.3, '#60ab4c');
        // Dappled sunlit leaf pixels
        ctx.fillStyle = '#89cc62';
        for (const [x, y] of [[13,6],[14,5],[16,6],[18,5],[9,10],[10,9],[12,11],[20,8],[22,9],[14,13],[16,14],[10,16],[23,13]]) {
          ctx.fillRect(x, y, 1, 1);
        }
        // Subtle dark leaf crevices
        ctx.fillStyle = '#1d4922';
        for (const [x, y] of [[12,17],[13,18],[21,17],[22,18],[16,22],[17,23],[18,22],[8,23],[9,24],[26,23],[25,24],[15,11],[21,12]]) {
          ctx.fillRect(x, y, 1, 1);
        }
      });

      // 3. Snowy Mountain Pine Canopy (36x36 for Cime du Griffon!)
      makeCanvasTex('snestree_pine_canopy', 36, 36, (ctx) => {
        const tiers = [
          { yTop: 2,  yBot: 14, halfW: 9 },
          { yTop: 9,  yBot: 22, halfW: 12 },
          { yTop: 16, yBot: 31, halfW: 15 },
        ];
        for (const t of tiers) {
          for (let y = t.yTop; y <= t.yBot; y++) {
            const frac = (y - t.yTop) / Math.max(1, t.yBot - t.yTop);
            const hw = Math.round(1 + frac * t.halfW);
            ctx.fillStyle = '#122a30';
            ctx.fillRect(18 - hw - 1, y, (hw + 1) * 2, 1);
            ctx.fillStyle = frac > 0.72 ? '#1f4c52' : '#2e6b6e';
            ctx.fillRect(18 - hw, y, hw * 2, 1);
            // Snow-dusted upper boughs
            if (frac < 0.42) {
              ctx.fillStyle = '#d7f0ff';
              ctx.fillRect(18 - hw + 1, y, Math.max(2, hw * 2 - 2), 1);
            } else if (frac < 0.56) {
              ctx.fillStyle = '#9ac8e0';
              ctx.fillRect(18 - hw + 1, y, Math.max(2, hw - 1), 1);
            }
          }
        }
      });
    }

    upgradeMapTrees(map, propsLayer, canopyLayer) {
      if (!propsLayer || !canopyLayer) return;
      this.ensureTreeTextures();

      // Classify tiles from griffon_tileset once using an offscreen pixel read
      let tileKinds = this.registry.get('griffon_tile_kinds');
      if (!tileKinds) {
        tileKinds = {};
        try {
          const img = this.textures.get('griffon_tileset')?.getSourceImage?.();
          if (img && img.width && img.height) {
            const c = document.createElement('canvas');
            c.width = img.width;
            c.height = img.height;
            const ctx = c.getContext('2d');
            ctx.drawImage(img, 0, 0);
            const cols = Math.floor(img.width / 16);
            const rows = Math.floor(img.height / 16);
            for (let gy = 0; gy < rows; gy++) {
              for (let gx = 0; gx < cols; gx++) {
                const gid = gy * cols + gx + 1;
                const d = ctx.getImageData(gx * 16, gy * 16, 16, 16).data;
                let brown = 0, green = 0, snow = 0, opaque = 0;
                for (let p = 0; p < d.length; p += 4) {
                  if (d[p + 3] < 80) continue;
                  opaque++;
                  const r = d[p], g = d[p + 1], b = d[p + 2];
                  if (r > 70 && r < 185 && g > 30 && g < 125 && b < 85 && r - g > 20) brown++;
                  if (g > 45 && g > r + 8 && g > b + 4) green++;
                  if (r > 180 && g > 195 && b > 205) snow++;
                }
                if (opaque > 16) {
                  if (brown > 22 && brown > green) tileKinds[gid] = 'trunk';
                  else if (green > 28 || (snow > 30 && green > 10)) tileKinds[gid] = 'foliage';
                }
              }
            }
            this.registry.set('griffon_tile_kinds', tileKinds);
          }
        } catch (_) {
          tileKinds = {};
        }
      }

      // Pass 1: Detect every tree trunk tile BEFORE clearing any overlapping canopy tiles
      const trees = [];
      for (let ty = 2; ty < map.height; ty++) {
        for (let tx = 0; tx < map.width; tx++) {
          const pTile = propsLayer.getTileAt(tx, ty);
          if (!pTile || pTile.index <= 0) continue;
          const above1 = canopyLayer.getTileAt(tx, ty - 1);
          const above2 = canopyLayer.getTileAt(tx, ty - 2);
          if (!above1 || above1.index <= 0 || !above2 || above2.index <= 0) continue;

          const pKind = tileKinds[pTile.index];
          const cKind = tileKinds[above1.index];
          // Match when pixel-classified as trunk+foliage OR when tileKinds empty (fallback structural check)
          const hasCatalog = Object.keys(tileKinds).length > 0;
          if (hasCatalog && pKind !== 'trunk') continue;
          if (hasCatalog && cKind && cKind !== 'foliage') continue;

          // Determine whether the old 2x2 canopy extends right (+1) or left (-1)
          const rightAbove = canopyLayer.getTileAt(tx + 1, ty - 1);
          const leftAbove = canopyLayer.getTileAt(tx - 1, ty - 1);
          const spanRight = Boolean(rightAbove && rightAbove.index > 0);
          const spanLeft = !spanRight && Boolean(leftAbove && leftAbove.index > 0);
          trees.push({ tx, ty, spanRight, spanLeft });
        }
      }

      if (!trees.length) return;
      const isSnow = this.regionId === 'cime';
      const canKey = isSnow ? 'snestree_pine_canopy' : 'snestree_oak_canopy';

      // Pass 2: Replace old ugly orb+post tiles with crisp centered 16-bit SNES trees!
      for (const tr of trees) {
        propsLayer.removeTileAt(tr.tx, tr.ty);
        canopyLayer.removeTileAt(tr.tx, tr.ty - 1);
        canopyLayer.removeTileAt(tr.tx, tr.ty - 2);
        if (tr.spanRight) {
          canopyLayer.removeTileAt(tr.tx + 1, tr.ty - 1);
          canopyLayer.removeTileAt(tr.tx + 1, tr.ty - 2);
        } else if (tr.spanLeft) {
          canopyLayer.removeTileAt(tr.tx - 1, tr.ty - 1);
          canopyLayer.removeTileAt(tr.tx - 1, tr.ty - 2);
        }

        const cx = tr.tx * 16 + 8;
        const cy = tr.ty * 16 + 8;
        this.add.image(cx, cy, 'snestree_oak_trunk').setDepth(3);
        this.add.image(cx, cy - (isSnow ? 21 : 19), canKey).setDepth(21);
      }
    }

    fanOutParty(talkingNpcInfo) {
      this.tuckInParty(true);
      if (!this.player?.active) return;
      const activeIds = (bridge.saveState.party?.active || []).filter((id) => id !== talkingNpcInfo?.id);
      if (!activeIds.length) return;

      // Determine perpendicular side offsets relative to where the hero is facing!
      const sideVectors = {
        up:    [{ dx: -19, dy: 4 },  { dx: 19, dy: 4 }],
        down:  [{ dx: -19, dy: -4 }, { dx: 19, dy: -4 }],
        left:  [{ dx: 5,   dy: -18 },{ dx: 5,  dy: 18 }],
        right: [{ dx: -5,  dy: -18 },{ dx: -5, dy: 18 }],
      }[this.facing || 'down'];

      activeIds.slice(0, 2).forEach((compId, idx) => {
        const meta = COMPANIONS[compId];
        if (!meta || !this.textures.exists(meta.sprite)) return;
        const off = sideVectors[idx] || { dx: -18, dy: 0 };
        const targetX = Math.max(12, Math.min(this.mapW * 16 - 12, this.player.x + off.dx));
        const targetY = Math.max(12, Math.min(this.mapH * 16 - 12, this.player.y + off.dy));

        const frame = meta.isCat ? 0 : this.getNpcFrame(this.facing || 'down');
        const spr = this.add.sprite(this.player.x, this.player.y, meta.sprite, frame)
          .setDepth(9.6)
          .setAlpha(0.15);
        if (meta.isCat && meta.idleAnim && this.anims.exists(meta.idleAnim)) {
          spr.play(meta.idleAnim);
        }

        const lbl = this.add.text(this.player.x, this.player.y - 18, meta.name, {
          fontFamily: 'Trebuchet MS, sans-serif', fontSize: '7px', color: '#c8ffdc',
          backgroundColor: 'rgba(12,26,38,0.78)', padding: { x: 2, y: 1 },
        }).setOrigin(0.5).setDepth(25).setAlpha(0);

        this.tweens.add({
          targets: spr,
          x: targetX,
          y: targetY,
          alpha: 1,
          duration: 240,
          ease: 'Cubic.easeOut',
        });
        this.tweens.add({
          targets: lbl,
          x: targetX,
          y: targetY - 18,
          alpha: 1,
          duration: 240,
          ease: 'Cubic.easeOut',
        });

        this.partySprites.push({ id: compId, sprite: spr, label: lbl });
      });
    }

    tuckInParty(instant = false) {
      if (!Array.isArray(this.partySprites) || !this.partySprites.length) return;
      const toHide = this.partySprites.splice(0, this.partySprites.length);
      for (const item of toHide) {
        if (instant || !this.player?.active) {
          try { item.sprite?.destroy(); } catch (_) {}
          try { item.label?.destroy(); } catch (_) {}
        } else {
          this.tweens.add({
            targets: [item.sprite, item.label],
            x: this.player.x,
            y: this.player.y,
            alpha: 0,
            duration: 210,
            ease: 'Cubic.easeIn',
            onComplete: () => {
              try { item.sprite?.destroy(); } catch (_) {}
              try { item.label?.destroy(); } catch (_) {}
            },
          });
        }
      }
    }

    spawnEnemy({ key, enemyId, name, x, y, tint, scale, sprite: sprKey = 'slime', anim = 'slime-hop' }) {
      const sprite = this.physics.add.sprite(x, y, sprKey, 0);
      sprite.setDepth(9).setImmovable(true).setTint(tint).setScale(scale);
      sprite.body.setSize(18, 14);
      sprite.body.setOffset(23, 28);
      sprite.play(anim);
      const label = this.add.text(x, y - 16 * scale, `⚔️ ${name}`, {
        fontFamily: 'Trebuchet MS, sans-serif', fontSize: '7px', color: '#ffb8c0',
        backgroundColor: 'rgba(38,10,18,0.78)', padding: { x: 2, y: 1 },
      }).setOrigin(0.5).setDepth(25);

      this.tweens.add({
        targets: [sprite, label],
        x: '+=18',
        duration: 1850,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.enemies.push({ key, enemyId, name, sprite, label });
    }

    spawnAtmosphere(map) {
      if (this.regionId === 'auberge') {
        const glow = this.add.circle(10 * 16, 3.2 * 16, 34, 0xff9b38, 0.16).setDepth(18);
        this.tweens.add({ targets: glow, alpha: 0.27, scale: 1.08, duration: 650, yoyo: true, repeat: -1 });
      } else if (this.regionId === 'village') {
        const spray = this.add.circle(16 * 16, 13.7 * 16, 9, 0x9de8ff, 0.35).setDepth(18);
        this.tweens.add({ targets: spray, scale: 1.5, alpha: 0.08, duration: 900, repeat: -1 });
      } else if (this.regionId === 'foret') {
        for (let i = 0; i < 16; i++) {
          const mote = this.add.circle(
            Math.random() * map.widthInPixels,
            Math.random() * map.heightInPixels,
            1.6, 0xc8ff9e, 0.65
          ).setDepth(24);
          this.tweens.add({
            targets: mote,
            y: mote.y - 18,
            x: mote.x + (Math.random() * 20 - 10),
            alpha: 0.15,
            duration: 2200 + Math.random() * 1800,
            yoyo: true,
            repeat: -1,
          });
        }
      } else if (this.regionId === 'port') {
        for (let i = 0; i < 18; i++) {
          const mist = this.add.circle(
            Math.random() * map.widthInPixels,
            13 * 16 + Math.random() * (9 * 16),
            2.2, 0xd4f4ff, 0.42
          ).setDepth(24);
          this.tweens.add({
            targets: mist, x: mist.x + 24, alpha: 0.1,
            duration: 2600 + Math.random() * 1800, yoyo: true, repeat: -1,
          });
        }
      } else if (this.regionId === 'ruines') {
        for (let i = 0; i < 18; i++) {
          const spark = this.add.circle(
            Math.random() * map.widthInPixels,
            Math.random() * map.heightInPixels,
            1.8, 0xd88cff, 0.65
          ).setDepth(24);
          this.tweens.add({
            targets: spark, y: spark.y - 22, alpha: 0.12,
            duration: 2100 + Math.random() * 1600, yoyo: true, repeat: -1,
          });
        }
      } else if (this.regionId === 'cime') {
        const won = Boolean(bridge.saveState.story?.completed);
        const col = won ? 0xffe88c : 0xd88cff;
        for (let i = 0; i < 24; i++) {
          const flk = this.add.circle(
            Math.random() * map.widthInPixels,
            Math.random() * map.heightInPixels,
            1.8, col, 0.7
          ).setDepth(24);
          this.tweens.add({
            targets: flk,
            y: flk.y + (won ? -16 : 26),
            x: flk.x + (Math.random() * 24 - 12),
            alpha: 0.15,
            duration: 1800 + Math.random() * 1500, yoyo: true, repeat: -1,
          });
        }
      }
    }

    applyResponsiveZoom() {
      if (!this.cameras?.main || !this.scale) return;
      const w = this.scale.width;
      const h = this.scale.height;
      const raw = Math.min(w / 240, h / 190);
      const zoom = Math.max(2.2, Math.min(3.8, Math.round(raw * 4) / 4));
      this.cameras.main.setZoom(zoom);
    }

    getIdleFrame(dir) {
      return { down: 0, up: 8, right: 16, left: 24 }[dir] ?? 0;
    }

    getNpcFrame(dir) {
      return { down: 0, right: 4, up: 8, left: 12 }[dir] ?? 0;
    }

    showFloatingText(text, color = '#7bff9e') {
      if (!this.player?.active || !this.add) return;
      const t = this.add.text(this.player.x, this.player.y - 18, text, {
        fontFamily: 'Trebuchet MS, sans-serif', fontSize: '11px', fontStyle: 'bold',
        color, stroke: '#080b18', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(30);
      this.tweens.add({
        targets: t, y: t.y - 24, alpha: 0, duration: 1000,
        onComplete: () => t.destroy(),
      });
    }

    playInnRestFade(onMidpoint) {
      this.isTransitioning = true;
      this.clearPath();
      this.pendingInteractTarget = null;
      this.player.setVelocity(0, 0);
      this.cameras.main.fadeOut(450, 6, 8, 22);
      this.time.delayedCall(520, () => {
        onMidpoint?.();
        this.cameras.main.fadeIn(500, 6, 8, 22);
        this.time.delayedCall(450, () => {
          this.isTransitioning = false;
          this.showFloatingText('PV & PM au max !', '#ffe27a');
        });
      });
    }

    travelTo(targetMap, spawn) {
      if (this.isTransitioning || !REGIONS[targetMap]) return;
      if (!bridge.isRegionUnlocked(targetMap)) {
        this.portalCooldownUntil = this.time.now + 1500;
        bridge.showLockedRegionHint(targetMap);
        return;
      }
      this.isTransitioning = true;
      this.clearPath();
      this.pendingInteractTarget = null;
      this.player.setVelocity(0, 0);
      bridge.clearDpad();
      bridge.audio.playSfx('portal');
      this.cameras.main.fadeOut(220, 8, 10, 24);
      this.time.delayedCall(240, () => {
        const keptDefeated = bridge.getDefeatedKeys ? bridge.getDefeatedKeys() : [];
        this.scene.restart({ regionId: targetMap, spawn, defeatedKeys: keptDefeated });
      });
    }

    engageEnemy(enemy) {
      if (this.isTransitioning) return;
      this.isTransitioning = true;
      this.clearPath();
      this.pendingInteractTarget = null;
      this.player.setVelocity(0, 0);
      bridge.clearDpad();
      bridge.audio.playSfx('slash');
      this.cameras.main.flash(220, 255, 255, 255);
      this.time.delayedCall(230, () => {
        this.scene.start('BattleScene', {
          enemyId: enemy.enemyId,
          enemyKey: enemy.key,
          returnRegion: this.regionId,
          returnSpawn: { x: this.player.x / 16, y: this.player.y / 16, facing: this.facing },
        });
      });
    }

    interactWith(target) {
      this.clearPath();
      this.pendingInteractTarget = null;
      this.player.setVelocity(0, 0);
      this.player.anims.stop();

      if (target.isEnemy) {
        this.engageEnemy(target.enemy);
        return;
      }

      const tx = target.sprite ? target.sprite.x : target.x;
      const ty = target.sprite ? target.sprite.y : target.y;
      const dx = tx - this.player.x;
      const dy = ty - this.player.y;
      this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      this.player.setFrame(this.getIdleFrame(this.facing));

      if (target.sprite && !target.info.isCat && !target.info.isBossNpc) {
        const npcDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'left' : 'right') : (dy > 0 ? 'up' : 'down');
        target.sprite.setFrame(this.getNpcFrame(npcDir));
      }

      if (target.info.isQuestBoard) bridge.openQuestBoard();
      else bridge.openDialogue(target.info);
    }

    startMalakorBossFight() {
      this.engageEnemy({ key: 'cime_malakor', enemyId: 'malakor', name: 'Malakor' });
    }

    tryInteract() {
      if (bridge.isModalOpen() || this.isTransitioning) return;
      if (this.nearestTarget) this.interactWith(this.nearestTarget);
    }

    getHeroTile() {
      const tx = Math.max(0, Math.min(this.mapW - 1, Math.floor(this.player.x / 16)));
      const ty = Math.max(0, Math.min(this.mapH - 1, Math.floor((this.player.y + 7) / 16)));
      return { x: tx, y: ty };
    }

    isWalkableTile(tx, ty) {
      if (tx < 0 || ty < 0 || tx >= this.mapW || ty >= this.mapH) return false;
      return Boolean(this.walkGrid[ty]?.[tx]);
    }

    findNearestWalkable(tx, ty, maxRadius = 7) {
      tx = Math.max(0, Math.min(this.mapW - 1, tx));
      ty = Math.max(0, Math.min(this.mapH - 1, ty));
      if (this.isWalkableTile(tx, ty)) return { x: tx, y: ty };
      const q = [{ x: tx, y: ty, d: 0 }];
      const seen = new Set([`${tx},${ty}`]);
      const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];
      while (q.length) {
        const cur = q.shift();
        if (cur.d >= maxRadius) continue;
        for (const [dx, dy] of dirs) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          const key = `${nx},${ny}`;
          if (seen.has(key) || nx < 0 || ny < 0 || nx >= this.mapW || ny >= this.mapH) continue;
          seen.add(key);
          if (this.isWalkableTile(nx, ny)) return { x: nx, y: ny };
          q.push({ x: nx, y: ny, d: cur.d + 1 });
        }
      }
      return this.getHeroTile();
    }

    computeAStar(start, goal) {
      if (!this.mapW || !this.mapH) return [];
      const sx = start.x, sy = start.y;
      const gx = goal.x, gy = goal.y;
      if (sx === gx && sy === gy) return [{ x: gx, y: gy }];

      const key = (x, y) => `${x},${y}`;
      const h = (x, y) => Math.abs(x - gx) + Math.abs(y - gy);
      const open = [{ x: sx, y: sy, g: 0, f: h(sx, sy) }];
      const cameFrom = new Map();
      const gScore = new Map([[key(sx, sy), 0]]);
      const closed = new Set();
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

      let bestNode = open[0];
      let bestH = h(sx, sy);

      while (open.length) {
        open.sort((a, b) => a.f - b.f);
        const cur = open.shift();
        const ck = key(cur.x, cur.y);
        if (closed.has(ck)) continue;
        closed.add(ck);

        const ch = h(cur.x, cur.y);
        if (ch < bestH) { bestH = ch; bestNode = cur; }

        if (cur.x === gx && cur.y === gy) {
          bestNode = cur;
          break;
        }

        for (const [dx, dy] of dirs) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          if (!this.isWalkableTile(nx, ny) && !(nx === gx && ny === gy)) continue;
          const nk = key(nx, ny);
          if (closed.has(nk)) continue;
          const ng = cur.g + 1;
          if (ng < (gScore.get(nk) ?? Infinity)) {
            cameFrom.set(nk, cur);
            gScore.set(nk, ng);
            open.push({ x: nx, y: ny, g: ng, f: ng + h(nx, ny) });
          }
        }
      }

      const path = [];
      let n = bestNode;
      while (n && !(n.x === sx && n.y === sy)) {
        path.push({ x: n.x, y: n.y });
        n = cameFrom.get(key(n.x, n.y));
      }
      path.reverse();
      return path;
    }

    clearPath() {
      this.pathWaypoints = [];
      this.tapTarget = null;
      this.tapMarker?.setVisible(false);
      if (Array.isArray(this.pathDots)) {
        for (const dot of this.pathDots) {
          try { dot.destroy(); } catch (_) {}
        }
      }
      this.pathDots = [];
    }

    applyPath(tilePath, color = 0xf2c96b, exactGoal = null) {
      if (Array.isArray(this.pathDots)) {
        for (const dot of this.pathDots) { try { dot.destroy(); } catch (_) {} }
      }
      this.pathDots = [];

      this.pathWaypoints = tilePath.map((t) => ({
        x: t.x * 16 + 8,
        y: t.y * 16 + 8 - 7, // Align hero collision box center directly on tile center!
      }));

      if (exactGoal && tilePath.length <= 1 && this.isWalkableTile(Math.floor(exactGoal.x / 16), Math.floor(exactGoal.y / 16))) {
        this.pathWaypoints = [{ x: exactGoal.x, y: exactGoal.y - 7 }];
      }

      if (this.pathWaypoints.length) {
        const last = this.pathWaypoints[this.pathWaypoints.length - 1];
        this.tapTarget = last;
        this.tapMarker.setPosition(last.x, last.y + 7).setFillStyle(color, 0.58).setVisible(true);
        const step = Math.max(1, Math.ceil(this.pathWaypoints.length / 10));
        for (let i = 0; i < this.pathWaypoints.length - 1; i += step) {
          const wp = this.pathWaypoints[i];
          const dot = this.add.circle(wp.x, wp.y + 7, 2.1, color, 0.48).setDepth(4);
          this.pathDots.push(dot);
        }
      } else {
        this.tapTarget = null;
        this.tapMarker.setVisible(false);
      }
    }

    setPathToWorld(wx, wy, color = 0xf2c96b) {
      const start = this.getHeroTile();
      const rawGoal = { x: Math.floor(wx / 16), y: Math.floor(wy / 16) };
      const goal = this.findNearestWalkable(rawGoal.x, rawGoal.y, 7);
      const path = this.computeAStar(start, goal);
      const keepExact = goal.x === rawGoal.x && goal.y === rawGoal.y && path.length <= 1;
      this.applyPath(path, color, keepExact ? { x: wx, y: wy } : null);
    }

    setPathToTarget(tx, ty, reach, color = 0x7bff9e) {
      const start = this.getHeroTile();
      const goalTile = { x: Math.floor(tx / 16), y: Math.floor(ty / 16) };
      const radius = Math.max(2, Math.ceil(reach / 16) + 1);
      let bestPath = null;

      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const cx = goalTile.x + dx;
          const cy = goalTile.y + dy;
          if (!this.isWalkableTile(cx, cy)) continue;
          const wx = cx * 16 + 8;
          const wy = cy * 16 + 8;
          if (window.Phaser.Math.Distance.Between(wx, wy, tx, ty) > reach + 4) continue;
          const p = this.computeAStar(start, { x: cx, y: cy });
          if (p.length && (!bestPath || p.length < bestPath.length)) {
            bestPath = p;
          }
        }
      }

      if (bestPath) {
        this.applyPath(bestPath, color, null);
      } else {
        const nearest = this.findNearestWalkable(goalTile.x, goalTile.y, 8);
        this.applyPath(this.computeAStar(start, nearest), color, null);
      }
    }

    spawnRegionCollectibles() {
      const foundList = bridge.saveState.collectibles?.found || [];
      for (const meta of COLLECTIBLES) {
        if (meta.regionId !== this.regionId) continue;
        if (foundList.includes(meta.id)) continue;

        const open = this.findNearestWalkable(
          Math.floor(meta.prefTile.x),
          Math.floor(meta.prefTile.y),
          9
        );
        const cx = open.x * 16 + 8;
        const cy = open.y * 16 + 8;

        const aura = this.add.circle(cx, cy, 8, 0xffe46b, 0.34).setDepth(7);
        this.tweens.add({ targets: aura, scale: 1.55, alpha: 0.08, duration: 950, repeat: -1 });

        const icon = this.add.text(cx, cy, meta.icon, { fontSize: '12px' }).setOrigin(0.5).setDepth(8);
        this.tweens.add({ targets: icon, y: cy - 3.5, duration: 850, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

        const label = this.add.text(cx, cy - 13, '✨', { fontSize: '7px' }).setOrigin(0.5).setDepth(24);
        this.collectibles.push({ id: meta.id, meta, x: cx, y: cy, aura, icon, label });
      }
    }

    refreshNpcMarkers() {
      for (const npc of this.npcs) {
        if (!npc.marker) continue;
        const info = bridge.getNpcMarker ? bridge.getNpcMarker(npc.id) : null;
        if (!info) {
          npc.marker.setVisible(false);
        } else {
          npc.marker.setText(info.symbol);
          npc.marker.setColor(info.color || '#ffe46b');
          npc.marker.setVisible(true);
        }
      }
    }

    update(_, delta) {
      if (this.isTransitioning || bridge.isModalOpen()) {
        this.player.setVelocity(0, 0);
        this.player.anims.stop();
        this.player.setFrame(this.getIdleFrame(this.facing));
        return;
      }

      // Auto-interact on arrival
      if (this.pendingInteractTarget) {
        const t = this.pendingInteractTarget;
        const tx = t.isEnemy ? t.enemy.sprite.x : t.sprite ? t.sprite.x : t.x;
        const ty = t.isEnemy ? t.enemy.sprite.y : t.sprite ? t.sprite.y : t.y;
        const reach = t.info.interactRange || 38;
        if (window.Phaser.Math.Distance.Between(this.player.x, this.player.y, tx, ty) <= reach) {
          this.interactWith(t);
          return;
        }
      }

      const speed = 82;
      let vx = 0, vy = 0;
      const dpad = bridge.dpad;

      if (this.cursors.left.isDown || this.wasd.A.isDown || dpad.left) vx -= 1;
      if (this.cursors.right.isDown || this.wasd.D.isDown || dpad.right) vx += 1;
      if (this.cursors.up.isDown || this.wasd.W.isDown || dpad.up) vy -= 1;
      if (this.cursors.down.isDown || this.wasd.S.isDown || dpad.down) vy += 1;

      if (vx !== 0 || vy !== 0) {
        this.clearPath();
        this.pendingInteractTarget = null;
        this.stuckMs = 0;
        this.repathTried = false;
      } else if (this.pathWaypoints.length) {
        const moved = Math.hypot(this.player.x - this.lastPos.x, this.player.y - this.lastPos.y);
        this.stuckMs = moved < 0.25 ? this.stuckMs + delta : 0;

        if (this.stuckMs > 300) {
          this.stuckMs = 0;
          if (!this.repathTried) {
            this.repathTried = true;
            const goal = this.pathWaypoints[this.pathWaypoints.length - 1];
            const start = this.getHeroTile();
            const gTile = this.findNearestWalkable(Math.floor(goal.x / 16), Math.floor((goal.y + 7) / 16), 6);
            this.applyPath(this.computeAStar(start, gTile), 0xf2c96b, null);
          } else {
            const pending = this.pendingInteractTarget;
            this.clearPath();
            this.pendingInteractTarget = null;
            this.repathTried = false;
            if (pending) {
              const tx = pending.isEnemy ? pending.enemy.sprite.x : pending.sprite ? pending.sprite.x : pending.x;
              const ty = pending.isEnemy ? pending.enemy.sprite.y : pending.sprite ? pending.sprite.y : pending.y;
              if (window.Phaser.Math.Distance.Between(this.player.x, this.player.y, tx, ty) <= 64) {
                this.interactWith(pending);
                return;
              }
            }
          }
        } else {
          let wp = this.pathWaypoints[0];
          let dx = wp.x - this.player.x;
          let dy = wp.y - this.player.y;
          let dist = Math.hypot(dx, dy);

          while (dist < 4 && this.pathWaypoints.length > 1) {
            this.pathWaypoints.shift();
            wp = this.pathWaypoints[0];
            dx = wp.x - this.player.x;
            dy = wp.y - this.player.y;
            dist = Math.hypot(dx, dy);
          }

          if (dist < 5 && this.pathWaypoints.length <= 1) {
            const pending = this.pendingInteractTarget;
            this.clearPath();
            this.pendingInteractTarget = null;
            this.repathTried = false;
            if (pending) {
              this.interactWith(pending);
              return;
            }
          } else {
            vx = dx / dist;
            vy = dy / dist;
          }
        }
      }

      this.lastPos.x = this.player.x;
      this.lastPos.y = this.player.y;

      if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        this.player.setVelocity((vx / len) * speed, (vy / len) * speed);
        this.facing = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : (vy > 0 ? 'down' : 'up');
        this.player.play(`hero-walk-${this.facing}`, true);
      } else {
        this.player.setVelocity(0, 0);
        this.player.anims.stop();
        this.player.setFrame(this.getIdleFrame(this.facing));
      }

      // Sparkling Collectible pickup (walking over or tapping!)
      for (let i = this.collectibles.length - 1; i >= 0; i--) {
        const col = this.collectibles[i];
        if (window.Phaser.Math.Distance.Between(this.player.x, this.player.y + 5, col.x, col.y) < 17) {
          col.aura.destroy();
          col.icon.destroy();
          col.label.destroy();
          this.collectibles.splice(i, 1);
          bridge.onCollectibleFound?.(col.meta);
          this.showFloatingText(`${col.meta.icon} ${col.meta.name} !`, '#ffe46b');
          this.refreshNpcMarkers();
        }
      }

      // Check spot-based NPC missions (e.g. inspecting the glowing Village fountain for Pipo!)
      if (bridge.checkMissionSpot) {
        const spotMsg = bridge.checkMissionSpot(this.regionId, this.player.x, this.player.y);
        if (spotMsg) {
          this.showFloatingText('✨ Indice trouvé !', '#9de8ff');
          this.refreshNpcMarkers();
        }
      }

      // Walk-into-Slime encounter trigger (after brief post-battle grace period)
      if (this.time.now >= this.encounterCooldownUntil) {
        for (const en of this.enemies) {
          if (window.Phaser.Math.Distance.Between(this.player.x, this.player.y, en.sprite.x, en.sprite.y) < 20) {
            this.engageEnemy(en);
            return;
          }
        }
      }

      // Portals after 800ms cooldown
      if (this.time.now >= this.portalCooldownUntil) {
        for (const p of this.portals) {
          if (this.physics.overlap(this.player, p.zone)) {
            this.travelTo(p.targetMap, { x: p.spawnX, y: p.spawnY, facing: p.facing });
            return;
          }
        }
      }

      // Highlight nearest interactable for A button
      let best = null;
      let bestDist = 48;
      for (const npc of this.npcs) {
        const limit = npc.info.interactRange || 38;
        const d = window.Phaser.Math.Distance.Between(this.player.x, this.player.y, npc.sprite.x, npc.sprite.y);
        if (d <= limit && d < bestDist) { bestDist = d; best = npc; }
      }
      for (const inter of this.interactables) {
        const limit = inter.info.interactRange || 40;
        const d = window.Phaser.Math.Distance.Between(this.player.x, this.player.y, inter.x, inter.y);
        if (d <= limit && d < bestDist) { bestDist = d; best = inter; }
      }
      for (const en of this.enemies) {
        const d = window.Phaser.Math.Distance.Between(this.player.x, this.player.y, en.sprite.x, en.sprite.y);
        if (d < 34 && d < bestDist) { bestDist = d; best = { isEnemy: true, enemy: en, info: { name: 'Combattre' } }; }
      }

      if (best !== this.nearestTarget) {
        this.nearestTarget = best;
        bridge.updateActionHint(best ? best.info.name : null);
      }
    }
  };
}
