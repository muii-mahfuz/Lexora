export const FILE_RULE = 'PDF, DOCX, XLSX, PPTX, TXT, JPG or PNG. Up to 25 MB each.';
export const FILE_ACCEPT = '.pdf,.docx,.xlsx,.pptx,.txt,.jpg,.jpeg,.png';
const MAX_SIZE = 25 * 1024 * 1024;

/** Tells the person at once what the server would refuse anyway. */
export function fileProblem(name: string, size: number): string | null {
  const ending = /\.[a-z]+$/iu.exec(name)?.[0].toLowerCase();
  if (!ending || !FILE_ACCEPT.split(',').includes(ending)) return 'This type cannot be uploaded. Use PDF, DOCX, XLSX, PPTX, TXT, JPG or PNG.';
  if (size === 0) return 'This file is empty.';
  return size > MAX_SIZE ? 'This file is larger than 25 MB.' : null;
}

/** "Sale deed.pdf" is suggested as "Sale deed". */
export function nameWithoutEnding(name: string): string {
  return name.replace(/\.[a-z]+$/iu, '').trim().slice(0, 200) || name;
}

/** "land, Savar,, land" becomes land and Savar. */
export function readTags(text: string): string[] {
  const tags = text.split(',').map((tag) => tag.trim()).filter(Boolean);
  return tags.filter((tag, index) => tags.findIndex((other) => other.toLowerCase() === tag.toLowerCase()) === index);
}

/** Sends a file straight to storage. `fetch` cannot tell how far an upload is, so this uses the older request. */
export function putFile(url: string, headers: Record<string, string>, file: File, onProgress: (share: number) => void, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const failed = () => reject(new Error('The file did not reach storage. Check your connection and try again.'));
    request.open('PUT', url);
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(event.loaded / event.total); };
    request.onload = () => { if (request.status >= 200 && request.status < 300) resolve(); else failed(); };
    request.onerror = failed;
    request.onabort = () => reject(new DOMException('Stopped', 'AbortError'));
    signal.addEventListener('abort', () => request.abort(), { once: true });
    request.send(file);
  });
}

/** Starts a download without leaving the page or asking about unsaved text. The server sends the file as an attachment. */
export function saveFile(url: string): void {
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.src = url;
  document.body.append(frame);
  setTimeout(() => frame.remove(), 60_000);
}
