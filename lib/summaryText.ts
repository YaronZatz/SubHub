// Quiets the sales words in AI summaries at display time, without AI and
// without changing the data. A word is removed only where the sentence still
// reads well after it goes: as an adjective before a noun ("a charming 3-room
// apartment" → "a 3-room apartment"). Sentences built on a sales verb
// ("Discover…", "Experience luxury living…") are left as they are, because
// removing the verb breaks them; those need a rewrite at the source.
// English only: translations come from the same summary and are left alone.

const ADJECTIVES = [
  'charming', 'exceptional', 'stunning', 'breathtaking', 'gorgeous', 'amazing', 'exquisite',
  'spectacular', 'delightful', 'lovely', 'luxurious', 'sought-after', 'dreamy', 'idyllic', 'fabulous',
];
const ADVERBS = ['beautifully', 'stunningly', 'exquisitely', 'tastefully'];

const ADJ = ADJECTIVES.join('|');
const ADV = ADVERBS.join('|');

// An optional article, then the sales word (with an adverb or a joiner such as
// "and" or a comma), followed by the word that will take its place.
const SALES = new RegExp(
  `\\b(?:(a|an)\\s+)?(?:(?:${ADV})\\s+)?(?:${ADJ})(?:\\s+and\\s+|,\\s*|\\s+)(?=([\\w\\d][\\w\\d-]*))`,
  'gi',
);
const ADVERB_ONLY = new RegExp(`\\b(?:${ADV})\\s+(?=[a-z])`, 'gi');

function article(next: string, like: string): string {
  const an = /^[aeiou]|^8|^1[18]\b/i.test(next);
  const word = an ? 'an' : 'a';
  return like[0] === like[0].toUpperCase() ? word[0].toUpperCase() + word.slice(1) : word;
}

function cleanSentence(sentence: string): string {
  const out = sentence
    .replace(SALES, (_m, art: string | undefined, next: string) => (art ? `${article(next, art)} ` : ''))
    .replace(ADVERB_ONLY, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (out === sentence.trim()) return sentence;
  // "Charming 2-room apartment…" → "A 2-room apartment…", not a sentence starting with a number.
  if (/^\d/.test(out)) return `${article(out, 'A')} ${out}`;
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/** The summary with sales adjectives removed where that keeps the sentence whole. */
export function quietSummary(text: string, lang: string): string {
  if (!text || lang !== 'en') return text;
  const cleaned = text
    .split(/(?<=[.?])\s+/)
    .map(sentence => {
      const next = cleanSentence(sentence);
      // Keep the original if cleaning left too little or started with a lowercase fragment.
      return next.split(/\s+/).length >= 4 ? next : sentence;
    })
    .join(' ');
  return cleaned;
}
