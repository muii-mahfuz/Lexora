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

  it('keeps Bangla vowel signs so different names stay different', () => {
    const names = ['করিম', 'করাম', 'করুম', 'করম'].map(normalizeEnglishName);
    expect(new Set(names).size).toBe(4);
    expect(names[0]).toBe('করিম'.normalize('NFC'));
  });

  it('matches the same Bangla name across encodings, joiners and punctuation', () => {
    // Composed and decomposed forms of the vowel sign o.
    expect(normalizeEnglishName('\u09B0\u09CB')).toBe(normalizeEnglishName('\u09B0\u09C7\u09BE'));
    // Composed and decomposed forms of the letter yya.
    expect(normalizeEnglishName('\u09DF')).toBe(normalizeEnglishName('\u09AF\u09BC'));
    expect(normalizeEnglishName('রহমান\u200C এন্ড\u200D কোং।')).toBe(normalizeEnglishName('রহমান  এন্ড কোং'));
  });
});
