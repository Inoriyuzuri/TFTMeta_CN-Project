'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { normalize, parseLooseJson, englishName } = require('../src/core/normalize');
const { fetchMeta } = require('../src/core/source');

const detail = JSON.stringify({
  line_name: 'Test comp',
  level_3_heros: 'DA_Garen19',
  hero_location: [
    { chess_type: 'hero', hero_id: 'DA_19_Ahri', location: '4,7', is_carry_hero: true, equipment_id: 'DA_InfinityEdge,DA_Unknown' },
    { chess_type: 'hero', hero_id: 'DA_Garen19', location: '1,1' },
  ],
  hero_location_l6: [{ chess_type: 'hero', hero_id: 'DA_Ahri19', location: '4,7' }],
  hexbuff: { recomm: 'DA_LevelUp', replace: '' },
  early_info: 'line one\nline two',
});
const entry = (id, quality, body = detail) => ({ id, quality, detail: body });

const raw = {
  chess: {
    season: '2026.S19',
    version: '16.24',
    data: [{ hero_EN_name: 'DA_Ahri19', displayName: '阿狸', price: '4', name: 'da_ahri19.png' }],
  },
  equip: {
    data: [
      { englishName: 'DA_InfinityEdge', name: '无尽之刃', imagePath: 'https://evil.example/x.png', formula: 'DA_Component_BFSword,DA_Component_SparringGloves' },
      { englishName: 'DA_Component_BFSword', name: '暴风大剑', formula: '' },
    ],
  },
  hex: { data: { 1: { augments: 'DA_LevelUp', name: '升级', imgUrl: 'https://game.gtimg.cn/a.png' } } },
  lineups: { lineup_list: [entry('1', 'A'), entry('2', 'SS'), entry('3', 'S', 'not json')] },
};

test('parseLooseJson accepts raw control characters inside strings only', () => {
  assert.deepStrictEqual(parseLooseJson('{\n"a":"x\ny \\" z"\n}'), { a: 'x\ny " z' });
});

test('englishName strips prefixes and season suffixes', () => {
  assert.strictEqual(englishName('DA_GuinsoosRageblade'), 'Guinsoos Rageblade');
  assert.strictEqual(englishName('DA_Kobuko19'), 'Kobuko');
  assert.strictEqual(englishName('DA_19_Ahri'), 'Ahri');
  assert.strictEqual(englishName('DA_Component_BFSword'), 'BF Sword');
  assert.strictEqual(englishName('DA_KSante19'), 'KSante');
});

test('normalize sorts by tier and skips unreadable comps', () => {
  const meta = normalize(raw);
  assert.deepStrictEqual(meta.comps.map((c) => c.id), ['2', '1']);
  assert.strictEqual(meta.skipped, 1);
});

test('normalize joins champions, items and augments', () => {
  const [comp] = normalize(raw).comps;
  const [unit] = comp.boards[0].units;
  assert.strictEqual(unit.zh, '阿狸');
  assert.deepStrictEqual([unit.row, unit.col, unit.cost], [4, 7, 4]);
  assert.strictEqual(unit.items[0].zh, '无尽之刃');
  assert.strictEqual(unit.items[0].icon, '', 'foreign image hosts are dropped');
  assert.strictEqual(unit.items[1].zh, 'Unknown');
  assert.strictEqual(comp.augments[0].zh, '升级');
  assert.strictEqual(comp.notes[0].text, 'line one\nline two');
});

test('only the flagged carry is marked, on every board', () => {
  const [comp] = normalize(raw).comps;
  const marked = Object.fromEntries(comp.boards.map((b) => [b.key, b.units.map((u) => u.carry)]));
  assert.deepStrictEqual(marked, { final: [true, false], l6: [true] });
});

test('completed items list the components they are built from', () => {
  const [unit] = normalize(raw).comps[0].boards[0].units;
  assert.deepStrictEqual(unit.items[0].recipe.map((c) => c.zh), ['暴风大剑', 'Sparring Gloves']);
  assert.deepStrictEqual(unit.items[1].recipe, []);
});

test('fetchMeta derives the feed URL from the season and reports HTTP errors', async () => {
  const seen = [];
  const reply = (body) => ({ ok: true, text: async () => JSON.stringify(body) });
  const fake = async (url) => {
    seen.push(url);
    if (url.includes('lineup_detail')) return { ok: false, status: 404 };
    return reply(url.endsWith('chess.js') ? raw.chess : raw.equip);
  };
  await assert.rejects(fetchMeta(fake), /HTTP 404/);
  assert.match(seen.at(-1), /\/s19\/6\/lineup_detail_total\.json$/);
});
