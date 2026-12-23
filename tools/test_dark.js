const X = require('../engine.js'); X.setData(require('../data.js'));
const src = require('fs').readFileSync(__dirname + '/sim.js', 'utf8').split('function play')[0]
  .replace("const XX = require('../engine.js');", 'const XX = X;').replace("const EVENTS = require('../data.js');", '').replace('XX.setData(EVENTS);', '');
eval(src.replace(/^const /gm, 'var '));
function run(seed, wrongAt) {
  const r = rngOf(seed);
  let st = X.newGame(3); X.advance(st, r);
  X.devAscend(st, r);
  const legacyCard = X.view(st).tx;
  while (st.cur.t !== 'end') X.choose(st, 'L', r);
  st = X.rebirth(st, r); X.advance(st, r);
  const log = []; let g = 0;
  while (!(st.end && st.cur.t === 'end') && g++ < 400) {
    const c = st.cur;
    if (c.t === 'dark') {
      const v = X.view(st), n = c.n;
      const side = n < 4 ? (n === wrongAt ? (v.darkSide === 'L' ? 'R' : 'L') : v.darkSide) : 'R';
      log.push(`#${n} ${X.REALMS[st.realm]}期 第${st.cards}張卡：${v.sp}｜${v.L.t} / ${v.R.t} → 選${side === v.darkSide || n === 4 ? '對' : '錯'}`);
      const res = X.choose(st, side, r);
      if (res.notes.length) log.push('   提示：' + res.notes.join('，'));
      const m = X.memo(st); log.push(`   記錄：[${m.list.map(i => i.g).join(' ')}] ok=${m.ok}` + (n === 4 ? `  → ${X.REALMS[st.realm]}期，壽元 ${Math.round(st.pool)}/${X.cap(st.realm)}，下一張：${st.cur.tx || st.cur.t}` : ''));
      if (!m.ok && n !== 4) log.push('   下一張：' + (st.cur.tx || ''));
      if (n === 4) break;
      continue;
    }
    const v = X.view(st);
    X.choose(st, POLICIES.normal(st, v, r), r);
    if (st.dark && !st.dark.ok && st.realm >= 3) break;
  }
  return { legacyCard, log, st };
}
let a = run(11, -1);
console.log('【人間遺念】' + a.legacyCard + '\n' + a.log.join('\n'));
console.log('\n【第 3 題答錯】'); let b = run(12, 2); console.log(b.log.join('\n'));
console.log('之後還出現暗線卡嗎？', b.st.dark.ok ? '是' : '否（ok=false，不再抽）');
// 統計：一般玩家在這一世，四題分別在哪個境界、第幾張卡出現
const at = [[], [], [], []]; let reached = 0;
for (let i = 0; i < 300; i++) { const z = run(100 + i, -1); z.log.filter(l => l.startsWith('#') && !l.startsWith('#4')).forEach(l => { const n = +l[1]; at[n].push(l.split(' ')[1]); }); if (z.log.some(l => l.startsWith('#4'))) reached++; }
at.forEach((a, n) => { const c = {}; a.forEach(x => c[x] = (c[x] || 0) + 1); console.log(`第 ${n + 1} 題出現在：`, JSON.stringify(c)); });
console.log(`300 局中走到「前世道果」：${reached} 局（其餘是在途中壽終）`);
