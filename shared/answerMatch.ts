// Shared fuzzy Indonesian answer matcher for Solo (client) & Multiplayer (server/worker).
// Accepts punctuation/hyphen differences, reduplication variants (layangan <-> layang-layang),
// common Indonesian spelling/synonym equivalents, word-order swaps, and minor typos.

const DIGIT_WORDS: Record<string, string> = {
  '0': 'nol',
  '1': 'satu',
  '2': 'dua',
  '3': 'tiga',
  '4': 'empat',
  '5': 'lima',
  '6': 'enam',
  '7': 'tujuh',
  '8': 'delapan',
  '9': 'sembilan',
  '10': 'sepuluh',
};

const SPELLING_REPLACEMENTS: readonly [RegExp, string][] = [
  [/\bsendal\b/g, 'sandal'],
  [/\bkrupuk\b/g, 'kerupuk'],
  [/\bmi\b/g, 'mie'],
  [/\btelor\b/g, 'telur'],
  [/\bsambel\b/g, 'sambal'],
  [/\boranye\b/g, 'oren'],
  [/\borange\b/g, 'oren'],
  [/\bontel\b/g, 'onthel'],
  [/\braflesia\b/g, 'rafflesia'],
  [/\bcendrawasih\b/g, 'cenderawasih'],
  [/\bphinisi\b/g, 'pinisi'],
  [/\bmikrophone\b/g, 'mikrofon'],
  [/\bmic\b/g, 'mikrofon'],
];

// Bidirectional synonym / common-variant groups (normalized lowercase).
const INDONESIAN_ALIAS_GROUPS: readonly (readonly string[])[] = [
  ['layang layang', 'layangan'],
  ['martabak manis', 'terang bulan', 'martabak terang bulan', 'martabak'],
  ['es cendol', 'es dawet', 'cendol', 'dawet'],
  ['ojol', 'ojek online', 'driver ojol', 'gojek', 'grab'],
  ['car free day', 'cfd'],
  ['kucing oren', 'oyen'],
  ['kerupuk kaleng', 'kerupuk warung', 'kerupuk putih'],
  ['sandal jepit', 'swallow'],
  ['kartu remi', 'remi'],
  ['warnet', 'warung internet'],
  ['angkot', 'angkutan kota', 'mikrolet'],
  ['pos ronda', 'pos kamling', 'poskamling', 'gardu ronda'],
  ['perpustakaan', 'perpus'],
  ['kantin kampus', 'kantin'],
  ['wayang kulit', 'wayang'],
  ['nasi tumpeng', 'tumpeng'],
  ['kelapa muda', 'es kelapa muda', 'degan', 'es degan'],
  ['kaki lima', 'pkl', 'pedagang kaki lima'],
  ['rumah makan', 'warung makan', 'restoran'],
  ['buah mata', 'buah hati'],
  ['mie goreng telur', 'mie goreng'],
  ['bola kelereng', 'kelereng', 'gundu'],
  ['gitar akustik', 'gitar'],
  ['payung hujan', 'payung'],
  ['sepeda onthel', 'sepeda'],
  ['botol tumbler', 'tumbler', 'botol minum'],
  ['mikrofon karaoke', 'mikrofon'],
  ['gerobak bakso', 'bakso'],
  ['gelas es teh', 'es teh'],
  ['piring sate', 'sate', 'sate ayam'],
  ['burung cenderawasih', 'cenderawasih'],
  ['bunga rafflesia', 'rafflesia', 'bunga bangkai'],
  ['candi borobudur', 'borobudur'],
  ['lampu lentera', 'lentera'],
  ['gunung berapi', 'gunung api', 'gunung meletus'],
  ['perahu pinisi', 'kapal pinisi', 'pinisi'],
  ['pohon kelapa', 'kelapa'],
];

export function normalizeAnswerText(raw: string): string {
  let s = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/([a-z]{3,})2\b/g, '$1 $1') // Indonesian reduplication shorthand: layang2 -> layang layang
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!s) return '';

  // Map standalone digits (e.g. "kaki 5" -> "kaki lima")
  s = s
    .split(' ')
    .map((tok) => DIGIT_WORDS[tok] ?? tok)
    .join(' ');

  for (const [re, rep] of SPELLING_REPLACEMENTS) {
    s = s.replace(re, rep);
  }
  return s.replace(/\s+/g, ' ').trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (al === 0) return bl;
  if (bl === 0) return al;

  let prev = new Array<number>(bl + 1);
  let curr = new Array<number>(bl + 1);
  for (let j = 0; j <= bl; j++) prev[j] = j;

  for (let i = 1; i <= al; i++) {
    curr[0] = i;
    const ac = a.charCodeAt(i - 1);
    for (let j = 1; j <= bl; j++) {
      const cost = ac === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[bl];
}

function expandVariants(normalized: string): string[] {
  const out = new Set<string>([normalized]);
  const tokens = normalized.split(' ').filter(Boolean);

  // Automatic Indonesian reduplication <-> -an equivalence:
  // "layang layang" <-> "layangan", "kupu kupu" <-> "kupuan", etc.
  if (tokens.length === 2 && tokens[0] === tokens[1] && tokens[0].length >= 3) {
    out.add(`${tokens[0]}an`);
  }
  if (tokens.length === 1 && tokens[0].endsWith('an') && tokens[0].length >= 6) {
    const stem = tokens[0].slice(0, -2);
    if (stem.length >= 4) out.add(`${stem} ${stem}`);
  }

  for (const group of INDONESIAN_ALIAS_GROUPS) {
    if (group.includes(normalized)) {
      for (const alias of group) out.add(alias);
    }
  }

  return Array.from(out);
}

function isFuzzySingleMatch(guessNorm: string, targetNorm: string): boolean {
  if (guessNorm === targetNorm) return true;

  const gCompact = guessNorm.replace(/\s+/g, '');
  const tCompact = targetNorm.replace(/\s+/g, '');
  if (!gCompact || !tCompact) return false;
  if (gCompact === tCompact) return true;

  // Typo tolerance scaled by target length (never fuzzy-match very short 1-3 char words)
  const maxDist =
    tCompact.length <= 3
      ? 0
      : tCompact.length <= 6
        ? 1
        : tCompact.length <= 11
          ? 2
          : Math.min(3, Math.floor(tCompact.length * 0.22));

  if (maxDist > 0 && Math.abs(gCompact.length - tCompact.length) <= maxDist) {
    if (levenshtein(gCompact, tCompact) <= maxDist) return true;
  }

  // Word-order swap tolerance for multi-word answers (e.g. "teh es" <-> "es teh")
  const gTokens = guessNorm.split(' ').filter(Boolean);
  const tTokens = targetNorm.split(' ').filter(Boolean);
  if (gTokens.length >= 2 && gTokens.length === tTokens.length) {
    const gs = [...gTokens].sort();
    const ts = [...tTokens].sort();
    const allClose = ts.every((tTok, i) => {
      const gTok = gs[i];
      if (gTok === tTok) return true;
      const tokMax = tTok.length <= 3 ? 0 : 1;
      return tokMax > 0 && levenshtein(gTok, tTok) <= tokMax;
    });
    if (allClose) return true;
  }

  return false;
}

export function isAnswerMatch(
  guessRaw: string,
  answerRaw: string,
  extraAliases: readonly string[] = []
): boolean {
  const guessNorm = normalizeAnswerText(guessRaw);
  const answerNorm = normalizeAnswerText(answerRaw);
  if (!guessNorm || !answerNorm) return false;

  const targetVariants = new Set<string>(expandVariants(answerNorm));
  for (const a of extraAliases) {
    const norm = normalizeAnswerText(a);
    if (norm) {
      for (const v of expandVariants(norm)) targetVariants.add(v);
    }
  }

  const guessVariants = expandVariants(guessNorm);
  for (const gv of guessVariants) {
    for (const tv of targetVariants) {
      if (isFuzzySingleMatch(gv, tv)) return true;
    }
  }
  return false;
}
