/** A small, real PDF with one page of plain English text, so that a demo download opens in any reader. */
export function demoPdf(title: string, lines: string[]): Buffer {
  const text = (value: string) => value.replace(/[\\()]/gu, '\\$&');
  const content = [
    'BT', '/F1 18 Tf', '72 760 Td', `(${text(title)}) Tj`, '/F1 11 Tf', '0 -14 Td',
    ...lines.flatMap((line) => ['0 -18 Td', `(${text(line)}) Tj`]),
    '0 -36 Td', '(Invented for the Lexora demo. Not a real document.) Tj', 'ET',
  ].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let file = '%PDF-1.4\n';
  const starts = objects.map((object, index) => {
    const start = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return start;
  });
  const table = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${starts.map((start) => `${String(start).padStart(10, '0')} 00000 n \n`).join('')}`;
  return Buffer.from(`${file}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`, 'latin1');
}
