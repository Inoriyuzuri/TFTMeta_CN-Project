'use strict';
// Turns Tencent's raw files into the shape the overlay renders. No I/O here.

const IMG = 'https://game.gtimg.cn/images/lol/act/img/tft/';
const TIER_ORDER = ['SS', 'S', 'A', 'B', 'C', 'D'];

/** Some comp `detail` strings hold raw newlines inside string values, which JSON.parse rejects. */
function parseLooseJson(text) {
  let out = '';
  let inString = false;
  let escaped = false;
  for (const ch of text) {
    if (inString && ch < ' ') {
      out += '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0');
      escaped = false;
      continue;
    }
    if (escaped) escaped = false;
    else if (ch === '\\') escaped = true;
    else if (ch === '"') inString = !inString;
    out += ch;
  }
  return JSON.parse(out);
}

const values = (data) => (Array.isArray(data) ? data : Object.values(data || {}));
const csv = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
const safeImage = (url) => (typeof url === 'string' && url.startsWith('https://game.gtimg.cn/') ? url : '');

/** "DA_GuinsoosRageblade" -> "Guinsoos Rageblade" */
function englishName(id) {
  return String(id || '')
    .replace(/^DA_/, '')
    .replace(/^(Component|19)_/, '')
    .replace(/19(?=_|$)/, '')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]{2,})([A-Z][a-z])/g, '$1 $2')
    .trim();
}

// Comps sometimes spell an id differently from the champion file (DA_19_Ahri vs DA_Ahri19).
const looseKey = (id) => String(id).toLowerCase().replace(/^da_/, '').replace(/19|_/g, '');

function indexBy(list, key) {
  const map = new Map();
  for (const item of list) if (item[key]) map.set(item[key], item);
  return map;
}

function buildCatalog({ chess, equip, hex }) {
  const champions = values(chess.data);
  const byHero = indexBy(champions, 'hero_EN_name');
  const byLoose = new Map();
  for (const c of champions) if (c.hero_EN_name) byLoose.set(looseKey(c.hero_EN_name), c);
  const items = indexBy(values(equip.data), 'englishName');
  const augments = indexBy(values(hex.data), 'augments');

  const basicItem = (id) => {
    const e = items.get(id);
    return { id, zh: e ? e.name : englishName(id), en: englishName(id), icon: safeImage(e && e.imagePath) };
  };

  return {
    champion(id) {
      const c = byHero.get(id) || byLoose.get(looseKey(id));
      return {
        id,
        zh: c ? c.displayName : englishName(id),
        en: englishName(id),
        cost: c ? Number(c.price) || 0 : 0,
        icon: c ? safeImage(IMG + 'champions/' + c.name) : '',
      };
    },
    item(id) {
      // `formula` lists the two components a completed item is built from.
      return { ...basicItem(id), recipe: csv(items.get(id)?.formula).map(basicItem) };
    },
    augment(id) {
      const h = augments.get(id);
      return { id, zh: h ? h.name : englishName(id), en: englishName(id), icon: safeImage(h && h.imgUrl) };
    },
  };
}

function toUnit(raw, catalog, carryKeys) {
  const [row, col] = String(raw.location || '').split(',').map(Number);
  return {
    ...catalog.champion(raw.hero_id),
    row: row || 0,
    col: col || 0,
    star: Number(raw.numStar) || 1,
    carry: carryKeys.has(looseKey(raw.hero_id)),
    items: csv(raw.equipment_id).map(catalog.item),
  };
}

function toComp(entry, catalog) {
  const d = parseLooseJson(entry.detail);
  // Only the final board flags the carry; the earlier boards inherit it.
  // (`level_3_heros` is a different field and does not mean "carry".)
  const carryKeys = new Set((d.hero_location || []).filter((u) => u?.is_carry_hero).map((u) => looseKey(u.hero_id)));
  const board = (list) => (list || []).filter((u) => u && u.hero_id).map((u) => toUnit(u, catalog, carryKeys));
  const final = board(d.hero_location);

  const notes = [
    ['early', d.early_info],
    ['tempo', d.d_time],
    ['items', d.equipment_info],
    ['augments', d.hex_info],
    ['position', d.location_info],
    ['matchups', d.enemy_info],
    ['tasks', d.hero_task_info],
  ]
    .filter(([, text]) => text && String(text).trim())
    .map(([key, text]) => ({ key, text: String(text).trim() }));

  return {
    id: String(entry.id),
    name: String(d.line_name || entry.id),
    tier: String(entry.quality || '?').toUpperCase(),
    author: (entry.lineupauthor_data && entry.lineupauthor_data.name) || '',
    updated: String(entry.rel_time || '').slice(0, 10),
    patch: String(entry.simulator_edition || ''),
    boards: [
      { key: 'final', units: final },
      { key: 'l6', units: board(d.hero_location_l6) },
      { key: 'l8', units: board(d.hero_location_l8) },
      { key: 'l9', units: board(d.hero_location_l9) },
    ].filter((b) => b.units.length),
    traits: (d.contact || [])
      .filter((t) => t && t.name)
      .map((t) => ({ name: String(t.name), count: Number(t.num) || 0 }))
      .sort((a, b) => b.count - a.count),
    components: csv(d.equipment_order).map(catalog.item),
    augments: csv(d.hexbuff && d.hexbuff.recomm).map(catalog.augment),
    altAugments: csv(d.hexbuff && d.hexbuff.replace).map(catalog.augment),
    notes,
  };
}

function tierRank(tier) {
  const i = TIER_ORDER.indexOf(tier);
  return i === -1 ? TIER_ORDER.length : i;
}

function normalize(raw) {
  const catalog = buildCatalog(raw);
  const comps = [];
  let skipped = 0;
  for (const entry of raw.lineups.lineup_list || []) {
    try {
      comps.push(toComp(entry, catalog));
    } catch {
      skipped += 1;
    }
  }
  comps.sort((a, b) => tierRank(a.tier) - tierRank(b.tier));
  return { season: raw.chess.season, patch: raw.chess.version, comps, skipped };
}

module.exports = { normalize, parseLooseJson, englishName };
