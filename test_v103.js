// test_v103.js — v1.0.3：接上前世道果立刻擬道號（輪迴道君／輪迴魔君）、混沌帝君與萬象天魔、金色進化一世一次、舊存檔補問道號
const X = require('../engine.js'), E = require('../data.js');
X.setData(E);
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('✗ ' + msg); } };
function rngOf(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r = rngOf(103);
const put = (st, id, roll) => { st.q = st.q.filter(c => c.t === 'msg'); st.q.unshift({ t: 'ev', id }); st.cur = null; X.advance(st, r); if (roll) st.cur.roll = roll; return st; };
const flush = st => { let g = 0; while (st.cur && (st.cur.t === 'msg' || st.cur.t === 'intro') && g++ < 30) X.choose(st, 'L', r); };
const fresh = (patch, role) => { const st = X.newGame(1); st.q = []; Object.assign(st, patch || {}); if (role) st.role = role; st.cur = null; X.advance(st, r); return st; };
const SECT = { k: 'sect', rank: 2 }, ROGUE = { k: 'rogue', rank: 0 }, DEMON = { k: 'demon', path: 'lone', hunted: true, traitor: true, rank: 0 };
const T = X.TBY;
// 走到「前世道果」那一張：上一世飛昇，這一世四題都答對
function toLeap(seed, role, name) {
  const rr = rngOf(seed);
  let st = X.newGame(1); st.name = '陸淵'; st.q = []; st.cur = null; X.advance(st, rr); X.devAscend(st, rr);
  while (st.cur.t !== 'end') X.choose(st, 'L', rr);
  st = X.rebirth(st, rr); st.name = name || '林照'; st.known = ['lunhuiz', 'hundun', 'qingxu']; X.advance(st, rr);
  let g = 0;
  while (!(st.cur.t === 'dark' && st.cur.n === 4) && g++ < 400) {
    const v = X.view(st);
    if (st.cur.t === 'dark') { X.choose(st, v.darkSide, rr); continue; }
    if (role && st.cur.t === 'ev') st.role = Object.assign({}, role);
    X.choose(st, v.L.lock ? 'R' : 'L', rr);
  }
  if (role) st.role = Object.assign({}, role);
  return st;
}

// ── 道號表 ──
{
  ok(T.lunhuiz.name === '輪迴道君' && T.lunhuiz.r === 2 && T.lunhuim.name === '輪迴魔君' && T.lunhuim.r === 2, '紫色道號：輪迴道君、輪迴魔君');
  ok(T.hundun.name === '混沌帝君' && T.hundun.r === 3 && T.hundun.from === 'lunhuiz' && T.wanxiang.name === '萬象天魔' && T.wanxiang.r === 3 && T.wanxiang.from === 'lunhuim', '金色道號：混沌帝君（由輪迴道君）、萬象天魔（由輪迴魔君）');
  ok(T.lunhuiz.camp === 'z' && T.lunhuim.camp === 'm', '輪迴道君收在正道、輪迴魔君收在魔道');
}

// ── 接上前世道果：立刻擬道號 ──
{
  const st = toLeap(11);
  ok(st.cur.t === 'dark' && st.cur.n === 4, '走到前世道果');
  const c0 = st.cards;
  X.choose(st, 'R', r);
  ok(st.realm === 7, '接上前世道果，直入大乘');
  const seen = [];
  let g = 0; while (st.cur.t === 'msg' && g++ < 5) { seen.push(st.cur.sp); X.choose(st, 'L', r); }
  ok(st.cur.t === 'sp' && st.cur.k === 'title' && st.cur.lp, '道果歸位的那段話之後，下一張就是擬道號（' + seen.join('、') + '）');
  ok(st.cur.o.includes('lunhuiz') && !st.cur.o.includes('defer') && !st.cur.o.includes('never'), '一邊必定是輪迴道君，沒有「暫不取道號」');
  const other = st.cur.o.find(id => id !== 'lunhuiz');
  ok(!!T[other] && T[other].camp === X.campOf(st) && T[other].r < 3, '另一邊是照常擬出的道號（' + T[other].name + '）');
  ok(/前世的道果/.test(X.view(st).tx), '卡面寫著道果歸位');
  const c1 = st.cards, res = X.choose(st, st.cur.o[0] === 'lunhuiz' ? 'L' : 'R', r);
  ok(st.title.id === 'lunhuiz' && st.cards === c1 && res.facts.includes('title:lunhuiz'), '選了輪迴道君：不耗壽命，記下取得');
  flush(st);
  let again = false; g = 0;
  while (g++ < 15 && !st.end) { if (st.cur.t === 'sp' && st.cur.k === 'title') again = true; X.choose(st, X.view(st).L.lock ? 'R' : 'L', r); flush(st); }
  ok(!again, '之後不會再問道號');
}
{
  const st = toLeap(12, DEMON);
  X.choose(st, 'R', r); flush(st);
  ok(st.cur.t === 'sp' && st.cur.k === 'title' && st.cur.o.includes('lunhuim') && !st.cur.o.includes('lunhuiz'), '魔修接上道果：一邊必定是輪迴魔君');
  ok(T[st.cur.o.find(id => id !== 'lunhuim')].camp === 'm', '另一邊是魔道的道號');
}
{
  const st = toLeap(13, ROGUE);
  X.choose(st, 'R', r); flush(st);
  ok(st.cur.o.includes('lunhuiz') && T[st.cur.o.find(id => id !== 'lunhuiz')].camp === 's', '散修接上道果：輪迴道君，另一邊是散修的道號');
  const n = fresh({ realm: 2, top: 2 }, SECT); n.name = '無名';
  n.q = [{ t: 'sp', k: 'title', lp: 1 }]; n.cur = null; X.advance(n, r);
  ok(n.cur.o.includes('wuming') && n.cur.o.includes('lunhuiz'), '沒取名：另一邊是無名劍客');
}
// 已經有道號（上古傳承）時接上道果：可以保留
{
  const st = fresh({ realm: 4, top: 4, pool: 3000 }, SECT); st.title = { id: 'qingxu', inh: true };
  st.q = [{ t: 'sp', k: 'title', lp: 1 }]; st.cur = null; X.advance(st, r);
  ok(st.cur.o.includes('qingxu') && st.cur.o.includes('lunhuiz') && /保留/.test(X.view(st)[st.cur.o[0] === 'qingxu' ? 'L' : 'R'].t), '已有道號：可以保留，或改成輪迴道君');
  X.choose(st, st.cur.o[0] === 'qingxu' ? 'L' : 'R', r);
  ok(st.title.id === 'qingxu' && st.title.inh, '保留：道號和「承自上古傳承」都不變');
}

// ── 只有接上道果才拿得到；不會被上古傳承傳下去 ──
{
  let hit = 0;
  for (let i = 0; i < 300; i++) { const s = fresh({ realm: 4, top: 4, pool: 2000, dan: 30, sha: 30, items: { mirror: { d: 3 } } }, [SECT, ROGUE, DEMON][i % 3]); s.name = i % 2 ? '無名' : '葉蕭林'; s.q = [{ t: 'sp', k: 'title' }]; s.cur = null; X.advance(s, r); if (s.cur.o.some(id => T[id] && T[id].leap)) hit++; }
  ok(hit === 0, '化神照常擬道號時，不會出現輪迴道君、輪迴魔君');
  const a = fresh({ life: 2, known: ['lunhuiz', 'hundun', 'qingxu'] }, SECT); a.name = '陸淵';
  const b = fresh({ life: 2, known: ['lunhuim', 'wanxiang', 'modao'] }, DEMON); b.name = '陸淵';
  ok(JSON.stringify(X.inheritCands(a)) === '["qingxu"]' && JSON.stringify(X.inheritCands(b)) === '["modao"]', '上古傳承不會傳下輪迴一脈');
}

// ── 金色進化：沿用既有事件；一世只有一次機會 ──
{
  const st = fresh({ realm: 7, top: 7, pool: 20000 }, SECT); st.title = { id: 'lunhuiz', inh: false };
  put(st, 'k_wait', { R: 0 });
  ok(/輪迴道君/.test(X.view(st).tx), '輪迴道君遇到等了六千年的中年人：他叫得出你的道號');
  X.choose(st, 'R', r);
  ok(st.title.id === 'hundun' && [st.cur, ...st.q].some(c => c && c.t === 'msg' && /混沌帝君/.test(c.tx)), '請他進來，喚醒前世的記憶：輪迴道君進化成混沌帝君');
  const s2 = fresh({ realm: 7, top: 7, pool: 20000 }, SECT); s2.title = { id: 'lunhuiz', inh: false };
  put(s2, 'k_wait'); X.choose(s2, 'L', r); flush(s2);
  ok(s2.flags['evo:hundun'], '閉門不見：這一世的機會就用掉了');
  put(s2, 'k_wait', { R: 0 }); X.choose(s2, 'R', r); flush(s2);
  ok(s2.title.id === 'lunhuiz', '之後再遇到、就算請進來喚醒記憶，也不會進化了');
  const s3 = fresh({ realm: 7, top: 7, pool: 20000 }, SECT); s3.title = { id: 'lunhuiz', inh: false };
  put(s3, 'k_wait', { R: 1 }); X.choose(s3, 'R', r); flush(s3);
  ok(s3.title.id === 'lunhuiz' && s3.flags['evo:hundun'], '請進來的是前世的仇家：沒有進化，機會也用掉了');
  const s4 = fresh({ realm: 7, top: 7, pool: 20000 }, ROGUE); s4.title = { id: 'lunhuiz', inh: false };
  put(s4, 'k_wait', { R: 0 }); X.choose(s4, 'R', r);
  ok(s4.title.id === 'hundun', '散修的輪迴道君也能進化（輪迴一脈只分正魔）');
  const s5 = fresh({ realm: 7, top: 7, pool: 20000 }, Object.assign({}, DEMON)); s5.title = { id: 'lunhuiz', inh: false };
  put(s5, 'k_wait', { R: 0 }); X.choose(s5, 'R', r);
  ok(s5.title.id === 'lunhuiz', '輪迴道君之後入了魔：走不了混沌帝君');
  const s6 = fresh({ realm: 7, top: 7, pool: 20000 }, SECT); s6.title = { id: 'qingxu', inh: false };
  put(s6, 'k_wait', { R: 0 });
  ok(!/清虛子|輪迴/.test(X.view(s6).tx), '其他道號遇到中年人：照原本的文字');
  X.choose(s6, 'R', r);
  ok(s6.title.id === 'qingxu' && !s6.flags['evo:hundun'], '其他道號請他進來：什麼也不會變');
  const m = fresh({ realm: 7, top: 7, pool: 20000 }, Object.assign({}, DEMON)); m.title = { id: 'lunhuim', inh: false };
  put(m, 'd_soul', { R: 0 });
  ok(/前世的氣息/.test(X.view(m).tx), '輪迴魔君遇到神魔殘魂：它們認得你前世的氣息');
  X.choose(m, 'R', r);
  ok(m.title.id === 'wanxiang', '坐收漁利、兩者皆吞：輪迴魔君進化成萬象天魔');
  const m2 = fresh({ realm: 7, top: 7, pool: 20000 }, Object.assign({}, DEMON)); m2.title = { id: 'lunhuim', inh: false };
  put(m2, 'd_soul'); X.choose(m2, 'L', r); flush(m2);
  put(m2, 'd_soul', { R: 0 }); X.choose(m2, 'R', r);
  ok(m2.title.id === 'lunhuim', '第一次選了助魔噬神：之後就吞不成萬象天魔');
  // 一世一次也套用到其他金色進化
  const w = fresh({ realm: 5, top: 5, pool: 4000, items: { taie: { d: 0 } } }, SECT); w.title = { id: 'wenjian', inh: false };
  put(w, 'z_jianling', { R: 1 }); X.choose(w, 'R', r); flush(w);
  ok(w.flags['evo:taiezun'] && w.used.z_jianling, '劍靈打輸：這一世沒機會了');
}

// ── 舊存檔：接上前世道果之後一直沒有道號，讀檔時補上 ──
{
  const old = JSON.parse(JSON.stringify(X.newGame(2)));
  Object.assign(old, { realm: 7, top: 7, cards: 40, pool: 12000, hist: [{ r: 1 }, { r: 2 }, { r: 7, leap: true }], q: [], cur: { t: 'ev', id: 'k_cub', hi: 0 } });
  delete old.tAsk; delete old.title; delete old.known;
  X.advance(old, r);
  ok(old.cur.t === 'ev' && old.q[0] && old.q[0].t === 'sp' && old.q[0].k === 'title' && old.q[0].lp, '讀檔：眼前這張照常，下一張補上擬道號');
  X.choose(old, 'L', r); flush(old);
  ok(old.cur.t === 'sp' && old.cur.k === 'title' && old.cur.o.includes('lunhuiz'), '補上的那一張也有輪迴道君');
  X.choose(old, 'L', r);
  X.advance(old, r);
  ok(old.title && ![old.cur, ...old.q].some(c => c && c.t === 'sp' && c.k === 'title'), '選完就不會再補');
  const done = JSON.parse(JSON.stringify(X.newGame(2)));
  Object.assign(done, { realm: 7, top: 7, hist: [{ r: 7, leap: true }], title: { id: 'modao', inh: false }, tAsk: 2, q: [], cur: null });
  X.advance(done, r);
  ok(!(done.cur.t === 'sp' && done.cur.k === 'title'), '已經有道號的存檔不會再補');
  const trib = JSON.parse(JSON.stringify(X.newGame(2)));
  Object.assign(trib, { realm: 8, top: 8, hist: [{ r: 7, leap: true }], q: [], cur: { t: 'trib', n: 1 } });
  X.advance(trib, r);
  ok(!trib.q.some(c => c.t === 'sp' && c.k === 'title'), '天劫進行中的存檔不插擬道號');
}

console.log(`\n通過 ${pass} 項，失敗 ${fail} 項`);
process.exit(fail ? 1 : 0);
