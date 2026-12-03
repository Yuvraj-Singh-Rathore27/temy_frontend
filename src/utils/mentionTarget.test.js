// Run: node --test src/utils/mentionTarget.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveMention } from './mentionTarget.js';

const people = [
  { id: 1, name: 'Varun Sharma' },
  { id: 2, name: 'Yuvraj Singh Tfs' },
  { id: 3, name: 'Asha Rao' },
  { id: 4, name: 'Rahul Verma' },
  { id: 5, name: 'Rahul Gupta' },
];

test('the whole name finds the person (any case)', () => {
  assert.equal(resolveMention('@Varun Sharma', people).person.id, 1);
  assert.equal(resolveMention('@yuvraj singh tfs', people).person.id, 2);
});

test('the first name finds the person when only one has it', () => {
  assert.equal(resolveMention('@Asha', people).person.id, 3);
  assert.equal(resolveMention('@Yuvraj', people).person.id, 2);
});

test('two people with the same first name: the ids sent with the message decide', () => {
  assert.deepEqual(resolveMention('@Rahul', people), { unknown: 'Rahul' });
  assert.equal(resolveMention('@Rahul', people, [5]).person.id, 5);
  assert.equal(resolveMention('@Rahul', people, [4, 1]).person.id, 4);
});

test('same full name twice: ids decide, else unknown', () => {
  const twins = [...people, { id: 6, name: 'Asha Rao' }];
  assert.deepEqual(resolveMention('@Asha Rao', twins), { unknown: 'Asha Rao' });
  assert.equal(resolveMention('@Asha Rao', twins, [6]).person.id, 6);
});

test('someone not in the chat is unknown; @all is special', () => {
  assert.deepEqual(resolveMention('@Trangile', people), { unknown: 'Trangile' });
  assert.deepEqual(resolveMention('@Var', people), { unknown: 'Var' }, 'part of a word is not a name');
  assert.deepEqual(resolveMention('@all', people), { all: true });
  assert.deepEqual(resolveMention('@', people), { unknown: '' });
});
