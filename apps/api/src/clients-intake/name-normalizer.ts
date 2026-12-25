/**
 * Deterministically normalizes English client and party names for
 * same-firm conflict matching.
 *
 * Rules:
 * 1. Unicode NFC normalization.
 * 2. Lowercase.
 * 3. Replace '&' with ' and ' so "Rahman & Co" matches "Rahman and Co".
 * 4. Remove punctuation/symbols (keep letters, digits, and whitespace).
 * 5. Collapse repeated whitespace into a single space and trim.
 */
export function normalizeEnglishName(input: string): string {
  return input
    .normalize('NFC')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
