// Run: node --test src/utils/richText.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseMessage, plainText, safeHref } from './richText.js';

const inline = (body) => parseMessage(body)[0].c;
const kinds = (body) => inline(body).map((n) => n.t);

test('plain text stays one text node', () => {
  assert.deepEqual(parseMessage('hello there'), [{ t: 'text', c: [{ t: 'text', v: 'hello there' }] }]);
  assert.deepEqual(parseMessage(''), []);
});

test('links become clickable, sentence punctuation stays outside', () => {
  const nodes = inline('see https://vestige.in/docs?a=1, ok');
  assert.deepEqual(nodes[1], { t: 'link', v: 'https://vestige.in/docs?a=1', href: 'https://vestige.in/docs?a=1' });
  assert.equal(nodes[2].v, ', ok');
  assert.equal(inline('go to www.google.com.')[1].href, 'https://www.google.com/');
  assert.equal(inline('(https://en.wikipedia.org/wiki/Foo_(bar))')[1].v, 'https://en.wikipedia.org/wiki/Foo_(bar)');
  assert.equal(inline('link: http://localhost:5173/c/1')[1].href, 'http://localhost:5173/c/1');
});

test('underscores inside a link do not turn into italics', () => {
  const nodes = inline('https://x.com/_foo_/a_b_c');
  assert.equal(nodes.length, 1);
  assert.equal(nodes[0].t, 'link');
});

test('only http and https links are allowed', () => {
  assert.equal(safeHref('javascript:alert(1)'), null);
  assert.equal(safeHref('data:text/html,hi'), null);
  assert.equal(kinds('javascript:alert(1)').includes('link'), false);
});

test('code blocks with ```', () => {
  const blocks = parseMessage('run this:\n```bash\nnpm i\nnpm run dev\n```\nthen tell me');
  assert.deepEqual(blocks.map((b) => b.t), ['text', 'code', 'text']);
  assert.deepEqual(blocks[1], { t: 'code', lang: 'bash', v: 'npm i\nnpm run dev' });
  assert.equal(blocks[0].c[0].v, 'run this:');
  assert.equal(blocks[2].c[0].v, 'then tell me');
  assert.deepEqual(parseMessage('```one line```'), [{ t: 'code', lang: '', v: 'one line' }]);
  // Nothing inside a code block is formatted.
  assert.equal(parseMessage('```\n*not bold* https://x.com\n```')[0].v, '*not bold* https://x.com');
  // An unclosed fence is just text.
  assert.equal(parseMessage('```oops').length, 1);
  assert.equal(parseMessage('```oops')[0].t, 'text');
});

test('a curl command is a code block even without ```', () => {
  const curl = "curl -X POST 'https://api.vestige.in/v1/login' \\\n  -H 'Content-Type: application/json' \\\n  -d '{\"email\":\"a@b.com\"}'";
  assert.deepEqual(parseMessage(curl), [{ t: 'code', lang: 'bash', v: curl }]);
  assert.equal(parseMessage('curl https://vestige.in')[0].t, 'code');
  // Normal chat about curl stays text.
  assert.equal(parseMessage('curl wala command bhejo')[0].t, 'text');
});

test('inline code, bold, italic, strike', () => {
  assert.deepEqual(inline('use `npm i` now')[1], { t: 'code', v: 'npm i' });
  assert.deepEqual(kinds('*bold* _italic_ ~gone~'), ['b', 'text', 'i', 'text', 's']);
  assert.deepEqual(inline('*hello world*')[0], { t: 'b', c: [{ t: 'text', v: 'hello world' }] });
  assert.deepEqual(inline('*_both_*')[0], { t: 'b', c: [{ t: 'i', c: [{ t: 'text', v: 'both' }] }] });
});

test('marks inside words stay as typed', () => {
  for (const s of ['2*3*4', 'my_var_name', 'a~b~c', 'x * not bold *', 'price*']) assert.deepEqual(kinds(s), ['text'], s);
  // "* " at the start of a line is a bullet (never bold).
  const [list] = parseMessage('* not bold *');
  assert.equal(list.t, 'list');
  assert.deepEqual(list.items[0], [{ t: 'text', v: 'not bold *' }]);
});

test('mentions still work, also inside bold', () => {
  assert.deepEqual(inline('hi @Rahul ok'), [
    { t: 'text', v: 'hi ' },
    { t: 'mention', v: '@Rahul' },
    { t: 'text', v: ' ok' },
  ]);
  assert.equal(inline('*@Rahul*')[0].c[0].t, 'mention');
});

test('plain preview drops the marks', () => {
  assert.equal(plainText('*Meeting* at _5pm_ `room 2`'), 'Meeting at 5pm room 2');
  assert.equal(plainText('see:\n```\nnpm i\n```'), 'see: npm i');
  assert.equal(plainText('hello'), 'hello');
  assert.equal(plainText(null), '');
});
