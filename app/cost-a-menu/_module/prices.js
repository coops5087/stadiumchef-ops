/* Turns Sam's price workbooks into the app's price list.
   Browser: MBSPrices.build(XLSX, [workbook, ...], oldPrices)
   Node:    node prices.js out.json old.json weekly.xlsx mog.xlsx      (npm i xlsx)
   Row: [source, item #, description, pack, price, basis, onMOG, date, previous price or null,
         vendor's own sheet price when the MOG price is used, MOG description when the vendor's name is shown]
   Basis: C = per case or unit, L = per pound, ? = the sheet does not say.
   When an item is on the MOG, the MOG price wins. */
(function (root) {
  const norm = s => String(s ?? '').trim().replace(/\*+$/, '').replace(/^0+/, '').toUpperCase();
  const table = (XLSX, wb, name, col) => {
    const ws = wb.Sheets[name]; if (!ws) return [];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
    const h = rows.findIndex(r => r.includes(col)); if (h < 0) return [];
    return rows.slice(h + 1).filter(r => r.some(x => x !== null)).map(r => Object.fromEntries(rows[h].map((k, i) => [k, r[i]])));
  };
  const iso = v => { const m = String(v ?? '').match(/(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})/); return m ? (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0') : ''; };
  const MOG = { 'Sysco Atlanta': 'S', 'Sysco Atlanta Produce': 'P', 'GFI Atlanta': 'G', 'FreshPoint Atlanta': 'F', 'Tropical Foods Atlanta': 'T' };
  const BY_LB = new Set(['S:7192122', 'S:4507966', 'S:8142002']);
  const CATCH = /#\s*(AV|AVG|DN|UP)|AVG|\/\s*\d+-\d+\s*#|PC\b|PCE/i;
  const MEATY = /CHEDD|GOUDA|CHEESE|GRUY|SALAMI|HAM|BEEF|PORK|CHICKEN|VEAL|LAMB/;

  function build(XLSX, books, old) {
    const out = new Map(), asOf = { weekly: '', mog: '' }, lb = new Set(), moved = new Map();
    const add = (s, i, d, p, price, b, m, date) => {
      price = typeof price === 'number' ? price : parseFloat(price);
      if (!(price > 0) || i == null) return;
      const k = s + ':' + norm(i);
      if (out.has(k) && out.get(k)[6] && !m) return;
      const v = m && out.get(k), own = v && !v[6] ? v : null;
      out.set(k, [s, String(i).replace(/\*+$/, ''), (own ? own[2] : String(d ?? '').slice(0, 80)), String(p ?? ''), Math.round(price * 1e4) / 1e4, b, m, date, null, own ? own[4] : null, own ? String(d ?? '').slice(0, 80) : '']);
    };
    const weekly = books.find(w => w.SheetNames.includes('Sysco Prices') || w.SheetNames.includes('Royal Prices'));
    const mog = books.find(w => w.SheetNames.includes('All Items'));
    if (!weekly && !mog) throw new Error('Neither file has the tabs from the weekly price sheet or the MOG price list.');
    if (weekly) {
      const T = (n, s, basis, desc) => table(XLSX, weekly, n + ' Prices', 'Item #').forEach(r => {
        const b = basis(r), d = iso(r['List Date'] || r['Date Read']);
        if (b === 'L') lb.add(s + ':' + norm(r['Item #']));
        if (r['Price Unit'] !== 'EA') add(s, r['Item #'], desc ? desc(r) : r.Item, r.Pack, r.Price, b, 0, d);
        if (d > asOf.weekly) asOf.weekly = d;
      });
      T('Sysco', 'S', r => r['Price Unit'] === 'LB' ? 'L' : 'C'); T('Royal', 'R', () => 'C');
      T('GFI', 'G', r => r.Unit === 'LB' ? 'L' : 'C'); T('Halperns', 'H', () => '?');
      T('Fortune', 'N', r => r.Unit === 'LB' ? 'L' : 'C', r => r.Section + ', ' + r.Item);
      const V = { Sysco: 'S', Royal: 'R', GFI: 'G', Halperns: 'H', Fortune: 'N' };
      table(XLSX, weekly, 'Changes', 'Vendor').forEach(r => {
        const o = Object.keys(r).find(k => /^Old Price/.test(k)); if (V[r.Vendor] && r[o] > 0) moved.set(V[r.Vendor] + ':' + norm(r['Item #']), r[o]);
      });
    }
    if (mog) {
      const top = XLSX.utils.sheet_to_json(mog.Sheets.Summary || mog.Sheets['All Items'], { header: 1 }).slice(0, 3).flat().join(' ');
      asOf.mog = iso(top);
      const weeklyKeys = new Set(out.keys());
      table(XLSX, mog, 'All Items', 'Dist #').forEach(r => {
        const s = MOG[r.Distributor]; if (!s) return;
        const k = s + ':' + norm(r['Dist #']), pk = String(r['Pack Size'] ?? '').toUpperCase(); let b = 'C';
        if (lb.has(k) || BY_LB.has(k)) b = 'L';
        else if ((s === 'S' || s === 'G') && !weeklyKeys.has(k)) {
          const n = pk.match(/(\d+(?:\.\d+)?)\s*(?:LB|#)/);
          if (CATCH.test(pk)) b = 'L'; else if (s === 'G' && n && +n[1] >= 4 && /^\s*1\s*\//.test(pk) && r.Price / n[1] < 2.5) b = '?'; else if (n && +n[1] >= 4 && r.Price < 25 && MEATY.test(String(r['Item Description']).toUpperCase())) b = '?';
        }
        add(s, r['Dist #'], r['Item Description'], r['Pack Size'], r.Price, b, 1, asOf.mog);
      });
    }
    // A run with only one of the two files keeps the other file's last known rows.
    const before = new Map(((old && old.rows) || []).map(r => [r[0] + ':' + norm(r[1]), r]));
    if (old && old.rows && !(weekly && mog)) before.forEach((r, k) => { if (mog ? !r[6] : r[6]) { if (!out.has(k) || r[6]) out.set(k, r.slice()); } });
    if (old && old.asOf) { asOf.weekly = asOf.weekly || old.asOf.weekly; asOf.mog = asOf.mog || old.asOf.mog; }
    out.forEach((r, k) => { const b = before.get(k); if (b && b[7] === r[7] && b[4] === r[4]) { r[8] = b[8] ?? null; return; } const p = before.has(k) ? before.get(k)[4] : (!r[6] ? moved.get(k) : null); r[8] = p && Math.abs(p - r[4]) > .004 ? p : null; });
    return { asOf, rows: [...out.values()] };
  }
  root.MBSPrices = { build, norm };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.MBSPrices;
    if (require.main === module) {
      const XLSX = require('xlsx'), fs = require('fs'), [o, prev, ...f] = process.argv.slice(2);
      const res = build(XLSX, f.map(x => XLSX.readFile(x)), fs.existsSync(prev) ? JSON.parse(fs.readFileSync(prev)) : null);
      fs.writeFileSync(o, '{"asOf":' + JSON.stringify(res.asOf) + ',"rows":[\n' + res.rows.map(r => JSON.stringify(r)).join(',\n') + '\n]}');
      const n = {}; res.rows.forEach(r => n[r[0]] = (n[r[0]] || 0) + 1);
      console.log(JSON.stringify({ asOf: res.asOf, total: res.rows.length, bySource: n, moved: res.rows.filter(r => r[8]).length }));
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
