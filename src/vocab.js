// Phase 2: Idiom-Aware French Tokenizer, Tap-Any-Word Lookup (Zero Placeholders) & Organic Spaced Repetition
import { defineWordWithGemini, getApiKey } from './api.js';

const DICT_CACHE_KEY = 'auberge_griffon_dict_cache_v1';

// Built-in idioms (longest-match-first, including common conjugated surface forms)
const CORE_IDIOMS = [
  { patterns: ["jeter un œil", "jette un œil", "jeté un œil", "jetterai un œil", "jeter un oeil", "jette un oeil"], lemma: "jeter un œil", translation: "to take a quick look", partOfSpeech: "idiom", isIdiom: true, note: "Lit. 'to throw an eye'" },
  { patterns: ["rester sur ses gardes", "reste sur tes gardes", "restez sur vos gardes", "reste sur ses gardes"], lemma: "rester sur ses gardes", translation: "to stay on one's guard", partOfSpeech: "idiom", isIdiom: true, note: "Stay alert for danger" },
  { patterns: ["avoir hâte", "j'ai hâte", "ai hâte", "as hâte", "a hâte", "avons hâte"], lemma: "avoir hâte (de)", translation: "to look forward to / can't wait", partOfSpeech: "idiom", isIdiom: true, note: "Expresses eager anticipation" },
  { patterns: ["avoir besoin", "ai besoin", "as besoin", "a besoin", "avons besoin", "avez besoin"], lemma: "avoir besoin de", translation: "to need", partOfSpeech: "idiom", isIdiom: true, note: "Lit. 'to have need of'" },
  { patterns: ["faire attention", "fais attention", "faites attention", "fait attention"], lemma: "faire attention", translation: "to be careful / pay attention", partOfSpeech: "idiom", isIdiom: true, note: "Warning or focus" },
  { patterns: ["prendre soin", "prends soin", "prenez soin", "prend soin"], lemma: "prendre soin de", translation: "to take care of", partOfSpeech: "idiom", isIdiom: true, note: "Looking after someone/something" },
  { patterns: ["se rendre compte", "rends compte", "rend compte", "rendu compte"], lemma: "se rendre compte", translation: "to realize", partOfSpeech: "idiom", isIdiom: true, note: "Mental realization" },
  { patterns: ["tout à coup", "tout d'un coup"], lemma: "tout à coup", translation: "suddenly / all of a sudden", partOfSpeech: "idiom", isIdiom: true, note: "Abrupt event" },
  { patterns: ["tout de suite"], lemma: "tout de suite", translation: "right away / immediately", partOfSpeech: "idiom", isIdiom: true, note: "Without delay" },
  { patterns: ["tout le monde"], lemma: "tout le monde", translation: "everyone / everybody", partOfSpeech: "idiom", isIdiom: true, note: "Takes singular verb" },
  { patterns: ["bien sûr"], lemma: "bien sûr", translation: "of course / surely", partOfSpeech: "idiom", isIdiom: true, note: "Strong agreement" },
  { patterns: ["pas du tout"], lemma: "pas du tout", translation: "not at all", partOfSpeech: "idiom", isIdiom: true, note: "Emphatic negation" },
  { patterns: ["en train de", "en train d'"], lemma: "être en train de", translation: "to be in the middle of", partOfSpeech: "idiom", isIdiom: true, note: "Ongoing action right now" },
  { patterns: ["il y a", "y a-t-il", "il y avait", "il y aura"], lemma: "il y a", translation: "there is / there are", partOfSpeech: "idiom", isIdiom: true, note: "Impersonal existence" },
  { patterns: ["d'accord"], lemma: "d'accord", translation: "okay / agreed", partOfSpeech: "idiom", isIdiom: true, note: "Agreement" },
  { patterns: ["par hasard"], lemma: "par hasard", translation: "by chance / by any chance", partOfSpeech: "idiom", isIdiom: true, note: "Coincidence or polite question" },
  { patterns: ["quand même"], lemma: "quand même", translation: "anyway / still / all the same", partOfSpeech: "idiom", isIdiom: true, note: "Very common spoken connector" },
  { patterns: ["peu à peu"], lemma: "peu à peu", translation: "little by little / gradually", partOfSpeech: "idiom", isIdiom: true, note: "Gradual change" },
  { patterns: ["de temps en temps"], lemma: "de temps en temps", translation: "from time to time", partOfSpeech: "idiom", isIdiom: true, note: "Occasionally" },
  { patterns: ["grâce à"], lemma: "grâce à", translation: "thanks to", partOfSpeech: "idiom", isIdiom: true, note: "Positive cause" },
  { patterns: ["à cause de"], lemma: "à cause de", translation: "because of", partOfSpeech: "idiom", isIdiom: true, note: "Often negative cause" },
  { patterns: ["à peine"], lemma: "à peine", translation: "barely / hardly", partOfSpeech: "idiom", isIdiom: true, note: "Just barely" },
  { patterns: ["au secours"], lemma: "au secours", translation: "help!", partOfSpeech: "idiom", isIdiom: true, note: "Cry for help" },
  { patterns: ["en fait"], lemma: "en fait", translation: "actually / in fact", partOfSpeech: "idiom", isIdiom: true, note: "Clarifying a point" },
  { patterns: ["du coup"], lemma: "du coup", translation: "so / as a result", partOfSpeech: "idiom", isIdiom: true, note: "Natural everyday French" },
  { patterns: ["plus vite que prévu"], lemma: "plus vite que prévu", translation: "faster than expected", partOfSpeech: "idiom", isIdiom: true, note: "Faster than planned" },
  { patterns: ["ne me regarde pas comme ça"], lemma: "regarder quelqu'un comme ça", translation: "don't look at me like that", partOfSpeech: "idiom", isIdiom: true, note: "Playful protest" },
  { patterns: ["faire gaffe", "fais gaffe", "faites gaffe"], lemma: "faire gaffe", translation: "to watch out / be careful (casual)", partOfSpeech: "idiom", isIdiom: true, note: "Very common everyday French" },
  { patterns: ["un coup de main", "coup de main"], lemma: "donner un coup de main", translation: "to give a hand / help out", partOfSpeech: "idiom", isIdiom: true, note: "Casual way to say 'help'" },
  { patterns: ["avoir la flemme", "j'ai la flemme", "la flemme"], lemma: "avoir la flemme", translation: "to feel too lazy / not feel like it", partOfSpeech: "idiom", isIdiom: true, note: "Super common spoken phrase" },
  { patterns: ["pas grave", "c'est pas grave"], lemma: "c'est pas grave", translation: "it's no big deal / don't worry", partOfSpeech: "idiom", isIdiom: true, note: "Everyday reassurance" },
  { patterns: ["t'inquiète", "t'inquiète pas", "ne t'inquiète pas"], lemma: "t'inquiète (pas)", translation: "don't worry", partOfSpeech: "idiom", isIdiom: true, note: "Everyday spoken French" },
  { patterns: ["avoir envie de", "j'ai envie de", "avoir envie d'"], lemma: "avoir envie de", translation: "to feel like / want to", partOfSpeech: "idiom", isIdiom: true, note: "Very common everyday phrase" },
  { patterns: ["avoir du mal à", "du mal à", "du mal"], lemma: "avoir du mal à", translation: "to have trouble doing", partOfSpeech: "idiom", isIdiom: true, note: "Describes difficulty" },
  { patterns: ["en plus"], lemma: "en plus", translation: "plus / on top of that", partOfSpeech: "idiom", isIdiom: true, note: "Everyday connector" },
  { patterns: ["c'est parti"], lemma: "c'est parti", translation: "let's go / here we go", partOfSpeech: "idiom", isIdiom: true, note: "Used when starting something" },
  { patterns: ["trop bien"], lemma: "trop bien", translation: "so good / awesome", partOfSpeech: "idiom", isIdiom: true, note: "Casual enthusiasm" },
  { patterns: ["bon plan", "un bon plan"], lemma: "un bon plan", translation: "a good tip / good deal", partOfSpeech: "idiom", isIdiom: true, note: "Everyday French" },
  { patterns: ["ça marche"], lemma: "ça marche", translation: "sounds good / works for me", partOfSpeech: "idiom", isIdiom: true, note: "Casual agreement" },
  { patterns: ["à fond"], lemma: "à fond", translation: "all out / totally", partOfSpeech: "idiom", isIdiom: true, note: "Everyday intensifier" },
  { patterns: ["carrément"], lemma: "carrément", translation: "totally / definitely", partOfSpeech: "adv", isIdiom: true, note: "Very common spoken French" },
  { patterns: ["franchement"], lemma: "franchement", translation: "honestly / frankly", partOfSpeech: "adv", isIdiom: true, note: "Spoken opinion starter" },
  { patterns: ["près du feu"], lemma: "près du feu", translation: "near the fire", partOfSpeech: "expr", isIdiom: false, note: "Warm spot indoors" },
  { patterns: ["passer voir", "passe me voir", "passez me voir"], lemma: "passer voir", translation: "to drop by and see", partOfSpeech: "idiom", isIdiom: true, note: "Casual visit" },
  { patterns: ["au-dessus de", "au-dessus"], lemma: "au-dessus (de)", translation: "above / over", partOfSpeech: "prep", isIdiom: false, note: "Spatial position" },
];

// Fast core French dictionary so everyday words & RPG basics resolve in 0ms
const CORE_WORDS = {
  "le": ["le", "the (masc.)", "art"], "la": ["la", "the (fem.)", "art"], "les": ["les", "the (pl.)", "art"],
  "l'": ["le / la", "the (elided)", "art"], "un": ["un", "a / one (masc.)", "art"], "une": ["une", "a / one (fem.)", "art"],
  "des": ["des", "some / of the", "art"], "du": ["du", "of the / some", "art"], "au": ["au", "to the / at the", "prep"], "aux": ["aux", "to the (pl.)", "prep"],
  "je": ["je", "I", "pron"], "j'": ["je", "I (elided)", "pron"], "tu": ["tu", "you (informal)", "pron"], "il": ["il", "he / it", "pron"],
  "elle": ["elle", "she / it", "pron"], "on": ["on", "we / one / people", "pron"], "nous": ["nous", "we / us", "pron"],
  "vous": ["vous", "you (formal/pl.)", "pron"], "ils": ["ils", "they (masc.)", "pron"], "elles": ["elles", "they (fem.)", "pron"],
  "me": ["me", "me / myself", "pron"], "m'": ["me", "me (elided)", "pron"], "te": ["te", "you / yourself", "pron"], "t'": ["te", "you (elided)", "pron"],
  "se": ["se", "oneself / itself", "pron"], "s'": ["se", "oneself (elided)", "pron"], "moi": ["moi", "me", "pron"], "toi": ["toi", "you", "pron"],
  "lui": ["lui", "him / to him / to her", "pron"], "leur": ["leur", "their / to them", "pron"], "qui": ["qui", "who / which", "pron"],
  "que": ["que", "that / whom / what", "pron"], "qu'": ["que", "that / what (elided)", "pron"], "quoi": ["quoi", "what", "pron"],
  "ce": ["ce", "this / that", "det"], "cet": ["cet", "this / that (masc.)", "det"], "cette": ["cette", "this / that (fem.)", "det"],
  "ces": ["ces", "these / those", "det"], "celui": ["celui", "the one (masc.)", "pron"], "celle": ["celle", "the one (fem.)", "pron"],
  "mon": ["mon", "my (masc.)", "det"], "ma": ["ma", "my (fem.)", "det"], "mes": ["mes", "my (pl.)", "det"],
  "ton": ["ton", "your (masc.)", "det"], "ta": ["ta", "your (fem.)", "det"], "tes": ["tes", "your (pl.)", "det"],
  "son": ["son", "his / her (masc.)", "det"], "sa": ["sa", "his / her (fem.)", "det"], "ses": ["ses", "his / her (pl.)", "det"],
  "notre": ["notre", "our", "det"], "votre": ["votre", "your", "det"],
  "de": ["de", "of / from", "prep"], "d'": ["de", "of / from (elided)", "prep"], "à": ["à", "to / at / in", "prep"],
  "dans": ["dans", "in / inside", "prep"], "sur": ["sur", "on / upon", "prep"], "sous": ["sous", "under", "prep"],
  "pour": ["pour", "for / in order to", "prep"], "avec": ["avec", "with", "prep"], "sans": ["sans", "without", "prep"],
  "chez": ["chez", "at the home/shop of", "prep"], "vers": ["vers", "toward / around", "prep"], "près": ["près", "near / close", "adv"],
  "par": ["par", "by / through", "prep"], "entre": ["entre", "between", "prep"], "depuis": ["depuis", "since / for", "prep"],
  "avant": ["avant", "before", "prep"], "après": ["après", "after", "prep"], "pendant": ["pendant", "during", "prep"],
  "et": ["et", "and", "conj"], "ou": ["ou", "or", "conj"], "où": ["où", "where", "adv"], "mais": ["mais", "but", "conj"],
  "si": ["si", "if / so", "conj"], "car": ["car", "for / because", "conj"], "donc": ["donc", "so / therefore", "conj"],
  "quand": ["quand", "when", "conj"], "comme": ["comme", "like / as", "conj"], "dès": ["dès", "as soon as / from", "prep"],
  "ne": ["ne ... pas", "not (negation particle)", "adv"], "n'": ["ne ... pas", "not (elided)", "adv"], "pas": ["pas", "not / step", "adv"],
  "plus": ["plus", "more / no longer", "adv"], "jamais": ["jamais", "never / ever", "adv"], "toujours": ["toujours", "always / still", "adv"],
  "déjà": ["déjà", "already", "adv"], "encore": ["encore", "still / again / more", "adv"], "aussi": ["aussi", "also / too", "adv"],
  "très": ["très", "very", "adv"], "bien": ["bien", "well / good", "adv"], "mal": ["mal", "badly / poorly", "adv"],
  "vite": ["vite", "quickly / fast", "adv"], "ici": ["ici", "here", "adv"], "là": ["là", "there", "adv"],
  "dehors": ["dehors", "outside", "adv"], "dedans": ["dedans", "inside", "adv"], "aujourd'hui": ["aujourd'hui", "today", "adv"],
  "demain": ["demain", "tomorrow", "adv"], "hier": ["hier", "yesterday", "adv"], "maintenant": ["maintenant", "now", "adv"],
  "bientôt": ["bientôt", "soon", "adv"], "peut-être": ["peut-être", "maybe / perhaps", "adv"], "vraiment": ["vraiment", "really / truly", "adv"],
  "drôlement": ["drôlement", "strangely / awfully", "adv"], "oui": ["oui", "yes", "adv"], "non": ["non", "no", "adv"],
  "bonjour": ["bonjour", "hello / good day", "expr"], "bonsoir": ["bonsoir", "good evening", "expr"],
  "salut": ["salut", "hi / hey", "expr"], "merci": ["merci", "thank you", "expr"], "bienvenue": ["bienvenue", "welcome", "expr"],
  "suis": ["être", "am (être)", "verb"], "es": ["être", "are (être)", "verb"], "est": ["être", "is (être)", "verb"],
  "sommes": ["être", "are (être)", "verb"], "êtes": ["être", "are (être)", "verb"], "sont": ["être", "are (être)", "verb"],
  "étais": ["être", "was (imparfait)", "verb"], "était": ["être", "was (imparfait)", "verb"], "sera": ["être", "will be (futur)", "verb"],
  "ai": ["avoir", "have (avoir)", "verb"], "as": ["avoir", "have (avoir)", "verb"], "a": ["avoir", "has (avoir)", "verb"],
  "avons": ["avoir", "have (avoir)", "verb"], "avez": ["avoir", "have (avoir)", "verb"], "ont": ["avoir", "have (avoir)", "verb"],
  "vais": ["aller", "am going (aller)", "verb"], "vas": ["aller", "are going (aller)", "verb"], "va": ["aller", "goes / is going", "verb"],
  "fais": ["faire", "do / make", "verb"], "fait": ["faire", "does / makes / made", "verb"], "faire": ["faire", "to do / to make", "verb"],
  "dit": ["dire", "says / said", "verb"], "dis": ["dire", "say", "verb"], "parle": ["parler", "speak / speaks", "verb"], "parler": ["parler", "to speak", "verb"],
  "peux": ["pouvoir", "can / am able", "verb"], "peut": ["pouvoir", "can / is able", "verb"], "veux": ["vouloir", "want", "verb"], "veut": ["vouloir", "wants", "verb"],
  "sais": ["savoir", "know", "verb"], "sait": ["savoir", "knows", "verb"], "voir": ["voir", "to see", "verb"], "vois": ["voir", "see", "verb"],
  "viens": ["venir", "come", "verb"], "vient": ["venir", "comes", "verb"], "prends": ["prendre", "take", "verb"], "prendre": ["prendre", "to take", "verb"],
  "auberge": ["une auberge", "inn / tavern", "noun"], "griffon": ["un griffon", "griffin", "noun"],
  "serment": ["un serment", "oath / vow", "noun"], "silencieux": ["silencieux", "silent / quiet", "adj"],
  "brume": ["la brume", "mist / fog", "noun"], "forêt": ["la forêt", "forest", "noun"], "émeraude": ["émeraude", "emerald", "noun"],
  "village": ["le village", "village", "noun"], "place": ["la place", "town square / place", "noun"],
  "fontaine": ["la fontaine", "fountain", "noun"], "forge": ["la forge", "forge / smithy", "noun"],
  "enclume": ["une enclume", "anvil", "noun"], "lame": ["une lame", "blade / sword", "noun"],
  "potion": ["une potion", "potion", "noun"], "herbes": ["une herbe", "herbs / grass", "noun"],
  "décoctions": ["une décoction", "herbal brew / decoction", "noun"], "sac": ["un sac", "bag / satchel", "noun"],
  "voyage": ["un voyage", "journey / trip", "noun"], "voyageur": ["un voyageur", "traveler", "noun"],
  "ami": ["un ami", "friend", "noun"], "luth": ["un luth", "lute (string instrument)", "noun"],
  "légende": ["une légende", "legend", "noun"], "chambre": ["une chambre", "room / bedroom", "noun"],
  "feu": ["le feu", "fire / hearth", "noun"], "chat": ["un chat", "cat", "noun"],
  "blason": ["un blason", "crest / coat of arms", "noun"], "pierres": ["une pierre", "stones", "noun"],
  "anciennes": ["ancien", "ancient / old", "adj"], "gravé": ["graver", "carved / engraved", "verb"],
  "monstres": ["un monstre", "monsters", "noun"], "début": ["le début", "beginning / start", "noun"],
  "sous-bois": ["le sous-bois", "forest undergrowth", "noun"], "seigneur": ["un seigneur", "lord", "noun"],
  "est": ["être / l'est", "is / the east", "verb/noun"], "ouest": ["l'ouest", "west", "noun"],
  "nord": ["le nord", "north", "noun"], "sud": ["le sud", "south", "noun"],
  "fatigué": ["fatigué", "tired / weary", "adj"], "reposer": ["se reposer", "to rest", "verb"],
  "installe-toi": ["s'installer", "make yourself comfortable", "verb"],
  "accorde": ["accorder", "tune (an instrument)", "verb"], "chanter": ["chanter", "to sing", "verb"],
  "épaissit": ["s'épaissir", "thickens / grows dense", "verb"], "brille": ["briller", "shines / sparkles", "verb"],
  "refroidit": ["refroidir", "cools down", "verb"], "approcheront": ["approcher", "will approach (futur)", "verb"],
  "forger": ["forger", "to forge / smith", "verb"], "prépare": ["préparer", "prepare / brew", "verb"],
  "pense": ["penser", "think / remember", "verb"], "garder": ["garder", "to keep", "verb"],
  "remarqué": ["remarquer", "noticed (passé composé)", "verb"], "portent": ["porter", "bear / carry / wear", "verb"],
  "avance": ["avancer", "advances / moves forward", "verb"], "français": ["le français", "French", "noun"],
  "miaou": ["miaou", "meow", "expr"], "vrai": ["vrai", "true / real", "adj"], "vraie": ["vrai", "true / real (fem.)", "adj"],
  "quête": ["une quête", "quest", "noun"], "quêtes": ["une quête", "quests", "noun"],
  "aventuriers": ["un aventurier", "adventurers", "noun"], "explorez": ["explorer", "explore (imperative)", "verb"],
  "parlez": ["parler", "speak / talk", "verb"], "avis": ["un avis", "notice / announcement", "noun"],
};

function norm(s) {
  return (s || '')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function loadDictCache() {
  try {
    return JSON.parse(localStorage.getItem(DICT_CACHE_KEY) || '{}');
  } catch (_) {
    return {};
  }
}

function saveDictCache(cache) {
  try {
    localStorage.setItem(DICT_CACHE_KEY, JSON.stringify(cache));
  } catch (_) {}
}

let dictCache = loadDictCache();

/**
 * Splits French text into tokens, recognizing multi-word idioms longest-match-first,
 * keeping elisions clean (l'auberge -> l' + auberge), and attaching glossary entries.
 */
export function tokenizeFrenchText(text, turnGlossary = []) {
  const safeText = String(text || '');
  if (!safeText) return [];

  // Build lookup map for single words & multi-word expressions from turn glossary
  const phraseDefs = [];
  const wordDefs = new Map();

  for (const g of turnGlossary || []) {
    if (!g || !g.surface) continue;
    const key = norm(g.surface);
    const entry = {
      surface: g.surface,
      lemma: norm(g.lemma || g.surface),
      translation: g.translation || '',
      partOfSpeech: g.partOfSpeech || '',
      isIdiom: Boolean(g.isIdiom),
      note: g.note || '',
    };
    if (key.includes(' ')) {
      phraseDefs.push({ pattern: key, entry });
    } else {
      wordDefs.set(key, entry);
    }
  }

  for (const idiom of CORE_IDIOMS) {
    for (const pat of idiom.patterns) {
      phraseDefs.push({
        pattern: norm(pat),
        entry: {
          surface: pat,
          lemma: idiom.lemma,
          translation: idiom.translation,
          partOfSpeech: idiom.partOfSpeech,
          isIdiom: idiom.isIdiom,
          note: idiom.note,
        },
      });
    }
  }

  // Longest-match-first ordering
  phraseDefs.sort((a, b) => b.pattern.length - a.pattern.length);

  const normalizedFull = safeText.toLowerCase().replace(/[’‘]/g, "'");
  const tokens = [];
  let idx = 0;

  while (idx < safeText.length) {
    // 1. Try multi-word idiom match at current index (on word boundary)
    let matchedIdiom = null;
    const prevChar = idx > 0 ? normalizedFull[idx - 1] : ' ';
    const atBoundary = !/[a-zàâäçéèêëîïôöùûüÿœæ]/i.test(prevChar);

    if (atBoundary) {
      for (const p of phraseDefs) {
        const len = p.pattern.length;
        if (normalizedFull.slice(idx, idx + len) === p.pattern) {
          const nextChar = normalizedFull[idx + len] || ' ';
          if (!/[a-zàâäçéèêëîïôöùûüÿœæ]/i.test(nextChar)) {
            matchedIdiom = { raw: safeText.slice(idx, idx + len), entry: p.entry };
            break;
          }
        }
      }
    }

    if (matchedIdiom) {
      tokens.push({
        type: matchedIdiom.entry.isIdiom ? 'idiom' : 'word',
        raw: matchedIdiom.raw,
        lookupKey: norm(matchedIdiom.entry.lemma || matchedIdiom.raw),
        entry: { ...matchedIdiom.entry, surface: matchedIdiom.raw },
      });
      idx += matchedIdiom.raw.length;
      continue;
    }

    // 2. Match French word (handle elision prefix like l', d', s', j', qu', n', m', t', c')
    const slice = safeText.slice(idx);
    const elisionMatch = slice.match(/^((?:qu|[ldnsjmtc])[’'])(?=[A-Za-zÀ-ÿœæ])/i);
    if (elisionMatch && !/^aujourd[’']hui/i.test(slice)) {
      const rawPrefix = elisionMatch[1];
      const key = norm(rawPrefix);
      const cw = CORE_WORDS[key];
      tokens.push({
        type: 'word',
        raw: rawPrefix,
        lookupKey: key,
        entry: cw
          ? { surface: rawPrefix, lemma: cw[0], translation: cw[1], partOfSpeech: cw[2], isIdiom: false, note: '' }
          : null,
      });
      idx += rawPrefix.length;
      continue;
    }

    const wordMatch = slice.match(/^(?:aujourd[’']hui|[A-Za-zÀ-ÿœæ]+(?:-[A-Za-zÀ-ÿœæ]+)*)/i);
    if (wordMatch) {
      const rawWord = wordMatch[0];
      const key = norm(rawWord);
      let entry = wordDefs.get(key) || dictCache[key] || null;
      if (!entry && CORE_WORDS[key]) {
        const [lemma, translation, partOfSpeech] = CORE_WORDS[key];
        entry = { surface: rawWord, lemma, translation, partOfSpeech, isIdiom: false, note: '' };
      }
      tokens.push({
        type: 'word',
        raw: rawWord,
        lookupKey: norm(entry?.lemma || key),
        entry,
      });
      idx += rawWord.length;
      continue;
    }

    // 3. Non-word punctuation/whitespace
    const sepMatch = slice.match(/^[^A-Za-zÀ-ÿœæ]+/);
    const rawSep = sepMatch ? sepMatch[0] : slice[0];
    tokens.push({ type: 'text', raw: rawSep });
    idx += rawSep.length;
  }

  return tokens;
}

/**
 * Resolves an exact definition for a tapped token (local glossary/dict -> cache -> Gemini API).
 * Zero generic placeholders!
 */
export async function resolveTokenDefinition(token, sentenceContext = '') {
  if (token.entry && token.entry.translation) {
    return token.entry;
  }
  const key = norm(token.raw);
  if (dictCache[key]?.translation) {
    return dictCache[key];
  }
  if (CORE_WORDS[key]) {
    const [lemma, translation, partOfSpeech] = CORE_WORDS[key];
    return { surface: token.raw, lemma, translation, partOfSpeech, isIdiom: false, note: '' };
  }

  if (!getApiKey()) {
    throw new Error("Mets ta clé API dans ⚙️ Réglages pour voir la définition de ce mot.");
  }

  const defined = await defineWordWithGemini({ word: token.raw, sentence: sentenceContext });
  if (!defined.translation) {
    throw new Error(`Définition introuvable pour « ${token.raw} ».`);
  }
  dictCache[key] = defined;
  saveDictCache(dictCache);
  return defined;
}

/**
 * Renders clickable French tokens into a DOM container.
 */
export function renderTappableFrench(container, text, turnGlossary = [], flaggedMap = {}, onTokenTap = null) {
  container.innerHTML = '';
  const tokens = tokenizeFrenchText(text, turnGlossary);

  for (const tok of tokens) {
    if (tok.type === 'text') {
      container.appendChild(document.createTextNode(tok.raw));
      continue;
    }
    const span = document.createElement('span');
    span.textContent = tok.raw;
    span.className = 'vocab-token';
    if (tok.type === 'idiom') span.classList.add('vocab-idiom');

    const flagged = flaggedMap[tok.lookupKey] || flaggedMap[norm(tok.raw)];
    if (flagged && flagged.mastery < 3) {
      span.classList.add('vocab-flagged');
    }

    span.addEventListener('click', (e) => {
      e.stopPropagation();
      onTokenTap?.(tok, text);
    });
    container.appendChild(span);
  }
}

// ============================================================
// Organic Spaced Repetition Tracker (Zero Forced Flashcards)
// ============================================================

export function flagWord(saveState, entry) {
  const lemma = norm(entry.lemma || entry.surface);
  if (!lemma || lemma.length <= 1) return null;
  const map = saveState.linguistics.flaggedVocab;
  const existing = map[lemma];
  const now = Date.now();

  if (existing) {
    existing.lookups = (existing.lookups || 0) + 1;
    existing.mastery = Math.max(0, (existing.mastery || 0) - 1);
    existing.lastSeen = now;
    if (entry.translation) existing.translation = entry.translation;
    return existing;
  }

  const record = {
    lemma,
    surface: entry.surface || lemma,
    translation: entry.translation || '',
    partOfSpeech: entry.partOfSpeech || '',
    isIdiom: Boolean(entry.isIdiom),
    note: entry.note || '',
    mastery: 0,
    lookups: 1,
    lastSeen: now,
  };
  map[lemma] = record;
  return record;
}

export function getActiveFlaggedWords(saveState, limit = 4) {
  const entries = Object.values(saveState.linguistics.flaggedVocab || {}).filter(
    (w) => (w.mastery || 0) < 3
  );
  entries.sort((a, b) => (a.mastery - b.mastery) || ((a.lastSeen || 0) - (b.lastSeen || 0)));
  return entries.slice(0, limit);
}

/**
 * Credits organic mastery (+1) when a flagged word appears in an NPC line or player reply
 * and the player handled the turn cleanly without looking it up.
 */
export function recordCleanEncounters(saveState, texts = [], lookedUpThisTurn = new Set()) {
  const combined = norm(texts.join(' '));
  if (!combined) return [];
  const masteredNow = [];

  for (const rec of Object.values(saveState.linguistics.flaggedVocab || {})) {
    if (rec.mastery >= 3) continue;
    const key = norm(rec.lemma);
    const surf = norm(rec.surface);
    if (lookedUpThisTurn.has(key) || lookedUpThisTurn.has(surf)) continue;

    // Match word or bare stem (without leading le/la/un/une/se)
    const bare = key.replace(/^(?:le |la |l'|un |une |se |s')/i, '').trim();
    const candidates = [surf, bare].filter((c) => c.length >= 3);
    const appeared = candidates.some((c) => combined.includes(c));
    if (appeared) {
      rec.mastery = Math.min(3, (rec.mastery || 0) + 1);
      rec.lastSeen = Date.now();
      if (rec.mastery >= 3) {
        masteredNow.push(rec);
      }
    }
  }
  return masteredNow;
}


// Curated conversational French vocab pool (7-8yo native / fantasy everyday)
// Modern everyday spoken French vocabulary & idioms pool
export const BATTLE_VOCAB_POOL = [
  { fr: "jeter un œil", en: "to take a quick look", pos: "idiom" },
  { fr: "faire attention", en: "to be careful / pay attention", pos: "idiom" },
  { fr: "le brouillard", en: "the fog", pos: "noun" },
  { fr: "du coup", en: "so / as a result", pos: "idiom" },
  { fr: "en fait", en: "actually / in fact", pos: "idiom" },
  { fr: "avoir hâte", en: "to look forward to", pos: "idiom" },
  { fr: "tout à coup", en: "all of a sudden", pos: "idiom" },
  { fr: "pas grave", en: "no big deal", pos: "idiom" },
  { fr: "t'inquiète pas", en: "don't worry", pos: "idiom" },
  { fr: "la promesse", en: "the promise", pos: "noun" },
  { fr: "un truc", en: "a thing / stuff", pos: "noun" },
  { fr: "faire gaffe", en: "to watch out (casual)", pos: "idiom" },
  { fr: "prendre soin de", en: "to take care of", pos: "idiom" },
  { fr: "se rendre compte", en: "to realize", pos: "idiom" },
  { fr: "plus vite que prévu", en: "faster than expected", pos: "idiom" },
  { fr: "sympa", en: "nice / friendly", pos: "adj" },
  { fr: "bizarre", en: "weird / strange", pos: "adj" },
  { fr: "esquiver", en: "to dodge", pos: "verb" },
  { fr: "un chemin", en: "a path / way", pos: "noun" },
  { fr: "s'approcher", en: "to come closer", pos: "verb" },
  { fr: "grâce à", en: "thanks to", pos: "idiom" },
  { fr: "à peine", en: "barely / hardly", pos: "idiom" },
  { fr: "un coup de main", en: "a helping hand", pos: "idiom" },
  { fr: "briller", en: "to shine / sparkle", pos: "verb" },
  { fr: "franchement", en: "honestly / frankly", pos: "adv" },
  { fr: "avoir la flemme", en: "to feel too lazy to do it", pos: "idiom" },
  { fr: "ranger", en: "to tidy up / put away", pos: "verb" },
  { fr: "se reposer", en: "to rest / relax", pos: "verb" },
  { fr: "un indice", en: "a clue", pos: "noun" },
  { fr: "prévenir", en: "to warn / let know", pos: "verb" },
  { fr: "d'accord", en: "okay / agreed", pos: "idiom" },
  { fr: "de temps en temps", en: "from time to time", pos: "idiom" },
  { fr: "s'inquiéter", en: "to worry", pos: "verb" },
  { fr: "tout de suite", en: "right away / immediately", pos: "idiom" },
  { fr: "le quai", en: "the dock / platform", pos: "noun" },
  { fr: "trop bien", en: "so good / awesome", pos: "idiom" },
  { fr: "avoir du mal à", en: "to have trouble doing", pos: "idiom" },
  { fr: "carrément", en: "totally / definitely", pos: "adv" },
  { fr: "en plus", en: "plus / besides", pos: "idiom" },
  { fr: "tenir parole", en: "to keep one's word", pos: "idiom" },
  { fr: "avoir envie de", en: "to feel like / want to", pos: "idiom" },
  { fr: "mettre fin à", en: "to put an end to", pos: "idiom" },
  { fr: "par hasard", en: "by chance / by any chance", pos: "idiom" },
  { fr: "quand même", en: "still / anyway", pos: "idiom" },
  { fr: "c'est parti", en: "let's go / here we go", pos: "idiom" },
  { fr: "un bon plan", en: "a good idea / tip", pos: "idiom" },
];

export function getBattleVocabQuestion(saveState, excludeSet = new Set(), lastWord = '', flaggedChance = 0.65) {
  const excluded = new Set([...excludeSet].map((w) => norm(w)));
  const lastNorm = norm(lastWord);

  const allFlagged = getActiveFlaggedWords(saveState, 20).filter(
    (w) => w.translation && w.translation.length > 1
  );
  const freshFlagged = allFlagged.filter((w) => !excluded.has(norm(w.lemma)));
  const freshPool = BATTLE_VOCAB_POOL.filter((item) => !excluded.has(norm(item.fr)));

  let target = null;
  let fromFlagged = false;

  // Prefer an unasked flagged word (~65% when available), NEVER repeating words already used this battle!
  if (freshFlagged.length && (Math.random() < flaggedChance || !freshPool.length)) {
    const pick = freshFlagged[Math.floor(Math.random() * freshFlagged.length)];
    target = { fr: pick.lemma, en: pick.translation, pos: pick.partOfSpeech || 'mot' };
    fromFlagged = true;
  } else if (freshPool.length) {
    target = freshPool[Math.floor(Math.random() * freshPool.length)];
  } else {
    // Only if player exhausted all 32+ words in one marathon fight: never repeat the previous turn's word
    const fallbackPool = BATTLE_VOCAB_POOL.filter((item) => norm(item.fr) !== lastNorm);
    target = fallbackPool[Math.floor(Math.random() * fallbackPool.length)] || BATTLE_VOCAB_POOL[0];
  }

  const distractors = [];
  const shuffled = [...BATTLE_VOCAB_POOL].sort(() => Math.random() - 0.5);
  for (const item of shuffled) {
    if (
      norm(item.en) !== norm(target.en) &&
      norm(item.fr) !== norm(target.fr) &&
      !distractors.includes(item.en)
    ) {
      distractors.push(item.en);
    }
    if (distractors.length >= 3) break;
  }

  const options = [target.en, ...distractors].sort(() => Math.random() - 0.5);
  return {
    fr: target.fr,
    correct: target.en,
    options,
    fromFlagged,
  };
}
