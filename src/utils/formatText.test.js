import { test } from 'node:test';
import assert from 'node:assert/strict';
import { continueList, formatEdit } from './formatText.js';
import { parseMessage, plainText } from './richText.js';

/** Apply a toolbar action to `text` with [start, end) selected; returns the new text and selection. */
function run(text, start, end, action) {
  const e = formatEdit(text, start, end, action);
  if (!e) return null;
  const next = text.slice(0, e.from) + e.insert + text.slice(e.to);
  return { text: next, sel: next.slice(e.selStart, e.selEnd) };
}

test('bold / italic / strike wrap the selection, spaces stay outside', () => {
  assert.equal(run('hello Vishnu ji', 6, 12, 'bold').text, 'hello *Vishnu* ji');
  assert.equal(run('hello Vishnu ji', 5, 13, 'italic').text, 'hello _Vishnu_ ji'); // " Vishnu " selected
  assert.equal(run('done', 0, 4, 'strike').text, '~done~');
  assert.equal(run('a', 0, 0, 'bold'), null); // nothing selected
});

test('the same button again removes the style (selection inside or including the marks)', () => {
  assert.equal(run('hello *Vishnu* ji', 7, 13, 'bold').text, 'hello Vishnu ji');
  assert.equal(run('hello *Vishnu* ji', 6, 14, 'bold').text, 'hello Vishnu ji');
});

test('styles go line by line on a multi-line selection (a style cannot cross lines)', () => {
  assert.equal(run('one\ntwo', 0, 7, 'bold').text, '*one*\n*two*');
});

test('code: inline on one line, a ``` block on several, and back', () => {
  assert.equal(run('run npm i now', 4, 9, 'code').text, 'run `npm i` now');
  assert.equal(run('a\nb', 0, 3, 'code').text, '```\na\nb\n```');
  assert.equal(run('```\na\nb\n```', 0, 11, 'code').text, 'a\nb');
});

test('numbered list, bullets and quote work on whole lines and toggle off', () => {
  assert.equal(run('Vishnu\nRahul\nAsha', 0, 17, 'ordered').text, '1. Vishnu\n2. Rahul\n3. Asha');
  assert.equal(run('Vishnu\nRahul', 2, 9, 'bullet').text, '- Vishnu\n- Rahul'); // partial selection = whole lines
  assert.equal(run('1. Vishnu\n2. Rahul', 0, 18, 'ordered').text, 'Vishnu\nRahul');
  assert.equal(run('- a\n- b', 0, 7, 'ordered').text, '1. a\n2. b'); // bullets → numbers
  assert.equal(run('intro\nnote', 6, 10, 'quote').text, 'intro\n> note');
  assert.equal(run('a\n\nb', 0, 4, 'ordered').text, '1. a\n\n2. b'); // empty lines stay empty
});

test('Shift+Enter carries a list on, and an empty item ends it', () => {
  const step = (text) => {
    const e = continueList(text, text.length);
    return e && text.slice(0, e.from) + e.insert + text.slice(e.to);
  };
  assert.equal(step('1. Vishnu'), '1. Vishnu\n2. ');
  assert.equal(step('- milk'), '- milk\n- ');
  assert.equal(step('> quoted'), '> quoted\n> ');
  assert.equal(step('1. a\n2. '), '1. a\n'); // empty "2. " removed
  assert.equal(step('plain'), null);
});

test('lists and quotes show as lists and quotes in the chat; previews read cleanly', () => {
  const blocks = parseMessage('Team:\n1. *Vishnu*\n2. Rahul\n> remember\nbye');
  assert.deepEqual(blocks.map((b) => b.t), ['text', 'list', 'quote', 'text']);
  assert.equal(blocks[1].ordered, true);
  assert.equal(blocks[1].items.length, 2);
  assert.equal(blocks[1].items[0][0].t, 'b');
  assert.equal(parseMessage('- a\n- b')[0].ordered, false);
  assert.equal(parseMessage('3. three\n4. four')[0].start, 3);
  assert.equal(plainText('1. *Vishnu*\n2. Rahul'), '1. Vishnu 2. Rahul');
  assert.equal(plainText('> hello there'), 'hello there');
  // Not lists: a number without a space, a dash inside text, bold at a line start.
  assert.deepEqual(parseMessage('2.5 kg').map((b) => b.t), ['text']);
  assert.deepEqual(parseMessage('a - b').map((b) => b.t), ['text']);
  assert.deepEqual(parseMessage('*bold* start').map((b) => b.t), ['text']);
});
