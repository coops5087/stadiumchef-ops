/* Menu reading, recipe matching and costing. No prices live in this file. */
(function (root) {
  const TAG = 'V2|V|AVG|AVM|N|SF|F|E|SOY|SES';
  const TAGS = new RegExp('[\\s\\u2013-]*\\(?\\b((?:' + TAG + ')(?:\\s*[,·]\\s*(?:' + TAG + '))*)\\)?(?:,\\s*consumer advisory)?\\s*$');
  const key = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
  const STOP = new Set('and with the a of in on or style house fresh assorted seasonal'.split(' '));
  const stem = w => w.replace(/ies$/, 'y').replace(/oes$/, 'o').replace(/(sh|ch|ss|x)es$/, '$1').replace(/([^s])s$/, '$1').replace(/(ed|ing)$/, '');
  const words = s => key(s).split(' ').filter(w => w.length > 2 && !STOP.has(w)).map(stem);
  const PRE = /^(AMG|MBD|MBU|OWN|TER|LOF)-/;

  function parseMenu(text, known) {
    const lines = text.replace(/\r/g, '').split('\n').map(s => s.trim()), out = []; let section = '', skip = false;
    for (let i = 0; i < lines.length; i++) {
      let l = lines[i]; if (!l) continue;
      const t = l.match(TAGS), tags = t ? t[1] : '', body = t ? l.slice(0, t.index).trim() : l, m = body.match(/^(.+?)\s+[\u2013\u2014-]\s+(.+)$/);
      if (known && known(l)) { if (!skip) out.push({ name: l, comps: '', tags: '', section }); }
      else if (m) { if (!skip) out.push({ name: m[1].trim(), comps: m[2].replace(/[\s\u2013-]+$/, ''), tags, section }); }
      else if (t && body) { const n = lines[i + 1] || ''; const two = n && !TAGS.test(n) && n.includes(','); if (!skip) out.push({ name: body, comps: two ? n : '', tags, section }); if (two) i++; }
      else if (l.length < 60 && !l.includes('|') && !/ vs\.? /i.test(l)) { section = l.replace(/:$/, ''); skip = /doe menu/i.test(l); }
    }
    return out;
  }
  function Engine(lib, prices, extra) {
    const idx = new Map(prices.rows.map(r => [r[0] + ':' + root.MBSPrices.norm(r[1]), r]));
    const recipes = Object.assign({}, lib.recipes, extra.recipes || {}), map = Object.assign({}, lib.map, extra.map || {}), typed = extra.typed || {};
    const memo = {};
    function price(g) {
      const n = g.n;
      if (g.hand != null) return { unit: g.hand, hand: true, desc: 'Price entered by hand' };
      if (typed[n] != null) return { unit: typed[n], typed: true, desc: 'Price typed in by hand' };
      const m = g.map || map[n]; if (!m) return null; if (m.s === '-') return { unit: 0, desc: 'Made in house, no cost', free: true };
      const r = idx.get(m.s + ':' + root.MBSPrices.norm(m.i)); if (!r) return { gone: true, m };
      return { unit: r[4] / m.u, prev: r[8] ? r[8] / m.u : null, row: r, note: m.n, by: m.b };
    }
    function cost(id, seen) {
      if (memo[id]) return memo[id]; const c = recipes[id]; if (!c) return null; seen = seen || [];
      if (seen.includes(id)) return { portion: 0, prev: 0, lines: [], missing: ['Loop in ' + id], stand: [] };
      let sum = 0, was = 0; const missing = [], stand = [], lines = c.ing.map(g => {
        let unit = null, p = null, was1 = null;
        if (g.sub) { const s = cost(g.sub, seen.concat(id)); if (!s) { missing.push(g.sub); return { g, unit: null, ext: null, p: null }; } unit = s.batch / recipes[g.sub].y; was1 = s.batchPrev / recipes[g.sub].y; s.missing.forEach(x => missing.includes(x) || missing.push(x)); s.stand.forEach(x => stand.includes(x) || stand.push(x)); }
        else { p = price(g); if (p && !p.gone) { unit = p.unit; was1 = p.prev ?? p.unit; if (p.note) stand.push(g.n); } else if (!missing.includes(g.n)) missing.push(g.n); }
        const ext = unit == null ? null : unit / (g.y || 1) * g.q; if (ext != null) { sum += ext; was += was1 / (g.y || 1) * g.q; }
        return { g, unit, ext, p };
      });
      return memo[id] = { batch: sum, batchPrev: was, portion: sum / c.y * (1 + (c.k || 0)), prev: was / c.y * (1 + (c.k || 0)), lines, missing, stand };
    }
    const byName = new Map();
    Object.entries(recipes).forEach(([id, c]) => [id.replace(PRE, ''), ...(c.al || [])].forEach(a => { const k = key(a); byName.set(k, [...new Set([...(byName.get(k) || []), id])]); }));
    function match(item, room) {
      const hit = byName.get(key(item.name));
      if (hit) {
        const own = hit.filter(h => h.startsWith(room.pre + '-')), open = hit.filter(h => !PRE.test(h)), pool = own.length ? own : open.length ? open : hit;
        const best = pool.map(id => [gaps(item, id).length, id]).sort((a, b) => a[0] - b[0])[0][1]; return { id: best, exact: true };
      }
      const w = words(item.name); let top = null;
      for (const [k, ids] of byName) { const v = words(k), n = w.filter(x => v.includes(x)).length, s = 2 * n / (w.length + v.length); if (s > .55 && (!top || s > top.s)) top = { s, id: ids.find(i => i.startsWith(room.pre + '-')) || ids[0] }; }
      return top ? { suggest: top.id } : {};
    }
    function pantry(id, d) { const c = recipes[id]; return c ? c.ing.map(g => g.n + ' ' + g.p + (g.sub && !d ? ' ' + pantry(g.sub, 1) : '')).join(' ') + ' ' + id : ''; }
    function gaps(item, id) { const have = new Set(words(pantry(id))); return (item.comps || '').split(',').map(s => s.trim()).filter(s => { const w = words(s); return w.length && !w.some(x => have.has(x)); }); }
    function take(id, room, event) {
      const t = (recipes[id] || {}).tr || {}, avg = a => a.reduce((x, y) => x + y, 0) / a.length;
      const here = room.keys.flatMap(k => t[k] ? [t[k]] : []); const ev = here.map(h => h[event]).filter(x => x != null);
      if (ev.length) return { v: avg(ev), from: 'this room' };
      const any = here.flatMap(h => Object.values(h)); if (any.length) return { v: avg(any), from: 'this room, other events' };
      const all = Object.values(t).flatMap(h => Object.values(h)); return all.length ? { v: avg(all), from: 'other rooms' } : { v: null, from: '' };
    }
    return { recipes, map, cost, price, match, gaps, take, idx };
  }
  /* "12/1 LB" -> {n:192,m:'wz'} ; "4/1 GAL" -> {n:512,m:'fz'} ; "8/12 CT" -> {n:96,m:'ea'} */
  function pack(p) {
    const t = String(p || '').toUpperCase().replace(/\s*\/\s*EA$/, '').replace(/\s/g, '');
    if (/#10/.test(t)) return { n: (parseFloat(t) || 6) * 104, m: 'wz' };
    const m = t.match(/^(?:(\d*\.?\d+)\/)?(\d*\.?\d+)(LBS?|#|OZ|WZ|KG|KILO|FLOZ|FZ|GAL?|GA|QT|PT|LTR?|ML|CT|EA|PK|DZ|SLI)/); if (!m) return null;
    const q = (m[1] ? +m[1] : 1) * +m[2], u = m[3], W = { LB: 16, LBS: 16, '#': 16, OZ: 1, WZ: 1, KG: 35.27, KILO: 35.27 }, V = { FLOZ: 1, FZ: 1, GAL: 128, GA: 128, QT: 32, PT: 16, LT: 33.8, LTR: 33.8, ML: .0338 };
    if (W[u]) return { n: q * W[u], m: 'wz' }; if (V[u]) return { n: q * V[u], m: 'fz' }; return { n: u === 'DZ' ? q * 12 : q, m: 'ea' };
  }
  root.MBSCosting = { parseMenu, Engine, pack, key };
  if (typeof module !== 'undefined') module.exports = root.MBSCosting;
})(typeof globalThis !== 'undefined' ? globalThis : window);
