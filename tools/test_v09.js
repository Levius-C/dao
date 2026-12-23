// test_v09.js — 逐條驗證 v0.9 的 14 項規則調整
const X = require('../engine.js'), E = require('../data.js');
X.setData(E);
const BY = Object.fromEntries(E.map(e => [e.id, e]));
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('✗ ' + msg); } };
function rngOf(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r = rngOf(7);
// 把某張事件卡放到眼前（會先擲好機率結果）
const put = (st, id, roll) => { st.q = st.q.filter(c => c.t === 'msg'); st.q.unshift({ t: 'ev', id }); st.cur = null; X.advance(st, r); if (roll) st.cur.roll = roll; if (st.cur.t !== 'ev' || st.cur.id !== id) { st.cur = { t: 'ev', id, hi: 0, roll: roll || {} }; } return st; };
const flush = st => { let g = 0; while (st.cur && (st.cur.t === 'msg' || st.cur.t === 'intro') && g++ < 30) X.choose(st, 'L', r); };
const fresh = (patch) => { const st = X.newGame(1); st.q = []; Object.assign(st, patch || {}); X.advance(st, r); return st; };

// 1. 每境卡數：正道 25、魔修 20、奪舍 22／17
{
  const st = fresh({ realm: 3, top: 3, pool: 800 });
  ok(Math.abs(X.perOf(st) - 400 / 25) < 1e-9, '正道元嬰每張卡 16 年');
  st.role = { k: 'demon', path: 'lone' };
  ok(Math.abs(X.perOf(st) - 400 / 20) < 1e-9, '魔修元嬰每張卡 20 年');
  st.duo = { cap: 20000, seen: {} };
  ok(Math.abs(X.perOf(st) - 400 / 17) < 1e-9, '奪舍魔修每張卡 400/17 年');
  st.role = { k: 'rogue', rank: 0 };
  ok(Math.abs(X.perOf(st) - 400 / 22) < 1e-9, '奪舍正道每張卡 400/22 年');
  ok(JSON.stringify(X.CFG.btFail) === JSON.stringify({ x: -25, d: -20, l: -3 }), '突破失敗懲罰不變');
}
// 2. 元嬰之前少折壽
{
  const st = fresh({ realm: 1, top: 1, pool: 200 });
  const e = X.effOf(st, BY.g_retreat.R, BY.g_retreat);
  ok(e.l === 0 && e.d < 0, '築基期「閉死關」不折壽（改扣一點道心）');
  st.realm = 3;
  ok(X.effOf(st, BY.g_retreat.R, BY.g_retreat).l < 0, '元嬰期「閉死關」照樣折壽');
  ok(BY.g_hurt.minR === 3, '「鬥法餘波」移到元嬰之後');
}
// 3. 菩提珠
{
  const st = fresh({ realm: 2, top: 2, pool: 400 });
  // 第三次善緣回報起，收下謝禮時才可能夾著菩提珠；卡面、選項、預覽都和一般回報一樣，結算後才知道
  put(st, 'c_pig');
  ok(X.view(st).R.t === '收下靈芝', '第一次善緣回報：收下靈芝');
  st.cur.ir = { R: true }; X.choose(st, 'R', r); flush(st);
  ok(!st.items.bodhi, '前兩次回報不會有菩提珠');
  put(st, 'c_loan'); X.choose(st, 'L', r); flush(st);
  ok(st.karma === 2, '選左（婉拒謝禮）也算完成一次善緣');
  put(st, 'c_youth');
  const v3 = X.view(st);
  ok(!/菩提珠/.test(v3.tx + v3.R.t + v3.R.notes.join('')), '第三次回報的卡面、選項、預覽都不提菩提珠');
  ok(JSON.stringify(v3.R.dots) === JSON.stringify(X.dots(st, BY.c_youth.Rx, BY.c_youth)), '預覽的屬性點和一般回報一樣');
  st.cur.ir = { R: false }; X.choose(st, 'R', r); flush(st);
  ok(!st.items.bodhi && st.karma === 3, '第三次回報沒擲中，就沒有菩提珠');
  put(st, 'c_girl'); st.cur.ir = { R: true }; X.choose(st, 'R', r);
  ok([st.cur, ...st.q].some(c => c && c.t === 'msg' && /夾著|掛著|奉上|交到|塞給|叼來|銜來|滾出|取出/.test(c.tx)), '擲中時，結算後才說謝禮裡夾著菩提珠');
  flush(st);
  ok(!!st.items.bodhi && st.items.bodhi.d === 3, '得到菩提珠，撐三個境界');
  put(st, 'c_dog');
  ok(X.view(st).R.t === '收下古經' && !X.choiceOf(st, 'R').gain, '已得到菩提珠，後續回報只給功法');
  ok(X.newGame(2).karma === 0, '新的一世從零算起');
  // 道心下降減輕一級
  const o = { d: -10 };
  ok(X.effOf(st, o, null).d === -8, '持有菩提珠，道心 -10 減輕為 -8');
  // 衝關失敗時擋下
  st.xiu = 100; st.dao = 100; st.stone = 0; st.q = [{ t: 'bt' }]; st.cur = null; X.advance(st, r);
  st.cur.roll = { R: 1 };   // 讓直接衝關失敗
  const before = st.realm;
  X.choose(st, 'R', r);
  ok(st.realm === before + 1 && !st.items.bodhi, '衝關失敗時菩提珠擋下並破境，然後碎掉');
  // 一世只得到一次
  put(st, 'c_weak');
  ok(!X.choiceOf(st, 'R').gain, '一世只能得到一次菩提珠');
  // 捏碎直接晉升
  const s2 = fresh({ realm: 2, top: 2, pool: 400 });
  s2.items.bodhi = { d: 3 }; s2.got.bodhi = 1;
  put(s2, 'g_pill');
  const res = X.useBodhi(s2, r);
  ok(res.ok && s2.realm === 3 && !s2.items.bodhi, '捏碎菩提珠直接晉升');
  ok(s2.q.some(c => c.t === 'ev' && c.id === 'g_pill') || (s2.cur.t === 'ev' && s2.cur.id === 'g_pill') || s2.cur.t === 'msg', '原本那張卡還在');
  // 三個境界後消失；入魔即碎；帶入輪迴
  const s3 = fresh({ realm: 2, top: 2, pool: 400, xiu: 100, dao: 100 });
  s3.items.bodhi = { d: 3 };
  for (let i = 0; i < 3; i++) { s3.q = [{ t: 'bt' }]; s3.cur = null; s3.stone = 100; X.advance(s3, r); X.choose(s3, 'L', r); }
  ok(!s3.items.bodhi && s3.realm === 5, '菩提珠走過三個境界後消失');
  const s4 = fresh({ realm: 1, top: 1, pool: 200, mo: 5, xiu: 100, dao: 100 });
  s4.items.bodhi = { d: 3 }; s4.q = [{ t: 'bt' }]; s4.cur = null; X.advance(s4, r);
  X.choose(s4, 'L', r);
  ok(X.isDemon(s4) && !s4.items.bodhi, '血祭入魔，菩提珠碎掉');
  const s5 = fresh({ realm: 4 }); s5.items.bodhi = { d: 2 }; s5.end = { kind: 'age' };
  const ns = X.rebirth(s5, r);
  ok(ns.items.bodhi && ns.items.bodhi.d === 2, '菩提珠帶入輪迴');
}
// 4. 太阿劍
{
  const st = fresh({ realm: 1, top: 1, pool: 200 });
  put(st, 'a_bully', { R: 0 });                     // 築基後第一次打鬥賭局，贏了
  X.choose(st, 'R', r); flush(st);
  ok(!!st.items.taie, '築基後第一次打鬥賭局獲勝，得到太阿劍');
  // 打鬥勝算（使用者 12/22）：修為 − 對手實力 + 50，最低 5%；太阿劍再加 25%
  put(st, 'b_leak', {}); st.cur.foe = { R: '中期' }; st.xiu = 50;
  const v = X.view(st);
  ok(v.R.notes.some(n => /對手：築基中期｜勝算約 75%（含太阿劍 \+25%）/.test(n)), '往右滑看得到對手實力與勝算（含太阿劍）');
  ok(X.choiceOf(st, 'R').rand[0].p === 0.75, '修為五成、對手中期、持太阿劍：勝算 75%');
  st.xiu = 75;
  ok(X.choiceOf(st, 'R').rand[0].p === 1, '持太阿劍、修為七成五、對手中期：必勝');
  const nk = fresh({ realm: 2, top: 2, pool: 400 });
  const P = (xiu, stage) => { nk.xiu = xiu; return X.fightP(nk, stage); };
  ok(P(50, '中期') === 0.5 && P(50, '初期') === 0.7 && P(50, '後期') === 0.3 && P(50, '大圓滿') === 0.1, '沒有太阿劍：對手中期時勝算等於修為，初期多兩成、後期少兩成、大圓滿少四成');
  ok(P(0, '大圓滿') === 0.05 && P(100, '初期') === 1, '勝算最低 5%、最高 100%');
  put(nk, 'b_leak', {});
  ok(['中期', '後期', '大圓滿'].includes(nk.cur.foe.R), '強敵的實力在卡片出現時就決定（中期到大圓滿）');
  const f0 = nk.cur.foe.R; X.view(nk); X.view(nk);
  ok(nk.cur.foe.R === f0, '同一張卡的對手實力不會變');
  ok(!X.view(nk).R.notes.some(n => /照不透/.test(n)), '打鬥勝算看得到，不再是吉凶各半');
  const s2 = fresh({ realm: 1, top: 1, pool: 200 });
  put(s2, 'a_bully', { R: 1 });                     // 第一次就輸了
  X.choose(s2, 'R', r); flush(s2);
  put(s2, 'b_tourney', { R: 0 }); X.choose(s2, 'R', r); flush(s2);
  ok(!s2.items.taie, '第一次打鬥輸了，之後再贏也拿不到');
  const s2b = fresh({ realm: 2, top: 2, pool: 400 });
  put(s2b, 'b_after'); s2b.cur.ir = { L: false }; X.choose(s2b, 'L', r); flush(s2b);
  ok(!s2b.items.taie, '對垂死老修說「信」，也可能拿不到太阿劍');
  put(s2, 'b_after'); s2.realm = 2; s2.cur.ir = { L: true }; X.choose(s2, 'L', r); flush(s2);
  ok(!!s2.items.taie, '金丹後對垂死老修說「信」，擲中就得到太阿劍');
  // 被奪走就拿不回來
  put(s2, 'b_leak', { R: 1 });
  s2.items = { taie: { d: 0 } };
  X.choose(s2, 'L', r); flush(s2);
  ok(!s2.items.taie && s2.taieLost && !X.canGain(s2, 'taie'), '被奪走後無法再得到');
  // 不可帶入輪迴，但會成為暗線的劍
  const s3 = fresh({ realm: 8, top: 8 }); s3.items.taie = { d: 0 }; s3.cur = null; s3.q = [];
  X.devAscend(s3, r);
  ok(s3.legacy.sword === '太阿', '飛昇時持有太阿劍，暗線的劍就是太阿');
  while (s3.cur.t !== 'end') X.choose(s3, 'L', r);
  const ns = X.rebirth(s3, r);
  ok(!ns.items.taie, '太阿劍不會帶入輪迴');
  ns.cur = { t: 'dark', n: 1 }; ns.dark.step = 1;
  X.choose(ns, ns.dark.sides[1], r); flush(ns);
  ok(!!ns.items.taie, '來世在鑄劍坊認出太阿，重新取回');
  const s4 = fresh({ realm: 3 }); s4.items.taie = { d: 0 };
  ok(X.effOf(s4, { x: 10, fight: true }, BY.g_bounty).x > X.effOf(fresh({ realm: 3 }), { x: 10, fight: true }, BY.g_bounty).x, '確定型打鬥的收穫也多五成');
}
// 5. 天機鏡一世最多兩次
{
  const st = fresh({ realm: 0 });
  st.got.mirror = 2;
  ok(!X.canGain(st, 'mirror'), '天機鏡拿過兩次就不會再拿到');
  const s2 = fresh({ realm: 1, top: 1, mo: 5, xiu: 100, dao: 100 }); s2.items.mirror = { d: 3 };
  s2.q = [{ t: 'bt' }]; s2.cur = null; X.advance(s2, r); X.choose(s2, 'L', r);
  ok(X.isDemon(s2) && !!s2.items.mirror, '入魔後天機鏡留著');
}
// 6. 高兩階的機緣
{
  const st = fresh({ realm: 0 });
  put(st, 'g_pill'); st.cur.hi = 2;
  const v = X.view(st);
  ok(v.rare && /三品金元丹/.test(v.tx), '煉氣期遇到金丹等級的丹藥，卡片標示機緣');
  const hi = X.effOf(st, BY.g_pill.R, BY.g_pill).x; st.cur.hi = 0;
  const lo = X.effOf(st, BY.g_pill.R, BY.g_pill).x;
  ok(hi >= lo * 1.5, `機緣增益至少多五成（${lo.toFixed(1)} → ${hi.toFixed(1)}）`);
  st.role = { k: 'demon', path: 'lone' };
  ok(/血氣丹/.test(X.fmt('{丹}', st)), '魔修的丹藥叫血氣丹');
  st.role = { k: 'demon', path: 'hehuan', rank: 0 }; st.realm = 6;
  ok(/大合歡丹/.test(X.fmt('{丹}', st)), '合歡宗的丹藥有大合歡丹');
  let n = 0, rare = 0;
  for (let i = 0; i < 4000; i++) { const s = X.newGame(1); s.q = [{ t: 'ev', id: 'g_pill' }]; s.cur = null; X.advance(s, r); n++; if (s.cur.hi) rare++; }
  ok(rare / n > 0.04 && rare / n < 0.1, `機緣出現率約 ${(100 * rare / n).toFixed(1)}%（低機率）`);
}
// 7. 物品分類與機率
{
  for (const id of ['i_stall', 'i_daoist', 'i_ruin', 'i_fix', 'i_buyer', 'i_thief', 'i_corpse']) ok(BY[id].item, id + ' 歸為物品類');
  const freq = (items, id) => { let n = 0; for (let i = 0; i < 6000; i++) { const s = X.newGame(1); s.q = []; s.realm = 3; s.top = 3; s.items = Object.assign({}, items); const c = (s.cur = null, X.advance(s, r), s.cur); if (c.t === 'ev' && c.id === id) n++; } return n / 6000; };
  const f0 = freq({}, 'i_daoist'), f1 = freq({ taie: { d: 0 } }, 'i_daoist'), f2 = freq({ taie: { d: 0 }, bodhi: { d: 2 } }, 'i_daoist');
  ok(f1 < f0 * 0.75 && f2 < f1 * 0.8, `持有越多物品越少遇到物品事件（${(f0 * 100).toFixed(2)}% → ${(f1 * 100).toFixed(2)}% → ${(f2 * 100).toFixed(2)}%）`);
  const l0 = freq({}, 'b_leak'), l1 = (() => { let n = 0; for (let i = 0; i < 6000; i++) { const s = X.newGame(1); s.q = []; s.realm = 2; s.top = 2; s.items = { mirror: { d: 3 } }; s.cur = null; X.advance(s, r); if (s.cur.id === 'b_leak') n++; } return n / 6000; })();
  const l00 = (() => { let n = 0; for (let i = 0; i < 6000; i++) { const s = X.newGame(1); s.q = []; s.realm = 2; s.top = 2; s.cur = null; X.advance(s, r); if (s.cur.id === 'b_leak') n++; } return n / 6000; })();
  ok(l00 < l1 * 0.4, `沒有寶物時「強索異寶」大幅減少（${(l1 * 100).toFixed(2)}% → ${(l00 * 100).toFixed(2)}%）`);
  const st = fresh({ realm: 3 }); st.items = { mirror: { d: 3 }, bodhi: { d: 2 }, taie: { d: 0 } };
  ok(!X.canGain(st, 'mirror'), '最多同時持有三件物品');
}
// 8. 魔修路線：突破時血祭
{
  const st = fresh({ realm: 0, mo: 3, xiu: 100, dao: 100, stone: 80 });
  st.q = [{ t: 'bt' }]; st.cur = null; X.advance(st, r);
  const v = X.view(st);
  ok(v.bloodSide === 'L' && /血祭同門/.test(v.L.t) && v.k === 'b', '魔念夠了，煉氣突破的護法換成血祭同門');
  X.choose(st, 'L', r);
  ok(X.isDemon(st) && st.realm === 1 && st.role.hunted, '血祭必定破境，墮入魔道並被通緝');
  st.xiu = 100; st.dao = 100; st.q = [{ t: 'bt' }]; st.cur = null; X.advance(st, r);
  ok(!X.view(st).bloodSide && X.view(st).L.t === '佈陣護法再衝關', '入魔之後突破回到靈石與直接衝關');
  const s2 = fresh({ realm: 2, top: 2, mo: 4, xiu: 100, dao: 100 }); s2.role = { k: 'rogue', rank: 0 };
  s2.q = [{ t: 'bt' }]; s2.cur = null; X.advance(s2, r);
  ok(/一村生靈/.test(X.view(s2).L.t), '不在宗門時是血祭村落');
  s2.cur.roll = { R: 0 }; X.choose(s2, 'R', r);
  ok(!X.isDemon(s2) && s2.mo === 2 && s2.realm === 3, '拒絕血祭直接衝關，魔念消退');
}
// 9. 職位帶修為
{
  const cases = [[{ k: 'sect', rank: 3 }, 20], [{ k: 'sect', rank: 4 }, 30], [{ k: 'sect', rank: 5 }, 40], [{ k: 'sect', rank: 2 }, 0],
    [{ k: 'demon', path: 'hehuan', rank: 0 }, 25], [{ k: 'demon', path: 'hehuan', rank: 1 }, 40], [{ k: 'demon', path: 'cult' }, 30], [{ k: 'demon', path: 'lone' }, 0]];
  for (const [role, want] of cases) {
    const st = fresh({ realm: 3, top: 3, pool: 800, xiu: 100, dao: 100, stone: 80 }); st.role = role;
    st.q = [{ t: 'bt' }]; st.cur = null; X.advance(st, r); X.choose(st, 'L', r);
    ok(st.xiu === want, `${X.roleName(st)} 破境帶 ${want}% 修為（實際 ${st.xiu}）`);
  }
}
// 10. 合歡
{
  const st = fresh({ realm: 0, xiu: 100, dao: 100, stone: 80 });
  st.q = [{ t: 'bt' }]; st.cur = null; X.advance(st, r); X.choose(st, 'L', r);
  ok(st.sched.some(s => s.id === 'b_hehuan'), '進入築基就排定合歡宗仙子');
  ok(!BY.b_hehuan.noDemon && BY.b_hehuan.chain, '魔修也會遇到，且只由排程出現');
  put(st, 'b_hehuan'); X.choose(st, 'R', r); flush(st);
  ok(st.hh.lv === 1, '欣然赴約，合歡一級');
  st.realm = 1; st.xiu = 100; st.dao = 100; st.q = [{ t: 'bt' }]; st.cur = null; X.advance(st, r); X.choose(st, 'L', r);
  ok(st.sched.filter(s => /^hh_m/.test(s.id)).length >= 1, '金丹起每個境界至少遇到等級次');
  const lv2 = X.optFor(st, BY.hh_m1, 'R');
  ok(lv2.x === 14 && lv2.d === -6, '第二次赴約：修為增加變少、扣少量道心');
  put(st, 'hh_m1'); X.choose(st, 'R', r); flush(st);
  put(st, 'hh_m2'); X.choose(st, 'L', r); flush(st); put(st, 'hh_m3'); X.choose(st, 'L', r); flush(st);
  ok(st.hh.lv === 1, '連續謝絕兩次降一級');
  st.hh.lv = 2;
  const lv3 = X.optFor(st, BY.hh_m1, 'R');
  ok(lv3.x < 0 && lv3.d < 0, '第三次赴約：修為道心一起倒退');
  put(st, 'hh_m1'); X.choose(st, 'R', r); flush(st);
  ok(st.cur.t === 'ev' && st.cur.id === 'hh_big', '升到三級，下一張必定是大合歡');
  st.dao = 10;
  ok(Math.abs(X.choiceOf(st, 'R').rand[0].p - 0.4) < 1e-9, '反客為主機率＝道心％（最低三成）再加一成：道心 10 時四成');
  st.dao = 64;
  ok(Math.abs(X.choiceOf(st, 'R').rand[0].p - 0.74) < 1e-9, '道心 64 時成功率 74%');
  st.dao = 95;
  ok(Math.abs(X.choiceOf(st, 'R').rand[0].p - 1) < 1e-9, '道心 95 時成功率最多十成');
  st.dao = 64;
  const sL = JSON.parse(JSON.stringify(st)); X.choose(sL, 'L', r); flush(sL);
  ok(sL.end && sL.end.kind === 'ding', '沉淪其中：結局「鼎爐」');
  st.cur.roll = { R: 0 }; X.choose(st, 'R', r); flush(st);
  ok(st.hh.furnace && st.cur.id === 'hh_join', '收服仙子，接著選擇要不要加入合歡宗');
  const sNo = JSON.parse(JSON.stringify(st)); X.choose(sNo, 'L', r);
  ok(!X.isDemon(sNo) && X.effOf(sNo, { x: 10 }, BY.g_pill).x > X.effOf(fresh({ realm: sNo.realm }), { x: 10 }, BY.g_pill).x * 1.45, '不加入：保持身分，修為收益提高五成');
  ok(BY.hh_purge.r[0] === 4 && BY.hh_purge.req.furnace, '化神期可能遇到「清算魔道」');
  st.role = { k: 'sect', rank: 3 }; X.choose(st, 'R', r); flush(st);
  ok(X.isDemon(st) && st.role.path === 'hehuan' && X.roleName(st) === '合歡宗聖子', '加入：叛出正派、成為合歡宗聖子（魔修）');
  st.realm = 4; st.top = 4; st.xiu = 100; st.dao = 100; st.stone = 80; st.q = [{ t: 'bt' }]; st.cur = null; X.advance(st, r); X.choose(st, 'L', r);
  ok(st.sched.some(s => s.id === 'hh_coup'), '聖子到煉虛時排定「取代合歡宗主」');
  st.hh.lv = 3;
  put(st, 'hh_coup');
  const pc = X.choiceOf(st, 'R').rand[0].p;
  ok(pc >= 0.6 && pc <= 0.7, `合歡三級時取代成功率 ${Math.round(pc * 100)}%（目標 60–70%）`);
  ok(X.optFor(st, BY.hh_s1, 'R').d == null, '聖子的合歡不再扣道心');
}
// 11. 前世暗線依身分
{
  const mk = (role, extra) => { const st = fresh({ realm: 8, top: 8 }); st.role = role; Object.assign(st, extra || {}); st.q = []; st.cur = null; X.devAscend(st, r); return st.legacy; };
  const a = mk({ k: 'sect', rank: 5 }, { disciple: { k: 'pick', n: '林照' } });
  ok(/留給了徒兒林照/.test(a.story) && a.person.disc && /掌門令/.test(a.story), '有宗門、有弟子：掌門令留給徒兒');
  const b = mk({ k: 'rogue', rank: 0 }, { disciple: { k: 'orphan', n: '寧兒' } });
  ok(!/傳給了徒兒/.test(b.story) && /埋在/.test(b.story), '無宗無派的人不會傳劍給弟子');
  const c = mk({ k: 'demon', path: 'cult' }, { disciple: { k: 'heir', n: '阿蠻' } });
  ok(/魔劍/.test(c.story) && c.person.t === '傳人', '魔教教主：留給傳人');
  const d = mk({ k: 'demon', path: 'hehuan', rank: 0 }, { bonds: { shifu: { t: '師父', n: '玄微真人', w: 1 }, hhlord: { t: '合歡宗主', n: '花解語', w: 9 } } });
  ok(/藏在/.test(d.story) && /合歡宗的聖子令牌/.test(d.story) && /合歡宗主花解語/.test(d.story), '合歡宗聖子：藏劍，聖子令牌留給宗主');
  const e = mk({ k: 'demon', path: 'lone' }, { bonds: { shifu: { t: '師父', n: '玄微真人', w: 1 }, achild: { t: '正道長老', n: '阿月', w: 9 } } });
  ok(/阿月/.test(e.story), '魔修收下過小女孩的餅（而且重逢過）：故人是她');
}
// 12. 宗門威望
{
  const st = fresh({ realm: 2 }); st.role = { k: 'sect', rank: 2 }; st.prestige = 0;
  ok(X.examP(st, 3) === 0.5, '威望零：考核成功率五成');
  st.prestige = 100;
  ok(X.examP(st, 3) === 1 && Math.abs(X.examP(st, 4) - 0.85) < 1e-9 && Math.abs(X.examP(st, 5) - 0.7) < 1e-9, '威望滿：執事 100%、長老 85%、掌門 70%');
  put(st, 'g_vein'); st.prestige = 20; X.choose(st, 'L', r);
  ok(st.prestige === 30, '上報宗門，威望 +10');
  put(st, 'q_quit'); st.prestige = 50; X.choose(st, 'R', r);
  ok(st.prestige === 40 && st.role.k === 'rogue', '正式離宗保留八成威望');
  const s2 = fresh({ realm: 2 }); s2.role = { k: 'sect', rank: 2 }; s2.prestige = 50;
  put(s2, 'q_steal'); X.choose(s2, 'R', r);
  ok(s2.prestige === 0 && s2.role.hunted, '叛教後威望清零');
}
// 13. 身分邏輯
{
  const seen = { hehuan: new Set(), demon: new Set(), rogue: new Set() };
  for (let i = 0; i < 3000; i++) {
    for (const [k, role] of [['hehuan', { k: 'demon', path: 'hehuan', rank: 0 }], ['demon', { k: 'demon', path: 'lone' }], ['rogue', { k: 'rogue', rank: 0 }]]) {
      const s = X.newGame(1); s.q = []; s.realm = i % 9; s.top = s.realm; s.role = role; s.xiu = i % 3 ? 100 : 30; s.dao = i % 2 ? 100 : 40; s.cur = null; X.advance(s, r);
      if (s.cur.t === 'ev') seen[k].add(s.cur.id);
    }
  }
  ok(!['n_d1', 'n_x1', 'd_blood', 'd_corpse', 'd_elder'].some(id => seen.hehuan.has(id)), '合歡宗不會遇到「道心通明如鏡」等不合身分的事');
  ok(seen.hehuan.has('hh_d1') && seen.demon.has('d_d1'), '魔修、合歡宗各有自己的「修為未滿」事件');
  ok(![...seen.demon].some(id => BY[id].noDemon), '魔修不會遇到行善增長道心的事');
  ok(![...seen.rogue].some(id => BY[id].who === 'sect'), '散修不會遇到宗門的事');
}
// 寶物事件（使用者 12/22）：卡面與預覽不透露，選了才知道；一半機率落空；同一張一個境界最多出現兩次
{
  const st = fresh({ realm: 0, top: 0, pool: 100, stone: 60 });
  put(st, 'i_stall');
  ok(!X.view(st).R.notes.some(n => /天機鏡|得到/.test(n)), '預覽不寫「得到天機鏡」');
  st.cur.ir = { R: false }; X.choose(st, 'R', r);
  ok([st.cur, ...st.q].some(c => c && c.t === 'msg' && /尋常/.test(c.tx)), '沒擲中：結算後才說只是普通銅鏡');
  flush(st);
  ok(!st.items.mirror && st.stone < 60, '沒擲中：靈石花了，鏡子是假的');
  put(st, 'i_stall'); st.cur.ir = { R: true }; X.choose(st, 'R', r); flush(st);
  ok(!!st.items.mirror, '擲中：得到天機鏡');
  ok(st.rseen[0].i_stall === 2, '記下這個境界看過兩次');
  const cnt = (s3, id) => { let n = 0; for (let i = 0; i < 3000; i++) { s3.cur = null; s3.q = []; s3.recent = []; X.advance(s3, r); if (s3.cur.id === id) n++; } return n; };
  const s3 = fresh({ realm: 0, top: 0, pool: 100 });
  s3.rseen = { 0: { i_stall: 2 } };
  ok(cnt(s3, 'i_stall') === 0, '同一張取得寶物的事件，一個境界裡不會出現第三次');
  s3.rseen = { 0: { i_stall: 1 } };
  ok(cnt(s3, 'i_stall') > 0, '只出現過一次的，還會再出現');
  s3.realm = 1; s3.top = 1; s3.rseen = { 0: { i_stall: 2 } };
  ok(cnt(s3, 'i_stall') > 0, '換了境界重新計算');
  const s4 = fresh({ realm: 2, top: 2, pool: 400 });
  put(s4, 'i_ruin'); const v4 = X.view(s4);
  ok(v4.R.t === '取走銅鏡' && !v4.R.notes.length, '古修遺骸：選項照舊、預覽沒有寶物提示');
  ok(X.CFG.itemP === 0.5 && X.CFG.itemRepeat === 2, '機率一半、一境最多兩次');
}
// 宗門職位（使用者 12/22）：宗主、掌門不再被宗門派遣，也不會遇到「宗主召見」；原事件改成依職位換文字，獎勵相同
{
  const seen = (st, n) => { const c = {}; for (let i = 0; i < n; i++) { st.cur = null; st.q = []; st.recent = []; st.sched = []; X.advance(st, r); if (st.cur.t === 'ev') c[st.cur.id] = (c[st.cur.id] || 0) + 1; } return c; };
  const PAIRS = [['g_bounty', 'g_bounty_k'], ['g_vein', 'g_vein_k'], ['s_grant', 's_grant_k'], ['o_mole', 'o_mole_k'], ['h_zhong', 'h_zhong_k'], ['hh_s1', 'hh_s1_k'], ['hh_s3', 'hh_s3_k'], ['hh_t2', 'hh_t2_k'], ['hh_s4', 'hh_s4_k']];
  const strip = o => o && JSON.stringify(o, (k, v) => (['t', 'm', 'flag'].includes(k) ? undefined : v));
  for (const [a, b] of PAIRS) {
    ok(strip(BY[a].L) === strip(BY[b].L) && strip(BY[a].R) === strip(BY[b].R), `${b} 的獎勵和 ${a} 相同`);
    ok(BY[a].tx !== BY[b].tx, `${b} 的文字和 ${a} 不同`);
  }
  // 合歡宗主
  const hz = fresh({ realm: 5, top: 5, pool: 3200 }); hz.role = { k: 'demon', path: 'hehuan', rank: 1, hunted: false };
  let c = seen(hz, 4000);
  ok(!c.hh_s3 && !c.hh_t2 && !c.hh_s1 && !c.hh_s4, '合歡宗主不會遇到「宗主召見」「宗門派你去」與聖子版的事件');
  ok(c.hh_s3_k && c.hh_t2_k && c.hh_s1_k && c.hh_s4_k, '合歡宗主改遇到宗主版的事件');
  ok(!/宗主召你|派你/.test(BY.hh_s3_k.tx + BY.hh_t2_k.tx), '宗主版文字沒有被召見、被派遣');
  // 聖子
  const sz = fresh({ realm: 4, top: 4, pool: 1600 }); sz.role = { k: 'demon', path: 'hehuan', rank: 0, hunted: false };
  c = seen(sz, 4000);
  ok(c.hh_s3 && c.hh_t2 && !c.hh_s3_k && !c.hh_t2_k, '聖子照舊遇到宗主召見與宗門任務');
  // 收服聖女：成功後不再出現；失敗還會再來
  put(sz, 'hh_s4', { R: 1 }); X.choose(sz, 'R', r); flush(sz);
  c = seen(sz, 4000);
  ok(c.hh_s4 > 0, '收服聖女失敗，她還會再來');
  put(sz, 'hh_s4', { R: 0 }); X.choose(sz, 'R', r); flush(sz);
  ok(sz.flags.saint === 1, '收服聖女成功會記下來');
  c = seen(sz, 4000);
  ok(!c.hh_s4, '收服過的聖女不會再出現');
  sz.role.rank = 1; c = seen(sz, 4000);
  ok(!c.hh_s4_k, '當上宗主後，收服過的聖女也不會再出現');
  // 正道掌門
  const zm = fresh({ realm: 5, top: 5, pool: 3200 }); zm.role = { k: 'sect', rank: 5, traitor: false, hunted: false };
  c = seen(zm, 6000);
  ok(!c.g_bounty && !c.g_vein && !c.s_grant && !c.o_mole && !c.h_zhong, '掌門不會遇到宗門懸賞、上報宗門、按職位發資源這些弟子視角的事件');
  ok(c.g_bounty_k && c.g_vein_k && c.s_grant_k && c.h_zhong_k, '掌門改遇到掌門版的事件');
  const zl = fresh({ realm: 5, top: 5, pool: 3200 }); zl.role = { k: 'sect', rank: 4, traitor: false, hunted: false };
  c = seen(zl, 6000);
  ok(c.g_bounty && !c.g_bounty_k && !c.s_grant_k, '長老照舊遇到原本的事件');
}
// 合歡（使用者 12/22 回報：反客為主成功，卻還是淪為鼎爐）
{
  const r2 = rngOf(11);
  let st = X.newGame(1); st = X.devHehuan(st, r2); X.advance(st, r2); flush(st);
  ok(st.cur.t === 'ev' && /^hh_m/.test(st.cur.id), '合歡路線：眼前是第三次相會');
  st.sched.push({ id: 'hh_m3', at: st.cards + 3 });                      // 同一境界排好的另一次邀約
  X.choose(st, 'R', r2);
  const q1 = [st.cur, ...st.q].filter(Boolean);
  const iMsg = q1.findIndex(c => c.t === 'msg' && /沒能守住/.test(c.tx)), iBig = q1.findIndex(c => c.t === 'ev' && c.id === 'hh_big');
  ok(iMsg >= 0 && iBig > iMsg, '先交代第三次相會的結果，再進大合歡');
  flush(st);
  ok(st.cur.t === 'ev' && st.cur.id === 'hh_big', '接著就是大合歡');
  st.cur.roll = { R: 0 };                                                // 反客為主成功
  X.choose(st, 'R', r2);
  const q2 = [st.cur, ...st.q].filter(Boolean);
  const iWin = q2.findIndex(c => c.t === 'msg' && /逆轉陣法/.test(c.tx)), iJoin = q2.findIndex(c => c.t === 'ev' && c.id === 'hh_join');
  ok(iWin >= 0 && iJoin > iWin && !q2.some(c => c.t === 'msg' && /沒能守住/.test(c.tx)), '收服成功的結果先出現，再接合歡宗主派人來，不會再冒出被採補的話');
  flush(st); X.choose(st, 'L', r2); flush(st);                            // 不入合歡宗，只留下鼎爐
  ok(st.hh.furnace && !st.end, '收服了仙子，這一世照常修行');
  let meets = 0, bigs = 0;
  for (let i = 0; i < 400; i++) { st.cur = null; st.q = []; st.recent = []; X.advance(st, r2); if (st.cur.t === 'ev' && /^hh_m|^b_hehuan/.test(st.cur.id)) meets++; if (st.cur.t === 'ev' && st.cur.id === 'hh_big') bigs++; }
  ok(!meets && !bigs && !st.sched.some(s => /^hh_m/.test(s.id)), '收服之後，之前排好的邀約作廢，不會再有大合歡');
  // 加入合歡宗、斷了念頭也一樣
  const s2 = X.newGame(1); s2.hh = { lv: 2, dec: 0, closed: false, sched: true, furnace: false, joined: true, done: true }; s2.sched = [{ id: 'hh_m2', at: 0 }]; s2.q = []; s2.cur = null; X.advance(s2, r2);
  ok(!(s2.cur.t === 'ev' && /^hh_m/.test(s2.cur.id)), '入了合歡宗，仙子的邀約不會再來');
  const s3 = X.newGame(1); s3.hh = { lv: 0, dec: 0, closed: true, sched: true, furnace: false, joined: false, done: false }; s3.sched = [{ id: 'hh_m4', at: 0 }]; s3.q = []; s3.cur = null; X.advance(s3, r2);
  ok(!(s3.cur.t === 'ev' && /^hh_m/.test(s3.cur.id)), '斷了合歡的念頭，排好的邀約也不會來');
}
// 輪迴取名（使用者 12/22）：名號只當純文字，保留各種符號；拿掉空白、控制字元，最多 8 個字
{
  ok(X.cleanName('  李 逍遙 ') === '李逍遙', '名號拿掉空白');
  ok(X.cleanName('<img src=x onerror=alert(1)>') === '<imgsrc=', '名號照原樣保留符號，只截到 8 個字（顯示時當純文字）');
  ok(X.cleanName('a\u202Ebc\u200b') === 'abc', '拿掉文字方向與零寬字元');
  ok(X.cleanName('😀😀😀😀😀😀😀😀😀😀') === '😀'.repeat(8), '以字為單位截斷，不會切壞表情符號');
  ok(X.cleanName({ toString() { return '<b>'; } }) === '' && X.cleanName(null) === '', '不是字串的值一律當成沒取名');
  ok(X.newGame(3).name === null, '新的一世還沒取名');
  const st = fresh({ realm: 4, top: 4, pool: 1600 }); st.name = '"><script>'; st.end = { kind: 'age', realm: 4, years: 1234, cards: 99 };
  const ep = X.epitaph(st);
  ok(ep.name === '"><scrip' && ep.end === '坐化' && ep.realm === '化神期' && ep.years === 1234, '一世結束的紀錄：名號、結局、境界、年數');
  const s2 = X.newGame(1); s2.name = '  張\u0000三 '; X.advance(s2, r);
  ok(s2.name === '張三', '讀進來的存檔，名號也會整理成純文字');
}
// 14. 奪舍
{
  const st = fresh({ realm: 8, top: 8, pool: 8000, xiu: 100, dao: 5, stone: 0 }); st.role = { k: 'sect', rank: 4 };
  st.items = { mirror: { d: 3 }, taie: { d: 0 } }; st.used = { g_pill: 1, i_daoist: 1, b_qilin: 1 };
  st.q = [{ t: 'trib', n: 0 }]; st.cur = null; X.advance(st, r);
  X.choose(st, 'R', r);   // 以肉身硬接，道心歸零
  ok(st.cur.t === 'duo', '天劫失敗，出現奪舍');
  X.choose(st, 'R', r); flush(st);
  ok(st.realm === 3 && !Object.keys(st.items).length && st.role.k === 'rogue' && st.prestige === 0, '奪舍：回到元嬰，物品身分全失');
  ok(st.duo.cap === Math.round(8000 * 0.5 + X.CFG.duo.base) && st.pool === st.duo.cap, '壽元＝剩餘一半＋基礎');
  const cap0 = st.duo.cap;
  st.xiu = 100; st.dao = 100; st.q = [{ t: 'bt' }]; st.cur = null; X.advance(st, r);
  X.choose(st, 'R', r);
  ok(st.realm === 4 && st.pool <= cap0, '奪舍後突破必定成功，壽元不增加');
  ok(X.tribN(st) === 4, '奪舍後天劫多一重（正道四重）');
  let again = 0;
  for (let i = 0; i < 2000; i++) { st.cur = null; st.q = []; X.advance(st, r); if (st.cur.id === 'i_daoist' || st.cur.id === 'b_qilin') again++; }
  ok(again === 0, '見過的機緣不再出現');
  st.realm = 8; st.dao = 1; st.q = [{ t: 'trib', n: 0 }]; st.cur = null; X.advance(st, r);
  X.choose(st, 'R', r); flush(st);
  ok(st.end && st.end.kind === 'jie', '一世只能奪舍一次，再失敗就兵解');
}

// 其他：天劫重數、魔念門檻
{
  const st = fresh({ realm: 8, top: 8 });
  ok(X.tribN(st) === 3, '正道渡劫三重天劫');
  st.role = { k: 'demon', path: 'lone' };
  ok(X.tribN(st) === 5, '魔修渡劫五重天劫');
  let seen = 0;
  for (let i = 0; i < 200; i++) { const s = fresh({ realm: i % 8, top: i % 8, mo: 2, xiu: 100, dao: 100, stone: 60 }); s.q = [{ t: 'bt' }]; s.cur = null; X.advance(s, r); if (X.view(s).bloodSide) seen++; }
  ok(seen === 0, '魔念不到門檻，突破時不會出現血祭');
}

console.log(`\n通過 ${pass} 項，失敗 ${fail} 項`);
process.exit(fail ? 1 : 0);
