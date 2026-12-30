import assert from 'node:assert/strict';
import { test } from 'node:test';

import { findMention, mentionedIds, splitMentions } from '../lib/mentions.ts';

const people = [{ id: '1', name: 'Sadia' }, { id: '2', name: 'Sadia Rahman' }, { id: '3', name: 'আয়েশা সিদ্দিকা' }, { id: '4', name: 'Sadia Rahman' }];

test('a note is cut into text and names, and the longer name wins', () => {
  assert.deepEqual(splitMentions('Ask @Sadia Rahman, then @Sadia.', people).map((part) => [part.text, part.person?.name]), [
    ['Ask ', undefined], ['@Sadia Rahman', 'Sadia Rahman'], [', then ', undefined], ['@Sadia', 'Sadia'], ['.', undefined],
  ]);
  assert.deepEqual(splitMentions('mail a@Sadia or @Sadiaz', people).map((part) => part.text), ['mail a@Sadia or @Sadiaz']);
  assert.equal(splitMentions('', people).length, 0);
});

test('everyone named is told once, also two people with one name', () => {
  assert.deepEqual(mentionedIds('@Sadia Rahman @Sadia Rahman and @আয়েশা সিদ্দিকা', people), ['2', '3', '4']);
  assert.deepEqual(mentionedIds('Sadia Rahman', people), []);
});

test('names are offered while one is typed after an @', () => {
  const at = (text) => findMention(text, text.length, people)?.options.map((person) => person.id);
  assert.deepEqual(at('@'), ['1', '2', '3', '4']);
  assert.deepEqual(at('Ask @rah'), ['2', '4']);
  assert.deepEqual(at('Ask @সিদ্দিকা'), ['3']);
  for (const text of ['Ask', 'mail a@rah', '@Sadia Rahman ', '@Sadia Rahman please', '@nobody', '@\n', 'at a rate @ ']) assert.equal(at(text), undefined, text);
  assert.equal(findMention('Ask @rah', 8, people)?.start, 4);
});
