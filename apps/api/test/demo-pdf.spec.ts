import { demoPdf } from '../scripts/demo-pdf';

it('writes a PDF whose table points at each object', () => {
  const file = demoPdf('Deed (draft)', ['One \\ two']).toString('latin1');
  expect(file).toContain('(Deed \\(draft\\)) Tj');
  const table = Number(/startxref\n(\d+)/u.exec(file)![1]);
  expect(file.slice(table, table + 4)).toBe('xref');
  const starts = [...file.matchAll(/^(\d{10}) 00000 n /gmu)].map((match) => Number(match[1]));
  starts.forEach((start, index) => expect(file.slice(start).startsWith(`${index + 1} 0 obj`)).toBe(true));
});
