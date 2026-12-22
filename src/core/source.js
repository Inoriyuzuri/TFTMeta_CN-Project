'use strict';
const { normalize } = require('./normalize');

const HOST = 'https://game.gtimg.cn/images/lol/act';
// The last path segment of the comps feed. 6 is the one Tencent publishes for S17-S19.
const LINEUP_CHANNEL = 6;

async function getJson(url, fetchImpl) {
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return JSON.parse((await res.text()).replace(/^\uFEFF/, ''));
}

async function fetchMeta(fetchImpl = fetch) {
  const [chess, equip, hex] = await Promise.all(
    ['chess', 'equip', 'hex'].map((n) => getJson(`${HOST}/img/tft/js/${n}.js`, fetchImpl)),
  );
  const season = /S(\d+)/.exec(chess.season || '');
  if (!season) throw new Error(`Unrecognised season string: ${chess.season}`);
  const lineups = await getJson(
    `${HOST}/tftzlkauto/json/lineupJson/s${season[1]}/${LINEUP_CHANNEL}/lineup_detail_total.json`,
    fetchImpl,
  );
  const meta = normalize({ chess, equip, hex, lineups });
  if (!meta.comps.length) throw new Error('Feed returned no readable comps');
  return { ...meta, fetchedAt: new Date().toISOString() };
}

module.exports = { fetchMeta };
