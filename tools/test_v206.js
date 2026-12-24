// test_v206.js — v2.0.6：金色道號的前身提示卡、進化方向（金光）、錯失提示、點名號看得到晉升條件
const X = require('../engine.js'), E = require('../data.js');
X.setData(E);
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('✗ ' + msg); } };
function rngOf(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r = rngOf(206);
const put = (st, id, roll) => { st.q = st.q.filter(c => c.t === 'msg'); st.q.unshift({ t: 'ev', id }); st.cur = null; X.advance(st, r); if (roll) st.cur.roll = roll; return st; };
const fresh = (patch, role) => { const st = X.newGame(1); st.q = []; Object.assign(st, patch || {}); if (role) st.role = role; st.cur = null; X.advance(st, r); return st; };
const SECT = { k: 'sect', rank: 2 }, ROGUE = { k: 'rogue', rank: 0 }, CULT = { k: 'demon', path: 'cult', rank: 0, hunted: true, traitor: false };
const DEMON = { k: 'demon', path: 'lone', hunted: true, traitor: true, rank: 0 };
const msgs = st => [st.cur, ...st.q].filter(c => c && c.t === 'msg');
const golds = st => msgs(st).filter(c => c.sp === '金色道號');

// ── 1. 提示文字：每個前身都有一段，同時提到前身和金色道號 ──
{
  const preds = X.TITLES.filter(t => t.evo);
  ok(preds.length === 12, '金色道號的前身共 12 個');
  for (const T of preds) {
    const G = X.TBY[T.evo], h = X.EVO_HINT[G.id] || '';
    ok(h.includes(T.name) && h.includes(G.name), `提示同時提到「${T.name}」和「${G.name}」`);
    ok(/一世只有一次機會。$/.test(h), `「${G.name}」的提示說明一世只有一次機會`);
    ok(h.length <= 80, `「${G.name}」的提示不超過 80 字（${h.length}）`);
  }
  ok(Object.keys(X.EVO_HINT).every(id => X.TBY[id] && X.TBY[id].r === 3), '提示只給金色道號');
}

// ── 2. 化神擬道號：選了前身，多一張不耗歲月的提示；選別的就沒有 ──
{
  let got = 0, other = 0;
  for (let i = 0; i < 30; i++) {
    const z = fresh({ realm: 4, top: 4, pool: 2000, items: { mirror: { d: 3 } } }, SECT); z.name = '陸淵';
    z.q = [{ t: 'sp', k: 'title' }]; z.cur = null; X.advance(z, r);
    const side = z.cur.o[0] === 'tianji' ? 'L' : z.cur.o[1] === 'tianji' ? 'R' : null;
    if (!side) continue;
    const y0 = z.years, c0 = z.cards;
    X.choose(z, side, r);
    const m = msgs(z), i0 = m.findIndex(c => /稱你為「天機子」/.test(c.tx)), hint = m.findIndex(c => c.sp === '金色道號');
    if (z.title.id === 'tianji' && i0 >= 0 && hint === i0 + 1 && /天衍道君/.test(m[hint].tx) && m[hint].g === '金') got++;
    // 提示卡不耗歲月
    let g = 0; while (z.cur && z.cur.t === 'msg' && g++ < 10) X.choose(z, 'L', r);
    if (z.years !== y0 || z.cards !== c0) got = -99;
    const y = fresh({ realm: 4, top: 4, pool: 2000, items: { mirror: { d: 3 } } }, SECT);
    y.q = [{ t: 'sp', k: 'title' }]; y.cur = null; X.advance(y, r);
    const os = y.cur.o[0] === 'tianji' ? 'R' : 'L';
    X.choose(y, os, r);
    if (!X.TBY[y.title.id].evo && !golds(y).length) other++;
  }
  ok(got === 30, `選了天機子：「稱你為天機子」之後接著一張金色道號的提示，而且不耗歲月（${got}/30）`);
  ok(other > 0, `選了不是前身的道號：沒有提示（${other} 次）`);
  // 推辭、延後：沒有提示
  const d = fresh({ realm: 4, top: 4, pool: 2000 }, SECT);
  d.q = [{ t: 'sp', k: 'title', fin: 1 }]; d.cur = null; X.advance(d, r);
  const ns = d.cur.o.indexOf('never'); if (ns >= 0) X.choose(d, ns ? 'R' : 'L', r);
  ok(!golds(d).length, '推辭道號：沒有提示');
}

// ── 3. 輪迴道君（佛門弟子會離開佛門）、上古傳承：一樣有提示 ──
{
  const f = fresh({ realm: 7, top: 7, pool: 20000 }, { k: 'sect', s: 'fo', rank: 0 });
  X.joinSect(f, 'fo');
  f.q = [{ t: 'sp', k: 'title', o: ['lunhuiz', 'liaochen'] }]; f.cur = null; X.advance(f, r);
  const side = f.cur.o[0] === 'lunhuiz' ? 'L' : 'R';
  X.choose(f, side, r);
  const m = msgs(f), leave = m.findIndex(c => /離開了佛門/.test(c.tx)), hint = m.findIndex(c => c.sp === '金色道號');
  ok(f.title.id === 'lunhuiz' && !X.isFo(f) && hint > leave && leave >= 0 && /混沌帝君/.test(m[hint].tx), '正佛選了輪迴道君：先離開佛門，再收到混沌帝君的提示');
  const p0 = X.CFG.inherit.p; X.CFG.inherit.p = 1;
  const a = fresh({ life: 2, realm: 2, top: 2, pool: 700, xiu: 100, dao: 100, stone: 60, known: ['tianmo'] }, Object.assign({}, DEMON)); a.name = '陸淵';
  a.q = [{ t: 'bt' }]; a.cur = null; X.advance(a, r); X.choose(a, 'L', r);
  let g = 0; while (a.cur && a.cur.t === 'msg' && g++ < 30) X.choose(a, 'L', r);
  a.sched.forEach(s => { if (s.sp === 'inherit') s.at = a.cards; }); a.q = []; a.cur = null; X.advance(a, r);
  ok(a.cur.t === 'sp' && a.cur.k === 'inherit', '進入元嬰：遇到上古傳承');
  X.choose(a, 'R', r);
  const am = msgs(a), ai = am.findIndex(c => /從此，你就是「魔道子」/.test(c.tx));
  ok(a.title.id === 'modao' && ai >= 0 && am[ai + 1] && am[ai + 1].sp === '金色道號' && /天魔子/.test(am[ai + 1].tx), '承了魔道子：傳承的話之後接著天魔子的提示');
  X.CFG.inherit.p = p0;
}

// ── 4. 進化的方向：帶著前身、同一個陣營、機會還在，才標出那一邊 ──
{
  const t = fresh({ realm: 5, top: 5, pool: 4000, items: { mirror: { d: 3 } } }, SECT); t.title = { id: 'tianji', inh: false };
  put(t, 'z_kuitian');
  ok(X.view(t).evoSide === 'R', '窺天：以鏡窺天那一邊會進化（R）');
  const w = fresh({ realm: 5, top: 5, pool: 4000 }, Object.assign({}, CULT)); w.title = { id: 'wanmo', inh: false };
  put(w, 'm_wanmo');
  ok(X.view(w).evoSide === 'L', '萬魔朝宗：登上王座那一邊會進化（L）');
  const k = fresh({ realm: 6, top: 6, pool: 9000 }, SECT); put(k, 'k_wait');
  ok(!X.view(k).evoSide, '沒有輪迴道君的人遇到等了六千年的故人：不標方向');
  k.title = { id: 'lunhuiz', inh: false };
  ok(X.view(k).evoSide === 'R', '輪迴道君遇到故人：請他進來那一邊（R）');
  k.flags['evo:hundun'] = 1;
  ok(!X.view(k).evoSide, '這一世的機會用掉了：不再標方向');
  const c = fresh({ realm: 5, top: 5, pool: 4000, items: { mirror: { d: 3 } } }, ROGUE); c.title = { id: 'tianji', inh: false };
  put(c, 'z_kuitian');
  ok(!X.view(c).evoSide, '換了陣營（散修帶著天機子）：不標方向');
  const n = fresh({ realm: 5, top: 5, pool: 4000 }, SECT); n.title = { id: 'tianji', inh: false }; put(n, 'z_jianling');
  ok(!X.view(n).evoSide, '帶著別的前身遇到劍靈：不標方向');
  // 一般事件、訊息卡、突破卡都沒有方向
  const e = fresh({ realm: 2, top: 2, pool: 700 }, SECT); e.title = { id: 'tianji', inh: false };
  let any = false; for (let i = 0; i < 200; i++) { e.cur = null; e.q = []; e.recent = []; X.advance(e, r); if (X.view(e).evoSide) any = true; }
  ok(!any, '金丹期的一般事件：不會標方向');
}

// ── 5. 錯失：選了另一邊、或賭輸，都排一張不耗歲月的提示；進化成功就沒有 ──
{
  const mk = () => { const t = fresh({ realm: 5, top: 5, pool: 4000, items: { mirror: { d: 3 } } }, SECT); t.title = { id: 'tianji', inh: false }; return t; };
  const a = put(mk(), 'z_kuitian', { R: 1 }), y0 = a.years;
  X.choose(a, 'L', r);
  const ga = golds(a);
  ok(ga.length === 1 && /^你沒有踏出那一步。/.test(ga[0].tx) && /天衍道君/.test(ga[0].tx) && /天機子/.test(ga[0].tx), '收起鏡子：提示這一世與天衍道君無緣');
  ok(a.flags['evo:tianyan'] && a.title.id === 'tianji', '機會用掉了，道號還是天機子');
  const y1 = a.years; let g = 0; while (a.cur && a.cur.t === 'msg' && g++ < 10) X.choose(a, 'L', r);
  ok(a.years === y1 && y1 > y0, '錯失的提示卡不耗歲月（事件本身照常耗歲月）');
  const b = put(mk(), 'z_kuitian', { R: 1 });
  X.choose(b, 'R', r);
  const mb = msgs(b), out = mb.findIndex(c => /七竅流血/.test(c.tx)), miss = mb.findIndex(c => c.sp === '金色道號');
  ok(miss > out && out >= 0 && /^功虧一簣。/.test(mb[miss].tx), '窺天失敗：先交代結果，再提示功虧一簣');
  const c = put(mk(), 'z_kuitian', { R: 0 });
  X.choose(c, 'R', r);
  ok(c.title.id === 'tianyan' && !golds(c).length && msgs(c).some(m => /稱你為「天衍道君」/.test(m.tx)), '窺天成功：進化，沒有錯失的提示');
  const w = fresh({ realm: 5, top: 5, pool: 4000 }, Object.assign({}, CULT)); w.title = { id: 'wanmo', inh: false };
  put(w, 'm_wanmo'); X.choose(w, 'R', r);
  ok(golds(w).length === 1 && /^你沒有踏出那一步。/.test(golds(w)[0].tx) && /萬魔天尊/.test(golds(w)[0].tx), '把萬魔打發走：提示與萬魔天尊無緣');
  const k = fresh({ realm: 6, top: 6, pool: 9000 }, SECT); put(k, 'k_wait', { R: 1 }); X.choose(k, 'R', r);
  ok(!golds(k).length, '沒有輪迴道君的人請故人進來：沒有錯失的提示');
  const d = fresh({ realm: 6, top: 6, pool: 9000 }, SECT); d.title = { id: 'lunhuiz', inh: false }; d.flags['evo:hundun'] = 1;
  put(d, 'k_wait', { R: 1 }); X.choose(d, 'R', r);
  ok(!golds(d).length, '機會早就用掉了：不再提示');
  // 錯失提示接在下一張事件之前（無名劍客：直接進化的選項，選另一邊）
  const nm = fresh({ realm: 5, top: 5, pool: 4000, flags: { bigwin: 1 } }, SECT); nm.title = { id: 'wuming', inh: false };
  put(nm, 'z_noname'); X.choose(nm, 'L', r);
  const mn = msgs(nm);
  ok(mn.length === 2 && /隨口編了個名字/.test(mn[0].tx) && /無名天尊/.test(mn[1].tx) && /無名劍客/.test(mn[1].tx), '隨口報名字：先交代結果，再提示與無名天尊無緣');
}

// ── 6. 點名號：自己擬到的前身也看得到晉升條件；錯過了會註明 ──
{
  const t = fresh({ realm: 5, top: 5, pool: 4000, items: { mirror: { d: 3 } } }, SECT); t.title = { id: 'tianji', inh: false };
  const i0 = X.titleInfo(t);
  ok(i0.evo && i0.evo.name === '天衍道君' && !i0.evo.miss, '自己擬到的天機子：看得到晉升成天衍道君的條件');
  put(t, 'z_kuitian'); X.choose(t, 'L', r);
  ok(X.titleInfo(t).evo.miss, '收起鏡子之後：註明這一世已經錯過');
  const s = fresh({ realm: 5, top: 5, pool: 4000 }, SECT); s.title = { id: 'qingxu', inh: false };
  ok(!X.titleInfo(s).evo && !X.titleInfo(s).top, '不是前身的道號：沒有晉升條件');
}

console.log(`v2.0.6：通過 ${pass}，失敗 ${fail}`);
if (fail) process.exit(1);
