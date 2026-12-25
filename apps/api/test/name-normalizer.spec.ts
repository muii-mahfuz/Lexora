import { normalizeEnglishName } from '../src/clients-intake/name-normalizer';

describe('normalizeEnglishName', () => {
  it('lowercases, collapses whitespace, and trims', () => {
    expect(normalizeEnglishName('  Rahman   Associates  ')).toBe(
      'rahman associates',
    );
  });

  it('matches ampersand and "and" variants consistently', () => {
    expect(normalizeEnglishName('Rahman & Co.')).toBe(
      normalizeEnglishName('rahman and co'),
    );
    expect(normalizeEnglishName('A&B Holdings, Ltd.')).toBe('a and b holdings ltd');
  });

  it('strips punctuation without merging separate words', () => {
    expect(normalizeEnglishName('Bengal-Textiles (BD), Ltd.')).toBe(
      'bengal textiles bd ltd',
    );
  });

  it('normalizes Unicode NFC consistently', () => {
    const composed = 'Café Legal'.normalize('NFC');
    const decomposed = 'Cafe\u0301 Legal';
    expect(normalizeEnglishName(composed)).toBe(
      normalizeEnglishName(decomposed),
    );
  });

  it('returns an empty string for whitespace or punctuation only', () => {
    expect(normalizeEnglishName('   --- ...   ')).toBe('');
  });
});
