/**
 * Deterministically normalizes English and Bangla client and party names
 * for same-firm conflict matching. It does not transliterate between scripts.
 *
 * Rules:
 * 1. Unicode NFC normalization.
 * 2. Lowercase.
 * 3. Replace '&' with ' and ' so "Rahman & Co" matches "Rahman and Co".
 * 4. Remove invisible joiners, which change how Bangla looks but not the name.
 * 5. Remove punctuation/symbols. Keep letters, digits, whitespace and combining
 *    marks: Bangla vowel signs and hasanta are marks, not punctuation.
 * 6. Collapse repeated whitespace into a single space and trim.
 */
export function normalizeEnglishName(input: string): string {
  return input
    .normalize('NFC')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[\u200B-\u200D\u2060\uFEFF]/gu, '')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
