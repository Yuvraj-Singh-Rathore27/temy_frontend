// Run: node --test src/utils/composerMarks.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasMarks, markSegments } from './composerMarks.js';
import { plainText } from './richText.js';

const join = (segs) => segs.map((s) => s.text).join('');
/** What the preview shows as text (marks left out): must equal what the bubble shows. */
const shown = (segs) => segs.filter((s) => !s.mark).map((s) => s.text).join('');
const styled = (segs, style) => segs.filter((s) => !s.mark && s.styles.includes(style)).map((s) => s.text);

test('not one character is added or removed, whatever is typed', () => {
  const samples = [
    '',
    'hy',
    '_hy_',
    '*bold* _it_ ~st~ `code`',
    '*_both_*',
    '_unclosed',
    '**',
    '* not a bullet*',
    '```js\nconst a = 1;\n```',
    '``````',
    '1. a\n2. b\n- c\n* d\n> e',
    'https://example.com/a_b_c_ and _this_',
    'नमस्ते _दुनिया_ 😀 *ठीक*',
    'snake_case_name 2*3*4 email@x.com',
    '  - indented\n>quote\n\n\nend',
  ];
  // Random strings made of the characters that matter most.
  const alphabet = ['*', '_', '~', '`', ' ', '\n', 'a', 'b', '1', '.', '-', '>', 'é', '😀', 'h', 't', 'p', ':', '/', 'w'];
  let seed = 7;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 3000; i += 1) {
    const len = Math.floor(rand() * 30);
    samples.push(Array.from({ length: len }, () => alphabet[Math.floor(rand() * alphabet.length)]).join(''));
  }
  for (const s of samples) assert.equal(join(markSegments(s)), s, JSON.stringify(s));
});

test('the box shows the same styles the bubble shows after sending', () => {
  const segs = markSegments('Hi *Rahul*, _kal_ ~nahi~ `5 baje` milte');
  assert.deepEqual(styled(segs, 'b'), ['Rahul']);
  assert.deepEqual(styled(segs, 'i'), ['kal']);
  assert.deepEqual(styled(segs, 's'), ['nahi']);
  assert.deepEqual(styled(segs, 'code'), ['5 baje']);
  assert.deepEqual(
    segs.filter((s) => s.mark).map((s) => s.text),
    ['*', '*', '_', '_', '~', '~', '`', '`'],
  );
});

test('text without the marks is exactly what the bubble preview shows (one line)', () => {
  for (const s of [
    '_hy_',
    'Hi *Rahul*, _kal_ ~nahi~ `5 baje` milte',
    '*_both_* and _*both*_',
    'snake_case_name 2*3*4 stays',
    'see https://example.com/a_b_c_ now _ok_',
    'नमस्ते _दुनिया_ 😀 *ठीक*',
    'an *unclosed one',
  ]) {
    assert.equal(shown(markSegments(s)), plainText(s), s);
  }
});

test('nested styles carry both names', () => {
  const segs = markSegments('*_both_*');
  assert.deepEqual(segs.find((s) => s.text === 'both').styles.sort(), ['b', 'i']);
});

test('marks inside words, links and emails stay plain text', () => {
  for (const s of ['snake_case_name', '2*3*4', 'https://example.com/a_b_c_', 'mail me at a_b@c.com']) {
    assert.ok(
      markSegments(s).every((seg) => !seg.mark && seg.styles.length === 0),
      s,
    );
  }
});

test('list and quote marks at a line start are marks; the rest of the line is styled as usual', () => {
  const segs = markSegments('1. *one*\n- two\n> _three_');
  // Neighbouring marks are joined into one piece ("1. " + "*" → "1. *").
  assert.equal(segs.filter((s) => s.mark).map((s) => s.text).join(''), '1. **- > __');
  assert.deepEqual(styled(segs, 'b'), ['one']);
  assert.deepEqual(styled(segs, 'i'), ['three']);
});

test('``` blocks: the fences are marks, the inside is code', () => {
  const segs = markSegments('see\n```js\nconst a_b_c = 1;\n```');
  assert.deepEqual(segs.filter((s) => s.mark).map((s) => s.text), ['```js\n', '```']);
  assert.deepEqual(styled(segs, 'code'), ['const a_b_c = 1;\n']);
  assert.equal(segs.filter((s) => s.styles.includes('i')).length, 0, 'no italics inside code');
});

test('hasMarks: plain text keeps the plain textarea', () => {
  assert.equal(hasMarks(''), false);
  assert.equal(hasMarks('hello how are you'), false);
  assert.equal(hasMarks('2.5 kg and -5 degree'), false);
  assert.equal(hasMarks('_hy_'), true);
  assert.equal(hasMarks('1. item'), true);
  assert.equal(hasMarks('a\n> quote'), true);
});
