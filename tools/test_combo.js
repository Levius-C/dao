// test_combo.js — v2.0.0 組合測試
//   1. 部署前就點亮過的金色道號（10 個，1024 種組合）× 拿過的物品（天機鏡、菩提珠三種成就、太阿劍，32 種組合）：
//      舊進度換算的宗門、天缺、十卷、大結局之後、開場與問道卡
//   2. 每一種金色道號組合各玩一整世（隨機選擇，可能帶著前世的菩提珠），檢查物品、宗門、數值與文字
//   3. 物品的破損與遺失照規則
//   4. 宗門劇情：一世只拜入一個宗門；正式離宗（請辭、還俗）有一次回宗的機會，叛逃、被逐沒有
//   5. 舊存檔進行中的這一世（帶著物品）
const X = require('../engine.js'), E = require('../data.js');
X.setData(E);
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; if (fail <= 60) console.log('✗ ' + msg); } };
function rngOf(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r = rngOf(2001);
const T = X.TBY;
const GOLD0 = X.TITLES.filter(t => t.r === 3 && !t.fo).map(t => t.id);      // 部署前就有的金色道號
const MINOR0 = X.TITLES.filter(t => t.r < 3 && !t.fo).map(t => t.id);       // 部署前就有的藍、紫道號
const IACH = ['mirror', 'bodhi', 'bodhiuse', 'bodhiguard', 'taie', 'elder', 'shatter', 'taieback'];   // 跟物品有關、會被舊進度換算看到的成就（v2.0.2 加上位列長老、v2.0.3 加上鏡花水月、劍歸故主）
const subset = (arr, mask) => arr.filter((_, i) => mask & (1 << i));
const obj = ks => Object.fromEntries(ks.map(k => [k, 1]));
const expSects = (ids, achs) => X.SECT_IDS.filter(k => (k === 'jian' && (ids.includes('taiezun') || achs.includes('taieback'))) || (k === 'tianji' && (ids.includes('tianyan') || achs.includes('shatter')))
  || (k === 'zhifa' && (ids.includes('wuzun') || achs.includes('elder'))) || (k === 'fo' && achs.some(a => a === 'bodhi' || a === 'bodhiuse' || a === 'bodhiguard')));
const expTier = (ids, life, end) => {
  if (life < 2 || end) return null;
  let zc = 0, mc = 0, zg = 0, mg = 0;
  for (const id of ids) { const t = T[id]; if (!t || t.camp === 's') continue; if (t.camp === 'z') { zc++; if (t.r === 3) zg++; } else { mc++; if (t.r === 3) mg++; } }
  if (!zc && !mc) return 'none';
  return mg > zg ? 'sk' : zc > mc ? 'zs' : mc > zc ? 'ms' : 'jun';
};
const flush = (st, rng) => { let g = 0; while (st.cur && (st.cur.t === 'msg' || st.cur.t === 'intro') && g++ < 40) X.choose(st, 'L', rng || r); };
const put = (st, id, roll) => { st.q = st.q.filter(c => c.t === 'msg'); st.q.unshift({ t: 'ev', id }); st.cur = null; X.advance(st, r); if (roll) st.cur.roll = roll; return st; };
const at = (patch, role, wd) => { const st = X.newGame(2); st.q = []; Object.assign(st, patch || {}); if (role) st.role = role; st.wd = wd || null; st.wdStarted = true; st.cur = null; X.advance(st, r); return st; };
const SECT = (s, rank) => ({ k: 'sect', rank: rank || 0, traitor: false, hunted: false, s });
const newLife = (life, known, sects, rng) => { const st = X.newGame(life); st.known = known.slice(); st.knownAt = 1; st.wd = X.mkWorld(known, { sects: obj(sects) }, life); X.advance(st, rng || r); return st; };

ok(GOLD0.length === 10 && GOLD0.every(id => !T[id].fo), `部署前的金色道號 10 個（實際 ${GOLD0.length}）`);

// ── 1. 舊進度換算 × 天缺 × 問道卡：1024 種金色組合 × 32 種物品組合 ──
{
  let n = 0, bad = 0, cards = 0, badCards = 0, minorBad = 0;
  const why = new Set();
  const flag = (cond, msg) => { if (!cond) { bad++; why.add(msg); } };
  for (let gm = 0; gm < 1024; gm++) {
    const G = subset(GOLD0, gm);
    for (let im = 0; im < 256; im++) {
      const A = subset(IACH, im), want = expSects(G, A), got = X.retroSects(G, A);
      flag(JSON.stringify(X.SECT_IDS.filter(k => got.includes(k))) === JSON.stringify(want) && got.length === want.length, '換算出的宗門不對');
      const W = { sects: obj(got) };
      for (const life of [1, 2, 7]) {
        const w = X.mkWorld(G, W, life);
        flag(w.tier === expTier(G, life, false), '天缺不對');
        flag(JSON.stringify(w.sects) === JSON.stringify(want), '世界裡的宗門不對');
        flag(w.ten === false && w.over === false, '部署前的道號湊不齊十卷');
      }
      const we = X.mkWorld(G, Object.assign({ end: { k: 'butian' } }, W), 3);
      flag(we.tier === null && we.ten === false && we.over === true && JSON.stringify(we.sects) === JSON.stringify(want), '大結局之後：沒有天缺，宗門照樣在');
      n++;
    }
    // 藍、紫道號一起算（才會出現魔盛）
    const extra = MINOR0.filter(() => r() < 0.35), K = G.concat(extra);
    if (X.mkWorld(K, {}, 3).tier !== expTier(K, 3, false)) minorBad++;
    // 開場與問道卡：有沒有拿過菩提珠各開一世
    for (const A of [[], ['bodhiguard']]) {
      const sects = X.retroSects(G, A), st = newLife(2, G, sects), tier = expTier(G, 2, false);
      cards++;
      let good = st.cur.t === 'intro' && X.view(st).tx === X.OPEN[tier];
      flush(st);
      const scr = X.SCROLLS.filter(S => G.includes(S.id)).length;
      good = good && scr === G.filter(id => T[id].camp !== 's').length;
      if (sects.length) {
        const c = st.cur;
        good = good && c.t === 'sp' && c.k === 'wen' && c.o[0] !== c.o[1] && c.o.every(s => s === 'wd' || sects.includes(s));
        if (sects.length === 1) good = good && c.o.includes('wd') && c.o.includes(sects[0]);
        const side = r() < 0.5 ? 'L' : 'R', pickS = c.o[side === 'L' ? 0 : 1];
        X.choose(st, side, r);
        good = good && st.role.k === 'sect' && X.sectId(st) === pickS;
      } else good = good && !(st.cur.t === 'sp' && st.cur.k === 'wen');
      if (!good) { badCards++; why.add(`開場／問道卡不對：${G.join(',') || '無'} ${A.join(',')}`); }
    }
  }
  ok(n === 262144 && bad === 0, `1024 種金色道號 × 256 種成就組合（物品、位列長老、鏡花水月、劍歸故主）：舊進度換算、天缺、十卷、大結局之後都對（${n} 組，錯 ${bad}）${bad ? '：' + [...why].slice(0, 3).join('；') : ''}`);
  ok(minorBad === 0, `加上藍紫道號，天缺照樣算對（錯 ${minorBad}）`);
  ok(cards === 2048 && badCards === 0, `2048 個新的一世：開場、殘卷數、問道卡都對（錯 ${badCards}）${badCards ? '：' + [...why].slice(0, 3).join('；') : ''}`);
  // 只解鎖佛門（使用者回報的情形）：每一世的問道卡都是佛門與問道宗二選一
  let both = 0;
  for (let i = 0; i < 40; i++) { const st = newLife(2 + i, [], ['fo']); flush(st); if (st.cur.k === 'wen' && st.cur.o.slice().sort().join() === 'fo,wd') both++; }
  ok(both === 40, `只解鎖佛門：每一世都是佛門、問道宗二選一（${both}/40）`);
  const tf = X.retroSects(['taiezun', 'tianyan', 'wuzun'], ['bodhi']);
  ok(tf.join() === 'jian,tianji,zhifa,fo', '三個金色道號加菩提珠：四個宗門全部解鎖');
  ok(X.retroSects(['tianmo', 'wanzun', 'wuxiang', 'wanxiang', 'hundun', 'xiaoyao', 'mengzhu'], ['mirror', 'taie']).length === 0, '其他金色道號、天機鏡、太阿劍不解鎖宗門');
}

// ── 2. 每一種金色道號組合各玩一整世 ──
const stats = { unl: {}, lives: 0, wen: 0, fo: 0, quit: 0, back: 0, backNo: 0, defect: 0, rejoin: 0, expel: 0, demon: 0, mofo: 0, hh: 0, duo: 0, up: 0, fanyin: 0, carry: 0, carryLeft: 0,
  gain: { mirror: 0, bodhi: 0, taie: 0 }, lose: {}, brk: {}, fix: 0 };
function play(st, rng, opt) {
  opt = opt || {};
  const errs = [], note = m => { if (errs.length < 4) errs.push(m); };
  const hasWen = !!(st.wd && st.wd.sects.length && !st.wdStarted);
  let S0 = hasWen ? null : X.sectId(st), steps = 0, lastLeave = null, returns = 0, rejoins = 0, offers = 0;
  const unl = new Set(), sects0 = new Set((st.wd && st.wd.sects) || []);
  for (;;) {
    if (++steps > 5000) { note('一世走不完'); break; }
    const c = st.cur;
    if (!c) { note('沒有卡'); break; }
    let v;
    try { v = X.view(st); } catch (e) { note(`畫面出錯 ${c.t}:${c.id || c.k || ''} ${e.message}`); break; }
    const txt = [v.sp, v.tx, v.L && v.L.t, v.R && v.R.t].join('｜');
    if (/[{}]|undefined|NaN|null/.test(txt)) note(`文字沒換好 ${c.t}:${c.id || c.k || ''} ${txt.slice(0, 60)}`);
    if (c.t === 'end') break;
    if (X.canUseBodhi(st) && rng() < (opt.crush || 0.02)) {
      const res = X.useBodhi(st, rng);
      if (res.ok && res.facts.includes('fanyin')) stats.fanyin++;
      for (const f of (res.ok && res.facts) || []) if (f.startsWith('unlock:')) {
        const k = f.slice(7);
        if (k !== 'fo' || unl.has(k) || sects0.has(k)) note(`捏碎菩提珠時解鎖不對 ${k}`);
        unl.add(k); stats.unl[k] = (stats.unl[k] || 0) + 1;
      }
      continue;
    }
    if (c.t === 'ev' && c.id === 'r_back') {
      offers++;
      const R = st.role;
      if (!(R.k === 'rogue' && !R.hunted && !R.expelled && !st.duo && lastLeave === 'quit')) note('回宗的口信給了不該收到的人');
    }
    let side = rng() < 0.5 ? 'L' : 'R';
    if (c.t === 'sp' && c.k === 'wen' && opt.prefer && c.o.includes(opt.prefer)) side = c.o[0] === opt.prefer ? 'L' : 'R';
    if (opt.loyal && c.t === 'ev') {   // 留在宗門：考核都去考，不選會離開宗門、入魔的那邊
      const e = E.find(x => x.id === c.id);
      if (/^s_p\d$/.test(c.id)) side = 'R';
      else if (e && e[side] && (e[side].leave || e[side].path)) side = side === 'L' ? 'R' : 'L';
    }
    if (opt.loyal && c.t === 'bt' && v.L && /血/.test(v.L.t || '')) side = 'R';
    if (v[side] && v[side].lock) side = side === 'L' ? 'R' : 'L';
    if (c.t === 'ev' && c.id === 'q_accident' && st.realm < 1) note('煉氣期遇到切磋失手');
    const pre = { mirror: !!st.items.mirror, taie: !!st.items.taie, rank: st.role.k === 'sect' ? st.role.rank : -1 };
    let res;
    try { res = X.choose(st, side, rng); } catch (e) { note(`選擇出錯 ${c.t}:${c.id || c.k || ''} ${e.message}`); break; }
    if (!res || res.ok === false) { note(`選不了 ${c.t}:${c.id || c.k || ''}`); break; }
    for (const f of res.facts || []) {
      if (f.startsWith('unlock:')) {
        const k = f.slice(7), fs = res.facts;
        if (unl.has(k) || sects0.has(k)) note(`重複解鎖 ${k}`);
        unl.add(k); stats.unl[k] = (stats.unl[k] || 0) + 1;
        const right = k === 'jian' ? fs.includes('end:up') && pre.taie
          : k === 'tianji' ? c.t === 'bt' && fs.includes('bt:fail') && pre.mirror && fs.includes('break:mirror')
          : k === 'zhifa' ? fs.includes('rank:3') || fs.includes('rank:4') || fs.includes('rank:5')
          : k === 'fo' ? fs.includes('fanyin') : false;
        if (!right) note(`不該解鎖卻解鎖了 ${k}（${c.t}:${c.id || c.k || ''}）`);
      }
      if (f === 'quit' || f === 'defect' || f === 'expel') { lastLeave = f; stats[f]++; }
      if (f === 'return') { returns++; stats.back++; if (lastLeave !== 'quit') note('不是正式離宗卻回到宗門'); }
      if (f === 'rejoin') { rejoins++; stats.rejoin++; if (lastLeave !== 'defect') note('不是叛逃卻隨同門回宗'); }
      if (f.startsWith('gain:')) stats.gain[f.slice(5)]++;
      if (f.startsWith('lose:')) stats.lose[f.slice(5)] = (stats.lose[f.slice(5)] || 0) + 1;
      if (f.startsWith('break:')) stats.brk[f.slice(6)] = (stats.brk[f.slice(6)] || 0) + 1;
      if (f.startsWith('fix:')) stats.fix++;
      if (f === 'fanyin') { stats.fanyin++; if (!res.facts.includes('unlock:fo') && !sects0.has('fo') && !unl.has('fo')) note('聽見梵音卻沒有解鎖佛門'); }
      if (f === 'duo') stats.duo++;
    }
    if (c.t === 'sp' && c.k === 'wen') { S0 = c.o[side === 'L' ? 0 : 1]; stats.wen++; if (S0 === 'fo') stats.fo++; }
    if (c.t === 'ev' && c.id === 'r_back' && side === 'L') stats.backNo++;
    // 身分：拜入的宗門一世只有一個
    const R = st.role;
    if (R.k === 'sect') {
      if (st.duo) note('奪舍之後又回到宗門');
      if (S0 != null && X.sectId(st) !== S0) note(`換了宗門：${S0} → ${X.sectId(st)}`);
    }
    if (R.k === 'demon' && R.path === 'fo' && S0 !== 'fo') note('不是佛門弟子卻成了魔佛');
    if (returns > 1 || rejoins > 1 || offers > 1) note('回宗的機會超過一次');
    // 物品
    const it = st.items, ids = Object.keys(it);
    if (ids.some(id => !X.ITEMS[id])) note('不認得的物品');
    if (ids.length > 3) note('物品超過三件');
    if (it.mirror && !(it.mirror.d >= 1 && it.mirror.d <= 3)) note(`天機鏡耐久 ${it.mirror.d}`);
    if (it.bodhi && !(it.bodhi.d >= 1 && it.bodhi.d <= 3)) note(`菩提珠耐久 ${it.bodhi.d}`);
    if (it.bodhi && X.isDemon(st)) note('魔修身上有菩提珠');
    if ((st.got.mirror || 0) > 2 || (st.got.bodhi || 0) > 1 || (st.got.taie || 0) > 1) note('物品得到的次數超過上限');
    if (st.taieLost && it.taie) note('太阿劍失而復得');
    if (st.duo && ids.length && st.duo.at === st.cards) note('奪舍時物品沒有留在舊的肉身');
    for (const k of ['xiu', 'dao', 'pool', 'stone', 'years']) if (!Number.isFinite(st[k])) note('數值壞了：' + k);
  }
  if (st.end) {
    if (st.end.fin && !(st.wd && st.wd.ten)) note('沒有十卷卻有大結局');
    if (st.end.kind === 'up') stats.up++;
    try { X.epitaph(st); } catch (e) { note('歷世紀錄出錯 ' + e.message); }
  }
  if (X.isDemon(st)) { stats.demon++; if (st.role.path === 'fo') stats.mofo++; if (st.role.path === 'hehuan') stats.hh++; }
  return errs;
}
{
  const rr = rngOf(777);
  let bad = 0;
  const why = [];
  for (let gm = 0; gm < 1024; gm++) {
    const G = subset(GOLD0, gm), A = subset(IACH, Math.floor(rr() * 256));
    const known = G.concat(MINOR0.filter(() => rr() < 0.25)), sects = X.retroSects(known, A);
    const life = 2 + (gm % 6);
    const st = X.newGame(life);
    if (A.some(a => a.startsWith('bodhi')) && rr() < 0.5) { st.items.bodhi = { d: 1 + Math.floor(rr() * 3) }; st.got.bodhi = 1; stats.carry++; }   // 前世帶來的菩提珠
    st.known = known; st.knownAt = 1; st.wd = X.mkWorld(known, { sects: obj(sects) }, life);
    X.advance(st, rr);
    stats.lives++;
    const errs = play(st, rr, { prefer: rr() < 0.5 ? 'fo' : null, crush: 0.02 });
    if (errs.length) { bad++; if (why.length < 6) why.push(`#${gm}（${G.join(',') || '無金色'}）${errs.join('、')}`); }
    // 轉世：菩提珠還在就帶走，天機鏡、太阿劍帶不走
    const held = !!st.items.bodhi, d = held && st.items.bodhi.d;
    const nx = X.rebirth(st, rr);
    if (held) stats.carryLeft++;
    if (held ? !(nx.items.bodhi && nx.items.bodhi.d === d && nx.got.bodhi === 1) : !!nx.items.bodhi) { bad++; why.push('轉世帶走的菩提珠不對'); }
    if (nx.items.mirror || nx.items.taie) { bad++; why.push('天機鏡或太阿劍被帶進輪迴'); }
  }
  ok(bad === 0, `1024 世（每種金色組合一世）整局玩完都沒有問題${bad ? '：' + why.join('；') : ''}`);
  // 佛門與宗門整局（各玩 300 世，多走佛門、多請辭）
  const rf = rngOf(9001);
  let bad2 = 0;
  for (let i = 0; i < 300; i++) {
    const st = newLife(2 + (i % 4), ['tingyu', 'modao'], ['jian', 'tianji', 'zhifa', 'fo'], rf);
    const errs = play(st, rf, { prefer: ['fo', 'jian', 'tianji', 'zhifa'][i % 4], crush: 0.05 });
    if (errs.length) { bad2++; if (why.length < 10) why.push(`宗門 #${i} ${errs.join('、')}`); }
  }
  ok(bad2 === 0, `各宗門 300 世整局玩完都沒有問題${bad2 ? '：' + why.slice(-4).join('；') : ''}`);
  // 世界還沒解鎖任何宗門、留在宗門的玩家：四種解鎖都會在對的時候發生
  const rl = rngOf(31337);
  let bad3 = 0;
  for (let i = 0; i < 600; i++) {
    const st = newLife(2 + (i % 4), [], [], rl);
    if (i % 3 === 0) { st.items.mirror = { d: 1 }; st.got.mirror = 1; }   // 帶著快碎的天機鏡，比較常在衝關失敗時碎掉
    const errs = play(st, rl, { loyal: true, crush: 0.05 });
    if (errs.length) { bad3++; if (why.length < 14) why.push(`留在宗門 #${i} ${errs.join('、')}`); }
  }
  ok(bad3 === 0, `沒有任何宗門解鎖的世界、留在宗門的 600 世整局玩完都沒有問題${bad3 ? '：' + why.slice(-4).join('；') : ''}`);
  ok(stats.wen > 500 && stats.fo > 100 && stats.quit > 10 && stats.back > 3 && stats.defect > 10 && stats.demon > 50 && stats.mofo > 3,
    `整局測試確實走過各條路（問道 ${stats.wen}、佛門 ${stats.fo}、請辭 ${stats.quit}、回宗 ${stats.back}、叛逃 ${stats.defect}、入魔 ${stats.demon}、魔佛 ${stats.mofo}）`);
  ok((stats.unl.jian || 0) >= 10 && (stats.unl.tianji || 0) >= 3 && (stats.unl.zhifa || 0) >= 50 && (stats.unl.fo || 0) >= 20,
    `整局測試裡四種解鎖都發生過，而且都在該解鎖的時候（劍閣 ${stats.unl.jian || 0}、天機門 ${stats.unl.tianji || 0}、執法殿 ${stats.unl.zhifa || 0}、佛門 ${stats.unl.fo || 0}）`);
  ok(stats.gain.mirror > 50 && stats.gain.taie > 50 && stats.gain.bodhi > 5 && (stats.brk.mirror || 0) > 10 && (stats.brk.bodhi || 0) > 3 && (stats.lose.mirror || 0) > 3,
    `整局測試確實拿到、弄壞、失去過物品（得到 鏡${stats.gain.mirror}／珠${stats.gain.bodhi}／劍${stats.gain.taie}；碎 鏡${stats.brk.mirror || 0}／珠${stats.brk.bodhi || 0}；失去 鏡${stats.lose.mirror || 0}／珠${stats.lose.bodhi || 0}／劍${stats.lose.taie || 0}）`);
}

// ── 3. 物品的破損與遺失 ──
const gambleId = E.find(e => !e.who && !e.req && !e.sect && !e.r && e.R && e.R.rand && e.R.rand.length === 2 && !e.R.fight && !e.R.fate && !e.R.cost && !e.R.lose).id;
const fateId = E.find(e => !e.who && !e.req && !e.sect && e.R && e.R.fate && e.R.rand && !e.R.cost && !e.R.fight).id;
{
  const withItems = (items, patch, role) => { const st = at(Object.assign({ realm: 3, stone: 80 }, patch || {}), role || SECT('wd', 2)); for (const id in items) { st.items[id] = { d: items[id] }; st.got[id] = 1; } return st; };
  // 天機鏡
  let s = withItems({ mirror: 3 }); put(s, gambleId, { R: 1 }); X.choose(s, 'R', r);
  ok(s.items.mirror && s.items.mirror.d === 2, `碰運氣賭輸：天機鏡裂一道（${gambleId}）`);
  s = withItems({ mirror: 3 }); put(s, gambleId, { R: 0 }); X.choose(s, 'R', r);
  ok(s.items.mirror.d === 3, '碰運氣賭贏：天機鏡沒事');
  s = withItems({ mirror: 3 }); put(s, fateId, { R: 1 }); X.choose(s, 'R', r);
  ok(!s.items.mirror, `逆天之舉賭輸：天機鏡當場碎裂（${fateId}）`);
  s = withItems({ mirror: 3 }, { realm: 4 }); put(s, 'g_hurt'); X.choose(s, 'L', r);
  ok(s.items.mirror.d === 2, '鬥法餘波：天機鏡裂一道');
  s = withItems({ mirror: 2 }, { realm: 8, xiu: 100, dao: 100, pool: 20000, stone: 100 }); s.q = [{ t: 'trib', n: 0 }]; s.cur = null; X.advance(s, r); X.choose(s, 'L', r);
  ok(s.items.mirror && s.items.mirror.d === 1, '天劫一重：天機鏡裂一道');
  s = withItems({ mirror: 1 }); s.q = [{ t: 'bt' }]; s.cur = null; s.xiu = 100; s.dao = 100; X.advance(s, r); s.cur.roll = { R: 1 }; X.choose(s, 'R', r);
  ok(!s.items.mirror, '直接衝關失敗也算賭輸：只剩一道的天機鏡碎了');
  s = withItems({ mirror: 3, bodhi: 2, taie: 0 }); X.devSet(s, { dao: 0 }, r);
  ok(s.realm === 2 && !s.items.mirror && s.items.bodhi && s.items.taie, '道心破碎跌境：天機鏡跟著碎，菩提珠、太阿劍還在');
  s = withItems({ mirror: 1 }); put(s, 'i_fix'); X.choose(s, 'R', r);
  ok(s.items.mirror.d === 3, '煉器師：天機鏡修好如新');
  s = withItems({ mirror: 3 }); put(s, 'i_buyer'); X.choose(s, 'R', r);
  ok(!s.items.mirror && s.stone > 80, '賣給黑市掮客：天機鏡沒了，換到靈石');
  s = withItems({ mirror: 3 }); put(s, 'i_thief'); X.choose(s, 'L', r);
  ok(!s.items.mirror, '蒙面人：交出天機鏡保命');
  s = withItems({ mirror: 3 }); put(s, 'i_thief', { R: 1 }); X.choose(s, 'R', r);
  ok(!s.items.mirror, '蒙面人：拚死護鏡打輸，鏡子還是被搶走');
  s = withItems({ mirror: 3 }); put(s, 'i_thief', { R: 0 }); X.choose(s, 'R', r);
  ok(s.items.mirror && s.items.mirror.d === 3, '蒙面人：打贏了，鏡子完好');
  s = withItems({}); s.got.mirror = 1;
  const can1 = X.canGain(s, 'mirror'); s.got.mirror = 2;
  ok(can1 && !X.canGain(s, 'mirror') && X.CFG.mirrorMax === 2, '天機鏡一世最多得到兩次');
  // 太阿劍
  s = withItems({ taie: 0 }, { realm: 2 }); put(s, 'b_leak'); X.choose(s, 'L', r);
  ok(!s.items.taie && s.taieLost && !X.canGain(s, 'taie'), '強索異寶：交出太阿劍，這一世再也拿不回來');
  s = withItems({ taie: 0 }, { realm: 2 }); put(s, 'b_leak', { R: 1 }); X.choose(s, 'R', r);
  ok(!s.items.taie && s.taieLost, '強索異寶：以死相拼打輸，太阿劍被奪走');
  s = withItems({ bodhi: 2 }, { realm: 2 }); put(s, 'b_leak'); X.choose(s, 'L', r);
  ok(!s.items.bodhi && s.got.bodhi === 1 && !X.canGain(s, 'bodhi'), '強索異寶：菩提珠也可能被奪走，這一世不會再有');
  s = withItems({ taie: 0 }); X.devAscend(s, r);
  const nx = X.rebirth(s, r);
  ok(!nx.items.taie && X.canGain(nx, 'taie') && s.legacy && s.legacy.sword === '太阿', '太阿劍帶不進輪迴，但成了前世暗線裡的那柄劍；下一世還拿得到');
  // 入魔
  s = withItems({ mirror: 2, bodhi: 3, taie: 0 }, { realm: 1, xiu: 100, dao: 100, mo: 5 }); s.q = [{ t: 'bt' }]; s.cur = null; X.advance(s, r);
  const bv = X.view(s); X.choose(s, 'L', r);
  ok(/血/.test(bv.L.t) && X.isDemon(s) && !s.items.bodhi && s.items.mirror && s.items.mirror.d === 2 && s.items.taie, '血祭入魔：菩提珠碎裂，天機鏡、太阿劍留著');
  s = X.devFo(at({}, SECT('fo')), 'mo', r); X.devGain(s, 'bodhi', r); X.devGain(s, 'mirror', r);
  s.q = [{ t: 'bt' }]; s.cur = null; X.advance(s, r);
  const fv = X.view(s); X.choose(s, 'L', r);
  ok(/血舍利/.test(fv.L.t) && s.role.path === 'fo' && !s.items.bodhi && s.items.mirror, '凝成血舍利：菩提珠碎裂，天機鏡留著');
  // 菩提珠
  s = withItems({ bodhi: 3 }, { realm: 1 }); s.q = [{ t: 'bt' }]; s.cur = null; s.xiu = 100; s.dao = 100; X.advance(s, r); s.cur.roll = { R: 0 }; X.choose(s, 'R', r);
  ok(s.realm === 2 && s.items.bodhi.d === 2, '菩提珠陪你進入一個新境界，少一格');
  s = withItems({ bodhi: 1 }, { realm: 1 }); s.q = [{ t: 'bt' }]; s.cur = null; s.xiu = 100; s.dao = 100; X.advance(s, r); s.cur.roll = { R: 0 }; X.choose(s, 'R', r);
  ok(s.realm === 2 && !s.items.bodhi && s.q.some(c => /三個境界/.test(c.tx || '')), '菩提珠走過三個境界就化作塵土');
  s = withItems({ bodhi: 3 }, { realm: 3 }); X.devSet(s, { dao: 0 }, r);
  const fd = s.items.bodhi.d; s.q = [{ t: 'bt' }]; s.cur = null; s.xiu = 100; s.dao = 100; X.advance(s, r); s.cur.roll = { R: 0 }; X.choose(s, 'R', r);
  ok(fd === 3 && s.items.bodhi.d === 2, '跌境不傷菩提珠；跌境後重返也算一個境界');
  s = withItems({ bodhi: 2 }, { realm: 3 }); const ur = X.useBodhi(s, r);
  ok(ur.ok && s.realm === 4 && !s.items.bodhi && ur.facts.includes('fanyin'), '捏碎菩提珠：直接晉升，聽見梵音');
  s = withItems({ bodhi: 2, mirror: 3, taie: 0 }, { realm: 8, xiu: 100, dao: 0, pool: 20000 }); s.cur = { t: 'duo' }; X.choose(s, 'R', r);
  ok(Object.keys(s.items).length === 0 && !X.canGain(s, 'bodhi'), '奪舍：寶物全留在舊的肉身裡，菩提珠這一世不會再有');
  s = withItems({ bodhi: 2 }, { realm: 5 }); X.devAscend(s, r);
  const nb = X.rebirth(s, r);
  ok(nb.items.bodhi && nb.items.bodhi.d === 2 && nb.got.bodhi === 1 && !X.canGain(nb, 'bodhi'), '菩提珠帶進輪迴（剩幾格就帶幾格），那一世不會再得到第二串');
  s = withItems({ bodhi: 2 }, { realm: 5 }); s.pool = 1; s.q = []; s.cur = null; X.advance(s, r);
  let g = 0; while (!s.end && g++ < 400) { const v = X.view(s); X.choose(s, v.L.lock ? 'R' : 'L', r); s.pool = Math.min(s.pool, 1); }
  ok(s.end && s.end.kind !== 'up' && (!s.items.bodhi || X.rebirth(s, r).items.bodhi), '壽終也一樣：還帶著菩提珠就帶進輪迴');
}

// ── 4. 宗門劇情 ──
{
  // 一世只問道一次
  const st = newLife(3, [], ['jian', 'tianji', 'zhifa', 'fo']);
  flush(st); const first = st.cur.k; X.choose(st, 'L', r);
  let again = 0; for (let i = 0; i < 300 && !st.end; i++) { if (st.cur.t === 'sp' && st.cur.k === 'wen') again++; const v = X.view(st); X.choose(st, v.L.lock ? 'R' : 'L', r); }
  ok(first === 'wen' && again === 0, '問道卡一世只出現一次');
  // 只有問道卡會改變宗門：資料裡沒有其他會換宗門的選項
  const keys = new Set(); for (const e of E) for (const sd of ['L', 'R']) if (e[sd]) for (const k of Object.keys(e[sd])) keys.add(k);
  ok(!keys.has('sect') && !keys.has('joinSect') && !keys.has('wen'), '事件選項沒有換宗門的欄位');
  const rejoinEv = E.filter(e => ['L', 'R'].some(sd => e[sd] && (e[sd].rejoin || e[sd].back))).map(e => e.id).sort();
  ok(rejoinEv.join() === 'r_back,t_return', `回宗只有兩張：隨同門回宗認錯、師父的口信（${rejoinEv.join()}）`);
  // 請辭：之後有一次回宗的機會
  const q = at({ realm: 2, cards: 40 }); X.joinSect(q, 'jian'); q.role.rank = 2; q.roleFx = null; put(q, 'q_quit'); X.choose(q, 'R', r);
  const sch = q.sched.filter(x => x.id === 'r_back');
  ok(q.role.k === 'rogue' && sch.length === 1 && sch[0].at >= q.cards + 3 && sch[0].at <= q.cards + 12, '請辭出山：排好一次回宗的口信（四到十一張之後）');
  const qa = JSON.parse(JSON.stringify(q)); qa.sched = []; put(qa, 'r_back');
  const qv = X.view(qa);
  ok(/凌霄劍主/.test(qv.tx) && qv.R.t === '回到劍閣', '口信來自這一世的師父，選項寫回到原本的宗門');
  X.choose(qa, 'R', r);
  ok(qa.role.k === 'sect' && qa.role.s === 'jian' && qa.role.rank === 2 && X.roleName(qa) === '真傳劍子', '回到劍閣，原本的位子');
  const qb = JSON.parse(JSON.stringify(q)); let met = 0;
  for (let i = 0; i < 40 && !qb.end; i++) { if (qb.cur.t === 'ev' && qb.cur.id === 'r_back') { met++; X.choose(qb, 'L', r); continue; } const v = X.view(qb); X.choose(qb, v.L.lock ? 'R' : 'L', r); }
  ok(met === 1 && qb.role.k === 'rogue' && !qb.sched.some(x => x.id === 'r_back'), '口信只來一次；婉拒就繼續當散修');
  const qc = JSON.parse(JSON.stringify(qa)); qc.used.q_quit = 0; delete qc.used.q_quit; put(qc, 'q_quit'); X.choose(qc, 'R', r);
  ok(qc.role.k === 'rogue' && !qc.sched.some(x => x.id === 'r_back'), '回宗之後再請辭，不會再有第二次機會');
  // 還俗
  const fo = at({ realm: 2, cards: 40 }); X.joinSect(fo, 'fo'); put(fo, 'fo_fan'); X.choose(fo, 'R', r);
  ok(fo.role.k === 'rogue' && fo.sched.some(x => x.id === 'r_back'), '佛門還俗：一樣有一次回去的機會');
  fo.sched = []; put(fo, 'r_back'); const fov = X.view(fo); X.choose(fo, 'R', r);
  ok(/慧覺大師/.test(fov.tx) && fov.R.t === '回到佛門' && fo.role.s === 'fo' && X.isFo(fo) && X.roleName(fo) === '正佛', '回到佛門，境界照佛門的叫法');
  // 叛逃、被逐
  const d = at({ realm: 3, cards: 40 }, SECT('wd', 2)); put(d, 'q_demon'); X.choose(d, 'R', r);
  ok(d.role.k === 'rogue' && d.role.hunted && X.sectId(d) === 'wd' && !d.sched.some(x => x.id === 'r_back'), '叛逃：沒有口信，也沒有改投敵宗');
  ok(!X.whoOk(d, E.find(e => e.id === 'r_back')), '叛逃的人遇不到師父的口信');
  const tr = E.find(e => e.id === 't_return');
  ok(tr.once && X.whoOk(d, tr), '叛逃的人會遇到一次隨同門回宗認錯（一世一次）');
  put(d, 't_return'); X.choose(d, 'R', r);
  ok(d.role.k === 'sect' && d.role.rank === 0 && X.sectId(d) === 'wd', '隨同門回宗認錯：回到原本的宗門，從最底層做起');
  const ex = at({ realm: 4, cards: 40 }, SECT('wd', 1)); ex.hh = Object.assign(ex.hh, { furnace: true }); put(ex, 'hh_purge', { R: 1 }); X.choose(ex, 'R', r);
  ok(ex.role.k === 'rogue' && ex.role.expelled && X.roleName(ex) === '被逐散修' && !ex.sched.some(x => x.id === 'r_back'), '被逐出宗門：沒有排口信');
  ok(!X.whoOk(ex, E.find(e => e.id === 'r_back')) && !X.whoOk(ex, tr), '被逐出宗門的人：遇不到口信，也遇不到回宗認錯');
  // 等口信的時候入魔、奪舍，口信就作廢
  const dm = at({ realm: 1, cards: 40 }, SECT('wd', 1)); put(dm, 'q_quit'); X.choose(dm, 'R', r);
  dm.mo = 5; dm.xiu = 100; dm.dao = 100; dm.q = [{ t: 'bt' }]; dm.cur = null; X.advance(dm, r); X.choose(dm, 'L', r);
  let seen = 0; for (let i = 0; i < 30 && !dm.end; i++) { if (dm.cur.t === 'ev' && dm.cur.id === 'r_back') seen++; const v = X.view(dm); X.choose(dm, v.L.lock ? 'R' : 'L', r); }
  ok(X.isDemon(dm) && seen === 0, '請辭後入魔：師父的口信不會來');
  const du = at({ realm: 8, cards: 40, xiu: 100, dao: 0, pool: 20000 }, SECT('wd', 1)); put(du, 'q_quit'); X.choose(du, 'R', r); du.cur = { t: 'duo' }; X.choose(du, 'R', r);
  ok(du.duo && !du.sched.some(x => x.id === 'r_back'), '請辭後奪舍：口信作廢');
  // 合歡宗、魔教：魔道的路
  const hh = at({ realm: 2 }, SECT('jian', 2)); hh.hh = Object.assign(hh.hh, { furnace: true }); put(hh, 'hh_join');
  const hv = X.view(hh); X.choose(hh, hv.R.lock ? 'L' : 'R', r);
  ok(X.isDemon(hh) && hh.role.path === 'hehuan', '加入合歡宗是入魔（魔道的路），不是再拜一個正道宗門');
  // 中州客卿：名籍還在原本的宗門
  const zz = at({ realm: 4 }, SECT('tianji', 3)); put(zz, 'h_zhong'); X.choose(zz, 'R', r);
  ok(zz.role.k === 'sect' && zz.role.s === 'tianji' && zz.role.rank === 3 && [zz.cur, ...zz.q].some(c => /名籍仍留在天機門/.test(c.tx || '')), '中州客卿：仍是原本宗門的人');
  // 改投（測試捷徑）不會解鎖宗門
  const ch = newLife(2, [], []); flush(ch); X.devSect(ch, 'jian', r);
  ok(X.sectId(ch) === 'jian' && !(ch.facts || []).some(f => f.startsWith('unlock:')), '測試捷徑改投宗門：不會解鎖');
  X.devAscend(ch, r);
  ok(!ch.end.unl, '改投之後飛昇（沒有太阿劍尊）也不會解鎖劍閣');
}

// ── 5. 舊存檔進行中的這一世 ──
{
  const old = X.newGame(4); delete old.wd; old.cards = 30; old.realm = 3; old.role = { k: 'demon', path: 'lone', hunted: true, traitor: false, rank: 0 };
  old.items = { bodhi: { d: 2 }, mirror: { d: 1 } }; old.got = { mirror: 1, bodhi: 1, taie: 0 }; old.cur = { t: 'ev', id: 'g_stuck' };
  X.advance(old, r);
  ok(old.wd === null && !old.items.bodhi && old.items.mirror && old.q.some(c => /菩提珠/.test(c.tx || '')), 'v1.0.3 以血祭入魔還帶著菩提珠的存檔：讀檔時菩提珠碎裂，天機鏡留著');
  const oj = X.newGame(4); delete oj.wd; oj.cards = 30; oj.realm = 5; oj.role = { k: 'demon', path: 'wanted', hunted: true, traitor: true, rank: 0 };
  oj.cur = { t: 'ev', id: 'd_judge', vi: 0 }; oj.vseen = { d_judge: [1, 0, 0, 0] };
  X.advance(oj, r);
  ok(X.view(oj).sp === '劍閣太上長老' && oj.vseen.d_judge.join() === '0,1,0,0,0', '舊存檔停在正道大能：還是原本的那位（劍宗改稱劍閣），出現次數跟著挪');
  const keep = X.newGame(2); keep.wd = null; keep.cur = { t: 'ev', id: 'd_judge', vi: 0 }; keep.realm = 5; keep.role = { k: 'demon', path: 'wanted', hunted: true, traitor: true, rank: 0 };
  X.advance(keep, r);
  ok(keep.cur.vi === 0, '新版的存檔不會被挪');
  // 舊存檔進行中、帶著物品：玩到結束，再轉世進新的世界
  const rr = rngOf(4242);
  let bad = 0; const why = [];
  for (let i = 0; i < 200; i++) {
    const st = X.newGame(2 + (i % 3)); delete st.wd;
    Object.assign(st, { cards: 20 + (i % 30), realm: 1 + (i % 6), q: [], cur: null });
    st.role = i % 5 === 0 ? { k: 'rogue', rank: 0, traitor: false, hunted: false } : { k: 'sect', rank: i % 4, traitor: false, hunted: false };
    const its = {}; if (i % 2) its.mirror = { d: 1 + (i % 3) }; if (i % 3) its.bodhi = { d: 1 + (i % 3) }; if (i % 4 === 1) its.taie = { d: 0 };
    st.items = its; st.got = { mirror: its.mirror ? 1 : 0, bodhi: its.bodhi ? 1 : 0, taie: its.taie ? 1 : 0 };
    X.advance(st, rr);
    if (st.wd !== null) { bad++; why.push('舊存檔進行中的這一世有了世界'); }
    const errs = play(st, rr, { crush: 0.03 });
    if (errs.length) { bad++; if (why.length < 5) why.push(`#${i} ${errs.join('、')}`); }
    const held = !!st.items.bodhi, nx = X.rebirth(st, rr);
    nx.known = ['tingyu']; nx.knownAt = 1; nx.wd = X.mkWorld(nx.known, { sects: { fo: 1 } }, nx.life); X.advance(nx, rr); flush(nx, rr);
    if (!(nx.cur.t === 'sp' && nx.cur.k === 'wen') || !!nx.items.bodhi !== held || nx.items.mirror || nx.items.taie) { bad++; if (why.length < 5) why.push(`#${i} 轉世後不對`); }
  }
  ok(bad === 0, `舊存檔進行中帶著物品的 200 世：玩完、轉世進新的世界都沒有問題${bad ? '：' + why.join('；') : ''}`);
}

console.log(`組合測試：通過 ${pass}，失敗 ${fail}`);
console.log(`（整局測試：${stats.lives} 世從舊進度開局、問道 ${stats.wen} 次、請辭 ${stats.quit}、回宗 ${stats.back}、婉拒回宗 ${stats.backNo}、叛逃 ${stats.defect}、隨同門回宗 ${stats.rejoin}、被逐 ${stats.expel}、入魔 ${stats.demon}、魔佛 ${stats.mofo}、奪舍 ${stats.duo}、梵音 ${stats.fanyin}）`);
if (fail) process.exit(1);
