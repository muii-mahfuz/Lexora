export const MAX_FILE_SIZE = 25 * 1024 * 1024;
export const ALLOWED_TYPES = 'PDF, DOCX, XLSX, PPTX, TXT, JPG or PNG';

export type FileKind = 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'txt' | 'jpg' | 'png';

const OFFICE = 'application/vnd.openxmlformats-officedocument';
const mimes: Record<FileKind, string> = {
  pdf: 'application/pdf',
  docx: `${OFFICE}.wordprocessingml.document`,
  xlsx: `${OFFICE}.spreadsheetml.sheet`,
  pptx: `${OFFICE}.presentationml.presentation`,
  txt: 'text/plain',
  jpg: 'image/jpeg',
  png: 'image/png',
};
const officeFolders: Partial<Record<FileKind, string>> = { docx: 'word/', xlsx: 'xl/', pptx: 'ppt/' };

export const mimeOf = (kind: FileKind): string => mimes[kind];

export function kindOfMime(mime: string): FileKind | null {
  return (Object.keys(mimes) as FileKind[]).find((kind) => mimes[kind] === mime) ?? null;
}

/** What the ending of a name promises. The content is checked once the file is stored. */
export function kindOfName(fileName: string): FileKind | null {
  const ending = /\.([a-z]+)$/iu.exec(fileName.trim())?.[1]?.toLowerCase();
  if (ending === 'jpeg') return 'jpg';
  return ending !== undefined && Object.hasOwn(mimes, ending) ? ending as FileKind : null;
}

export interface StoredFile {
  size: number;
  read(start: number, end: number): Promise<Buffer>;
}

/** Whether the bytes really are the kind of file the name promised. Reads only the parts it needs. */
export async function isKind(kind: FileKind, file: StoredFile): Promise<boolean> {
  const head = await file.read(0, Math.min(file.size, 64 * 1024));
  switch (kind) {
    // Some programs put a few bytes before the PDF marker, and readers accept that.
    case 'pdf': return head.subarray(0, 1024).includes('%PDF-');
    case 'jpg': return head.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    case 'png': return head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case 'txt': return isText(head);
    default: {
      if (!head.subarray(0, 4).equals(Buffer.from('PK\x03\x04', 'latin1'))) return false;
      const names = await zipNames(file);
      // Macros can run code, and a file with them has its own ending: .docm, .xlsm or .pptm.
      return names.includes('[Content_Types].xml') && names.some((name) => name.startsWith(officeFolders[kind]!)) && !names.some((name) => name.endsWith('vbaProject.bin'));
    }
  }
}

/** Plain text has no zero bytes, except in the UTF-16 that Windows can save, which starts with a mark. */
function isText(head: Buffer): boolean {
  const utf16 = head.length >= 2 && ((head[0] === 0xff && head[1] === 0xfe) || (head[0] === 0xfe && head[1] === 0xff));
  return utf16 || (!head.includes(0) && !head.subarray(0, 5).equals(Buffer.from('%PDF-')));
}

const END_OF_ZIP = 0x06054b50;
const ZIP_ENTRY = 0x02014b50;
const MAX_DIRECTORY = 2 * 1024 * 1024;

/** The file names in a ZIP, from the directory at its end. Empty when it is not a sound ZIP. */
async function zipNames({ size, read }: StoredFile): Promise<string[]> {
  // The end record is 22 bytes plus a comment of up to 65,535.
  const tail = await read(Math.max(0, size - 65_557), size);
  let end = tail.length - 22;
  while (end >= 0 && tail.readUInt32LE(end) !== END_OF_ZIP) end -= 1;
  if (end < 0) return [];
  const length = tail.readUInt32LE(end + 12);
  const start = tail.readUInt32LE(end + 16);
  if (length === 0 || length > MAX_DIRECTORY || start + length > size) return [];
  const directory = await read(start, start + length);
  const names: string[] = [];
  let at = 0;
  while (at + 46 <= directory.length && directory.readUInt32LE(at) === ZIP_ENTRY) {
    const nameLength = directory.readUInt16LE(at + 28);
    names.push(directory.toString('utf8', at + 46, at + 46 + nameLength));
    at += 46 + nameLength + directory.readUInt16LE(at + 30) + directory.readUInt16LE(at + 32);
  }
  return names;
}
