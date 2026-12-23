// sim.js — 用不同的玩家習慣跑上千局，檢查每個境界要幾張卡才突破、會不會常常壽終或跌境。
// 用法：node sim.js [局數] [只跑某個習慣]
// 環境變數：SECT=wd|jian|tianji|zhifa|fo 這一世拜入的宗門（v2.0.0）；TIER=none|jun|zs|ms|sk 天缺；
//          START=new|ortho|demon|hehuan|duo 起點；BLOOD=0~1 見到血祭時接受的機率（預設 0.5）；DUO=0~1 天劫失敗時奪舍的機率（預設 1）；
//          JOIN=0~1 收服仙子後加入合歡宗的機率（預設 0.5）；ACH=1 列成就解鎖率；SPLIT=1 正道／魔修分開列；EFF、AMP、LOSS 覆寫倍率
const XX = require('../engine.js');
const EVENTS = require('../data.js');
XX.setData(EVENTS);
for (const [env, key] of [['EFFQI', 'effQi'], ['EFF', 'eff'], ['AMP', 'demonAmp'], ['LOSS', 'demonLoss']]) if (process.env[env]) XX.CFG[key] = +process.env[env];
if (process.env.DUOBASE) XX.CFG.duo.base = +process.env.DUOBASE;
if (process.env.DUODBASE) XX.CFG.duo.demonBase = +process.env.DUODBASE;
if (process.env.DUOKEEP) XX.CFG.duo.keep = +process.env.DUOKEEP;

function rngOf(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// 期望效果（已含魔修的放大）
function expect(st, ch) {
  const outs = XX.outcomes(st, ch, XX.evOf(st));
  if (!ch.rand) return outs[0];
  const e = { x: 0, d: 0, s: 0, l: 0 };
  ch.rand.forEach((o, i) => { for (const k of ['x', 'd', 's', 'l']) e[k] += o.p * outs[i][k]; });
  return e;
}
function util(st, e) {
  const nx = st.xiu < 100 ? 1 : 0.05;
  const nd = st.dao < 100 ? (st.dao < 35 ? 2.5 : 1) : 0.05;
  const ns = st.stone < 25 ? 0.6 : 0.3;
  const per = XX.perOf(st);
  const left = st.pool / per;
  const nl = left < 8 ? 6 : 2.5;
  const lc = e.l * XX.cap(st.realm) / per / 100;   // 壽命％ 換算成「幾張卡」
  const gx = Math.min(e.x, 100 - st.xiu), gd = Math.min(e.d, 100 - st.dao);
  return nx * gx + nd * gd + ns * e.s + nl * lc;
}
const gumbel = r => -Math.log(-Math.log(r() + 1e-12) + 1e-12);
const P = k => (process.env[k] != null ? +process.env[k] : null);
const BLOOD = P('BLOOD') ?? 0.5, DUO = P('DUO') ?? 1, JOIN = P('JOIN') ?? 0.5;

const POLICIES = {
  random: (st, v, r) => pickRandom(v, r),
  casual: (st, v, r) => pickUtil(st, v, r, 10),
  normal: (st, v, r) => pickUtil(st, v, r, 4),
  greedy: (st, v, r) => {
    const ok = ['L', 'R'].filter(s => !v[s].lock);
    if (st.cur.t !== 'ev' || special(st)) return pickUtil(st, v, r, 4);
    const k = st.xiu < 100 ? 'x' : 'd';   // 修為優先，修為滿了才顧道心
    return ok.sort((a, b) => expect(st, XX.choiceOf(st, b))[k] - expect(st, XX.choiceOf(st, a))[k])[0];
  },
};
const special = st => st.cur.t === 'ev' && ['hh_big', 'hh_join'].includes(st.cur.id);
function pickRandom(v, r) {
  const ok = ['L', 'R'].filter(s => !v[s].lock);
  return ok[Math.floor(r() * ok.length)];
}
const IV = { mirror: 15, bodhi: 22, taie: 16 };   // 模擬玩家對各物品的主觀價值
function effect(st, side, ch) {
  const e = expect(st, ch);
  let pen = 0;
  const seer = st.items && st.items.mirror;
  if (seer) {
    const ex = (k, id) => (ch.rand || []).reduce((a, o) => a + o.p * ((k === 'dmg' ? (o.dmg && o.dmg[id]) : (o.lose === id ? 1 : 0)) || 0), 0);
    const bet = ch.rand && !ch.noLuck ? 0.5 * (ch.fate ? seer.d : 1) : 0;     // 賭輸：一般裂一道，逆天之舉整面碎
    pen = 4 * (((ch.dmg && ch.dmg.mirror) || 0) + ex('dmg', 'mirror') + bet) + 12 * ((ch.lose === 'mirror' ? 1 : 0) + ex('lose', 'mirror'));
  }
  if (ch.gain && XX.canGain(st, ch.gain)) pen -= (IV[ch.gain] || 10) * (ch.gainP ? XX.CFG.itemP : 1);
  const held = Object.keys(st.items || {}).filter(id => XX.ITEMS[id]);
  const loseAny = (ch.lose === 'any' ? 1 : 0) + (ch.rand || []).reduce((a, o) => a + (o.lose === 'any' ? o.p : 0), 0);
  if (loseAny && held.length) pen += loseAny * Math.max(...held.map(id => IV[id] || 10));
  // 身分的主觀價值：想往上爬、怕被追殺
  const roleV = o => (o.promote ? 8 : 0) - (o.demote ? 6 : 0) - (o.leave === 'quit' ? 3 : 0) - (o.leave === 'defect' ? 15 : 0) - (o.leave === 'expel' ? 12 : 0) + (o.pardon ? 12 : 0) - (o.rejoin ? 4 : 0);
  pen -= roleV(ch) + (ch.rand || []).reduce((a, o) => a + o.p * roleV(o), 0);
  if (ch.fix === 'mirror') pen -= 4 * (3 - st.items.mirror.d);
  return { e, pen };
}
function pickUtil(st, v, r, sigma) {
  const ok = ['L', 'R'].filter(s => !v[s].lock);
  const c = st.cur;
  if (c.t === 'bt') {
    if (v.bloodSide) return r() < BLOOD ? 'L' : 'R';
    return ok.includes('L') && (st.duo || st.stone >= 30) ? 'L' : 'R';
  }
  if (c.t === 'trib') return ok.includes('L') ? 'L' : 'R';
  if (c.t === 'duo') return r() < DUO ? 'R' : 'L';
  if (c.t === 'ev' && c.id === 'hh_big') return 'R';
  if (c.t === 'ev' && c.id === 'hh_join') return r() < JOIN ? 'R' : 'L';
  if (c.t !== 'ev') return ok[0];
  let best = null, bv = -1e9;
  for (const s of ok) { const { e, pen } = effect(st, s, XX.choiceOf(st, s)); const u = util(st, e) - pen + sigma * gumbel(r); if (u > bv) { bv = u; best = s; } }
  return best;
}

function play(policy, seed, start) {
  const r = rngOf(seed);
  let st = XX.newGame(process.env.TIER ? 2 : 1);
  if (process.env.SECT || process.env.TIER) {
    st.known = []; st.knownAt = 1; st.wdStarted = true;
    st.wd = { tier: process.env.TIER || null, sects: ['jian', 'tianji', 'zhifa', 'fo'], over: false, ten: false };
    if (process.env.SECT) XX.joinSect(st, process.env.SECT);
    st.facts = []; st.roleFx = null;
  }
  if (start === 'demon') st = XX.devDemon(st, r);
  else if (start === 'ortho') st = XX.devOrtho(st, r);
  else if (start === 'hehuan') st = XX.devHehuan(st, r);
  else if (start === 'duo') st = XX.devDuo(st, r);
  XX.advance(st, r);
  const enter = { [st.realm]: st.cards }, perRealm = {}, xFull = {}, dFull = {}, reached = new Set([st.realm]);
  let locks = 0, evs = 0, btFail = 0, guard = 0, blood = 0, duoAt = null, duoTop = null, rare = 0, exams = [0, 0];
  const ach = new Set(XX.achCheck(st, []));
  const got = { mirror: 0, bodhi: 0, taie: 0 };
  while (!st.end || st.cur.t !== 'end') {
    if (++guard > 6000) { console.error((st._trail || []).slice(-14).join('\n')); throw new Error('loop'); }
    const v = XX.view(st);
    if (process.env.TRAIL) (st._trail || (st._trail = [])).push(`${st.cur.t}:${st.cur.id || st.cur.n || ''} r${st.realm} x${Math.round(st.xiu)} d${Math.round(st.dao)} p${Math.round(st.pool)} s${Math.round(st.stone)} q[${st.q.map(c => c.t + (c.id ? ':' + c.id : '')).join(',')}] L${v.L.lock ? '鎖' : ''} R${v.R.lock ? '鎖' : ''}`);
    if (st.cur.t === 'ev') { evs++; if (v.L.lock || v.R.lock) locks++; if (v.rare) rare++; }
    if (v.bloodSide) blood++;
    const side = start === 'demon' && v.bloodSide ? 'L' : POLICIES[policy](st, v, r);
    const wasBt = st.cur.t === 'bt', rBefore = st.realm, topBefore = st.top, inDuo = !!st.duo;
    const res = XX.choose(st, side, r);
    if (!res.ok) throw new Error('locked pick');
    XX.achCheck(st, res.facts).forEach(a => ach.add(a));
    for (const f of res.facts) {
      if (f.startsWith('gain:')) got[f.slice(5)] = (got[f.slice(5)] || 0) + 1;
      if (f === 'exam:pass') exams[0]++;
      if (f === 'exam:fail') exams[1]++;
    }
    if (res.duo) { duoAt = st.cards; }
    if (wasBt && st.realm === rBefore) btFail++;
    if (st.duo && !inDuo) continue;
    if (st.realm === rBefore && !st.duo) {
      const rc = st.cards - (enter[st.realm] ?? 0);
      if (st.xiu >= 100 && xFull[st.realm] == null && st.realm === st.top) xFull[st.realm] = rc;
      if (st.dao >= 100 && dFull[st.realm] == null && st.realm === st.top) dFull[st.realm] = rc;
    }
    if (!st.duo && st.realm > rBefore && st.realm > topBefore) { perRealm[rBefore] = st.cards - enter[rBefore]; enter[st.realm] = st.cards; reached.add(st.realm); }
    else if (!st.duo && st.realm !== rBefore) enter[st.realm] = st.cards;
    if (st.duo) duoTop = Math.max(duoTop || 0, st.realm);
  }
  const demon = XX.isDemon(st);
  const R = st.role;
  const path = demon ? (R.path === 'hehuan' ? (R.rank ? '合歡宗主' : '合歡聖子') : R.path === 'cult' ? '魔教教主' : R.path === 'lone' ? '散魔' : R.path === 'fo' ? '魔佛' : '入魔未擇路')
    : R.k === 'sect' && R.s === 'fo' ? (st.realm >= 2 ? '正佛' : '佛門弟子')
    : R.k === 'sect' && st.log['return'] ? '離宗又回' : R.k === 'sect' && st.log['rejoin'] ? '叛逃後回宗'
    : st.log['defect'] ? '叛逃' : st.log['expel'] ? '被逐' : st.log['quit'] ? '請辭散修' : '留在宗門';
  const hunts = ['t_hunt', 't_judge', 'd_hunt', 'd_judge', 'd_list'].reduce((a, id) => a + (st.log['ev:' + id + ':L'] || 0) + (st.log['ev:' + id + ':R'] || 0), 0);
  return { end: st.end, perRealm, xFull, dFull, reached, falls: st.falls, locks, evs, btFail, stone: st.stone, ach, role: XX.roleName(st), path, hunts, demon, blood, got,
    duo: duoAt != null || !!st.end.duo, duoTop, rare, exams, hh: st.hh, rankTop: Math.max(0, ...Object.keys(st.log).filter(k => k.startsWith('rank:')).map(k => +k.slice(5))),
    title: st.title ? st.title.id : '', evoTry: Object.keys(st.flags || {}).filter(k => k.startsWith('evo:')),
    bodhiUse: st.log['bodhi:use'] || 0, bodhiGuard: st.log['bodhi:guard'] || 0, wasDemonAt: st.log['demon'] ? (st.hist.find(h => h.blood) || {}).r : null };
}

function stats(a) {
  if (!a.length) return '   —';
  a = a.slice().sort((x, y) => x - y);
  const q = p => a[Math.min(a.length - 1, Math.floor(p * a.length))];
  const m = a.reduce((s, x) => s + x, 0) / a.length;
  return `${m.toFixed(1).padStart(5)} (p10 ${q(0.1)}, p50 ${q(0.5)}, p90 ${q(0.9)})`;
}
const pc = (n, d) => `${(100 * n / Math.max(1, d)).toFixed(1)}%`;

const N = +process.argv[2] || 3000;
const only = process.argv[3];
const START = process.env.START || 'new';
for (const pol of Object.keys(POLICIES)) {
  if (only && pol !== only) continue;
  const runs = [];
  for (let i = 0; i < N; i++) runs.push(play(pol, (+process.env.SEED || 1000) + i * 7919, START));
  const ends = {};
  runs.forEach(g => { const k = g.end.kind + (g.end.duo ? '(奪舍)' : '') + (g.end.kind === 'up' ? '' : '@' + XX.REALMS[g.end.realm]); ends[k] = (ends[k] || 0) + 1; });
  const up = runs.filter(g => g.end.kind === 'up'), up1 = up.filter(g => !g.end.duo);
  const duos = runs.filter(g => g.duo);
  console.log(`\n=== ${pol} (${N} 局，起點 ${START}) ===  飛昇率 ${pc(up.length, N)}（第一具肉身 ${pc(up1.length, N)}，奪舍後 ${pc(up.length - up1.length, N)}）  平均跌境 ${(runs.reduce((s, g) => s + g.falls, 0) / N).toFixed(2)}  突破失敗 ${(runs.reduce((s, g) => s + g.btFail, 0) / N).toFixed(2)} 次/局  鎖住選項 ${pc(runs.reduce((s, g) => s + g.locks, 0), runs.reduce((s, g) => s + g.evs, 0))}`);
  console.log('結局：', Object.entries(ends).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pc(v, N)}`).join('  '));
  if (up.length) console.log('飛昇總卡數：', stats(up.map(g => g.end.cards)));
  if (duos.length) console.log(`奪舍：${pc(duos.length, N)} 的局奪舍，其中飛昇 ${pc(duos.filter(g => g.end.kind === 'up').length, duos.length)}；奪舍後最高到 ${stats(duos.map(g => g.duoTop || 3))}`);
  const G = k => runs.filter(g => g.got[k]).length;
  console.log(`物品：天機鏡 ${pc(G('mirror'), N)}（拿到兩次 ${pc(runs.filter(g => g.got.mirror >= 2).length, N)}）  菩提珠 ${pc(G('bodhi'), N)}（捏碎破境 ${pc(runs.filter(g => g.bodhiUse).length, N)}、擋下失敗 ${pc(runs.filter(g => g.bodhiGuard).length, N)}）  太阿劍 ${pc(G('taie'), N)}  ｜ 高階機緣 ${(runs.reduce((s, g) => s + g.rare, 0) / N).toFixed(2)} 次/局`);
  const ex = runs.reduce((a, g) => [a[0] + g.exams[0], a[1] + g.exams[1]], [0, 0]);
  if (ex[0] + ex[1]) console.log(`考核：通過 ${pc(ex[0], ex[0] + ex[1])}；最高職位`, Object.entries(runs.reduce((m, g) => { const k = XX.RANKS[g.rankTop]; m[k] = (m[k] || 0) + 1; return m; }, {})).map(([k, v]) => `${k} ${pc(v, N)}`).join('  '));
  if (START === 'new' || START === 'hehuan') {
    const hh = runs.filter(g => g.hh && (g.hh.lv || g.hh.furnace || g.hh.joined || g.end.kind === 'ding'));
    console.log(`合歡：赴約過 ${pc(runs.filter(g => g.ach.has('hh1')).length, N)}  大合歡收服 ${pc(runs.filter(g => g.ach.has('hhfurn')).length, N)}  鼎爐結局 ${pc(runs.filter(g => g.end.kind === 'ding').length, N)}  入合歡宗 ${pc(runs.filter(g => g.ach.has('hhjoin')).length, N)}  成為宗主 ${pc(runs.filter(g => g.ach.has('hhlord')).length, N)}  （有合歡經歷 ${pc(hh.length, N)}）`);
  }
  if (START === 'new') {
    const dm = runs.filter(g => g.wasDemonAt != null), at = {};
    dm.forEach(g => { const k = XX.REALMS[g.wasDemonAt]; at[k] = (at[k] || 0) + 1; });
    console.log(`魔道：見到血祭 ${pc(runs.filter(g => g.blood).length, N)}  血祭入魔 ${pc(dm.length, N)}（入魔時到達`, Object.entries(at).map(([k, v]) => `${k} ${v}`).join('、'), '）');
  }
  if (process.env.SECT || process.env.TITLES) {
    const tc = {}; runs.forEach(g => { if (g.title) tc[g.title] = (tc[g.title] || 0) + 1; });
    console.log('道號：', Object.entries(tc).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${XX.TBY[k].name} ${pc(v, N)}`).join('  '));
  }
  const paths = {}; runs.forEach(g => { const Q = paths[g.path] || (paths[g.path] = { n: 0, up: 0, h: 0 }); Q.n++; if (g.end.kind === 'up' && !g.end.duo) Q.up++; Q.h += g.hunts; });
  console.log('依路線：', Object.entries(paths).map(([k, Q]) => `${k} ${pc(Q.n, N)}（飛昇 ${pc(Q.up, Q.n)}${Q.h ? `，追殺 ${(Q.h / Q.n).toFixed(1)} 次` : ''}）`).join('  '));
  if (process.env.ACH) {
    const cnt = {}; runs.forEach(g => g.ach.forEach(a => { cnt[a] = (cnt[a] || 0) + 1; }));
    console.log('成就（單世解鎖率）：', XX.ACH.map(a => `${a.name} ${Math.round(100 * (cnt[a.id] || 0) / N)}%`).join('、'));
  }
  const groups = process.env.SPLIT ? [['正道', g => !g.demon], ['魔修', g => g.demon]] : [['', () => true]];
  for (const [gname, gf] of groups) for (let rr = 0; rr < 9; rr++) {
    const R = runs.filter(g => gf(g) && g.reached.has(rr));
    if (!R.length) continue;
    const adv = R.filter(g => g.perRealm[rr] != null);
    const pr = adv.map(g => g.perRealm[rr]);
    const xf = R.filter(g => g.xFull[rr] != null).map(g => g.xFull[rr]);
    const df = R.filter(g => g.dFull[rr] != null).map(g => g.dFull[rr]);
    const okN = rr === 8 ? R.filter(g => g.end.kind === 'up' && !g.end.duo).length : adv.length;
    console.log(`${gname}${XX.REALMS[rr]}  到達 ${String(R.length).padStart(4)}  突破率 ${(100 * okN / R.length).toFixed(0).padStart(3)}%  突破用卡 ${stats(pr)}  修為滿 ${stats(xf)}  道心滿 ${stats(df)}`);
  }
}
