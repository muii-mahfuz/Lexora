import { attachmentHeader, StorageService } from '../src/storage/storage.service';

const settings = {
  S3_ENDPOINT: 'http://storage.test:8333', S3_REGION: 'us-east-1', S3_BUCKET: 'files',
  S3_ACCESS_KEY_ID: 'key', S3_SECRET_ACCESS_KEY: 'very-secret',
};
const original = { ...process.env };

describe('StorageService links', () => {
  beforeEach(() => { Object.assign(process.env, settings); });
  afterEach(() => { process.env = { ...original }; });

  it('signs the type and size into an upload link that lasts five minutes', async () => {
    const now = new Date('2026-12-30T10:00:00Z');
    const upload = await new StorageService().signUpload('firm/file', 'application/pdf', 1234, now);
    const url = new URL(upload.url);
    expect(url.origin + url.pathname).toBe('http://storage.test:8333/files/firm/file');
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe('content-length;content-type;host');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
    expect(upload.headers).toEqual({ 'Content-Type': 'application/pdf' });
    expect(upload.expiresAt.toISOString()).toBe('2026-12-30T10:05:00.000Z');
    expect(upload.url).not.toContain('very-secret');
  });

  it('gives download links one minute and always downloads the file', async () => {
    const url = new URL(await new StorageService().signDownload('firm/file', 'notice.pdf'));
    expect(url.searchParams.get('X-Amz-Expires')).toBe('60');
    expect(url.searchParams.get('response-content-disposition')).toMatch(/^attachment;/u);
  });

  it('keeps firm files apart and gives every file its own random key', () => {
    const storage = new StorageService();
    expect(storage.newKey('firm-a')).toMatch(/^firm-a\/[0-9a-f-]{36}$/u);
    expect(storage.newKey('firm-a')).not.toBe(storage.newKey('firm-a'));
  });

  it('names the missing settings, never their values', async () => {
    delete process.env.S3_BUCKET;
    await expect(new StorageService().signDownload('a', 'b')).rejects.toThrow('Add S3_BUCKET to .env');
  });
});

describe('attachmentHeader', () => {
  it('keeps Bangla names and cannot be broken out of', () => {
    expect(attachmentHeader('নোটিশ.pdf')).toContain(`filename*=UTF-8''${encodeURIComponent('নোটিশ.pdf')}`);
    expect(attachmentHeader('a"; b\r\nX: y.pdf')).toBe('attachment; filename="a_; bX: y.pdf"; filename*=UTF-8\'\'a%22%3B%20bX%3A%20y.pdf');
  });
});

const describeWithStorage = original.S3_ENDPOINT ? describe : describe.skip;

describeWithStorage('StorageService against real storage', () => {
  const storage = new StorageService();
  const put = (upload: { url: string; headers: Record<string, string> }, body: string, headers = upload.headers) =>
    fetch(upload.url, { method: 'PUT', headers, body });

  it('refuses another type, another size, an expired link and an unsigned request', async () => {
    const key = storage.newKey('test');
    expect((await put(await storage.signUpload(key, 'text/plain', 5), 'hello', { 'Content-Type': 'text/html' })).status).toBe(403);
    expect((await put(await storage.signUpload(key, 'text/plain', 5), 'hello world')).status).toBe(403);
    const hourAgo = new Date(Date.now() - 3_600_000);
    expect((await put(await storage.signUpload(key, 'text/plain', 5, hourAgo), 'hello')).status).toBe(403);
    expect(await storage.sizeOf(key)).toBeNull();

    expect((await put(await storage.signUpload(key, 'text/plain', 5), 'hello')).status).toBe(200);
    expect(await storage.sizeOf(key)).toBe(5);
    expect((await fetch(await storage.signDownload(key, 'a.txt', hourAgo))).status).toBe(403);
    const link = await storage.signDownload(key, 'নোটিশ.txt');
    expect((await fetch(link.split('?')[0]!)).status).toBe(403);
    const answer = await fetch(link);
    expect(await answer.text()).toBe('hello');
    expect(answer.headers.get('content-disposition')).toMatch(/^attachment;/u);
  });
});
