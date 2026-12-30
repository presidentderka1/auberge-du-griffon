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

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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


const FAREWELL_REGEX = /\b(au revoir|à bientôt|a bientot|à plus|a plus|à tout à l'heure|à toute|je file|j'y vais|je m'en vais|je dois y aller|bonne journée|bonne soirée|ciao)\b/i;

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

// Modern everyday French rescue beats with nuanced social pragmatics (all 3 polite/plausible on the surface!)
const RESCUE_BEATS = {
  gaspard: [
    {
      npcLine: "Ça fait du bien de se poser ici, non ? Dis-moi, tu es déjà allé faire un tour sur la place du village ?",
      choices: [
        { french: "Pas encore, ça bouge un peu sur la place aujourd'hui ?", quality: "best", tip: "Naturel et relance bien l'échange" },
        { french: "Pas encore, mais j'irai probablement y faire un tour plus tard.", quality: "good", tip: "Poli et correct, mais un peu fermé" },
        { french: "Je vous remercie de demander, j'irai quand j'aurai le temps.", quality: "bad", tip: "Poli en apparence, mais trop froid (vous)" },
      ],
      tileChallenge: { template: "Je vais ___ un œil sur la ___ du village.", answers: ["jeter", "place"], distractors: ["dormir", "forêt", "manger"] },
      freePromptHint: "Dis à Gaspard si tu es passé sur la place du village.",
    },
    {
      npcLine: "Des gens m'ont dit que le brouillard devient super épais vers l'est. Si tu vas dans la forêt, vérifie bien ton sac avant de partir !",
      choices: [
        { french: "Merci du rappel, je vais jeter un œil à mon sac avant d'y aller.", quality: "best", tip: "Simple, naturel et attentif au conseil" },
        { french: "Oui, c'est vrai que le temps change vite dans le coin.", quality: "good", tip: "Agréable, mais esquive son conseil" },
        { french: "T'inquiète pas pour ça, j'ai déjà l'habitude de gérer ce genre de route.", quality: "bad", tip: "Poli en surface, mais repousse son aide" },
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
        { french: "Carrément, fais-moi écouter ça ! Tu as changé le refrain aussi ?", quality: "best", tip: "Sincère et s'intéresse à son travail" },
        { french: "Oui volontiers, j'ai quelques minutes devant moi.", quality: "good", tip: "Poli, mais donne l'air un peu pressé" },
        { french: "Avec plaisir, c'est bien de garder la musique comme petit passe-temps.", quality: "bad", tip: "Poli en apparence, mais minimise sa passion" },
      ],
      tileChallenge: { template: "Oui, j'ai trop ___ d'écouter ta nouvelle ___ !", answers: ["envie", "chanson"], distractors: ["faim", "épée", "pluie"] },
      freePromptHint: "Réponds à Léo sur sa chanson.",
    },
    {
      npcLine: "En fait, l'histoire raconte qu'il y a longtemps, quelqu'un a promis de protéger le village grâce au symbole du Griffon, même pendant une grosse tempête.",
      choices: [
        { french: "Ça donne envie d'en savoir plus. Tu sais où se trouve ce symbole ?", quality: "best", tip: "Prend son histoire au sérieux" },
        { french: "C'est une jolie histoire, ça fait un bon sujet pour une chanson.", quality: "good", tip: "Gentil, mais reste un peu en surface" },
        { french: "C'est bien raconté, même si on se doute que c'est surtout pour le spectacle.", quality: "bad", tip: "Compliment poli, mais doute de son sérieux" },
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
        { french: "Ah ouais ? Elle brillait comment exactement, tu t'es approché ?", quality: "best", tip: "Le prend au sérieux comme un vrai témoin" },
        { french: "C'est curieux ça, j'y penserai en passant sur la place.", quality: "good", tip: "Poli, mais un peu détaché" },
        { french: "C'est mignon comme remarque, tu as vraiment beaucoup d'imagination.", quality: "bad", tip: "Doux en surface, mais ne le croit pas" },
      ],
      tileChallenge: { template: "Merci Pipo, je vais ___ vérifier tout de ___ !", answers: ["aller", "suite"], distractors: ["dormir", "hier", "loin"] },
      freePromptHint: "Réponds à Pipo sur ce qu'il a vu.",
    },
    {
      npcLine: "En plus, j'ai senti une odeur bizarre près du chemin de la forêt. Les humains ratent toujours les meilleurs indices !",
      choices: [
        { french: "Franchement tu repères des trucs que personne ne voit. J'irai vérifier.", quality: "best", tip: "Reconnaît son flair naturellement" },
        { french: "Merci pour l'info, je regarderai près du chemin en passant.", quality: "good", tip: "Correct, un peu neutre pour un chat fier" },
        { french: "Merci petit chat, c'est gentil d'essayer d'aider à ta manière.", quality: "bad", tip: "Gentil en apparence, mais condescendant" },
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
        { french: "Oh oui, je ne dis jamais non à une galette ! Ta couronne te va bien.", quality: "best", tip: "Complice et naturel sans en faire trop" },
        { french: "C'est gentil de proposer, j'en prendrai peut-être un bout plus tard.", quality: "good", tip: "Poli, mais un peu retenu" },
        { french: "Garde-la plutôt pour toi, il faut garder tes forces à ton âge.", quality: "bad", tip: "Bienveillant en surface, mais infantilisant" },
      ],
      tileChallenge: { template: "Merci Mémé, j'adore la ___ des ___ !", answers: ["galette", "Rois"], distractors: ["brouillard", "épée", "pluie"] },
      freePromptHint: "Réponds gentiment à Mémé sur la galette.",
    },
    {
      npcLine: "Hihi, merci ! Je marche peut-être un peu lentement, mais j'ai l'œil : prends bien tes affaires et fais gaffe dans la forêt !",
      choices: [
        { french: "Compte sur moi, je reste vigilant et je te raconterai en rentrant.", quality: "best", tip: "Respectueux et chaleureux" },
        { french: "Oui, je vais vérifier mes affaires avant de sortir.", quality: "good", tip: "Correct, un peu factuel" },
        { french: "Ne t'inquiète pas pour ça, reste surtout bien tranquille sans te fatiguer.", quality: "bad", tip: "Attentionné en apparence, mais la met de côté" },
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
        { french: "Tu as raison, je préfère être prêt. Tu conseilles quoi en premier ?", quality: "best", tip: "Respecte son métier et va droit au but" },
        { french: "Je vais peut-être passer jeter un œil à ce que tu as.", quality: "good", tip: "Poli, mais assez vague" },
        { french: "Je garde ça en tête, je préfère quand même comparer les prix ailleurs d'abord.", quality: "bad", tip: "Poli, mais maladroit devant une artisane" },
      ],
      tileChallenge: { template: "J'ai besoin d'un ___ plus solide pour la ___.", answers: ["truc", "forêt"], distractors: ["chanson", "table", "soupe"] },
      freePromptHint: "Demande conseil à Mireille pour ton équipement.",
    },
    {
      npcLine: "Une épée solide et une veste en cuir, c'est déjà top pour démarrer. Et n'oublie pas de bloquer quand un monstre prépare un gros coup !",
      choices: [
        { french: "C'est clair et concret, je vais regarder ça dans ta boutique.", quality: "best", tip: "Apprécie son franc-parler simplement" },
        { french: "Merci du conseil, je garde ça dans un coin de ma tête.", quality: "good", tip: "Poli, un peu tiède" },
        { french: "C'est bien de rappeler les bases, même si je ne débute pas non plus.", quality: "bad", tip: "Poli au début, mais pique sur la fin" },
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
        { french: "Ah mince, après tout ce travail… tu arrives quand même à en sauver ?", quality: "best", tip: "À l'écoute de son effort et son souci" },
        { french: "C'est embêtant ça. Et tu as quand même de quoi tenir la boutique ?", quality: "good", tip: "Poli, mais centré sur ses propres achats" },
        { french: "Ne t'inquiète pas trop pour ça, tu peux sûrement en acheter ailleurs.", quality: "bad", tip: "Rassurant en surface, mais banalise son travail" },
      ],
      tileChallenge: { template: "Je voudrais ___ des boissons avant d'___ en forêt.", answers: ["acheter", "aller"], distractors: ["chanter", "perdre", "nager"] },
      freePromptHint: "Parle à Hélène de ses boissons ou de ses plantes.",
    },
    {
      npcLine: "Oui, heureusement ! Une boisson soin remonte vite tes PV, et une boisson énergie redonne des PM pour tes coups spéciaux.",
      choices: [
        { french: "Pratique ! Je vais prendre les deux pour ne pas être pris de court.", quality: "best", tip: "Valorise son explication simplement" },
        { french: "OK, je vois bien la différence entre les deux.", quality: "good", tip: "Clair et poli, un peu bref" },
        { french: "Ça reste logique tout ça, le principe est quand même assez simple à deviner.", quality: "bad", tip: "Poli en forme, mais un peu suffisant" },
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
        { french: "Bien vu le lien ! Tu penses que ça remonte à l'histoire de Malakor ?", quality: "best", tip: "Rebondit sur sa découverte" },
        { french: "Effectivement, le dessin a l'air plutôt proche.", quality: "good", tip: "Poli, mais peu enthousiaste" },
        { french: "C'est courageux de passer autant de temps sur des petits détails pareils.", quality: "bad", tip: "Compliment ambigu, un peu condescendant" },
      ],
      tileChallenge: { template: "Ce vieux ___ cache sûrement un gros ___.", answers: ["logo", "secret"], distractors: ["chat", "repas", "nuage"] },
      freePromptHint: "Pose une question à Sybille sur le logo.",
    },
    {
      npcLine: "En fait, d'après mes carnets, la Promesse Silencieuse relie le port, les ruines et le sommet. À chaque étape réussie, Malakor perd de la force.",
      choices: [
        { french: "Tes carnets éclairent tout d'un coup, je sais par où commencer.", quality: "best", tip: "Reconnaît l'utilité de ses recherches" },
        { french: "D'accord, donc il faut juste suivre cet ordre-là.", quality: "good", tip: "Pratique, un peu bref" },
        { french: "Merci pour le résumé, même si ça a l'air un peu théorique pour le terrain.", quality: "bad", tip: "Poli, mais doute de son travail" },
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
        { french: "Merci du tuyau, tu as remarqué un point faible chez ce Chef Slime ?", quality: "best", tip: "Respecte son expérience de terrain" },
        { french: "C'est noté, je ferai un détour si jamais je le croise.", quality: "good", tip: "Correct, un peu prudent" },
        { french: "Je comprends ta prudence, mais des slimes ça reste quand même facile à gérer.", quality: "bad", tip: "Poli, mais balaie son avertissement" },
      ],
      tileChallenge: { template: "Je vais faire ___ et ___ les slimes.", answers: ["gaffe", "battre"], distractors: ["oublier", "cuire", "dormir"] },
      freePromptHint: "Réponds à Margot sur les slimes.",
    },
    {
      npcLine: "Quand un monstre prépare une grosse attaque, appuie sur Bloquer et écoute bien le mot en français : si tu trouves le bon sens à l'oreille, tu contres direct !",
      choices: [
        { french: "Bien vu, écouter le mot sans le lire ça va vraiment m'aider en combat.", quality: "best", tip: "Valide l'astuce et montre sa motivation" },
        { french: "Merci pour l'astuce, je vais essayer de m'en souvenir.", quality: "good", tip: "Poli, mais un peu tiède" },
        { french: "Merci du rappel, je préfère quand même garder ma propre façon de faire.", quality: "bad", tip: "Poli en surface, mais rejette son conseil" },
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
        { french: "Ça doit te bloquer tout le port… je vais aller voir sur le grand quai.", quality: "best", tip: "Empathique et prêt à aider sans fanfare" },
        { french: "C'est compliqué comme situation. Je vais voir ce que je peux faire.", quality: "good", tip: "Poli, un peu prudent" },
        { french: "C'est dommage, mais vous n'avez pas essayé de le faire partir ensemble ?", quality: "bad", tip: "Poli en forme, mais sonne comme un reproche" },
      ],
      tileChallenge: { template: "Je vais ___ sur le grand ___ pour voir le monstre.", answers: ["aller", "quai"], distractors: ["dormir", "pain", "chat"] },
      freePromptHint: "Réponds à Thibault sur le quai.",
    },
    {
      npcLine: "Au nord, le chemin monte directement vers les vieilles ruines. Mais prends bien tes boissons de soin avant le combat !",
      choices: [
        { french: "Merci du conseil, je vérifie mon sac et on te libère ce quai.", quality: "best", tip: "Confiant et chaleureux" },
        { french: "Compris, je connais le chemin maintenant.", quality: "good", tip: "Clair, un peu court" },
        { french: "C'est aimable de t'en soucier, même si j'ai déjà géré bien pire.", quality: "bad", tip: "Poli en surface, mais un peu prétentieux" },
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
        { french: "Ça compte beaucoup pour ta famille… comment je peux relancer le symbole ?", quality: "best", tip: "Sensible au poids de son histoire" },
        { french: "Je vois le contexte. Donc l'étape suivante, c'est le Gardien ?", quality: "good", tip: "Correct, un peu pressé" },
        { french: "Merci de l'accueil ! Avec un bon coup de ménage, ce coin serait super sympa.", quality: "bad", tip: "Poli et enjoué, mais hors-ton dans ce lieu" },
      ],
      tileChallenge: { template: "Je dois ___ le Gardien pour libérer le ___.", answers: ["battre", "symbole"], distractors: ["chanter", "repas", "bateau"] },
      freePromptHint: "Demande à Élara comment aider.",
    },
    {
      npcLine: "Si tu bats le Gardien au nord de cette salle, le symbole va se rallumer. Après, retourne voir Sybille ou Gaspard pour ouvrir le sommet !",
      choices: [
        { french: "Je m'occupe du Gardien et je tiendrai parole jusqu'au sommet.", quality: "best", tip: "Sobre, fiable et respectueux" },
        { french: "C'est noté, j'irai voir Sybille ou Gaspard juste après.", quality: "good", tip: "Efficace, un peu froid" },
        { french: "Très bien, même si c'est dommage de devoir faire tous ces allers-retours.", quality: "bad", tip: "Poli, mais râle légèrement au mauvais moment" },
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
        { french: "On n'est pas monté jusqu'ici par hasard. Ton brouillard s'arrête aujourd'hui.", quality: "best", tip: "Calme, ferme et crédible face à un rival" },
        { french: "On verra bien qui a raison une fois le combat commencé.", quality: "good", tip: "Correct, un peu neutre" },
        { french: "Excuse-moi de te couper, mais on pourrait peut-être en discuter gentiment ?", quality: "bad", tip: "Très poli, mais trop timide face à Malakor" },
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
    this.lastChoiceNote = '';
    this.targetExchanges = 2;
    this.playerExchanges = 0;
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
          "RÈGLE DES 3 CHOIX (NUANCE SOCIALE SUBTILE) : Pour CHAQUE personnage, crée exactement 3 réponses RÉALISTES, toutes POLIES ou raisonnables EN APPARENCE et de LONGUEUR SIMILAIRE (8 à 16 mots chacune). INTERDICTION de rendre la meilleure réponse trop mielleuse (évite 'Merci beaucoup ! C'est super gentil !') et INTERDICTION d'insultes ou d'agressivité évidente pour 'bad' — le joueur doit réfléchir au contexte :",
          "1) quality:'best' : simple, sincère, naturel et au bon registre (sans surjeu ni obséquiosité), montre qu'on comprend vraiment ce qui compte pour l'interlocuteur. Ajoute un court tip (4-8 mots).",
          "2) quality:'good' : poli et acceptable, mais un peu générique, distrait, légèrement pressé ou qui reste un peu en surface. Ajoute un court tip.",
          "3) quality:'bad' : POLI EN SURFACE ou bien intentionné au premier abord, MAIS maladroit dans CE contexte (ex: compliment un peu condescendant, sollicitude infantilisante, politesse trop froide avec 'vous', conseil non sollicité, doute poli, minimisation d'un souci, ou ton décalé). Ajoute un court tip expliquant le piège (ex: 'Poli en surface, mais minimise son travail').",
          "RÈGLE DU MONDE (LES PNJ RESTENT SUR PLACE) : Les personnages ne se déplacent pas et ne suivent pas le joueur. Ne propose JAMAIS d'y aller ensemble (« on y va ensemble », « viens avec moi », « allons-y »). Si quelque chose est à vérifier ou chercher ailleurs, envoie le joueur seul et dis-lui de revenir te raconter.",
          "Varie les ouvertures : certaines sont de courts conseils, petites commissions ou expressions utiles du quotidien ; d'autres lancent une petite discussion.",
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
            relationship: getRelationshipInfo(this.saveState.relationships?.[n.id] || 0),
            playerHoldsRelicsForYou: (this.getHeldRelicsForNpc ? this.getHeldRelicsForNpc(n.id) : []).map((r) => r.name),
          })),
          requiredJsonFormat: {
            openings: {
              npcId_example: {
                npcLine: "2 phrases naturelles en français moderne",
                choices: [
                  { french: "Réponse simple, sincère et adaptée au contexte (sans en faire trop)", quality: "best", tip: "Simple et attentif au contexte" },
                  { french: "Réponse polie mais un peu générique ou distraite", quality: "good", tip: "Poli, mais un peu en surface" },
                  { french: "Réponse polie en surface mais maladroite ici (condescendante, froide ou décalée)", quality: "bad", tip: "Poli en apparence, mais maladroit ici" }
                ],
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
      choices: (data.choices || []).slice(0, 3).map((c, idx) => {
        const rawQ = String(c?.quality || '').toLowerCase();
        const quality =
          rawQ === 'best' ? 'best'
          : (rawQ === 'good' || rawQ === 'partial' || rawQ === 'ok' || rawQ === 'neutral') ? 'good'
          : (rawQ === 'bad' || rawQ === 'poor' || rawQ === 'rude' || rawQ === 'nonsense') ? 'bad'
          : idx === 0 ? 'best' : idx === 1 ? 'good' : 'bad';
        return {
          french: String(c.french || c).trim(),
          quality,
          tip: String(c.tip || c.socialTip || '').trim().slice(0, 90),
          isFarewell: Boolean(c.isFarewell),
        };
      }),
      tileChallenge: data.tileChallenge || null,
      freePromptHint: String(data.freePromptHint || 'Réponds vite fait en français :').trim(),
      questProgress: data.questProgress || null,
      isClosing: Boolean(data.isClosing),
      isRescue,
    };
  }

  getRescueTurn(npcInfo) {
    const pool = RESCUE_BEATS[npcInfo.id] || RESCUE_BEATS.gaspard;
    const last = pool[pool.length - 1];
    // If this is a brisk 1-exchange chat (or targetExchanges reached), conclude naturally right away!
    if (this.playerExchanges > 0 && this.playerExchanges >= this.targetExchanges) {
      return this.normalizeTurn({ ...last, isClosing: true }, true);
    }
    // If this conversation is already underway (e.g. turn 1 came from Gemini), skip beat 0's opening greeting!
    const startIdx = this.sessionHistory.length > 0 && pool.length > 1 ? 1 : 0;
    for (let i = startIdx; i < pool.length; i++) {
      const candidate = pool[i];
      if (!this.usedNpcLines.has(normalizeForMatch(candidate.npcLine))) {
        return this.normalizeTurn(candidate, true);
      }
    }
    // If all beats already played in this chat, wrap up smoothly with a closing beat!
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
    this.lastChoiceNote = '';
    // Mix brisk 1-turn interactions (40%) with 2-turn (38%) and 3-turn (22%) chats
    const paceRoll = Math.random();
    this.targetExchanges = paceRoll < 0.40 ? 1 : paceRoll < 0.78 ? 2 : 3;
    this.playerExchanges = 0;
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

    const relEl = document.getElementById('dlg-rel-badge');
    if (relEl) {
      relEl.classList.remove('micro-pill-heart-up', 'micro-pill-heart-down');
      relEl.classList.add(delta > 0 ? 'micro-pill-heart-up' : 'micro-pill-heart-down');
      setTimeout(() => relEl.classList.remove('micro-pill-heart-up', 'micro-pill-heart-down'), 1100);
    }

    const name = this.currentNpc?.id === npcId ? this.currentNpc.name : npcId;
    if (after.level > before.level) {
      this.audio.playSfx('chime');
      const bonus = after.discount > 0 && this.currentNpc?.shopType ? ` (-${Math.round(after.discount * 100)}% en boutique !)` : '';
      this.showToast(`💖 ${name} t'apprécie plus : ${after.label} !${bonus}`);
    } else if (after.level < before.level) {
      this.audio.playSfx('miss');
      this.showToast(`💔 ${name} s'est un peu refroidi(e)… (${after.label})`);
    }
    this.onRelationshipChanged?.(npcId, nextScore, delta);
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
      "RÈGLE ANTI-RÉPÉTITION ABSOLUE : Réagis DIRECTEMENT à ce que le joueur vient de dire (playerJustSaid) et apporte une NOUVELLE information, réaction ou question. NE RÉPÈTE JAMAIS une phrase de alreadySaidByNpc et ne recommence JAMAIS par un bonjour/salut si la discussion est déjà commencée.",
      "RÉACTION SUBTILE AU JOUEUR : Si playerChoiceQuality est 'best', réagis avec aisance et complicité naturelle. Si 'good', réponds cordialement mais sans grand élan. Si 'bad', réagis de façon réaliste au sous-entendu maladroit (un peu piqué, surpris par la froideur, ou amusé/agacé par la condescendance, ex: « Un petit passe-temps ? Tu dis ça comme ça… » ou « Eh bien, que de manières tout à coup ! ») avant de continuer. Dans feedbackOnPlayerFrench, explique en 1 courte phrase la nuance sociale (pourquoi cette formulation passe bien, reste neutre, ou peut être mal prise en contexte).",
      "RÈGLE DU MONDE (LES PNJ RESTENT SUR PLACE) : Tu restes toujours à ton poste et tu ne peux PAS accompagner le joueur. Ne propose JAMAIS d'aller quelque part ensemble (« on y va ensemble », « viens avec moi », « allons-y »). Si quelque chose est à faire, vérifier ou chercher ailleurs, envoie le joueur seul et dis-lui de revenir te raconter.",
      "FIN DE CONVERSATION NATURELLE (TRÈS IMPORTANT) : Ne change JAMAIS brusquement de sujet pour faire durer la discussion ! Mets isClosing:true et choices:[] dans ces cas : (a) le joueur vient d'accepter d'aller faire, vérifier ou chercher quelque chose sans poser de nouvelle question — réagis à son ton et donne une courte phrase d'envoi/encouragement naturelle (ex: « Super, tu me diras ce que tu trouves ! ») ; (b) shouldWrapUpNow est true (et le joueur n'a pas posé de question précise qui appelle encore une réponse) ; (c) le sujet est naturellement clos ou une réponse 'bad' a refroidi l'ambiance (conclus poliment mais brièvement). Si targetExchanges vaut 1, fais de cette interaction un moment bref et utile qui enseigne une petite info ou expression puis se conclut proprement.",
      "RÈGLE DES 3 CHOIX (NUANCE SOCIALE SUBTILE, seulement si isClosing est false) : Fournis exactement 3 réponses RÉALISTES, toutes POLIES ou raisonnables EN APPARENCE et de LONGUEUR SIMILAIRE (8 à 16 mots). INTERDICTION de rendre 'best' mielleux/surjoué (pas de 'Merci beaucoup, c'est tellement gentil !') et INTERDICTION de rendre 'bad' grossier/agressif : 1) quality:'best' (naturel, sincère, au bon registre et attentif au ressenti de l'autre), 2) quality:'good' (poli mais générique, distrait ou un peu trop prudent), 3) quality:'bad' (poli en surface mais maladroit dans CE contexte : condescendance involontaire, politesse trop distante avec 'vous', minimisation d'un souci, compliment ambigu, doute poli ou ton décalé). Ajoute un court 'tip' (4-8 mots) par choix.",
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
      exchangeCount: this.playerExchanges,
      targetExchanges: this.targetExchanges,
      shouldWrapUpNow: Boolean(playerMessage) && this.playerExchanges >= this.targetExchanges,
      playerJustSaid: playerMessage || "(Le joueur vient d'approcher pour démarrer la discussion.)",
      playerChoiceQuality: playerChoiceQuality || "opening",
      instructionNote: retryAntiRepeat
        ? "ATTENTION : Ta réponse précédente répétait une vieille réplique. Écris une suite TOTALEMENT NOUVELLE qui répond directement à playerJustSaid !"
        : "Fais avancer la conversation avec une nouvelle réplique inédite.",
      schema: {
        npcLine: "2 nouvelles phrases naturelles qui répondent directement à playerJustSaid (jamais déjà dites).",
        feedbackOnPlayerFrench: "Courte remarque sur la nuance sociale dans ce contexte (ou reformulation douce si faute), sinon ''",
        choices: [
          { french: "Réponse simple, sincère et adaptée au contexte (sans en faire trop)", quality: "best", tip: "Naturel et attentif" },
          { french: "Réponse polie mais un peu générique ou en surface", quality: "good", tip: "Poli, un peu neutre" },
          { french: "Réponse polie en surface mais maladroite dans ce contexte", quality: "bad", tip: "Poli en surface, mais maladroit ici" }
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
      window.__recordError__?.(`Dialogue Gemini (${npcSnapshot.name}) : ${err.message}`, err.stack ? String(err.stack).split('\n').slice(0, 2).join(' | ') : '', 'dialogue-api');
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
    if (!this.currentNpc) return;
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
    } else if (this.lastChoiceNote) {
      feedbackEl.textContent = turn.isRescue
        ? `💡 ${this.lastChoiceNote} · ⚡ Mode hors-ligne`
        : `💡 ${this.lastChoiceNote}`;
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
    if (chosenMode === 'mcq') modeBadge.textContent = '💬 Choisis la réponse la plus juste dans ce contexte :';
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
        this.isBusy = true;
        const convId = this.conversationId;
        const q = ch.quality || 'best';
        const tipSuffix = ch.tip ? ` — ${ch.tip}` : '';
        list.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        btn.classList.add(`choice-${q}`);

        let xp = 18;
        if (q === 'best') {
          this.audio.playSfx('chime');
          this.lastChoiceNote = ch.tip ? `Bien vu (+12 ♥) : ${ch.tip}` : 'Bien vu (+12 ♥)';
          this.showToast(`💖 Bien vu ! (+12 ♥)${tipSuffix}`, 4200);
          xp = 18;
        } else if (q === 'good') {
          this.audio.playSfx('blip');
          this.lastChoiceNote = ch.tip ? `Correct (+4 ♥) : ${ch.tip}` : 'Correct (+4 ♥)';
          this.showToast(`💛 Correct (+4 ♥)${tipSuffix}`, 4200);
          xp = 12;
        } else {
          this.audio.playSfx('miss');
          this.lastChoiceNote = ch.tip ? `Mal reçu (-8 ♥) : ${ch.tip}` : 'Mal reçu (-8 ♥)';
          this.showToast(`💔 Mal reçu (-8 ♥)${tipSuffix}`, 4500);
          xp = 4;
        }

        const farewell = (q === 'best' || q === 'good') && isFarewellChoice(ch);
        setTimeout(() => {
          if (convId !== this.conversationId || !this.currentNpc) return;
          this.isBusy = false;
          this.submitPlayerReply(ch.french, xp, { endsConversation: farewell, choiceQuality: q });
        }, 520);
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
      this.lastChoiceNote = '';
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
      this.lastChoiceNote = '';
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
        const npc = this.currentNpc;
        if (!npc) return;
        rBtn.disabled = true;
        const npcName = npc.name;
        const res = this.onTurnInRelic?.(relic, npc.id);
        this.addRelationship(npc.id, 35);
        this.audio.playSfx('fanfare');
        this.onMarkersDirty?.();
        const msg = relic.turnInMsg || `Merci pour ${relic.name} !`;
        this.close();
        this.showToast(`🏆 ${npcName} : « ${msg.slice(0, 85)}${msg.length > 85 ? '…' : ''} »`, 4500);
        if (res?.summary) setTimeout(() => this.showToast(res.summary, 3500), 2600);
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
        const st = this.currentNpc?.shopType;
        if (!st) return;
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
    this.playerExchanges += 1;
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

    // Relationship impact based on social tone (best = +12, good = +4, bad = -8)
    if (choiceQuality === 'best') this.addRelationship(this.currentNpc.id, 12);
    else if (choiceQuality === 'good' || choiceQuality === 'partial') this.addRelationship(this.currentNpc.id, 4);
    else if (choiceQuality === 'bad' || choiceQuality === 'nonsense') this.addRelationship(this.currentNpc.id, -8);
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
    if (endsConversation || (choiceQuality !== 'bad' && isFarewellChoice({ french: playerText }))) {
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
      hint.textContent = "Plus récent en haut · Appuie sur n'importe quel mot pour le définir et le pratiquer.";
      body.appendChild(hint);

      for (const item of [...log.slice(-60)].reverse()) {
        const card = document.createElement('div');
        card.className = item.isPlayer ? 'log-entry log-player' : 'log-entry log-npc';
        const head = document.createElement('div');
        head.className = 'log-entry-head';
        head.innerHTML = `<strong>${escapeHtml(item.speaker)}</strong><span class="log-ts">${escapeHtml(item.ts || '')}</span>`;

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
      body.scrollTop = 0;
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
        row.innerHTML = `<div><strong>${escapeHtml(w.lemma)}</strong>${w.isIdiom ? ' <span class="idiom-pill">Expression</span>' : ''}<div class="item-desc">${escapeHtml(w.translation || '—')} · ${badge}</div></div>`;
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
