const X = require('../engine.js'), E = require('../data.js'); X.setData(E);
const BY = Object.fromEntries(E.map(e => [e.id, e]));
const src = require('fs').readFileSync(__dirname + '/sim.js', 'utf8').split('function play')[0]
  .replace("const XX = require('../engine.js');", 'const XX = X;').replace("const EVENTS = require('../data.js');", '').replace('XX.setData(EVENTS);', '');
eval(src.replace(/^const /gm, 'var '));
let bad = [], seen = { sectAsRogue: 0, huntNotHunted: 0, rankOut: 0 }, stats = { rankEv: {}, rogueEv: 0, huntEv: 0, pardonThenHunt: 0 };
for (let g = 0; g < 2000; g++) {
  const r = rngOf(500 + g), st = X.newGame(1); X.advance(st, r);
  let pardoned = false, guard = 0;
  while (!(st.end && st.cur.t === 'end') && guard++ < 3000) {
    const c = st.cur;
    if (c.t === 'ev') {
      const e = BY[c.id], R = st.role;
      if (e.who === 'sect' && R.k !== 'sect') seen.sectAsRogue++, bad.push(`${c.id} 出現在散修身上`);
      if (e.hunted && !R.hunted) seen.huntNotHunted++, bad.push(`${c.id} 出現在未被追殺時`);
      if (e.rank && R.k === 'sect' && (R.rank < e.rank[0] || R.rank > e.rank[1])) seen.rankOut++, bad.push(`${c.id} 出現在 ${X.RANKS[R.rank]}`);
      if (e.who === 'sect' && e.rank) stats.rankEv[c.id] = (stats.rankEv[c.id] || 0) + 1;
      if (e.who === 'rogue') stats.rogueEv++;
      if (e.hunted && e.who === 'rogue') { stats.huntEv++; if (pardoned) stats.pardonThenHunt++; }
    }
    const v = X.view(st), res = X.choose(st, POLICIES.normal(st, v, r), r);
    if (res.facts && res.facts.includes('pardon')) pardoned = true;
    if (res.facts && res.facts.includes('defect')) pardoned = false;
  }
}
console.log('違規：', bad.length ? bad.slice(0, 5) : '無', JSON.stringify(seen));
console.log('赦免後仍被追殺：', stats.pardonThenHunt, '次｜散修事件', stats.rogueEv, '次｜追殺事件', stats.huntEv, '次');
console.log('職位事件出現次數：', Object.entries(stats.rankEv).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join('、'));
// 成就：檢查幾個需要特定條件的
const st = X.newGame(1); X.advance(st, Math.random);
st.cur = { t: 'ev', id: 'q_steal' }; st.realm = 1; X.advance(st, Math.random);
let res = X.choose(st, 'R', Math.random); console.log('叛逃後：', X.roleName(st), '｜成就', X.achCheck(st, res.facts).filter(a => ['defect'].includes(a)));
st.cur = { t: 'ev', id: 't_judge', roll: { R: 0 } }; st.stone = 0; res = X.choose(st, 'R', Math.random);
console.log('擊敗執法長老後：', X.roleName(st), '｜成就', X.achCheck(st, res.facts).filter(a => ['escape', 'pardon'].includes(a)));
