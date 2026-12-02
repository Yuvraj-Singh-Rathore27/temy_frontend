import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canMentionAll, filterMembers, findMentions, insertMention, mentionQuery, mentionsAll } from './mentions.js';
import { parseInline } from './richText.js';

const members = [
  { id: 1, name: 'Harsh Sharma' },
  { id: 2, name: 'Hanu Sehrawat' },
  { id: 3, name: 'Ashish Kellton' },
  { id: 4, name: 'Harsh' },
];

test('the "@…" before the caret opens the list; emails and spaces close it', () => {
  assert.deepEqual(mentionQuery('@', 1), { start: 0, query: '' });
  assert.deepEqual(mentionQuery('Hi @ha', 6), { start: 3, query: 'ha' });
  assert.equal(mentionQuery('mail a@b.com', 8), null);
  assert.equal(mentionQuery('@Harsh Sharma ', 14), null);
  assert.equal(mentionQuery('no at here', 10), null);
  // Caret in the middle: only the text before it counts.
  assert.deepEqual(mentionQuery('x @as y', 5), { start: 2, query: 'as' });
});

test('filtering: word starts first, then anywhere in the name', () => {
  assert.deepEqual(filterMembers(members, 'ha').map((m) => m.id), [1, 2, 4]);
  assert.deepEqual(filterMembers(members, 'sh').map((m) => m.id), [1, 3, 4]);
  assert.deepEqual(filterMembers(members, 'SEH').map((m) => m.id), [2]);
  assert.equal(filterMembers(members, '').length, 4);
});

test('picking puts "@Name " in place of what was typed', () => {
  assert.deepEqual(insertMention('Hi @ha', 3, 6, 'Hanu Sehrawat'), { text: 'Hi @Hanu Sehrawat ', caret: 18 });
  assert.deepEqual(insertMention('@ha there', 0, 3, 'all'), { text: '@all there', caret: 5 });
});

test('who a message mentions: whole names only, "@all" only when allowed', () => {
  assert.deepEqual(findMentions('@Harsh Sharma please check', members, true), { ids: [1], all: false });
  assert.deepEqual(findMentions('@Harsh and @Harsh Sharma', members, true), { ids: [4, 1], all: false });
  assert.deepEqual(findMentions('ok @harsh', members, true), { ids: [4], all: false });
  assert.deepEqual(findMentions('@Hanu Sehrawatji', members, true), { ids: [2], all: false }); // "@Hanu" by first name
  assert.deepEqual(findMentions('@Ashish please', members, true), { ids: [3], all: false });
  assert.deepEqual(findMentions('@Ash please', members, true), { ids: [], all: false });
  assert.deepEqual(findMentions('@all meeting at 5', members, true), { ids: [], all: true });
  assert.deepEqual(findMentions('@all meeting at 5', members, false), { ids: [], all: false });
  assert.deepEqual(findMentions('mail hanu@Hanu Sehrawat', members, true), { ids: [], all: false });
  assert.equal(mentionsAll('hey @ALL!'), true);
  assert.equal(mentionsAll('@allright'), false);
});

test('"@all" rule: anyone up to 32 members, only admins above', () => {
  assert.equal(canMentionAll(32, 'member'), true);
  assert.equal(canMentionAll(33, 'member'), false);
  assert.equal(canMentionAll(33, 'admin'), true);
  assert.equal(canMentionAll(200, 'owner'), true);
});

test('full names are highlighted whole when the chat knows them', () => {
  const names = ['Harsh Sharma', 'Hanu Sehrawat', 'all'];
  assert.deepEqual(parseInline('hi @Harsh Sharma ok', names), [
    { t: 'text', v: 'hi ' },
    { t: 'mention', v: '@Harsh Sharma' },
    { t: 'text', v: ' ok' },
  ]);
  assert.deepEqual(parseInline('@all *now*', names)[0], { t: 'mention', v: '@all' });
  // Unknown names: the first word, as before. Emails are not mentions.
  assert.deepEqual(parseInline('@Rahul Verma', names)[0], { t: 'mention', v: '@Rahul' });
  assert.deepEqual(parseInline('a@b.com', names), [{ t: 'text', v: 'a@b.com' }]);
});
