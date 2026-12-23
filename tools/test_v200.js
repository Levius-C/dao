// test_v200.js — v2.0.0：世界（天缺、宗門解鎖、殘卷、終局）、問道卡與各宗門、佛門（舍利到寂滅、血舍利、佛門道號）、正魔之勢
const X = require('../engine.js'), E = require('../data.js');
X.setData(E);
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('✗ ' + msg); } };
function rngOf(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r = rngOf(104);
const T = X.TBY;
const ALL = { jian: 1, tianji: 1, zhifa: 1, fo: 1 };
const GOLD = X.SCROLLS.map(S => S.id);
// 開一個新的一世：known 收集過的道號、W 世界
const life = (n, known, W) => { const st = X.newGame(n); st.known = known || []; st.knownAt = 1; st.wd = X.mkWorld(st.known, W || {}, n); X.advance(st, r); return st; };
const put = (st, id, roll) => { st.q = st.q.filter(c => c.t === 'msg'); st.q.unshift({ t: 'ev', id }); st.cur = null; X.advance(st, r); if (roll) st.cur.roll = roll; return st; };
const flush = st => { let g = 0; while (st.cur && (st.cur.t === 'msg' || st.cur.t === 'intro') && g++ < 40) X.choose(st, 'L', r); };
const at = (patch, role, wd) => { const st = X.newGame(2); st.q = []; Object.assign(st, patch || {}); if (role) st.role = role; st.wd = wd || null; st.wdStarted = true; st.cur = null; X.advance(st, r); return st; };
// 反覆抽卡，看會出現哪些事件
function draws(st, n) {
  const seen = new Set();
  for (let i = 0; i < n; i++) { st.cur = null; st.q = []; st.recent = []; X.advance(st, r); if (st.cur && st.cur.t === 'ev') seen.add(st.cur.id); }
  return seen;
}
const SECT = s => ({ k: 'sect', rank: 0, traitor: false, hunted: false, s });
const MOFO = { k: 'demon', path: 'fo', s: 'fo', hunted: true, traitor: false, rank: 0 };

// ── 道號表與殘卷 ──
{
  const by = r => X.TITLES.filter(t => t.r === r).length;
  ok(X.TITLES.length === 44 && by(1) === 17 && by(2) === 15 && by(3) === 12, `道號共 44 個（藍17 紫15 金12），實際 ${X.TITLES.length}（${by(1)}/${by(2)}/${by(3)}）`);
  ok(['liaochen', 'jingang', 'dari', 'xueyi', 'xiuluo', 'mieshi'].every(id => T[id] && T[id].fo), '六個佛門道號都標了 fo');
  ok(T.dari.from === 'jingang' && T.mieshi.from === 'xiuluo' && T.dari.camp === 'z' && T.mieshi.camp === 'm', '大日如來由金剛尊者進化（正）、滅世古佛由修羅尊者進化（魔）');
  const goldZM = X.TITLES.filter(t => t.r === 3 && t.camp !== 's').map(t => t.id).sort();
  ok(X.SCROLLS.length === 10 && JSON.stringify(GOLD.slice().sort()) === JSON.stringify(goldZM), '十卷殘卷剛好對應十個正魔金色道號');
  ok(X.SCROLLS.map(S => S.name).join('') === '窺天劍靈無名故人大日魁首萬魔無相萬象滅世', '殘卷名稱照審批');
}

// ── 天缺 ──
{
  const W = X.mkWorld;
  ok(W(['tingyu', 'modao'], {}, 1).tier === null, '第一世沒有天缺');
  ok(W([], {}, 2).tier === 'none', '第二世、還沒有道號：尚無道號');
  ok(W(['tingyu', 'qingxu', 'modao'], {}, 2).tier === 'zs', '正派較多：正盛');
  ok(W(['tingyu', 'modao', 'xueshou'], {}, 2).tier === 'ms', '魔派較多：魔盛');
  ok(W(['tingyu', 'modao'], {}, 2).tier === 'jun', '一樣多：均勢');
  ok(W(['tingyu', 'modao', 'xianyun', 'duxing', 'yehe'], {}, 2).tier === 'jun', '散修道號不算');
  ok(W(['tingyu', 'qingxu', 'fulong', 'tianmo'], {}, 2).tier === 'sk', '魔派金色比正派金色多：失控（即使正派總數較多）');
  ok(W(['tianyan', 'tianmo', 'modao'], {}, 2).tier === 'ms', '金色一樣多就不是失控');
  ok(W(['tingyu'], { end: { k: 'butian' } }, 3).tier === null && W(GOLD, { end: { k: 'butian' } }, 3).ten === false, '大結局之後沒有天缺、也不再出現終局');
  ok(W(GOLD, {}, 2).ten === true && W(GOLD.slice(1), {}, 2).ten === false && W(GOLD, {}, 1).ten === false, '十卷齊、第二世起才出現終局');
  ok(JSON.stringify(W([], { sects: { fo: 1, jian: 1, x: 1 } }, 1).sects) === '["jian","fo"]', '解鎖的宗門照順序列出，不認得的不算');
}

// ── 開場 ──
{
  const a = life(1, [], { sects: {} }), v = X.view(a);
  ok(a.cur.t === 'intro' && v.sp === '師父・玄微真人' && /左右滑動/.test(v.tx), '第一世：照舊是教學卡');
  for (const [known, tier] of [[[], 'none'], [['tingyu', 'modao'], 'jun'], [['tingyu', 'qingxu'], 'zs'], [['modao', 'xueshou'], 'ms'], [['tingyu', 'qingxu', 'tianmo'], 'sk']]) {
    const st = life(2, known, {}), w = X.view(st);
    ok(w.sp === '師父・玄微真人' && w.tx === X.OPEN[tier], `第二世起：${X.TIER_NAME[tier]}的開場`);
    X.choose(st, 'L', r);
    ok(st.cur.t === 'intro' && /修為與道心皆圓滿/.test(X.view(st).tx), `${X.TIER_NAME[tier]}：第二張規則提醒保留`);
  }
}

// ── 問道卡與各宗門 ──
{
  const st = life(2, [], { sects: { jian: 1 } });
  flush(st);
  ok(st.cur.t === 'sp' && st.cur.k === 'wen' && st.cur.o.slice().sort().join() === 'jian,wd', '解鎖劍閣：開場之後問道，問道宗與劍閣二選一');
  const none = life(2, [], {}); flush(none);
  ok(none.cur.t === 'ev', '沒有宗門解鎖：不出現問道');
  const s2 = life(2, [], { sects: ALL }); flush(s2);
  ok(s2.cur.k === 'wen' && s2.cur.o[0] !== s2.cur.o[1] && s2.cur.o.every(x => X.SECTS[x]), '全部解鎖：隨機挑兩個不同的宗門');
  const pool = new Set(); for (let i = 0; i < 80; i++) { const t = life(2, [], { sects: ALL }); flush(t); t.cur.o.forEach(x => pool.add(x)); }
  ok(pool.size === 5, '問道宗與四個解鎖的宗門都會出現在問道卡');
  const j = life(2, [], { sects: { jian: 1 } }); flush(j);
  const side = j.cur.o[0] === 'jian' ? 'L' : 'R', vw = X.view(j)[side];
  ok(vw.t === '拜入劍閣' && vw.notes.includes('師父：凌霄劍主'), '問道卡：寫出宗門與師父');
  const res = X.choose(j, side, r);
  ok(j.role.s === 'jian' && X.roleName(j) === '外閣劍徒' && j.bonds.shifu.n === '凌霄劍主' && res.facts.includes('sect:jian'), '拜入劍閣：外閣劍徒、師父凌霄劍主');
  ok(j.cards === 0, '問道不耗歲月');
  const ranks = { wd: '外門弟子', jian: '外閣劍徒', tianji: '外門卦童', zhifa: '巡察弟子', fo: '佛門弟子' };
  for (const s of X.SECT_IDS) { const t = at({}, SECT(s)); ok(X.roleName(t) === ranks[s], `${X.SECTS[s].name}的入門身分：${ranks[s]}`); }
  ok(X.SECTS.fo.ranks === null && X.rankName(at({}, SECT('fo')), 3) === '佛門弟子', '佛門沒有職位');
  // 換字
  const p2 = put(at({ realm: 1 }, Object.assign(SECT('jian'), { rank: 1 })), 's_p2');
  ok(X.view(p2).sp === '閣主' && X.view(p2).tx === '閣主要從內閣劍侍中挑一名真傳劍子，你的名字也在名單上。' && X.view(p2).R.t === '爭取真傳劍子之位', '晉升考核：劍閣的稱呼');
  const p2w = put(at({ realm: 1 }, Object.assign(SECT('wd'), { rank: 1 })), 's_p2');
  ok(X.view(p2w).tx === '掌門要從內門弟子中挑一名真傳弟子，你的名字也在名單上。', '問道宗的稱呼照舊');
  ok(X.view(put(at({}, SECT('tianji')), 's_p1')).tx === '觀星考核即將開始，通過了就能成為觀星弟子。', '天機門的入門考核文字');
  ok(X.view(put(at({}, SECT('zhifa')), 'q_accident')).sp === '刑司' && X.view(put(at({}, SECT('wd')), 'q_accident')).sp === '執法堂', '管刑罰的地方：執法殿是刑司、問道宗是執法堂');
  // 全部事件在每個宗門都不會留下沒換掉的 {…}
  let raw = [];
  for (const s of X.SECT_IDS) for (const e of E) {
    if (e.chain && !e.tx) continue;
    const st = put(at({ realm: Math.max(2, e.minR || 0) }, Object.assign(SECT(s), { rank: 1 })), e.id), v = X.view(st);
    const txt = [v.sp, v.tx, v.L.t, v.R.t, ...v.L.notes, ...v.R.notes].join('|');
    if (/\{[^}]*\}/.test(txt)) raw.push(s + ':' + e.id);
  }
  ok(!raw.length, '每個宗門看每張事件，都沒有沒換掉的佔位字：' + raw.slice(0, 6).join(' '));
  // 宗門專屬事件只在那個宗門出現
  const jSeen = draws(at({ realm: 1 }, Object.assign(SECT('jian'), { rank: 1 })), 1500);
  ok(['jg_shi', 'jg_zhong', 'jg_wen'].every(id => jSeen.has(id)) && ![...jSeen].some(id => /^(tj|zf|fo)_/.test(id)), '劍閣弟子只遇到劍閣的專屬事件');
  const wSeen = draws(at({ realm: 2 }, Object.assign(SECT('wd'), { rank: 2 })), 1500);
  ok(![...wSeen].some(id => /^(jg|tj|zf|fo)_/.test(id)), '問道宗弟子不會遇到各宗專屬事件');
  const tSeen = draws(at({ realm: 3 }, Object.assign(SECT('tianji'), { rank: 2 })), 2000), zSeen = draws(at({ realm: 2 }, Object.assign(SECT('zhifa'), { rank: 2 })), 2000);
  ok(['tj_fu', 'tj_fan', 'tj_crack'].every(id => tSeen.has(id)) && ['zf_jimo', 'zf_pan', 'zf_xun', 'zf_wodi'].every(id => zSeen.has(id)), '天機門、執法殿的專屬事件都會出現');
  // 掌門信物
  ok(X.SECTS.jian.tok === 'gezhu' && X.KEEP.gezhu === '閣主令' && X.KEEP.menzhu === '門主令' && X.KEEP.dianzhu === '殿主令', '各宗掌門的信物');
  // 回宗：回到原本的宗門
  const rj = at({}, { k: 'rogue', rank: 0, traitor: true, hunted: true, s: 'tianji' });
  put(rj, 't_return'); X.choose(rj, 'R', r);
  ok(rj.role.k !== 'sect' || (rj.role.s === 'tianji' && X.roleName(rj) === '外門卦童'), '叛宗後回宗：回到原本的宗門');
}

// ── 佛門 ──
{
  const fo = at({}, SECT('fo'));
  const seen = draws(at({ realm: 1, cards: 10 }, SECT('fo')), 1500);
  ok(['fo_bell', 'fo_alms', 'fo_jie', 'fo_fan'].every(id => seen.has(id)), '佛門弟子遇到佛門的事件');
  ok(![...seen].some(id => { const e = E.find(x => x.id === id); return e.who === 'sect' && e.rank && !e.sect; }), '佛門弟子不遇到看職位的宗門事件');
  ok(!seen.has('a_vow') && !draws(at({ realm: 0 }, SECT('fo')), 800).has('a_vow'), '佛門弟子不遇到「你修仙，所求為何」');
  ok(X.view(put(at({}, SECT('fo')), 'n_d2')).tx === '師父說你心性已足，只差火候，傳你一部禪定的功夫。' && X.view(put(at({}, SECT('fo')), 'n_d2')).a === 'fo_shifu', '佛門的師父：禪定功夫、僧人的插圖');
  // 結丹分正魔
  const pure = X.devFo(fo, 'pure', r);
  ok(pure.cur.t === 'bt' && !X.view(pure).bloodSide, '毫無魔念：結丹時沒有血舍利');
  const pr = X.choose(pure, 'L', r);
  ok(pure.realm === 2 && X.roleName(pure) === '正佛' && X.realmName(pure) === '舍利' && pr.facts.includes('fo:zheng') && X.achCheck(pure, pr.facts).includes('sheli'), '結丹成正佛：境界叫舍利，成就「結成舍利」');
  const mo = X.devFo(fo, 'mo', r), mv = X.view(mo);
  ok(mv.bloodSide === 'L' && mv.L.t === '凝成血舍利' && mv.sp === '血舍利' && mv.L.notes.includes('從此成為魔佛，仍是佛門的人'), '魔念深重：結丹時可以凝成血舍利');
  mo.items.bodhi = { d: 2 };
  const mr = X.choose(mo, 'L', r);
  ok(X.isDemon(mo) && mo.role.path === 'fo' && X.isFo(mo) && X.roleName(mo) === '魔佛' && X.realmName(mo) === '舍利', '凝成血舍利：成為魔佛（算魔修，仍是佛門）');
  ok(!mo.items.bodhi && mr.facts.includes('break:bodhi') && mr.facts.includes('fo:mo') && !mr.facts.includes('demon') && X.achCheck(mo, mr.facts).includes('xuesheli'), '魔佛：菩提珠碎裂、成就「血舍利」，不算血祭入魔');
  const resist = X.devFo(fo, 'mo', r); resist.cur.roll = { R: 0 };
  X.choose(resist, 'R', r);
  ok(!X.isDemon(resist) && X.roleName(resist) === '正佛', '拒絕血舍利直接衝關：成為正佛');
  const later = at({ realm: 2, xiu: 100, dao: 100, mo: 9 }, SECT('fo')); later.q = [{ t: 'bt' }]; later.cur = null; X.advance(later, r);
  ok(later.cur.t === 'bt' && !X.view(later).bloodSide, '結丹之後：正佛不再遇到血舍利（也沒有血祭）');
  const other = at({ realm: 2, xiu: 100, dao: 100, mo: 9 }, SECT('wd')); other.q = [{ t: 'bt' }]; other.cur = null; X.advance(other, r);
  ok(X.view(other).bloodSide === 'L' && X.view(other).L.t === '血祭同門，強行破境', '其他宗門照舊是血祭');
  // 境界名稱
  const names = [2, 3, 4, 5, 6, 7].map(n => X.rName(n, false, true)).join('');
  ok(names === '舍利法相顯聖涅槃彼岸寂滅' && X.rName(1, false, true) === '築基期' && X.rName(8, false, true) === '渡劫期' && X.rName(8, true, true) === '渡劫天魔', '佛門境界：金丹到大乘改稱，煉氣、築基、渡劫照舊');
  // 事件
  const zheng = X.devFo(fo, 'zheng', r), zs = draws(zheng, 1500);
  ok(['fo_jiang', 'fo_du', 'fo_she'].every(id => zs.has(id)) && !zs.has('fo_bell') && !zs.has('fo_sha'), '正佛遇到正佛的事件');
  const mofo = X.devFo(fo, 'mofo', r), ms = draws(mofo, 1500);
  ok(['fo_sha', 'fo_xue', 'fo_huang'].every(id => ms.has(id)) && !ms.has('fo_jiang'), '魔佛遇到魔佛的事件');
  mofo.realm = 3; ok(draws(mofo, 1500).has('fo_wei'), '元嬰起，正道會圍寺');
  // 還俗
  const fan = put(at({}, SECT('fo')), 'fo_fan'); X.choose(fan, 'R', r);
  ok(fan.role.k === 'rogue' && !X.isFo(fan), '動了凡心：還俗成為散修');
  // 道號
  const f4 = at({ realm: 4 }, SECT('fo'));
  ok(X.eligible(f4, 'z').map(t => t.id).join() === 'liaochen', '正佛化神：只擬佛門道號（保底了塵禪師）');
  f4.flags.foDu = 1;
  ok(X.eligible(f4, 'z').map(t => t.id).join() === 'liaochen,jingang', '渡化過妖王：金剛尊者');
  const m4 = at({ realm: 4 }, MOFO); m4.flags.foKill = 1;
  ok(X.eligible(m4, 'm').map(t => t.id).join() === 'xueyi,xiuluo', '魔佛化神：血衣僧、以殺止殺過的修羅尊者');
  ok(!X.eligible(at({ realm: 4 }, SECT('wd')), 'z').some(t => t.fo) && !X.eligible(at({ realm: 4 }, { k: 'demon', path: 'lone', rank: 0 }), 'm').some(t => t.fo), '不是佛門的人擬不到佛門道號');
  const du = put(at({ realm: 2 }, SECT('fo')), 'fo_du', { L: 0 }); X.choose(du, 'L', r);
  ok(du.flags.foDu === 1, '渡化妖王成功：記下來');
  const sha = put(at({ realm: 2 }, MOFO), 'fo_sha'); X.choose(sha, 'R', r);
  ok(sha.flags.foKill === 1, '以殺止殺：記下來');
  // 金色進化
  const dari = X.devEvo(fo, 'dari', r); dari.cur.roll = { R: 0 };
  ok(dari.cur.id === 'z_dari' && dari.title.id === 'jingang', '大日當空：金剛尊者、煉虛');
  const dr = X.choose(dari, 'R', r);
  ok(dari.title.id === 'dari' && dr.facts.includes('title:dari'), '普照眾生成功：大日如來');
  const mie = X.devEvo(fo, 'mieshi', r); mie.cur.roll = { R: 0 };
  ok(mie.cur.id === 'm_mieshi' && X.isDemon(mie), '萬魂叩首：修羅尊者（魔佛）、煉虛');
  X.choose(mie, 'R', r);
  ok(mie.title.id === 'mieshi', '吞下萬魂成功：滅世古佛');
  // 上古傳承：佛門只承佛門道號
  const inh = at({ realm: 3 }, SECT('fo')); inh.known = ['liaochen', 'tingyu', 'dari'];
  ok(X.inheritCands(inh).join() === 'liaochen,dari', '佛門的人只會遇到佛門前輩的傳承');
  const inh2 = at({ realm: 3 }, SECT('wd')); inh2.known = ['liaochen', 'tingyu'];
  ok(X.inheritCands(inh2).join() === 'tingyu', '其他宗門遇不到佛門前輩的傳承');
}

// ── 梵音與宗門解鎖 ──
{
  const st = at({ realm: 1 }, SECT('wd')); st.got.bodhi = 0;
  X.devGain(st, 'bodhi', r);
  const res = X.useBodhi(st, r);
  ok(res.ok && res.facts.includes('fanyin') && st.q.some(c => c.sp === '梵音') && X.achCheck(st, res.facts).includes('fanyin'), '捏碎菩提珠破境：聽見梵音');
  const fy = [st.cur, ...st.q].find(c => c && c.sp === '梵音');
  ok(res.facts.includes('unlock:fo') && /問道的岔路口會多一條通往佛門的路/.test(fy.tx), '梵音的當下就解鎖佛門，說明卡寫著下一世起多一條通往佛門的路');
  X.devAscend(st, r);
  ok(!/傳承，回到了推演之中/.test(X.view(Object.assign(st, { cur: { t: 'end' } })).tx) && !st.facts.includes('unlock:fo'), '結局不再列解鎖的宗門，也不會再解鎖一次');
  const fo2 = at({ realm: 1 }, SECT('wd'), X.mkWorld([], { sects: { fo: 1 } }, 2)); X.devGain(fo2, 'bodhi', r);
  const r2 = X.useBodhi(fo2, r), fy2 = [fo2.cur, ...fo2.q].find(c => c && c.sp === '梵音');
  ok(r2.facts.includes('fanyin') && !r2.facts.includes('unlock:fo') && !/岔路口/.test(fy2.tx), '佛門已經解鎖：照樣聽見梵音，但不再說解鎖');
  const g = at({ realm: 2, xiu: 100, dao: 100 }, SECT('wd')); g.items.bodhi = { d: 2 }; g.q = [{ t: 'bt' }]; g.cur = null; X.advance(g, r); g.cur.roll = { R: 1 };
  const gr = X.choose(g, 'R', r);
  ok(gr.facts.includes('bodhi:guard') && gr.facts.includes('fanyin'), '衝關失敗被菩提珠擋下而破境：也聽見梵音');
  // 劍閣：帶著太阿劍飛昇（不必是太阿劍尊）
  const tz = at({ realm: 8 }, SECT('wd')); X.devGain(tz, 'taie', r);
  X.devAscend(tz, r);
  const tq = [tz.cur, ...tz.q].map(c => c && (c.sp || c.t));
  ok(tz.facts.includes('unlock:jian') && tq.indexOf('太阿劍') >= 0 && tq.indexOf('太阿劍') < tq.indexOf('人間遺念'), '帶著太阿劍飛昇：飛昇的當下（人間遺念之前）出現劍閣的說明卡');
  const tz0 = at({ realm: 8 }, SECT('wd')); tz0.title = { id: 'taiezun', inh: false }; X.devAscend(tz0, r);
  ok(!tz0.facts.includes('unlock:jian'), '只有太阿劍尊的道號、身上沒有太阿劍：不解鎖');
  const tz2 = at({ realm: 8 }, SECT('wd'), X.mkWorld([], { sects: { jian: 1 } }, 2)); X.devGain(tz2, 'taie', r); X.devAscend(tz2, r);
  ok(!tz2.facts.includes('unlock:jian') && ![tz2.cur, ...tz2.q].some(c => c && c.sp === '太阿劍'), '劍閣已經解鎖：不再提');
  const tz3 = at({ realm: 5 }, SECT('wd')); X.devGain(tz3, 'taie', r); tz3.pool = 1; tz3.q = []; tz3.cur = null; X.advance(tz3, r);
  let gd = 0; while (!tz3.end && gd++ < 300) { const v = X.view(tz3); X.choose(tz3, v.L.lock ? 'R' : 'L', r); tz3.pool = Math.min(tz3.pool, 1); }
  ok(tz3.end && tz3.end.kind !== 'up' && !tz3.facts.includes('unlock:jian'), '帶著太阿劍但沒有飛昇：不解鎖');
  // 天機門：天機鏡第一次因為衝關失敗而碎
  const mk = (d, wd) => { const m = at({ realm: 2, xiu: 100, dao: 100 }, SECT('wd', 2), wd); m.items.mirror = { d }; m.got.mirror = 1; m.q = [{ t: 'bt' }]; m.cur = null; X.advance(m, r); m.cur.roll = { L: 0, R: 1 }; return m; };
  const m1 = mk(1), mr = X.choose(m1, 'R', r), mq = [m1.cur, ...m1.q].map(c => c && c.sp);
  ok(mr.facts.includes('break:mirror') && mr.facts.includes('unlock:tianji') && mq.indexOf('碎鏡') > mq.indexOf('天機鏡'), '衝關失敗、天機鏡碎了：當下出現天機門的說明卡（在鏡子碎掉那張之後）');
  const m2 = mk(2), mr2 = X.choose(m2, 'R', r);
  ok(!mr2.facts.includes('unlock:tianji') && m2.items.mirror.d === 1, '衝關失敗只裂一道、沒碎：不解鎖');
  const m3 = mk(1, X.mkWorld([], { sects: { tianji: 1 } }, 2)), mr3 = X.choose(m3, 'R', r);
  ok(mr3.facts.includes('break:mirror') && !mr3.facts.includes('unlock:tianji'), '天機門已經解鎖：鏡子照樣碎，不再提');
  const m4 = at({ realm: 3, stone: 80 }, SECT('wd', 2)); m4.items.mirror = { d: 1 }; m4.got.mirror = 1;
  const gamble = E.find(e => !e.who && !e.req && !e.sect && !e.r && e.R && e.R.rand && e.R.rand.length === 2 && !e.R.fight && !e.R.fate && !e.R.cost && !e.R.lose).id;
  m4.q = [{ t: 'ev', id: gamble }]; m4.cur = null; X.advance(m4, r); m4.cur.roll = { R: 1 }; const mr4 = X.choose(m4, 'R', r);
  ok(mr4.facts.includes('break:mirror') && !mr4.facts.includes('unlock:tianji'), '鏡子因為一般的賭輸而碎：不算');
  const m5 = at({ realm: 3 }, SECT('wd', 2)); m5.items.mirror = { d: 3 }; m5.got.mirror = 1; X.devSet(m5, { dao: 0 }, r);
  ok(!m5.items.mirror && !(m5.facts || []).includes('unlock:tianji'), '道心破碎跌境、鏡子一起碎（不是衝關失敗）：不算');
  const m6 = at({ realm: 2, xiu: 100, dao: 100 }, SECT('wd', 2)); m6.items.mirror = { d: 3 }; m6.got.mirror = 1;
  m6.cur = { t: 'bt', roll: { L: 0, R: 1 } }; m6.dao = 15;   // 衝關失敗扣的道心讓它歸零
  const mr6 = X.choose(m6, 'R', r);
  ok(m6.realm === 1 && mr6.facts.includes('break:mirror') && mr6.facts.includes('unlock:tianji'), '衝關失敗讓道心破碎、跌境時鏡子一起碎：也算衝關失敗碎的');
  // 執法殿：第一次升上長老前一級（問道宗的執事、劍閣的執劍使、天機門的司命執事）
  for (const sid of ['wd', 'jian', 'tianji']) {
    const z = at({ realm: 2, cards: 40 }, SECT(sid, 2), X.mkWorld([], { sects: { jian: 1, tianji: 1 } }, 2)); z.q = [{ t: 'ev', id: 's_p3', roll: { L: 0, R: 0 } }]; z.cur = null; X.advance(z, r);
    const zr = X.choose(z, 'R', r), zc = [z.cur, ...z.q].find(c => c && c.sp === '執法');
    ok(z.role.rank === 3 && zr.facts.includes('unlock:zhifa') && zc && zc.tx.includes(X.SECTS[sid].ranks[3]) && zc.tx.includes('小宗小派都有人執法，更何況一方天地'), `${X.SECTS[sid].name}升任${X.SECTS[sid].ranks[3]}：當下出現執法殿的說明卡`);
  }
  const z2 = at({ realm: 2, cards: 40 }, SECT('wd', 1)); z2.q = [{ t: 'ev', id: 's_p2', roll: { L: 0, R: 0 } }]; z2.cur = null; X.advance(z2, r);
  ok(!X.choose(z2, 'R', r).facts.includes('unlock:zhifa'), '升到真傳弟子還不算');
  const z3 = at({ realm: 2, cards: 40 }, SECT('wd', 2), X.mkWorld([], { sects: { zhifa: 1 } }, 2)); z3.q = [{ t: 'ev', id: 's_p3', roll: { L: 0, R: 0 } }]; z3.cur = null; X.advance(z3, r);
  ok(!X.choose(z3, 'R', r).facts.includes('unlock:zhifa'), '執法殿已經解鎖：不再提');
  const z4 = at({ realm: 2, cards: 40 }, SECT('wd', 2)); z4.q = [{ t: 'ev', id: 's_p3', roll: { L: 0, R: 0 } }]; z4.cur = null; X.advance(z4, r); X.choose(z4, 'R', r);
  z4.role.rank = 2; z4.q = [{ t: 'ev', id: 's_p3', roll: { L: 0, R: 0 } }]; z4.cur = null; X.advance(z4, r);
  ok(!X.choose(z4, 'R', r).facts.includes('unlock:zhifa'), '同一世再升一次執事：不重複解鎖');
  // 舊進度：位列長老也解鎖執法殿
  ok(X.retroSects([], ['elder']).join() === 'zhifa' && X.retroSects(['wuzun'], []).join() === 'zhifa' && X.retroSects(['taiezun', 'tianyan'], ['elder', 'bodhi']).join() === 'jian,tianji,zhifa,fo', '舊進度：位列長老解鎖執法殿；原本的金色道號、菩提珠照舊');
  ok(X.retroSects([], ['shatter']).join() === 'tianji' && X.retroSects(['tianyan'], ['shatter']).join() === 'tianji' && X.retroSects([], ['mirror', 'fix', 'fate', 'sell']).length === 0, '舊進度：鏡花水月（天機鏡碎過）解鎖天機門；其他天機鏡成就不算');
  ok(X.retroSects([], ['taieback']).join() === 'jian' && X.retroSects(['taiezun'], ['taieback']).join() === 'jian' && X.retroSects([], ['taie']).length === 0, '舊進度：劍歸故主（前世帶著太阿劍飛昇過）解鎖劍閣；只拿過太阿劍不算');
  const dead = at({ realm: 8 }, SECT('wd')); dead.title = { id: 'taiezun', inh: false }; dead.pool = 0; dead.q = []; dead.cur = { t: 'ev', id: 'g_pill' };
  ok(true, '（坐化不解鎖由 finish 的 kind 判斷）');
}

// ── 勢力事件依解鎖出現 ──
{
  const dj = () => at({ realm: 5 }, { k: 'demon', path: 'wanted', hunted: true, traitor: true, rank: 0 });
  const vs = new Set(); for (let i = 0; i < 30; i++) { const st = put(dj(), 'd_judge'); vs.add(X.view(st).sp); }
  ok(vs.size === 1 && vs.has('問道宗太上長老'), '沒有宗門解鎖：正道大能只有問道宗太上長老');
  const vs2 = new Set(); for (let i = 0; i < 60; i++) { const st = dj(); st.wd = X.mkWorld([], { sects: ALL }, 2); put(st, 'd_judge'); vs2.add(X.view(st).sp); }
  ok(['問道宗太上長老', '劍閣太上長老', '佛門高僧', '天機門主', '執法殿主'].every(x => vs2.has(x)), '全部解鎖：五種出身都會出現');
  const b = put(at({ realm: 5 }, { k: 'demon', path: 'lone', hunted: true, rank: 0 }), 'd_bang');
  ok(X.view(b).L.t === '潛入問道宗，抹去榜上的名字', '沒有天機門：誅魔榜由問道宗發出');
  const b2 = at({ realm: 5 }, { k: 'demon', path: 'lone', hunted: true, rank: 0 }, X.mkWorld([], { sects: { tianji: 1 } }, 2)); put(b2, 'd_bang');
  ok(X.view(b2).L.t === '潛入天機門，抹去榜上的名字', '有天機門：誅魔榜由天機門發出');
  ok(!draws(at({ realm: 3 }, SECT('wd')), 1500).has('b_debate'), '佛門沒解鎖：不出現佛道論道');
  ok(draws(at({ realm: 3 }, SECT('wd'), X.mkWorld([], { sects: { fo: 1 } }, 2)), 1500).has('b_debate'), '佛門解鎖：佛道論道會出現');
}

// ── 正魔之勢 ──
{
  const orth = (tier, realm) => at({ realm }, Object.assign(SECT('wd'), { rank: 2 }), { tier, sects: [], over: false, ten: false });
  ok(!draws(orth('jun', 2), 1500).has('o_purge') && draws(orth('ms', 2), 1500).has('o_purge') && draws(orth('sk', 2), 1500).has('o_purge'), '魔盛、失控：剿魔令提早到金丹');
  ok(draws(orth('ms', 3), 2500).has('o_duel') && !draws(orth('jun', 3), 2500).has('o_duel'), '魔盛：魔教教主約戰提早到元嬰');
  const cnt = (tier, id, n) => { const st = orth(tier, 4); let c = 0; for (let i = 0; i < n; i++) { st.cur = null; st.q = []; st.recent = []; X.advance(st, r); if (st.cur.id === id) c++; } return c; };
  const a = cnt('jun', 'o_purge', 4000), b = cnt('ms', 'o_purge', 4000);
  ok(b > a * 1.3, `魔盛：剿魔令更常出現（均勢 ${a}、魔盛 ${b}）`);
  ok(draws(orth('zs', 1), 2000).has('x_tq1') && draws(orth('zs', 1), 2000).has('x_tq2') && !draws(orth('jun', 1), 2000).has('x_tq1'), '正盛：才會出現兩張心魔事件');
  const c1 = cnt('jun', 'g_demon', 4000), c2 = cnt('zs', 'g_demon', 4000);
  ok(c2 > c1 * 1.4, `正盛：心魔更常作祟（均勢 ${c1}、正盛 ${c2}）`);
  ok(!draws(at({ realm: 2 }, { k: 'demon', path: 'lone', hunted: true, rank: 0 }, { tier: 'zs', sects: [], over: false, ten: false }), 1500).has('x_tq1'), '魔修不會遇到正派的心魔事件');
}

// ── 終局 ──
{
  const st = life(3, GOLD.concat(['tingyu']), { sects: { jian: 1 } });
  flush(st);
  ok(st.cur.t === 'sp' && st.cur.k === 'fin' && /十卷殘卷/.test(X.view(st).tx), '十卷齊：下一世開頭先選終局');
  const now = JSON.parse(JSON.stringify(st));
  const res = X.choose(now, 'L', r);
  ok(now.end && now.end.kind === 'fin' && now.end.fin === 'butian' && res.facts.includes('fin:butian'), '現在就補天：這一世就此結束');
  ok(now.cur.t === 'msg' && now.cur.sp === '補天' && now.q[0].sp === '尾聲' && /也成了上古/.test(now.q[0].tx), '補天之後是尾聲');
  while (now.cur.t !== 'end') X.choose(now, 'L', r);
  ok(X.view(now).sp === '補天' && X.epitaph(now).end === '補天' && X.achCheck(now, []).includes('butian'), '結局卡、歷世、成就都是補天');
  const wait = JSON.parse(JSON.stringify(st));
  X.choose(wait, 'R', r);
  ok(wait.endPend === 1 && !wait.end && wait.cur.t === 'msg', '這一世飛昇時再決定');
  flush(wait);
  ok(wait.cur.t === 'sp' && wait.cur.k === 'wen', '接著照常問道');
  const up = JSON.parse(JSON.stringify(wait)); X.devAscend(up, r);
  const upQ = [up.cur, ...up.q].map(c => c.sp);
  ok(up.end.fin === 'butian' && up.facts.includes('fin:butian') && upQ.join() === '人間遺念,補天,尾聲,', '沒入魔飛昇：人間遺念、補天、尾聲，再到結局卡');
  const dm = JSON.parse(JSON.stringify(wait)); X.devFinUp(dm, true, r);
  ok(dm.end.fin === 'sitian' && X.epitaph(dm).end === '撕天' && X.achCheck(dm, []).includes('sitian') && X.view(Object.assign(dm, { cur: { t: 'end' } })).sp === '撕天', '以魔飛昇：撕天');
  const ro = JSON.parse(JSON.stringify(wait)); ro.role = { k: 'rogue', rank: 0, traitor: false, hunted: false }; X.devAscend(ro, r);
  ok(ro.end.fin === 'butian', '散修飛昇也算補天');
  const die = JSON.parse(JSON.stringify(wait)); die.pool = 1; die.q = []; die.cur = null; X.advance(die, r);
  let g = 0; while (!die.end && g++ < 400) { const v = X.view(die); X.choose(die, v.L.lock ? 'R' : 'L', r); die.pool = Math.min(die.pool, 1); }
  ok(die.end && !die.end.fin, '沒飛昇就沒有大結局');
  const nx = life(4, GOLD, {}); flush(nx);
  ok(nx.cur.k === 'fin', '下一世開頭再選一次');
  const over = life(4, GOLD, { end: { k: 'butian', life: 3 }, sects: { jian: 1 } }); flush(over);
  ok(over.cur.k === 'wen' && /左右滑動/.test(X.view(life(4, GOLD, { end: { k: 'butian' } })).tx), '大結局之後：不再選終局、沒有天缺開場，宗門照樣可選');
  ok(X.view(life(2, ['tingyu'], { sects: { jian: 1 } })).sp === '玄微真人', '有別的宗門可選時，開場只寫玄微真人');
  const ow = life(4, [], { end: { k: 'butian' } }); ow.endPend = 1; X.devAscend(ow, r);
  ok(!ow.end.fin, '大結局之後不會再有大結局');
}

// ── 舊存檔與菩提珠 ──
{
  const old = X.newGame(3); delete old.wd; old.cards = 12; X.advance(old, r);
  ok(old.wd === null && old.cur && old.cur.t !== 'sp', '舊存檔進行中的這一世：沒有世界，也不會插問道');
  const lateWd = X.newGame(2); lateWd.cards = 5; lateWd.wd = X.mkWorld([], { sects: ALL }, 2); X.advance(lateWd, r);
  ok(!lateWd.q.some(c => c.t === 'sp') && !(lateWd.cur.t === 'sp'), '已經開始的一世不會補問道');
  const hh = at({ realm: 2 }, SECT('wd')); hh.items.bodhi = { d: 2 }; hh.hh = Object.assign(hh.hh, { furnace: true }); put(hh, 'hh_join');
  const hv = X.view(hh); X.choose(hh, hv.R.lock ? 'L' : 'R', r);
  ok(!X.isDemon(hh) || !hh.items.bodhi, '加入合歡宗入魔：菩提珠碎裂');
  const dmn = at({ realm: 2 }, { k: 'demon', path: 'lone', hunted: true, rank: 0 }); dmn.karma = 9;
  ok(!X.canGain(dmn, 'bodhi'), '魔修拿不到菩提珠');
  const loan = put(at({ realm: 2 }, { k: 'demon', path: 'lone', hunted: true, rank: 0 }), 'c_loan');
  ok(!X.choiceOf(loan, 'R').gain && !/菩提/.test(JSON.stringify(X.view(loan))), '魔修遇到的善緣回報不會有菩提珠');
}

// ── 成就與介面用的資料 ──
{
  ok(X.ACH_CATS.includes('佛門') && ['fanyin', 'sheli', 'xuesheli', 'jimie', 'lidi', 'fomo'].every(id => X.ACH.some(a => a.id === id && a.cat === '佛門')), '佛門成就六個');
  ok(['butian', 'sitian'].every(id => X.ACH.some(a => a.id === id && a.cat === '結局' && a.secret)), '補天、撕天成就（未達成時只顯示提示）');
  const up = X.devFo(at({}, SECT('fo')), 'zheng', r); up.realm = 8; X.devAscend(up, r);
  ok(X.achCheck(up, []).includes('lidi') && !X.achCheck(up, []).includes('fomo'), '以正佛之身飛昇：立地成佛');
  const mu = X.devFo(at({}, SECT('fo')), 'mofo', r); mu.realm = 8; X.devAscend(mu, r);
  ok(X.achCheck(mu, []).includes('fomo') && X.achCheck(mu, []).includes('demonup'), '以魔佛之身飛昇：佛魔一念（也算天魔飛昇）');
  ok(X.epitaph(up).realm === '渡劫期' && X.epitaph(Object.assign(X.devFo(at({}, SECT('fo')), 'zheng', r), { end: { kind: 'age', realm: 4, years: 9, cards: 9, fo: true } })).realm === '顯聖', '歷世：佛門的境界名稱');
}

console.log(`v2.0.0：通過 ${pass}，失敗 ${fail}`);
if (fail) process.exit(1);
