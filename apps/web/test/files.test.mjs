import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fileProblem, nameWithoutEnding, readTags } from '../lib/files.ts';
import { formatSize } from '../lib/format.ts';

test('a wrong type, an empty file and a large file are refused before upload', () => {
  const MB = 1024 * 1024;
  for (const name of ['deed.pdf', 'SCAN.JPEG', 'দলিল.docx']) assert.equal(fileProblem(name, 25 * MB), null);
  assert.match(fileProblem('run.exe', 10), /type/u);
  assert.match(fileProblem('no-ending', 10), /type/u);
  assert.match(fileProblem('deed.pdf', 0), /empty/u);
  assert.match(fileProblem('deed.pdf', 25 * MB + 1), /25 MB/u);
});

test('names, tags and sizes read well', () => {
  assert.equal(nameWithoutEnding('Sale deed v1.2.pdf'), 'Sale deed v1.2');
  assert.equal(nameWithoutEnding('.pdf'), '.pdf');
  assert.deepEqual(readTags(' land, Savar,, Land '), ['land', 'Savar']);
  assert.deepEqual([12, 839_680, 2_516_582, 26_214_400].map(formatSize), ['12 bytes', '820 KB', '2.4 MB', '25 MB']);
});
