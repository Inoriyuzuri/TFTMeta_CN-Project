'use strict';
// Feed text is third-party: it only ever reaches the DOM through textContent.

const TEXT = {
  en: {
    search: 'Search comp or champion…', back: '← All comps', empty: 'No matching comps.', loading: 'Loading…',
    stale: 'Could not refresh, showing saved data', failed: 'Could not load data', hotkeys: 'Hotkeys taken by another app',
    hints: 'Alt+T hide · Alt+L click-through · Alt+←/→ comp', locked: 'Click-through ON · Alt+L to unlock',
    final: 'Final', l6: 'Level 6', l8: 'Level 8', l9: 'Level 9',
    traits: 'Traits', components: 'Component priority', augments: 'Augments', altAugments: 'Alternative augments',
    early: 'Early game (Chinese)', tempo: 'Leveling & rolling (Chinese)', items: 'Items (Chinese)',
    augmentsNote: 'Augment advice (Chinese)', position: 'Positioning (Chinese)', matchups: 'Matchups (Chinese)', tasks: 'Champion quests (Chinese)',
  },
  zh: {
    search: '搜索阵容或英雄…', back: '← 全部阵容', empty: '没有匹配的阵容', loading: '加载中…',
    stale: '刷新失败，显示缓存数据', failed: '数据加载失败', hotkeys: '快捷键已被占用',
    hints: 'Alt+T 隐藏 · Alt+L 鼠标穿透 · Alt+←/→ 切换', locked: '鼠标穿透中 · Alt+L 解锁',
    final: '成型', l6: '6级', l8: '8级', l9: '9级',
    traits: '羁绊', components: '散件优先级', augments: '推荐强化', altAugments: '备选强化',
    early: '前期过渡', tempo: '运营节奏', items: '装备思路',
    augmentsNote: '强化思路', position: '站位', matchups: '克制关系', tasks: '英雄任务',
  },
};

const $ = (id) => document.getElementById(id);
const state = { meta: null, lang: 'en', selected: null, open: false, board: 'final', locked: false, error: null, failedHotkeys: [] };
const t = (key) => TEXT[state.lang][key] || key;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

const label = (thing) => thing[state.lang] || thing.id;

function picture(thing, className) {
  if (!thing.icon) return el('span', { className: `${className} face`, title: label(thing), textContent: label(thing).slice(0, 3) });
  return el('img', { className, src: thing.icon, title: label(thing), alt: label(thing) });
}

const chip = (thing) => el('span', { className: 'chip' }, thing.icon && picture(thing, 'item'), label(thing));
const tierBadge = (tier) => el('span', { className: `tier tier-${tier}`, textContent: tier });

function visibleComps() {
  const q = $('search').value.trim().toLowerCase();
  const comps = state.meta?.comps || [];
  if (!q) return comps;
  return comps.filter((c) => {
    const units = c.boards.flatMap((b) => b.units);
    return [c.name, ...units.flatMap((u) => [u.zh, u.en])].some((s) => s.toLowerCase().includes(q));
  });
}

function renderList() {
  const comps = visibleComps();
  $('list').replaceChildren(
    ...comps.map((comp) => {
      const units = [...(comp.boards[0]?.units || [])].sort((a, b) => b.carry - a.carry || b.cost - a.cost);
      const button = el(
        'button',
        { className: `comp${comp.id === state.selected ? ' current' : ''}`, onclick: () => select(comp.id) },
        el('div', { className: 'row' }, tierBadge(comp.tier), el('span', { textContent: comp.name })),
        el('div', { className: 'wrap' }, ...units.map((u) => picture(u, `icon cost-${u.cost}`))),
      );
      return el('li', {}, button);
    }),
  );
  if (!comps.length) $('list').append(el('li', { textContent: state.meta ? t('empty') : t('loading') }));
}

function renderBoard(units) {
  const board = el('div', { className: 'board' });
  // Row 1 is the front line, so it is drawn at the top, facing the opponent.
  for (let row = 1; row <= 4; row++) {
    const line = el('div', { className: 'hex-row' });
    for (let col = 1; col <= 7; col++) {
      const unit = units.find((u) => u.row === row && u.col === col);
      const hex = el('div', { className: 'hex' });
      if (unit) {
        hex.className = `hex filled cost-${unit.cost}`;
        hex.title = [label(unit), ...unit.items.map(label)].join(' · ');
        hex.append(
          picture(unit, ''),
          el('span', { className: 'star', textContent: unit.carry ? '★' : '' }),
          el('span', { className: 'items' }, ...unit.items.map((i) => picture(i, 'item'))),
        );
      }
      line.append(hex);
    }
    board.append(line);
  }
  return board;
}

function section(title, content) {
  return content ? [el('h3', { textContent: title }), content] : [];
}

const chips = (list) => (list.length ? el('div', { className: 'wrap' }, ...list.map(chip)) : null);

function renderDetail(comp) {
  const board = comp.boards.find((b) => b.key === state.board) || comp.boards[0];
  const carries = (board?.units || []).filter((u) => u.items.length);
  const noteTitle = (key) => t(key === 'augments' ? 'augmentsNote' : key);

  $('detail-view').replaceChildren(
    el('button', { textContent: t('back'), onclick: closeDetail }),
    el('div', { className: 'row', style: 'margin-top:8px' }, tierBadge(comp.tier), el('h2', { textContent: comp.name })),
    el('div', { className: 'meta', textContent: [comp.author, comp.updated, comp.patch].filter(Boolean).join(' · ') }),
    el('div', { className: 'tabs' }, ...comp.boards.map((b) =>
      el('button', { textContent: t(b.key), className: b === board ? 'on' : '', onclick: () => { state.board = b.key; render(); } }))),
    renderBoard(board?.units || []),
    ...carries.map((u) => el('div', { className: 'wrap' }, picture(u, `icon cost-${u.cost}`), el('span', { textContent: label(u) }), ...u.items.map(chip))),
    ...section(t('traits'), comp.traits.length
      ? el('div', { className: 'wrap' }, ...comp.traits.map((tr) => el('span', { className: 'chip', textContent: `${tr.count} ${tr.name}` })))
      : null),
    ...section(t('components'), chips(comp.components)),
    ...section(t('augments'), chips(comp.augments)),
    ...section(t('altAugments'), chips(comp.altAugments)),
    ...comp.notes.flatMap((n) => section(noteTitle(n.key), el('div', { className: 'note', textContent: n.text }))),
  );
}

function renderStatus() {
  const lines = [];
  if (state.error) lines.push(`${t(state.meta ? 'stale' : 'failed')}: ${state.error}`);
  if (state.failedHotkeys.length) lines.push(`${t('hotkeys')}: ${state.failedHotkeys.join(', ')}`);
  $('status').textContent = lines.join(' | ');
  $('status').hidden = !lines.length;
}

function render() {
  const comp = state.meta?.comps.find((c) => c.id === state.selected);
  const showDetail = state.open && Boolean(comp);
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  document.body.classList.toggle('locked', state.locked);
  $('lang').textContent = state.lang === 'en' ? '中文' : 'EN';
  $('search').placeholder = t('search');
  $('hints').textContent = t(state.locked ? 'locked' : 'hints');
  $('patch').textContent = state.meta ? `${state.meta.season} · ${state.meta.patch}` : '';
  $('list-view').hidden = showDetail;
  $('detail-view').hidden = !showDetail;
  renderStatus();
  if (showDetail) renderDetail(comp);
  else renderList();
}

function select(id) {
  state.selected = id;
  state.open = true;
  state.board = 'final';
  window.overlay.save({ selected: id });
  render();
  document.querySelector('main').scrollTop = 0;
}

function closeDetail() {
  state.open = false;
  render();
}

function step(delta) {
  const comps = visibleComps();
  if (!comps.length) return;
  const i = comps.findIndex((c) => c.id === state.selected);
  const next = i === -1 ? 0 : (i + delta + comps.length) % comps.length;
  select(comps[next].id);
}

function applyResult({ meta, error }) {
  if (meta) state.meta = meta;
  state.error = error;
  render();
}

function setOpacity(value) {
  $('opacity').value = value;
  $('app').style.opacity = value / 100;
}

async function start() {
  window.overlay.onMeta(applyResult);
  window.overlay.onStep(step);
  window.overlay.onLocked((locked) => {
    state.locked = locked;
    render();
  });

  $('search').oninput = renderList;
  $('hide').onclick = () => window.overlay.hide();
  $('quit').onclick = () => window.overlay.quit();
  $('refresh').onclick = () => window.overlay.refresh();
  $('lang').onclick = () => {
    state.lang = state.lang === 'en' ? 'zh' : 'en';
    window.overlay.save({ lang: state.lang });
    render();
  };
  $('opacity').oninput = (e) => setOpacity(e.target.value);
  $('opacity').onchange = (e) => window.overlay.save({ opacity: Number(e.target.value) });

  const init = await window.overlay.init();
  Object.assign(state, {
    meta: init.meta,
    locked: init.locked,
    failedHotkeys: init.failedHotkeys,
    lang: init.settings.lang === 'zh' ? 'zh' : 'en',
    selected: init.settings.selected || null,
  });
  setOpacity(init.settings.opacity || 95);
  render();
  window.overlay.refresh();
}

start();
