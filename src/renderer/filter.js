'use strict';
// Pure list logic: the page loads this as a script, the tests load it as a module.

function filterComps(comps, query, pinned) {
  const q = query.trim().toLowerCase();
  const matches = q
    ? comps.filter((comp) => {
        const units = comp.boards.flatMap((b) => b.units);
        const things = [...units, ...units.flatMap((u) => u.items)];
        return [comp.name, ...things.flatMap((x) => [x.zh, x.en])].some((s) => s.toLowerCase().includes(q));
      })
    : comps;
  const starred = new Set(pinned);
  // The sort is stable, so pinned and unpinned comps each stay in tier order.
  return [...matches].sort((a, b) => starred.has(b.id) - starred.has(a.id));
}

const togglePin = (pinned, id) => (pinned.includes(id) ? pinned.filter((x) => x !== id) : [...pinned, id]);

if (typeof module !== 'undefined') module.exports = { filterComps, togglePin };
