'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { filterComps, togglePin } = require('../src/renderer/filter');

const comp = (id, name, champion, item) => ({
  id,
  name,
  boards: [{ units: [{ zh: champion[0], en: champion[1], items: [{ zh: item[0], en: item[1] }] }] }],
});
const comps = [
  comp('1', '爵士95', ['泽丽', 'Zeri'], ['无尽之刃', 'Infinity Edge']),
  comp('2', 'KDA妮蔻', ['妮蔻', 'Neeko'], ['蓝霸符', 'Blue Buff']),
  comp('3', '赌高能', ['吉格斯', 'Ziggs'], ['无尽之刃', 'Infinity Edge']),
];
const ids = (list) => list.map((c) => c.id);

test('search matches comp, champion and item names in either language', () => {
  assert.deepStrictEqual(ids(filterComps(comps, 'kda', [])), ['2']);
  assert.deepStrictEqual(ids(filterComps(comps, ' zeri ', [])), ['1']);
  assert.deepStrictEqual(ids(filterComps(comps, 'infinity', [])), ['1', '3']);
  assert.deepStrictEqual(ids(filterComps(comps, '蓝霸符', [])), ['2']);
});

test('pinned comps come first and both groups keep their order', () => {
  assert.deepStrictEqual(ids(filterComps(comps, '', ['3', '2', 'gone'])), ['2', '3', '1']);
  assert.deepStrictEqual(ids(comps), ['1', '2', '3'], 'the input is not reordered');
});

test('togglePin adds then removes an id', () => {
  assert.deepStrictEqual(togglePin([], '1'), ['1']);
  assert.deepStrictEqual(togglePin(['1', '2'], '1'), ['2']);
});
