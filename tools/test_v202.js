// test_v202.js — v2.0.2：宗門解鎖的時機與說明卡、佛門弟子選輪迴道號、切磋失手、物品說明只寫用法
const X = require('../engine.js'), E = require('../data.js');
X.setData(E);
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log('✓ ' + msg); } else { fail++; console.log('✗ ' + msg); } };
function rngOf(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r = rngOf(201);
const at = (patch, role, wd) => { const st = X.newGame(2); st.q = []; Object.assign(st, patch || {}); if (role) st.role = role; st.wd = wd || X.mkWorld([], { sects: {} }, 2); st.wdStarted = true; st.cur = null; X.advance(st, r); return st; };
const SECT = (s, rank) => ({ k: 'sect', rank: rank || 0, traitor: false, hunted: false, s });
const all = st => [st.cur, ...st.q].filter(Boolean);
const leap = st => { st.q = [{ t: 'sp', k: 'title', lp: 1 }]; st.cur = null; X.advance(st, r); return st; };

// ── 1. 宗門解鎖：說明卡在解鎖的當下（用測試捷徑的三種情境）──
{
  const tail = name => `下一世起，問道的岔路口會多一條通往${name}的路`;
  const j = at({ realm: 8 }, SECT('wd'));
  X.devUnl(j, 'jian', r);
  const jc = all(j).map(c => c.sp || c.t);
  ok(j.facts.includes('unlock:jian') && jc[0] === '太阿劍' && jc.indexOf('人間遺念') > 0 && all(j).some(c => (c.tx || '').includes(tail('劍閣'))), '劍閣：帶著太阿劍飛昇，第一張就是劍閣的說明卡');
  const t = X.devUnl(at({}, SECT('wd')), 'tianji', r); t.wd = X.mkWorld([], { sects: {} }, 2);
  while (t.cur.t === 'msg') X.choose(t, 'L', r);
  const tv = X.view(t), tr = X.choose(t, 'R', r);
  ok(t.cur && tv.sp === '瓶頸鬆動' && tr.facts.includes('unlock:tianji') && all(t).some(c => c.sp === '碎鏡' && c.tx.includes(tail('天機門'))), '天機門：衝關失敗、天機鏡碎了，當下出現天機門的說明卡');
  const z = X.devUnl(at({}, SECT('wd')), 'zhifa', r); z.wd = X.mkWorld([], { sects: {} }, 2);
  while (z.cur.t === 'msg') X.choose(z, 'L', r);
  const zid = z.cur.id, zr = X.choose(z, 'R', r), zc = all(z).find(c => c.sp === '執法');
  ok(zid === 's_p3' && zr.facts.includes('unlock:zhifa') && zc && zc.tx.startsWith('小宗小派都有人執法，更何況一方天地。升任執事之後') && zc.tx.includes(tail('執法殿')), '執法殿：升任執事的當下出現說明卡（小宗小派都有人執法，更何況一方天地）');
  const f = at({ realm: 2 }, SECT('wd')); X.devGain(f, 'bodhi', r);
  const fr = X.useBodhi(f, r);
  ok(fr.facts.includes('unlock:fo') && all(f).some(c => c.sp === '梵音' && c.tx.includes(tail('佛門'))), '佛門：捏碎菩提珠聽見梵音，說明卡寫著下一世多一條通往佛門的路');
  const o = X.newGame(3); delete o.wd; o.cards = 30; o.realm = 2; o.role = SECT('wd', 2); o.q = [{ t: 'ev', id: 's_p3', roll: { L: 0, R: 0 } }]; o.cur = null; X.advance(o, r);
  ok(X.choose(o, 'R', r).facts.includes('unlock:zhifa'), '舊存檔進行中的這一世（沒有世界）：升任執事照樣解鎖');
}

// ── 2. 佛門弟子接上前世道果，選輪迴道號就離開佛門 ──
{
  const st = leap(at({ realm: 7, top: 7 }, SECT('fo')));
  const v = X.view(st), side = st.cur.o[0] === 'lunhuiz' ? 'L' : 'R', other = side === 'L' ? 'R' : 'L';
  ok(st.cur.o.includes('lunhuiz') && v[side].t === '就叫「輪迴道君」，離開佛門' && v[side].notes.includes('從此成為散修'), '正佛接上道果：輪迴道君的選項註明離開佛門、成為散修');
  ok(!/離開佛門/.test(v[other].t), '另一邊（佛門道號）沒有這個註明');
  const keep = JSON.parse(JSON.stringify(st));
  const res = X.choose(st, side, r);
  ok(st.title.id === 'lunhuiz' && st.role.k === 'rogue' && !st.role.hunted && !X.isFo(st) && res.facts.includes('fo:leave') && res.roleFx && res.roleFx.t === '散修', '選了輪迴道君：離開佛門，成為散修');
  ok(!st.sched.some(x => x.id === 'r_back') && all(st).some(c => /離開了佛門/.test(c.tx || '')), '這不算請辭：沒有回宗的口信，訊息寫著離開了佛門');
  ok(X.titleOf(st) === '大乘' && X.realmName(st) === '大乘期', '離開佛門之後，境界改回一般的叫法（不再叫寂滅）');
  X.choose(keep, other, r);
  ok(keep.role.k === 'sect' && keep.role.s === 'fo' && X.isFo(keep), '選另一邊：留在佛門');
  const mf = X.devFo(at({}, SECT('fo')), 'mofo', r);
  Object.assign(mf, { realm: 7, top: 7 }); leap(mf);
  const mv = X.view(mf), ms = mf.cur.o[0] === 'lunhuim' ? 'L' : 'R';
  ok(mf.cur.o.includes('lunhuim') && mv[ms].t === '就叫「輪迴魔君」，離開佛門' && mv[ms].notes.includes('從此成為散魔'), '魔佛接上道果：輪迴魔君的選項註明離開佛門、成為散魔');
  X.choose(mf, ms, r);
  ok(mf.title.id === 'lunhuim' && X.isDemon(mf) && mf.role.path === 'lone' && mf.role.hunted && !X.isFo(mf), '魔佛選了輪迴魔君：成為散魔，照樣被追殺');
  const wd = leap(at({ realm: 7, top: 7 }, SECT('wd', 3))), wv = X.view(wd), ws = wd.cur.o[0] === 'lunhuiz' ? 'L' : 'R';
  ok(wv[ws].t === '就叫「輪迴道君」', '其他宗門的人：選項照舊');
  X.choose(wd, ws, r);
  ok(wd.role.k === 'sect' && wd.role.s === 'wd', '其他宗門的人選輪迴道君：還在原本的宗門');
}

// ── 3. 切磋失手：宗門弟子築基之前不會遇到 ──
{
  ok(E.find(e => e.id === 'q_accident').minR === 1, '切磋失手要築基之後');
  const rr = rngOf(7);
  let qi = 0, zhuji = 0;
  for (let i = 0; i < 1500; i++) {
    const st = X.newGame(1); st.wd = X.mkWorld([], { sects: {} }, 1); X.advance(st, rr);
    for (let g = 0; g < 400 && !st.end && st.realm <= 1; g++) {
      if (st.cur.t === 'ev' && st.cur.id === 'q_accident') { if (st.realm === 0) qi++; else zhuji++; }
      const v = X.view(st); let side = rr() < 0.5 ? 'L' : 'R';
      if (v[side] && v[side].lock) side = side === 'L' ? 'R' : 'L';
      if (st.cur.t === 'ev' && st.cur.id === 'q_accident') side = 'L';   // 認罪受罰，留在宗門
      X.choose(st, side, rr);
    }
  }
  ok(qi === 0 && zhuji > 50, `1500 世的煉氣、築基期：煉氣期遇到 ${qi} 次，築基期遇到 ${zhuji} 次`);
}

// ── 4. 物品說明只寫用法 ──
{
  const off = ['取得', '得到', '輪迴', '轉世', '梵音', '奪走', '搶', '賣', '入魔', '一世', '耐久', '裂', '修好'];
  for (const id of Object.keys(X.ITEMS)) {
    const I = X.ITEMS[id], hit = off.filter(w => I.desc.includes(w) || I.tip.includes(w));
    ok(!hit.length && I.desc.length <= 80, `${I.name}的說明只寫用法（${I.desc.length} 字${hit.length ? '，提到了' + hit.join('、') : ''}）`);
  }
}

console.log(`v2.0.2：通過 ${pass}，失敗 ${fail}`);
if (fail) process.exit(1);
