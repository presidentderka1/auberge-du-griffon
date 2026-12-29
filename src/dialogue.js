// Phase 2+3: Instant Room-Preloaded Gemini Dialogue, Walk-Over Prefetch, Shop/Inn Hooks & High-Usage Rescue Mode
import { generateStructuredJson, getApiKey } from './api.js';
import {
  renderTappableFrench,
  resolveTokenDefinition,
  flagWord,
  getActiveFlaggedWords,
  recordCleanEncounters,
} from './vocab.js';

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


export function getRelationshipInfo(score = 0) {
  const s = Math.max(0, Math.min(100, Number(score) || 0));
  if (s >= 80) return { score: s, level: 4, label: 'Super ami(e)', hearts: '❤️❤️❤️', discount: 0.15 };
  if (s >= 50) return { score: s, level: 3, label: 'Ami(e)',          hearts: '❤️❤️🤍', discount: 0.10 };
  if (s >= 20) return { score: s, level: 2, label: 'Pote',    hearts: '❤️🤍🤍', discount: 0.05 };
  return              { score: s, level: 1, label: 'Nouveau',         hearts: '🤍🤍🤍', discount: 0.00 };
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
  return levenshtein(a, b) <= (b.length >= 6 ? 2 : 1);
}


const FAREWELL_REGEX = /\b(au revoir|à bientôt|a bientot|à plus|a plus|à tout à l'heure|à toute|je file|j'y vais|je m'en vais|je dois y aller|bonne journée|bonne soirée|ciao|merci,?\s*(je vais|j'irai)|je vais (y )?(aller|vérifier|voir|explorer|regarder|me reposer|acheter))\b/i;

function isFarewellChoice(choice) {
  if (!choice) return false;
  if (choice.isFarewell) return true;
  return FAREWELL_REGEX.test(String(choice.french || ''));
}

const NPC_PERSONAS = {
  gaspard: "Patron super sympa et accueillant du café/auberge du Griffon. Il connaît toutes les infos du coin et propose de se reposer pour récupérer.",
  leo: "Musicien enthousiaste qui écrit une chanson sur la Promesse Silencieuse à la guitare et adore les histoires drôles.",
  pipo: "Chat roux qui parle, un peu frimeur, curieux et très observateur. Glisse parfois un « Miaou ».",
  meme: "Mémé, une adorable petite mamie paresseux trop fière de sa couronne, tout juste sortie d'une galette des Rois ! Drôle, tendre, un peu têtue, elle parle de sa canne, de galette, de ses voyages et encourage le joueur.",
  mireille: "Pro du bricolage énergique et directe. Elle tient la boutique d'équipement pour se protéger des monstres.",
  helene: "Pharmacienne gentille et curieuse. Elle vend des boissons de soin et d'énergie faites avec des plantes.",
  sybille: "Chercheuse passionnée qui étudie les vieux logos et l'histoire de Malakor et du village.",
  margot: "Guide sympa et attentive de la Forêt d'Émeraude. Elle donne des conseils contre les slimes et le brouillard.",
  thibault: "Vieux capitaine de bateau au Port du Lac. Il parle de ses bateaux, du brouillard, du gros monstre du lac et de la route vers les ruines.",
  elara: "Guide calme et mystérieuse des Vieilles Ruines. Elle connaît la vérité sur la Promesse Silencieuse et le symbole du Griffon.",
  malakor: "Malakor, le type bizarre en noir tout en haut de la montagne. Théâtral, un peu vantard, convaincu que son brouillard va rester partout.",
};

// Modern everyday French rescue beats (ONLY used if Gemini is temporarily busy!)
const RESCUE_BEATS = {
  gaspard: [
    {
      npcLine: "Ça fait du bien de se poser ici, non ? Dis-moi, tu es déjà allé faire un tour sur la place du village ?",
      choices: [
        { french: "Pas encore, il se passe quelque chose de spécial là-bas ?", quality: "best" },
        { french: "Moi, j'adore repeindre les chaises en bleu le mardi.", quality: "partial" },
        { french: "Mon chapeau est parti en vacances à la plage sans moi.", quality: "nonsense" },
      ],
      tileChallenge: { template: "Je vais ___ un œil sur la ___ du village.", answers: ["jeter", "place"], distractors: ["dormir", "forêt", "manger"] },
      freePromptHint: "Dis à Gaspard si tu es passé sur la place du village.",
    },
    {
      npcLine: "Des gens m'ont dit que le brouillard devient super épais vers l'est. Si tu vas dans la forêt, vérifie bien ton sac avant de partir !",
      choices: [
        { french: "Merci Gaspard, je vais vérifier mon sac et faire attention !", quality: "best" },
        { french: "Les nuages de la forêt préfèrent les parapluies jaunes.", quality: "partial" },
        { french: "J'ai oublié combien de pattes a une trompette.", quality: "nonsense" },
      ],
      tileChallenge: { template: "T'inquiète pas, je vais faire ___ dans la ___.", answers: ["attention", "forêt"], distractors: ["courir", "boissons", "chants"] },
      freePromptHint: "Rassure Gaspard avant de partir.",
    },
    {
      npcLine: "Super ! Reviens faire une pause ici dès que tu es fatigué. Bonne route et bon courage !",
      choices: [],
      isClosing: true,
    },
  ],
  leo: [
    {
      npcLine: "J'ai presque fini ma chanson sur la Promesse Silencieuse ! Tu veux écouter le nouveau couplet que j'ai écrit hier ?",
      choices: [
        { french: "Oui, carrément ! J'ai trop envie de l'écouter.", quality: "best" },
        { french: "Ma guitare préfère dormir sous l'escalier quand il pleut.", quality: "partial" },
        { french: "Hier, j'ai appris à un fromage à faire du vélo.", quality: "nonsense" },
      ],
      tileChallenge: { template: "Oui, j'ai trop ___ d'écouter ta nouvelle ___ !", answers: ["envie", "chanson"], distractors: ["faim", "épée", "pluie"] },
      freePromptHint: "Réponds à Léo sur sa chanson.",
    },
    {
      npcLine: "En fait, l'histoire raconte qu'il y a longtemps, quelqu'un a promis de protéger le village grâce au symbole du Griffon, même pendant une grosse tempête.",
      choices: [
        { french: "C'est une super histoire ! Tu sais où est ce symbole maintenant ?", quality: "best" },
        { french: "Les tempêtes adorent écouter des chansons en été.", quality: "partial" },
        { french: "Tu crois que mes chaussures savent compter jusqu'à cent ?", quality: "nonsense" },
      ],
      tileChallenge: { template: "Cette vieille ___ cache sûrement un vrai ___.", answers: ["histoire", "secret"], distractors: ["soupe", "chaise", "pluie"] },
      freePromptHint: "Réagis à l'histoire de Léo.",
    },
    {
      npcLine: "Si tu trouves d'autres indices, viens vite me raconter ! Je ferai un refrain sur tes aventures.",
      choices: [],
      isClosing: true,
    },
  ],
  pipo: [
    {
      npcLine: "Miaou ! Ne me regarde pas comme ça, oui je parle français. Tout à coup, l'eau de la fontaine s'est mise à briller dehors.",
      choices: [
        { french: "Sérieux ? Tu as vu autre chose près de la fontaine ?", quality: "best" },
        { french: "Les chats brillent toujours plus quand ils mangent de la soupe.", quality: "partial" },
        { french: "J'ai rangé mon oreiller dans le frigo avec les carottes.", quality: "nonsense" },
      ],
      tileChallenge: { template: "Merci Pipo, je vais ___ vérifier tout de ___ !", answers: ["aller", "suite"], distractors: ["dormir", "hier", "loin"] },
      freePromptHint: "Réponds à Pipo sur ce qu'il a vu.",
    },
    {
      npcLine: "En plus, j'ai senti une odeur bizarre près du chemin de la forêt. Les humains ratent toujours les meilleurs indices !",
      choices: [
        { french: "Tu as un super flair, Pipo ! J'irai jeter un œil.", quality: "best" },
        { french: "Les chemins de la forêt sentent surtout le gâteau au chocolat.", quality: "partial" },
        { french: "Est-ce que la lune met des lunettes de soleil en hiver ?", quality: "nonsense" },
      ],
      tileChallenge: { template: "Je vais faire ___ dans la ___.", answers: ["gaffe", "forêt"], distractors: ["sieste", "cuisine", "chanson"] },
      freePromptHint: "Remercie Pipo pour l'info.",
    },
    {
      npcLine: "Miaou ! Bon, maintenant laisse-moi faire ma sieste tranquille. Passe me dire coucou plus tard !",
      choices: [],
      isClosing: true,
    },
  ],
  meme: [
    {
      npcLine: "Oh, salut toi ! On vient juste de me trouver dans la galette des Rois ! Tu veux une petite part avec moi ?",
      choices: [
        { french: "Avec plaisir Mémé ! Elle est trop jolie ta couronne !", quality: "best" },
        { french: "J'aime bien les galettes quand elles jouent du violon.", quality: "partial" },
        { french: "Mon tabouret a oublié de mettre ses chaussettes ce matin.", quality: "nonsense" },
      ],
      tileChallenge: { template: "Merci Mémé, j'adore la ___ des ___ !", answers: ["galette", "Rois"], distractors: ["brouillard", "épée", "pluie"] },
      freePromptHint: "Réponds gentiment à Mémé sur la galette.",
    },
    {
      npcLine: "Hihi, merci ! Je marche peut-être un peu lentement, mais j'ai l'œil : prends bien tes affaires et fais gaffe dans la forêt !",
      choices: [
        { french: "Promis Mémé, je vais faire bien attention !", quality: "best" },
        { french: "Ma canne préfère les forêts qui sentent la confiture de fraise.", quality: "partial" },
        { french: "Est-ce que les nuages payent leurs courses en fromage ?", quality: "nonsense" },
      ],
      tileChallenge: { template: "Je vais prendre mon ___ et faire ___ en forêt !", answers: ["sac", "attention"], distractors: ["oreiller", "soupe", "neige"] },
      freePromptHint: "Rassure Mémé avant d'y aller.",
    },
    {
      npcLine: "Allez, file ! Reviens vite me raconter comment ça s'est passé autour d'une bonne part de galette !",
      choices: [],
      isClosing: true,
    },
  ],
  mireille: [
    {
      npcLine: "Salut ! Si tu comptes aller te battre contre les slimes dans la forêt, un bon équipement va vraiment t'aider.",
      choices: [
        { french: "Bonne idée ! Tu me conseilles quoi pour commencer ?", quality: "best" },
        { french: "Les vestes sont super pratiques pour faire la sieste en forêt.", quality: "partial" },
        { french: "J'ai perdu ma cuillère préférée dans un nuage violet.", quality: "nonsense" },
      ],
      tileChallenge: { template: "J'ai besoin d'un ___ plus solide pour la ___.", answers: ["truc", "forêt"], distractors: ["chanson", "table", "soupe"] },
      freePromptHint: "Demande conseil à Mireille pour ton équipement.",
    },
    {
      npcLine: "Une épée solide et une veste en cuir, c'est déjà top pour démarrer. Et n'oublie pas de bloquer quand un monstre prépare un gros coup !",
      choices: [
        { french: "C'est noté, merci ! Je vais regarder ta boutique.", quality: "best" },
        { french: "Le cuir adore écouter des histoires avant de dormir.", quality: "partial" },
        { french: "Mon cousin a des escargots qui parlent italien.", quality: "nonsense" },
      ],
      tileChallenge: { template: "Je vais ___ des pièces pour améliorer mon ___.", answers: ["gagner", "matériel"], distractors: ["manger", "nuage", "lit"] },
      freePromptHint: "Réponds à Mireille.",
    },
    {
      npcLine: "Allez, vas-y ! Si tu veux changer d'équipement, tu sais où me trouver.",
      choices: [],
      isClosing: true,
    },
  ],
  helene: [
    {
      npcLine: "Salut ! Je suis allée cueillir des plantes ce matin, mais le brouillard commence déjà à tout abîmer vers le chemin.",
      choices: [
        { french: "Oh mince ! Tu arrives quand même à faire tes boissons de soin ?", quality: "best" },
        { french: "Les fleurs du matin préfèrent mettre des bottes en bois.", quality: "partial" },
        { french: "Hier soir, j'ai essayé de jongler avec trois tables.", quality: "nonsense" },
      ],
      tileChallenge: { template: "Je voudrais ___ des boissons avant d'___ en forêt.", answers: ["acheter", "aller"], distractors: ["chanter", "perdre", "nager"] },
      freePromptHint: "Parle à Hélène de ses boissons ou de ses plantes.",
    },
    {
      npcLine: "Oui, heureusement ! Une boisson soin remonte vite tes PV, et une boisson énergie redonne des PM pour tes coups spéciaux.",
      choices: [
        { french: "Top, je vais toujours en garder dans mon sac !", quality: "best" },
        { french: "Les boissons bleues adorent lire le journal au petit-déj.", quality: "partial" },
        { french: "Pourquoi est-ce que les fenêtres ne savent pas nager ?", quality: "nonsense" },
      ],
      tileChallenge: { template: "Je vais toujours ___ une boisson dans mon ___.", answers: ["garder", "sac"], distractors: ["perdre", "chapeau", "guitare"] },
      freePromptHint: "Réponds à Hélène.",
    },
    {
      npcLine: "Fais bien attention là-bas, et repasse à la boutique dès que tu n'as plus rien !",
      choices: [],
      isClosing: true,
    },
  ],
  sybille: [
    {
      npcLine: "Regarde mes notes : les vieilles pierres à l'est ont exactement le même logo que L'Auberge du Griffon.",
      choices: [
        { french: "Trop bizarre ! C'est quoi le lien avec Malakor ?", quality: "best" },
        { french: "Les vieilles pierres ont sûrement acheté ce logo au marché.", quality: "partial" },
        { french: "Je préfère manger ma soupe avec des ciseaux.", quality: "nonsense" },
      ],
      tileChallenge: { template: "Ce vieux ___ cache sûrement un gros ___.", answers: ["logo", "secret"], distractors: ["chat", "repas", "nuage"] },
      freePromptHint: "Pose une question à Sybille sur le logo.",
    },
    {
      npcLine: "En fait, d'après mes carnets, la Promesse Silencieuse relie le port, les ruines et le sommet. À chaque étape réussie, Malakor perd de la force.",
      choices: [
        { french: "OK, j'ai compris ! Je dois libérer chaque endroit un par un.", quality: "best" },
        { french: "Les carnets du port font beaucoup trop de bruit en dormant.", quality: "partial" },
        { french: "Mon parapluie vient de gagner une course de chevaux.", quality: "nonsense" },
      ],
      tileChallenge: { template: "Grâce à tes ___, je comprends mieux la ___.", answers: ["notes", "promesse"], distractors: ["bottes", "pain", "lac"] },
      freePromptHint: "Réponds à Sybille sur ce mystère.",
    },
    {
      npcLine: "Reviens me voir dès que tu as débloqué le symbole des ruines : on pourra activer le pouvoir du Griffon !",
      choices: [],
      isClosing: true,
    },
  ],
  margot: [
    {
      npcLine: "Fais bien gaffe ! Les slimes sont super nerveux avec ce brouillard, et un gros Chef Slime traîne près des pierres à l'est.",
      choices: [
        { french: "Merci de me prévenir ! Je fais comment pour éviter ses coups ?", quality: "best" },
        { french: "Le Chef Slime doit sûrement porter une toute petite cravate verte.", quality: "partial" },
        { french: "J'ai oublié d'arroser mon tabouret avant de partir.", quality: "nonsense" },
      ],
      tileChallenge: { template: "Je vais faire ___ et ___ les slimes.", answers: ["gaffe", "battre"], distractors: ["oublier", "cuire", "dormir"] },
      freePromptHint: "Réponds à Margot sur les slimes.",
    },
    {
      npcLine: "Écoute bien quand un monstre prépare une grosse attaque : s'il vient d'en haut, bloque en haut ; s'il vise par terre, saute !",
      choices: [
        { french: "C'est compris, je vais bien écouter pendant le combat !", quality: "best" },
        { french: "Moi je saute toujours quand j'entends la cloche de la boulangerie.", quality: "partial" },
        { french: "Les poissons du ciel n'aiment pas le fromage râpé.", quality: "nonsense" },
      ],
      tileChallenge: { template: "Si j'___ bien, je pourrai ___ son attaque.", answers: ["écoute", "bloquer"], distractors: ["dors", "manger", "chanter"] },
      freePromptHint: "Confirme à Margot que tu as capté le truc.",
    },
    {
      npcLine: "Dès que tu as battu le Chef Slime, la route vers le Port du Lac s'ouvre à l'est. Bon courage !",
      choices: [],
      isClosing: true,
    },
  ],
  thibault: [
    {
      npcLine: "Salut ! L'eau est calme, mais un gros monstre bloque le grand quai. Tant qu'il est là, personne ne peut partir vers le nord.",
      choices: [
        { french: "T'inquiète pas, je vais aller m'occuper du monstre sur le quai !", quality: "best" },
        { french: "L'eau a sûrement oublié sa valise sur un bateau en bois.", quality: "partial" },
        { french: "J'ai tricoté une écharpe géante pour un volcan.", quality: "nonsense" },
      ],
      tileChallenge: { template: "Je vais ___ sur le grand ___ pour voir le monstre.", answers: ["aller", "quai"], distractors: ["dormir", "pain", "chat"] },
      freePromptHint: "Réponds à Thibault sur le quai.",
    },
    {
      npcLine: "Au nord, le chemin monte directement vers les vieilles ruines. Mais prends bien tes boissons de soin avant le combat !",
      choices: [
        { french: "Promis, je vérifie mon sac et je libère ton port !", quality: "best" },
        { french: "Les chemins du nord adorent prendre le bateau le week-end.", quality: "partial" },
        { french: "Hier, une chaise m'a demandé l'heure dans la cuisine.", quality: "nonsense" },
      ],
      tileChallenge: { template: "Je vais ___ ce port du ___ !", answers: ["libérer", "brouillard"], distractors: ["fermer", "soupe", "neige"] },
      freePromptHint: "Rassure Thibault.",
    },
    {
      npcLine: "Bonne chance ! Dès que le quai sera libre, tu pourras monter vers les ruines.",
      choices: [],
      isClosing: true,
    },
  ],
  elara: [
    {
      npcLine: "Bienvenue dans les vieilles ruines. Avant, nos familles ont fait la Promesse Silencieuse pour bloquer le brouillard, mais le Gardien est devenu fou.",
      choices: [
        { french: "Je peux faire quoi pour arranger ça et débloquer le symbole ?", quality: "best" },
        { french: "Les pierres doivent avoir super froid aux pieds le matin.", quality: "partial" },
        { french: "J'ai apporté trois bananes pour réparer ton horloge.", quality: "nonsense" },
      ],
      tileChallenge: { template: "Je dois ___ le Gardien pour libérer le ___.", answers: ["battre", "symbole"], distractors: ["chanter", "repas", "bateau"] },
      freePromptHint: "Demande à Élara comment aider.",
    },
    {
      npcLine: "Si tu bats le Gardien au nord de cette salle, le symbole va se rallumer. Après, retourne voir Sybille ou Gaspard pour ouvrir le sommet !",
      choices: [
        { french: "OK, merci Élara ! Je ne vais pas laisser tomber.", quality: "best" },
        { french: "La lumière des ruines préfère se lever après midi le dimanche.", quality: "partial" },
        { french: "Tu crois que les nuages mangent des tartines au miel ?", quality: "nonsense" },
      ],
      tileChallenge: { template: "J'ai envie de ___ cette ___ jusqu'au bout.", answers: ["tenir", "promesse"], distractors: ["sommeil", "pain", "vent"] },
      freePromptHint: "Réponds à Élara.",
    },
    {
      npcLine: "Bon courage ! Le Gardien t'attend un peu plus au nord.",
      choices: [],
      isClosing: true,
    },
  ],
  malakor: [
    {
      npcLine: "Te voilà enfin tout en haut ! Tu crois vraiment qu'une vieille promesse va faire partir mon brouillard ?",
      choices: [
        { french: "Oui ! On va tout faire pour arrêter ton brouillard aujourd'hui !", quality: "best" },
        { french: "Ton brouillard aurait surtout besoin d'un bon coup de balai.", quality: "partial" },
        { french: "Excuse-moi, elle est où la boulangerie la plus proche ?", quality: "nonsense" },
      ],
      tileChallenge: { template: "Je suis venu ___ fin à ton ___ !", answers: ["mettre", "brouillard"], distractors: ["manger", "chanson", "table"] },
      freePromptHint: "Réponds à Malakor !",
    },
    {
      npcLine: "Assez discuté ! Si tu veux sauver tes amis et le village, montre-moi ce que tu sais faire en combat !",
      choices: [],
      isClosing: true,
    },
  ],
};

export class DialogueController {
  constructor({
    saveState,
    persist,
    audio,
    showToast,
    showErrorBanner,
    onInnRest,
    onOpenShop,
    onQuestUpdated,
    onXpChanged,
    getStoryContext,
    onAwakenOath,
    onChallengeMalakor,
    getHeldRelicsForNpc,
    onTurnInRelic,
    onRelationshipChanged,
    onMarkersDirty,
  }) {
    this.saveState = saveState;
    this.persist = persist;
    this.audio = audio;
    this.showToast = showToast;
    this.showErrorBanner = showErrorBanner;
    this.onInnRest = onInnRest;
    this.onOpenShop = onOpenShop;
    this.onQuestUpdated = onQuestUpdated;
    this.onXpChanged = onXpChanged;
    this.getStoryContext = getStoryContext;
    this.onAwakenOath = onAwakenOath;
    this.onChallengeMalakor = onChallengeMalakor;
    this.getHeldRelicsForNpc = getHeldRelicsForNpc;
    this.onTurnInRelic = onTurnInRelic;
    this.onRelationshipChanged = onRelationshipChanged;
    this.onMarkersDirty = onMarkersDirty;

    this.currentNpc = null;
    this.revealedThisTurn = false;
    this.currentTurn = null;
    this.textRevealed = false;
    this.lookedUpThisTurn = new Set();
    this.sessionHistory = [];
    this.usedNpcLines = new Set();
    this.isBusy = false;
    this.conversationId = 0;

    // Preloaded opening turns cache: npcId -> { turn, regionId, createdAt }
    this.preloadedOpenings = new Map();
    // In-flight walk-over prefetches: npcId -> Promise<turn>
    this.inFlightOpenings = new Map();
    this.rescueIdx = {};

    this.bindUi();
  }

  bindUi() {
    document.getElementById('btn-dlg-close').addEventListener('click', () => this.close());
    document.getElementById('btn-dlg-replay').addEventListener('click', () => this.replay(1.0));
    document.getElementById('btn-dlg-slow').addEventListener('click', () => this.replay(0.8));
    document.getElementById('btn-dlg-reveal').addEventListener('click', () => this.toggleReveal());
    document.getElementById('btn-dlg-log').addEventListener('click', () => this.openLogModal());

    document.getElementById('dlg-text').addEventListener('click', () => {
      if (!this.textRevealed && this.currentTurn) this.revealText();
    });

    document.getElementById('btn-close-vocab').addEventListener('click', () => this.hideVocabPopover());
    document.getElementById('vocab-popover-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'vocab-popover-backdrop') this.hideVocabPopover();
    });
    document.getElementById('btn-vocab-speak').addEventListener('click', () => {
      const term = document.getElementById('vocab-term').textContent;
      if (term) this.audio.speak(term, { voiceName: 'Aoede', rate: 0.92, isFrenchTerm: true });
    });

    document.getElementById('btn-close-log').addEventListener('click', () => {
      document.getElementById('log-modal').classList.add('hidden');
    });
    document.getElementById('tab-log-history').addEventListener('click', () => this.switchLogTab('history'));
    document.getElementById('tab-log-vocab').addEventListener('click', () => this.switchLogTab('vocab'));
  }

  isOpen() {
    return !document.getElementById('dialogue-box').classList.contains('hidden');
  }

  isClosingTurn() {
    return this.isOpen() && Boolean(this.currentTurn?.isClosing);
  }

  /**
   * Batch-preloads fresh contextual opening turns for ALL NPCs in a region on room entry,
   * then staggers their opening TTS clips so talking feels instant!
   */
  async preloadRoomOpenings(regionId, npcInfos, onVoiceProgress) {
    if (!npcInfos?.length) return;
    if (!getApiKey()) {
      onVoiceProgress?.(0, 0);
      return;
    }

    const needFetch = npcInfos.filter((n) => {
      const c = this.preloadedOpenings.get(n.id);
      return !c || c.regionId !== regionId || Date.now() - c.createdAt > 10 * 60 * 1000;
    });

    if (needFetch.length) {
      try {
        const tierInfo = getTierInfo(this.saveState.linguistics.xp, this.saveState.linguistics.pace);
        const flagged = getActiveFlaggedWords(this.saveState, 4).map((w) => w.lemma);
        const activeQuests = (this.saveState.quests || []).filter((q) => !q.completed);

        const systemInstruction = [
          "Tu écris les phrases d'ouverture des personnages du jeu « L'Auberge du Griffon : La Promesse Silencieuse ».",
          "LANGUE OBLIGATOIRE : Utilise EXCLUSIVEMENT du français moderne, naturel et de tous les jours (comme parlent des amis, voisins et commerçants en France aujourd'hui : tutoiement naturel, 'du coup', 'en fait', 'pas grave', 't'inquiète', 'sympa', 'bizarre', 'super').",
          "ÉVITE ABSOLUMENT le vocabulaire médiéval, fantastique ou soutenu (jamais de 'jadis', 'serment', 'blason', 'sceau', 'enclume', 'forge', 'luth', 'parchemin', 'barde', 'aubergiste', 'seigneur', 'royaume', 'éclaireuse', 'érudite', 'crépite', 'corrompu', 'démêler'). Parle de 'brouillard', 'promesse', 'logo', 'symbole', 'notes', 'guitare', 'boutique', 'mission', 'café', 'amis'.",
          "RÈGLE DES 3 CHOIX (COMPRÉHENSION) : Pour CHAQUE personnage, crée exactement 3 choix en vrai français moderne :",
          "1) quality:'best' : LA meilleure réponse, logique et directement liée à npcLine.",
          "2) quality:'partial' : un non-sequitur décalé sur le MÊME sujet/thème (réutilise un mot ou thème de npcLine mais répond un peu à côté).",
          "3) quality:'nonsense' : une phrase totalement hors sujet et absurde par rapport à npcLine (drôle mais grammaticalement correcte).",
          "Glisse naturellement si possible 1 mot de targetVocab.",
          "Réponds UNIQUEMENT en JSON valide.",
        ].join(' ');

        const prompt = JSON.stringify({
          region: regionId,
          chapter: this.saveState.chapter,
      storyContext: this.getStoryContext ? this.getStoryContext() : null,
          linguisticTier: tierInfo.effectiveTier,
          targetVocab: flagged,
          activeQuests: activeQuests.map((q) => ({ title: q.title, nextStep: q.steps.find((s) => !s.done) || null })),
          npcs: needFetch.map((n) => ({
            id: n.id,
            name: n.name,
            role: n.role,
            persona: NPC_PERSONAS[n.id] || n.role,
          })),
          requiredJsonFormat: {
            openings: {
              npcId_example: {
                npcLine: "2 phrases naturelles en français",
                choices: [{ french: "Meilleure réponse logique", quality: "best" }, { french: "Même sujet mais non-sequitur décalé", quality: "partial" }, { french: "Phrase hors sujet qui n'a aucun sens ici", quality: "nonsense" }],
                tileChallenge: { template: "Phrase contextuelle avec 2 trous ___ et ___.", answers: ["mot1", "mot2"], distractors: ["intrus1", "intrus2"] },
                freePromptHint: "Courte consigne en français",
              },
            },
          },
        });

        const { data } = await generateStructuredJson({
          systemInstruction,
          prompt,
          temperature: 0.78,
          timeoutMs: 11000,
        });

        const openings = data?.openings || data || {};
        for (const n of needFetch) {
          const item = openings[n.id];
          if (item?.npcLine && Array.isArray(item.choices) && item.choices.length >= 2) {
            this.preloadedOpenings.set(n.id, {
              regionId,
              createdAt: Date.now(),
              turn: this.normalizeTurn(item, false),
            });
          }
        }
      } catch (_) {
        // Silent background fail — we still have walk-over prefetch and rescue beats!
      }
    }

    // Stagger-preload the actual opening lines we just cached so TTS is 0ms on click!
    const voiceItems = npcInfos.map((n) => ({
      text: this.preloadedOpenings.get(n.id)?.turn?.npcLine || n.greeting,
      voiceName: n.voice || 'Aoede',
    }));
    this.audio.preloadRegionVoices(voiceItems, onVoiceProgress);
  }

  /**
   * Called the instant the player taps an NPC across the room — starts fetching WHILE walking over!
   */
  prefetchNpc(npcInfo) {
    if (!npcInfo || !getApiKey()) return;
    if (this.preloadedOpenings.has(npcInfo.id)) return;
    if (this.inFlightOpenings.has(npcInfo.id)) return;

    const promise = this.fetchSingleTurn({ npcInfo, playerMessage: null, history: [] })
      .then((turn) => {
        this.preloadedOpenings.set(npcInfo.id, {
          regionId: this.saveState.region,
          createdAt: Date.now(),
          turn,
        });
        // Warm up TTS right away too!
        this.audio.fetchOrLoadClip(turn.npcLine, npcInfo.voice || 'Aoede').catch(() => {});
        return turn;
      })
      .catch(() => null)
      .finally(() => this.inFlightOpenings.delete(npcInfo.id));

    this.inFlightOpenings.set(npcInfo.id, promise);
  }

  normalizeTurn(data, isRescue = false) {
    return {
      npcLine: String(data.npcLine).trim(),
      feedback: String(data.feedbackOnPlayerFrench || '').trim(),
      glossary: Array.isArray(data.glossary) ? data.glossary : [],
      choices: (data.choices || []).slice(0, 3).map((c, idx) => ({
        french: String(c.french || c).trim(),
        quality: ['best', 'partial', 'nonsense'].includes(c.quality)
          ? c.quality
          : idx === 0
          ? 'best'
          : idx === 1
          ? 'partial'
          : 'nonsense',
        isFarewell: Boolean(c.isFarewell),
      })),
      tileChallenge: data.tileChallenge || null,
      freePromptHint: String(data.freePromptHint || 'Réponds vite fait en français :').trim(),
      questProgress: data.questProgress || null,
      isClosing: Boolean(data.isClosing),
      isRescue,
    };
  }

  getRescueTurn(npcInfo) {
    const pool = RESCUE_BEATS[npcInfo.id] || RESCUE_BEATS.gaspard;
    // Pick the first beat in this character's arc that hasn't been spoken in this conversation yet!
    for (let i = 0; i < pool.length; i++) {
      const candidate = pool[i];
      if (!this.usedNpcLines.has(normalizeForMatch(candidate.npcLine))) {
        return this.normalizeTurn(candidate, true);
      }
    }
    // If all beats already played in this chat, wrap up smoothly with a closing beat!
    const last = pool[pool.length - 1];
    return this.normalizeTurn({ ...last, isClosing: true }, true);
  }

  async open(npcInfo) {
    this.conversationId += 1;
    const convId = this.conversationId;
    this.isBusy = false;
    this.currentNpc = npcInfo;
    this.currentTurn = null;
    this.sessionHistory = [];
    this.usedNpcLines = new Set();
    this.lookedUpThisTurn = new Set();
    this.textRevealed = false;
    this.revealedThisTurn = false;
    this.audio.playSfx('blip');

    if (!this.saveState.story) this.saveState.story = {};
    if (!Array.isArray(this.saveState.story.metNpcs)) this.saveState.story.metNpcs = [];
    if (!this.saveState.story.metNpcs.includes(npcInfo.id)) {
      this.saveState.story.metNpcs.push(npcInfo.id);
      this.persist();
      this.onMarkersDirty?.();
    }

    document.getElementById('dlg-speaker').textContent = npcInfo.name;
    document.getElementById('dlg-role').textContent = npcInfo.role;
    this.updateTierBadge();
    this.updateRelBadge();
    this.updateStreakBadge();
    this.setVoiceBadge('loading');

    document.getElementById('dialogue-box').classList.remove('hidden');
    document.getElementById('touch-controls').classList.add('hidden');

    // 1. Instant path: room-preloaded opening already sitting in memory!
    const cached = this.preloadedOpenings.get(npcInfo.id);
    if (cached && cached.regionId === this.saveState.region) {
      this.preloadedOpenings.delete(npcInfo.id);
      this.presentTurn(cached.turn);
      return;
    }

    // 2. Walk-over prefetch already in flight!
    const inflight = this.inFlightOpenings.get(npcInfo.id);
    if (inflight) {
      this.isBusy = true;
      this.showThinkingState();
      try {
        const turn = await inflight;
        if (convId !== this.conversationId || !this.currentNpc) return;
        this.isBusy = false;
        this.preloadedOpenings.delete(npcInfo.id);
        if (turn) {
          this.presentTurn(turn);
          return;
        }
      } catch (_) {
        if (convId !== this.conversationId) return;
        this.isBusy = false;
      }
    }

    // 3. Otherwise request live turn now
    await this.requestTurn({ playerMessage: null });
  }

  close() {
    this.conversationId += 1;
    this.isBusy = false;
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

  updateRelBadge() {
    const el = document.getElementById('dlg-rel-badge');
    if (!el || !this.currentNpc) return;
    if (!this.saveState.relationships) this.saveState.relationships = {};
    const score = this.saveState.relationships[this.currentNpc.id] || 0;
    const rel = getRelationshipInfo(score);
    const discTxt = rel.discount > 0 && this.currentNpc.shopType ? ` · -${Math.round(rel.discount * 100)}%` : '';
    el.textContent = `${rel.hearts} ${rel.label}${discTxt}`;
  }

  updateStreakBadge() {
    const el = document.getElementById('dlg-streak-badge');
    if (!el) return;
    const st = this.saveState.linguistics.listenStreak || 0;
    if (st >= 1) {
      el.textContent = `🎧 ×${st}`;
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  }

  addRelationship(npcId, delta) {
    if (!npcId || !delta) return;
    if (!this.saveState.relationships) this.saveState.relationships = {};
    const before = getRelationshipInfo(this.saveState.relationships[npcId] || 0);
    const nextScore = Math.max(0, Math.min(100, (this.saveState.relationships[npcId] || 0) + delta));
    this.saveState.relationships[npcId] = nextScore;
    const after = getRelationshipInfo(nextScore);
    this.persist();
    this.updateRelBadge();
    if (after.level > before.level) {
      this.audio.playSfx('chime');
      const name = this.currentNpc?.id === npcId ? this.currentNpc.name : npcId;
      const bonus = after.discount > 0 && this.currentNpc?.shopType ? ` (-${Math.round(after.discount * 100)}% en boutique !)` : '';
      this.showToast(`💖 ${name} : ${after.label} !${bonus}`);
    }
    this.onRelationshipChanged?.(npcId, nextScore);
  }

  setVoiceBadge(engine) {
    const el = document.getElementById('dlg-voice-badge');
    if (engine === 'loading') el.textContent = '⏳ Voix…';
    else if (typeof engine === 'string' && engine.startsWith('cloud:')) {
      el.textContent = `☁️ Chirp3 ${engine.split(':')[1]}`;
    } else if (engine === 'cloud') el.textContent = '☁️ Cloud TTS';
    else if (typeof engine === 'string' && engine.startsWith('gemini-tts:')) {
      el.textContent = `✨ ${engine.split(':')[1]}`;
    } else if (engine === 'gemini-tts') el.textContent = '✨ Gemini TTS';
    else if (engine === 'browser-fr-FR') el.textContent = '📱 fr-FR';
    else if (engine === 'rescue') el.textContent = '⚡ Secours';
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
      el.textContent = "🎧 Écoute d'abord… (appuie ici ou sur 👁️ pour voir le texte)";
    } else {
      this.revealText();
    }
  }

  revealText() {
    if (!this.currentTurn) return;
    this.textRevealed = true;
    this.revealedThisTurn = true;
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

  showThinkingState() {
    const textEl = document.getElementById('dlg-text');
    const actionsEl = document.getElementById('dlg-actions');
    document.getElementById('dlg-feedback').classList.add('hidden');
    textEl.classList.add('dlg-hidden-text');
    textEl.textContent = `⏳ ${this.currentNpc?.name || 'PNJ'} réfléchit…`;
    actionsEl.innerHTML = '';
  }

  async fetchSingleTurn({ npcInfo, playerMessage, playerChoiceQuality = null, history, retryAntiRepeat = false }) {
    const tierInfo = getTierInfo(this.saveState.linguistics.xp, this.saveState.linguistics.pace);
    const flagged = getActiveFlaggedWords(this.saveState, 4);
    const activeQuests = (this.saveState.quests || []).filter((q) => !q.completed);
    const alreadySaidByNpc = (history || [])
      .filter((h) => h.speaker !== 'Joueur')
      .map((h) => h.text);

    const systemInstruction = [
      "Tu incarnes un personnage du jeu « L'Auberge du Griffon : La Promesse Silencieuse ».",
      "LANGUE OBLIGATOIRE : Parle en français moderne, naturel et de tous les jours (comme en France aujourd'hui, tutoiement amical, expressions courantes comme 'du coup', 'en fait', 'pas grave', 't'inquiète', 'super', 'bizarre', 'sympa'). 2 phrases max.",
      "ÉVITE ABSOLUMENT le vocabulaire médiéval, fantastique ou soutenu (jamais de 'jadis', 'serment', 'blason', 'sceau', 'enclume', 'forge', 'luth', 'parchemin', 'barde', 'aubergiste', 'seigneur', 'royaume', 'éclaireuse', 'érudite', 'crépite', 'corrompu'). Parle de 'brouillard', 'promesse', 'logo', 'symbole', 'notes', 'guitare', 'boutique', 'mission', 'café', 'amis'.",
      "RÈGLE ANTI-RÉPÉTITION ABSOLUE : Réagis DIRECTEMENT à ce que le joueur vient de dire (playerJustSaid) et apporte une NOUVELLE information, réaction ou question. NE RÉPÈTE JAMAIS une phrase de alreadySaidByNpc.",
      "RÉACTION AU JOUEUR : Si playerChoiceQuality est 'partial', réagis avec un sourire amusé au décalage puis recentre doucement le sujet. Si playerChoiceQuality est 'nonsense', réagis avec étonnement humoristique (« Hein ? De quoi tu parles ? ») avant de ramener la conversation sur le sujet !",
      "RÈGLE DES 3 CHOIX (COMPRÉHENSION) : Fournis exactement 3 choix en bon français : 1) quality:'best' (la meilleure réponse logique à ta nouvelle npcLine), 2) quality:'partial' (même thème/sujet mais non-sequitur décalé), 3) quality:'nonsense' (complètement hors sujet et absurde). Après 3 échanges, mets isClosing:true pour conclure naturellement.",
      "Adapte chaleureusement ton ton selon npc.relationship.label (ex: plus amical et complice si Ami(e) ou Super ami(e)).",
      "Si npc.playerHoldsRelicsForYou n'est pas vide, mentionne joyeusement l'objet que le joueur a trouvé !",
      "Si targetVocab est non vide, glisse naturellement 1 mot dans npcLine ou choices.",
      "Si le joueur a une mission active pour ce PNJ, reconnais-la et mets questProgress.completedStep à true.",
      "Réponds UNIQUEMENT en JSON valide.",
    ].join(' ');

    const promptObj = {
      npc: {
        id: npcInfo.id,
        name: npcInfo.name,
        role: npcInfo.role,
        persona: NPC_PERSONAS[npcInfo.id] || npcInfo.role,
        relationship: getRelationshipInfo(this.saveState.relationships?.[npcInfo.id] || 0),
        playerHoldsRelicsForYou: (this.getHeldRelicsForNpc ? this.getHeldRelicsForNpc(npcInfo.id) : []).map((r) => r.name),
      },
      region: this.saveState.region,
      chapter: this.saveState.chapter,
      storyContext: this.getStoryContext ? this.getStoryContext() : null,
      tier: tierInfo.effectiveTier,
      targetVocab: flagged.map((w) => w.lemma),
      activeQuests: activeQuests.map((q) => ({ id: q.id, title: q.title, nextStep: q.steps.find((s) => !s.done) || null })),
      alreadySaidByNpc,
      conversationSoFar: (history || []).slice(-6),
      playerJustSaid: playerMessage || "(Le joueur vient d'approcher pour démarrer la discussion.)",
      playerChoiceQuality: playerChoiceQuality || "opening",
      instructionNote: retryAntiRepeat
        ? "ATTENTION : Ta réponse précédente répétait une vieille réplique. Écris une suite TOTALEMENT NOUVELLE qui répond directement à playerJustSaid !"
        : "Fais avancer la conversation avec une nouvelle réplique inédite.",
      schema: {
        npcLine: "2 nouvelles phrases naturelles qui répondent directement à playerJustSaid (jamais déjà dites).",
        feedbackOnPlayerFrench: "Courte reformulation douce si faute, sinon ''",
        choices: [
          { french: "La meilleure réponse naturelle et logique à npcLine", quality: "best" },
          { french: "Un non-sequitur un peu décalé mais sur le même sujet que npcLine", quality: "partial" },
          { french: "Une réponse totalement hors sujet et absurde (en bon français)", quality: "nonsense" }
        ],
        isClosing: false,
        tileChallenge: { template: "Phrase contextuelle avec 2 blancs ___ et ___.", answers: ["m1", "m2"], distractors: ["d1", "d2"] },
        freePromptHint: "Courte consigne en français",
        questProgress: { questId: "", completedStep: false },
      },
    };

    const { data } = await generateStructuredJson({
      systemInstruction,
      prompt: JSON.stringify(promptObj),
      temperature: retryAntiRepeat ? 0.98 : 0.82,
      timeoutMs: 10000,
    });

    if (!data?.npcLine) {
      throw new Error('Réponse incomplète.');
    }
    const isClosing = Boolean(data.isClosing);
    if (!isClosing && (!Array.isArray(data.choices) || data.choices.length < 2)) {
      // Instead of throwing and dropping to rescue mode, gracefully treat it as a closing line!
      data.isClosing = true;
    }

    const turn = this.normalizeTurn(data, false);
    const normNew = normalizeForMatch(turn.npcLine);
    const isDuplicate = alreadySaidByNpc.some((old) => normalizeForMatch(old) === normNew);

    if (isDuplicate && !retryAntiRepeat) {
      return await this.fetchSingleTurn({ npcInfo, playerMessage, playerChoiceQuality, history, retryAntiRepeat: true });
    }
    if (isDuplicate) {
      throw new Error('Réplique dupliquée.');
    }
    return turn;
  }

  async requestTurn({ playerMessage, playerChoiceQuality = null }) {
    if (!this.currentNpc) return;
    const convId = this.conversationId;
    const npcSnapshot = this.currentNpc;
    this.isBusy = true;
    this.lookedUpThisTurn = new Set();
    this.showThinkingState();

    try {
      if (!getApiKey()) {
        this.isBusy = false;
        this.presentTurn(this.getRescueTurn(npcSnapshot));
        return;
      }

      const turn = await this.fetchSingleTurn({
        npcInfo: npcSnapshot,
        playerMessage,
        playerChoiceQuality,
        history: this.sessionHistory,
      });
      if (convId !== this.conversationId || !this.currentNpc) return;
      this.isBusy = false;
      this.presentTurn(turn);
    } catch (err) {
      if (convId !== this.conversationId || !this.currentNpc) return;
      this.isBusy = false;
      this.showToast(err.isBusy ? '⚡ Gemini occupé — mode secours fluide activé' : '⚡ Connexion lente — mode secours activé');
      this.presentTurn(this.getRescueTurn(npcSnapshot));
    } finally {
      if (convId === this.conversationId) {
        this.isBusy = false;
      }
    }
  }

  presentTurn(turn) {
    this.isBusy = false;
    this.currentTurn = turn;
    this.applyQuestProgress(turn.questProgress);

    this.usedNpcLines.add(normalizeForMatch(turn.npcLine));
    this.sessionHistory.push({ speaker: this.currentNpc.name, text: turn.npcLine });
    this.appendToLog({
      speaker: this.currentNpc.name,
      isPlayer: false,
      voice: this.currentNpc.voice || 'Aoede',
      text: turn.npcLine,
      glossary: turn.glossary,
    });

    const textEl = document.getElementById('dlg-text');
    const feedbackEl = document.getElementById('dlg-feedback');

    this.textRevealed = false;
    this.revealedThisTurn = false;
    textEl.classList.add('dlg-hidden-text');
    textEl.textContent = "🎧 Écoute d'abord… (appuie ici ou sur 👁️ pour voir le texte)";

    if (turn.feedback) {
      feedbackEl.textContent = `💡 ${turn.feedback}`;
      feedbackEl.classList.remove('hidden');
    } else if (turn.isRescue) {
      feedbackEl.textContent = '⚡ Mode hors-ligne (Gemini revient au prochain tour)';
      feedbackEl.classList.remove('hidden');
    } else {
      feedbackEl.classList.add('hidden');
    }

    const mode = pickAdaptiveMode(this.saveState.linguistics.xp, this.saveState.linguistics.pace);
    this.renderResponseArea(mode);

    this.audio.speak(turn.npcLine, {
      voiceName: this.currentNpc.voice || 'Aoede',
      rate: 1.0,
      onEngine: (e) => this.setVoiceBadge(e),
    });
  }

  renderResponseArea(mode) {
    const actionsEl = document.getElementById('dlg-actions');
    actionsEl.innerHTML = '';

    // Natural closing line: single Continue button (no infinite loop!) + tap-map-to-exit enabled
    if (this.currentTurn.isClosing) {
      const doneBtn = document.createElement('button');
      doneBtn.className = 'snes-btn snes-btn-primary';
      doneBtn.textContent = "▶ Continuer";
      doneBtn.addEventListener('click', () => this.close());
      actionsEl.appendChild(doneBtn);
      this.appendUtilityButtons(actionsEl, true);
      return;
    }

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
    if (chosenMode === 'mcq') modeBadge.textContent = '💬 Choisis la réponse la plus logique :';
    else if (chosenMode === 'tiles') modeBadge.textContent = '🧩 Complète la phrase :';
    else modeBadge.textContent = `✍️ ${this.currentTurn.freePromptHint}`;
    actionsEl.appendChild(modeBadge);

    if (chosenMode === 'mcq') this.renderMcqChoices(actionsEl);
    else if (chosenMode === 'tiles') this.renderTileChallenge(actionsEl, tc);
    else this.renderFreeTyping(actionsEl);

    this.appendUtilityButtons(actionsEl);
  }

  renderMcqChoices(container) {
    const list = document.createElement('div');
    list.className = 'choice-stack';

    // Shuffle choices randomly every turn so the best answer is never predictable!
    const shuffled = [...this.currentTurn.choices];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    for (const ch of shuffled) {
      const btn = document.createElement('button');
      btn.className = 'snes-btn choice-btn';
      btn.textContent = ch.french;
      btn.addEventListener('click', () => {
        if (this.isBusy) return;
        const q = ch.quality || 'best';
        // Visual & audio comprehension feedback before advancing!
        list.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        btn.classList.add(`choice-${q}`);

        let xp = 18;
        if (q === 'best') {
          this.audio.playSfx('chime');
          this.showToast('✅ Excellente réponse !');
          xp = 18;
        } else if (q === 'partial') {
          this.audio.playSfx('blip');
          this.showToast('🤔 Même sujet, mais un peu décalé !');
          xp = 8;
        } else {
          this.audio.playSfx('miss');
          this.showToast('😅 Complètement hors sujet !');
          xp = 2;
        }

        const farewell = q === 'best' && isFarewellChoice(ch);
        setTimeout(() => {
          this.submitPlayerReply(ch.french, xp, { endsConversation: farewell, choiceQuality: q });
        }, 420);
      });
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

    const renderSentence = () => {
      sentenceBox.innerHTML = '';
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
          sentenceBox.appendChild(slot);
        }
      }
    };

    const allWords = [...tc.answers.slice(0, blankCount), ...(tc.distractors || []).slice(0, 3)];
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
      if (filled.some((x) => !x)) return this.showToast('Remplis tous les trous !');
      let allCorrect = true;
      for (let i = 0; i < blankCount; i++) {
        if (!forgivingEquals(filled[i], tc.answers[i])) {
          allCorrect = false;
          flagWord(this.saveState, { surface: tc.answers[i], lemma: tc.answers[i], translation: '' });
        }
      }
      if (!allCorrect) {
        this.audio.playSfx('miss');
        this.persist();
        return this.showToast('Presque ! Réessaie ou passe en choix multiple.');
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
    input.placeholder = 'Écris ta réponse en français…';
    input.autocomplete = 'off';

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
      if (val.length < 2) return this.showToast('Écris au moins un mot en français !');
      this.audio.playSfx('chime');
      this.submitPlayerReply(val, 28);
    };
    sendBtn.addEventListener('click', doSend);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSend(); });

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

  appendUtilityButtons(container, hideBye = false) {
    const row = document.createElement('div');
    row.className = 'dlg-util-row';

    const heldRelics = this.currentNpc && this.getHeldRelicsForNpc ? this.getHeldRelicsForNpc(this.currentNpc.id) : [];
    for (const relic of heldRelics) {
      const rBtn = document.createElement('button');
      rBtn.className = 'snes-btn snes-btn-gold';
      rBtn.textContent = relic.turnInLabel || `${relic.icon} Donner ${relic.name}`;
      rBtn.addEventListener('click', () => {
        const res = this.onTurnInRelic?.(relic, this.currentNpc.id);
        this.addRelationship(this.currentNpc.id, 35);
        this.audio.playSfx('fanfare');
        this.onMarkersDirty?.();
        const msg = relic.turnInMsg || `Merci pour ${relic.name} !`;
        this.close();
        this.showToast(`🏆 ${this.currentNpc.name} : « ${msg.slice(0, 75)}${msg.length > 75 ? '…' : ''} »`);
        if (res?.summary) setTimeout(() => this.showToast(res.summary), 2200);
      });
      row.appendChild(rBtn);
    }

    if (this.currentNpc?.canRest) {
      const restBtn = document.createElement('button');
      restBtn.className = 'snes-btn snes-btn-primary';
      restBtn.textContent = "🛏️ Faire une pause (repos)";
      restBtn.addEventListener('click', () => {
        this.close();
        this.onInnRest?.();
      });
      row.appendChild(restBtn);
    }

    if (
      this.saveState.chapter === 4 &&
      !this.saveState.story?.oathAwakened &&
      (this.currentNpc?.id === 'sybille' || this.currentNpc?.id === 'gaspard')
    ) {
      const oathBtn = document.createElement('button');
      oathBtn.className = 'snes-btn snes-btn-gold';
      oathBtn.textContent = '✨ Activer la promesse du Griffon (Chapitre 5)';
      oathBtn.addEventListener('click', () => {
        this.close();
        this.onAwakenOath?.();
      });
      row.appendChild(oathBtn);
    }

    if (this.currentNpc?.isBossNpc) {
      const bossBtn = document.createElement('button');
      bossBtn.className = 'snes-btn snes-btn-danger';
      bossBtn.textContent = this.saveState.story?.completed
        ? '⚔️ Revanche : Malakor'
        : '⚔️ Combattre Malakor !';
      bossBtn.addEventListener('click', () => {
        this.close();
        this.onChallengeMalakor?.();
      });
      row.appendChild(bossBtn);
    }

    if (this.currentNpc?.shopType) {
      const shopBtn = document.createElement('button');
      shopBtn.className = 'snes-btn snes-btn-primary';
      shopBtn.textContent =
        this.currentNpc.shopType === 'potions'
          ? "🧪 Boutique d'Hélène"
          : '🔧 Boutique de Mireille';
      shopBtn.addEventListener('click', () => {
        const st = this.currentNpc.shopType;
        this.close();
        this.onOpenShop?.(st);
      });
      row.appendChild(shopBtn);
    }

    if (!hideBye) {
      const byeBtn = document.createElement('button');
      byeBtn.className = 'snes-btn';
      byeBtn.textContent = '👋 À bientôt';
      byeBtn.addEventListener('click', () => this.close());
      row.appendChild(byeBtn);
    }

    if (row.children.length) container.appendChild(row);
  }

  async submitPlayerReply(playerText, xpGain = 12, { endsConversation = false, choiceQuality = null } = {}) {
    if (this.isBusy || !this.currentNpc) return;

    const npcName = this.currentNpc.name;
    this.sessionHistory.push({ speaker: 'Joueur', text: playerText });
    this.appendToLog({
      speaker: 'Toi',
      isPlayer: true,
      voice: 'Aoede',
      text: playerText,
      glossary: this.currentTurn?.glossary || [],
    });

    const mastered = recordCleanEncounters(
      this.saveState,
      [this.currentTurn?.npcLine || '', playerText],
      this.lookedUpThisTurn
    );
    for (const m of mastered) {
      this.showToast(`🌟 Mot maîtrisé : « ${m.lemma} » !`);
    }

    // Relationship gain based on comprehension / effort
    if (choiceQuality === 'best') this.addRelationship(this.currentNpc.id, 10);
    else if (choiceQuality === 'partial') this.addRelationship(this.currentNpc.id, 3);
    else if (choiceQuality === 'nonsense') this.addRelationship(this.currentNpc.id, -2);
    else this.addRelationship(this.currentNpc.id, xpGain >= 24 ? 10 : 8);

    // Audio-First Listening Streak Bonus (rewarding replies without hitting 👁️!)
    let listenMul = 1.0;
    let streakGold = 0;
    if (!this.revealedThisTurn) {
      const nextStreak = (this.saveState.linguistics.listenStreak || 0) + 1;
      this.saveState.linguistics.listenStreak = nextStreak;
      this.saveState.linguistics.bestListenStreak = Math.max(
        this.saveState.linguistics.bestListenStreak || 0,
        nextStreak
      );
      listenMul = nextStreak >= 5 ? 2.0 : nextStreak === 4 ? 1.7 : nextStreak === 3 ? 1.55 : nextStreak === 2 ? 1.4 : 1.25;
      streakGold = nextStreak >= 5 ? 8 : nextStreak >= 2 ? (nextStreak - 1) * 2 : 0;
      if (streakGold > 0) {
        this.saveState.player.gold += streakGold;
        this.audio.playSfx('streak');
        this.showToast(`🔥 Série d'écoute ×${nextStreak} ! (+${streakGold} pièces · ×${listenMul} XP)`);
      }
    } else {
      this.saveState.linguistics.listenStreak = 0;
    }

    const paceMul = this.saveState.linguistics.pace === 'rapide' ? 1.35 : this.saveState.linguistics.pace === 'lent' ? 0.75 : 1.0;
    const delta = Math.round(xpGain * paceMul * listenMul);
    this.saveState.linguistics.xp = Math.min(1000, (this.saveState.linguistics.xp || 0) + delta);
    this.persist();
    this.updateTierBadge();
    this.updateStreakBadge();
    this.onXpChanged?.(delta);
    this.onQuestUpdated?.();

    // Farewell choice or typed goodbye -> auto-close dialogue cleanly so player can move immediately!
    if (endsConversation || isFarewellChoice({ french: playerText })) {
      this.audio.playSfx('blip');
      this.close();
      this.showToast(`👋 ${npcName} : « À bientôt, bonne route ! »`);
      return;
    }

    await this.requestTurn({ playerMessage: playerText, playerChoiceQuality: choiceQuality });
  }

  applyQuestProgress(qp) {
    if (!qp || !qp.completedStep || !this.currentNpc) return;
    const quests = this.saveState.quests || [];
    const targetQuest = quests.find(
      (q) => !q.completed && (q.id === qp.questId || q.steps.some((s) => !s.done && s.npcId === this.currentNpc.id))
    );
    if (!targetQuest) return;

    const nextStep = targetQuest.steps.find((s) => !s.done && s.npcId === this.currentNpc.id);
    if (!nextStep) return;

    nextStep.done = true;
    this.addRelationship(this.currentNpc.id, 15);
    this.onMarkersDirty?.();
    if (targetQuest.steps.every((s) => s.done)) {
      targetQuest.completed = true;
      this.saveState.player.gold += targetQuest.rewardGold || 25;
      this.saveState.linguistics.xp = Math.min(1000, (this.saveState.linguistics.xp || 0) + (targetQuest.rewardXp || 35));
      this.audio.playSfx('chime');
      this.showToast(`🏆 Mission finie : ${targetQuest.title} (+${targetQuest.rewardGold} pièces) !`);
    } else {
      this.audio.playSfx('chime');
      this.showToast(`📜 Étape accomplie (${targetQuest.title}) !`);
    }
    this.persist();
    this.onQuestUpdated?.();
  }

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

      const rec = flagWord(this.saveState, entry);
      if (rec) {
        this.lookedUpThisTurn.add(rec.lemma);
        this.lookedUpThisTurn.add((token.raw || '').toLowerCase());
        this.persist();
        flagEl.textContent = `📌 Mot suivi (${rec.mastery}/3) — reviendra dans les discussions et combats`;
      }

      if (this.textRevealed && this.currentTurn) this.revealText();
    } catch (err) {
      lemmaEl.textContent = '⚠️ Définition indisponible';
      defEl.textContent = err.message;
    }
  }

  hideVocabPopover() {
    document.getElementById('vocab-popover-backdrop').classList.add('hidden');
  }

  appendToLog(entry) {
    if (!Array.isArray(this.saveState.dialogueLog)) this.saveState.dialogueLog = [];
    this.saveState.dialogueLog.push({
      id: Date.now() + Math.random(),
      ts: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      speaker: entry.speaker,
      isPlayer: Boolean(entry.isPlayer),
      voice: entry.voice || 'Aoede',
      text: entry.text,
      glossary: (entry.glossary || []).slice(0, 12),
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
        body.innerHTML = `<p class="item-desc">Pas encore de discussion. Va parler à quelqu'un !</p>`;
        return;
      }
      const hint = document.createElement('p');
      hint.className = 'tiny-hint';
      hint.style.margin = '0 0 8px';
      hint.textContent = "Appuie sur n'importe quel mot pour voir ce qu'il veut dire et le pratiquer.";
      body.appendChild(hint);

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
        body.innerHTML = "<p class='item-desc'>Aucun mot suivi. Appuie sur un mot que tu ne connais pas pendant une discussion pour l'ajouter ici.</p>";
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
        speakBtn.addEventListener('click', () => this.audio.speak(w.lemma, { voiceName: 'Aoede', rate: 0.92, isFrenchTerm: true }));
        row.appendChild(speakBtn);
        body.appendChild(row);
      }
    }
  }
}
