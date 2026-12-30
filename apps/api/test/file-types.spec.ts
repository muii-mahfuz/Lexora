import { isKind, kindOfMime, kindOfName, mimeOf, type FileKind } from '../src/documents/file-types';
import { samples, zip } from './support/files';

const kinds = Object.keys(samples) as FileKind[];
const check = (kind: FileKind, bytes: Buffer) => isKind(kind, { size: bytes.length, read: (start, end) => Promise.resolve(bytes.subarray(start, end)) });

describe('file types', () => {
  it('knows a type by the ending of its name', () => {
    expect(kindOfName('Sale deed.PDF')).toBe('pdf');
    expect(kindOfName('scan.jpeg')).toBe('jpg');
    expect(kindOfName('দলিল.docx')).toBe('docx');
    for (const name of ['run.exe', 'old.doc', 'macro.docm', 'pdf', 'page.html', 'a.constructor', 'photo.jpg.svg']) expect(kindOfName(name)).toBeNull();
    for (const kind of kinds) expect(kindOfMime(mimeOf(kind))).toBe(kind);
  });

  it.each(kinds)('accepts a real %s and refuses every other type under that name', async (kind) => {
    for (const other of kinds) expect({ other, accepted: await check(kind, samples[other]) }).toEqual({ other, accepted: other === kind });
  });

  it('refuses a program, a broken ZIP and an Office file with macros', async () => {
    const program = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(64)]);
    for (const kind of kinds) expect(await check(kind, program)).toBe(false);
    expect(await check('docx', samples.docx.subarray(0, 40))).toBe(false);
    expect(await check('docx', zip(['readme.txt']))).toBe(false);
    expect(await check('docx', zip(['word/document.xml']))).toBe(false);
    expect(await check('docx', zip(['[Content_Types].xml']))).toBe(false);
    expect(await check('docx', zip(['[Content_Types].xml', 'word/document.xml', 'word/vbaProject.bin']))).toBe(false);
  });

  it('accepts text saved by Windows as UTF-16', async () => {
    expect(await check('txt', Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('notes', 'utf16le')]))).toBe(true);
  });
});
