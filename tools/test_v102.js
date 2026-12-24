// test_v102.js — v1.0.2：正道大能不重複、遺念改用真實經歷、殺罰淡泊、道號、名號進劇情、上古傳承
const X = require('../engine.js'), E = require('../data.js');
X.setData(E);
const BY = Object.fromEntries(E.map(e => [e.id, e]));
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('✗ ' + msg); } };
function rngOf(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r = rngOf(13);
const put = (st, id, roll) => { st.q = st.q.filter(c => c.t === 'msg'); st.q.unshift({ t: 'ev', id }); st.cur = null; X.advance(st, r); if (roll) st.cur.roll = roll; return st; };
const flush = st => { let g = 0; while (st.cur && (st.cur.t === 'msg' || st.cur.t === 'intro') && g++ < 30) X.choose(st, 'L', r); };
const fresh = (patch, role) => { const st = X.newGame(1); st.q = []; Object.assign(st, patch || {}); if (role) st.role = role; st.cur = null; X.advance(st, r); return st; };
const DEMON = { k: 'demon', path: 'lone', hunted: true, traitor: true, rank: 0 }, SECT = { k: 'sect', rank: 2 }, ROGUE = { k: 'rogue', rank: 0 };
const allText = st => [st.cur, ...st.q].filter(c => c && c.t === 'msg').map(c => c.tx).join('');

// ── 問題 1：正道魁首只在大乘期最後出現一次；正道大能四種出身；魔教新任教主 ──
{
  let seen = 0;
  for (let i = 0; i < 2000; i++) { const st = fresh({ realm: 7, top: 7, pool: 20000, xiu: 50, dao: 50 }, DEMON); if (st.cur.t === 'ev' && st.cur.id === 'd_last') seen++; }
  ok(seen === 0 && BY.d_last.chain, '正道魁首不會在大乘期中途被隨機抽到');
  const st = fresh({ realm: 7, top: 7, pool: 20000, xiu: 60, dao: 60 }, Object.assign({}, DEMON));
  X.devSet(st, { xiu: 100, dao: 100 }, r);
  ok(st.cur.t === 'ev' && st.cur.id === 'd_last', '魔修大乘圓滿、準備突破時，先遇到正道魁首');
  st.name = '陸淵';
  ok(/渡劫之前/.test(X.view(st).tx) && /陸淵/.test(X.view(st).tx), '魁首擋在渡劫之前，叫出你的名號');
  st.cur.roll = { R: 0 }; st.title = { id: 'modao', inh: false };
  X.choose(st, 'R', r);
  ok(st.used.d_last && st.title.id === 'tianmo', '斬落正道魁首：魔道子進化成天魔子');
  flush(st);
  ok(st.cur.t === 'bt', '魁首之後才是突破卡');
  const s2 = fresh({ realm: 7, top: 7, pool: 20000, xiu: 60, dao: 60, used: { d_last: 1 } }, Object.assign({}, DEMON));
  X.devSet(s2, { xiu: 100, dao: 100 }, r);
  ok(s2.cur.t === 'bt', '一世只遇到一次魁首');
  const s3 = fresh({ realm: 7, top: 7, pool: 20000, xiu: 60, dao: 60 }, SECT);
  X.devSet(s3, { xiu: 100, dao: 100 }, r);
  ok(s3.cur.t === 'bt', '正道修士大乘圓滿：直接突破');
  // 正道大能：出身輪流（v2.0.0：問道宗之外的四種要宗門解鎖之後才會派人，這裡全部解鎖）
  const d = fresh({ realm: 4, top: 4, pool: 4000, stone: 100, wd: X.mkWorld([], { sects: { jian: 1, tianji: 1, zhifa: 1, fo: 1 } }, 2) }, Object.assign({}, DEMON));
  const sps = [];
  for (let i = 0; i < 5; i++) { put(d, 'd_judge'); const v = X.view(d); sps.push(v.sp); d.stone = 100; X.choose(d, 'L', r); flush(d); }
  ok(new Set(sps).size === 5, '正道大能：前五次是五種不同的出身（' + sps.join('、') + '）');
  put(d, 'd_judge'); const v5 = X.view(d);
  ok(sps.includes(v5.sp), '五種都出現過之後才重複');
  const foes = {};
  for (let i = 0; i < 400; i++) { put(d, 'd_judge'); const k = X.view(d).sp; (foes[k] || (foes[k] = new Set())).add(X.choiceOf(d, 'R').foe); }
  const fs = k => [...(foes[k] || [])].sort().join('');
  ok(Object.keys(foes).length === 5 && fs('問道宗太上長老') === '大圓滿' && fs('劍閣太上長老') === '大圓滿' && fs('執法殿主') === '大圓滿' && /後期/.test(fs('佛門高僧')) && /後期/.test(fs('天機門主')),
    '各出身的實力不同：問道宗、劍閣、執法殿是大圓滿，佛門、天機門有時是後期');
  ok(X.optFor(d, BY.d_judge, 'R').rand.some(o => /本命劍|金身|推演盤|執法殿|問道宗/.test(o.m)), '打贏、打輸的話依出身不同');
  // 魔教教主：打贏之後換新任教主
  const o = fresh({ realm: 4, top: 4, pool: 4000 }, SECT);
  put(o, 'o_duel', { R: 0 });
  ok(!/新任教主/.test(X.view(o).tx), '第一次約戰是原本的教主');
  X.choose(o, 'R', r); flush(o);
  put(o, 'o_duel');
  ok(/新任教主/.test(X.view(o).tx), '斬了教主之後，來約戰的是新任教主');
}

// ── 問題 2、3：遺念只從真實經歷挑；沒有道侶；天機鏡不當信物 ──
{
  ok(!/道侶/.test(require('fs').readFileSync('./engine.js', 'utf8') + require('fs').readFileSync('./data.js', 'utf8')), '遊戲裡不再有道侶');
  // 本命飛劍：結丹後兩三張卡內，不耗壽命
  const st = fresh({ realm: 1, top: 1, pool: 300, xiu: 100, dao: 100, stone: 60 }, SECT);
  st.q = [{ t: 'bt' }]; st.cur = null; X.advance(st, r);
  X.choose(st, 'L', r); flush(st);
  ok(st.realm === 2 && st.sched.some(s => s.sp === 'sword'), '結丹之後排好本命飛劍');
  let g = 0; while (!(st.cur.t === 'sp' && st.cur.k === 'sword') && g++ < 10) { X.choose(st, X.view(st).L.lock ? 'R' : 'L', r); flush(st); }
  ok(st.cur.t === 'sp' && st.cur.k === 'sword' && st.rc <= 3, '本命飛劍在金丹期前幾張卡出現');
  const c0 = st.cards, y0 = st.years, v = X.view(st);
  ok(/取名/.test(v.L.t) && v.L.t !== v.R.t, '本命飛劍：兩個劍名選一個');
  X.choose(st, 'R', r);
  ok(st.sword && st.cards === c0 && st.years === y0, '取劍名不耗壽命、不算一件事');
  // 去過的地方、結緣、信物
  const p = fresh({ realm: 1, top: 1, pool: 300, stone: 80 }, SECT);
  put(p, 'g_home'); X.choose(p, 'R', r); flush(p);
  ok(p.places.includes('home'), '回過故鄉：記下故鄉的老屋');
  put(p, 'a_girl'); const res = X.choose(p, 'R', r);
  ok(p.bonds.girl && res.notes.some(n => /蘇晚/.test(n)), '救下少女：她報上名字');
  flush(p); put(p, 'c_girl');
  ok(/蘇晚/.test(X.view(p).tx), '重逢時叫得出她的名字');
  X.choose(p, 'L', r); flush(p);
  ok(p.bonds.girl.t === '女掌門' && p.keeps.includes('tea'), '重逢之後稱呼變成女掌門；只求清茶，留下茶盞');
  put(p, 'a_talis'); X.choose(p, 'R', r); flush(p);
  ok(p.keeps.includes('talis'), '私藏殘符：成了信物');
  put(p, 'c_talis'); X.choose(p, 'R', r); flush(p);
  ok(!p.keeps.includes('talis'), '祭出殘符就沒了');
  // 交代後事：渡劫圓滿時，天劫之前兩張卡，不耗壽命
  const w = fresh({ realm: 8, top: 8, pool: 40000, xiu: 60, dao: 60, stone: 80, sword: '青冥', places: ['home', 'temple'] }, { k: 'sect', rank: 5 });
  w.bonds.girl = { t: '女掌門', n: '蘇晚', w: 6 }; w.disciple = { k: 'pick', n: '林照' };
  X.devSet(w, { xiu: 100, dao: 100 }, r);
  ok(w.cur.t === 'sp' && w.cur.k === 'will' && w.cur.n === 0 && w.q.some(c => c.t === 'trib'), '渡劫圓滿：先交代後事，再扛天劫');
  const wv = X.view(w), c1 = w.cards;
  ok(/青冥/.test(wv.tx) && /供在/.test(wv.L.t + wv.R.t), '第一張：本命飛劍留在哪裡');
  const placeTxt = wv.L.t;
  ok(['凡間故鄉的老屋', '借住過的古寺', '宗門後山', '閉關多年的洞府'].some(x => placeTxt.includes(x)), '劍可以留的地方都是這一世去過的');
  X.choose(w, 'L', r);
  const wv2 = X.view(w);
  ok(w.cur.k === 'will' && w.cur.n === 1 && /掌門令/.test(wv2.tx) && /林照|蘇晚/.test(wv2.L.t + wv2.R.t), '第二張：掌門令留給最親近的兩個人之一');
  X.choose(w, 'R', r);
  ok(w.cards === c1 && w.cur.t === 'trib', '交代後事不耗壽命，接著是天劫');
  w.q = []; w.cur = null; X.devAscend(w, r);
  ok(w.legacy.story.includes(placeTxt.slice(1)) && w.legacy.story.includes(w.legacy.person.n) && w.legacy.sword === '青冥', '遺念照你交代的寫：' + w.legacy.story);
  // 合歡：只有合歡宗出身才會留下合歡的人
  const mk = (role, bonds, extra) => { const s = fresh({ realm: 8, top: 8 }, role); Object.assign(s.bonds, bonds || {}); Object.assign(s, extra || {}); s.q = []; s.cur = null; X.devAscend(s, r); return s.legacy; };
  const HL = { hhlord: { t: '合歡宗主', n: '花解語', w: 9 } }, SA = { saint: { t: '聖女', n: '白芷', w: 10 } };
  ok(!/花解語|白芷|仙子/.test(mk(SECT, Object.assign({}, HL, SA)).story), '正道修士：遺念裡不會出現合歡宗的人');
  ok(/合歡宗主花解語/.test(mk({ k: 'demon', path: 'hehuan', rank: 0 }, HL).story), '合歡宗聖子、沒收服聖女：留給合歡宗主');
  ok(/聖女白芷/.test(mk({ k: 'demon', path: 'hehuan', rank: 0 }, Object.assign({}, HL, SA)).story), '收服了聖女：留給聖女');
  ok(!/花解語|白芷/.test(mk({ k: 'demon', path: 'hehuan', rank: 1 }, HL).story), '自己當了宗主、沒收服聖女：不留給合歡的人');
  // 大量檢查：遺念的人、物都來自真實經歷，信物從不是天機鏡
  let badTok = 0, badPerson = 0;
  for (let i = 0; i < 300; i++) {
    const s = fresh({ realm: 8, top: 8, items: { mirror: { d: 3 } } }, [SECT, ROGUE, DEMON, { k: 'demon', path: 'cult' }][i % 4]);
    s.q = []; s.cur = null; X.devAscend(s, r);
    if (/天機鏡/.test(s.legacy.token)) badTok++;
    if (!['師父玄微真人', '師兄顧川'].includes(s.legacy.person.t + s.legacy.person.n) && !/左護法/.test(s.legacy.person.t)) badPerson++;
  }
  ok(!badTok, '信物從不是天機鏡（天機鏡不入輪迴）');
  ok(!badPerson, '沒結過緣的人，遺念只會留給師父、師兄（教主還有護法）');
  // 傳人被除掉、師父被斬：不會再留給他們
  const k = fresh({ realm: 3, top: 3, pool: 800 }, { k: 'demon', path: 'cult', hunted: false, rank: 0 });
  k.disciple = { k: 'heir', n: '阿蠻' }; put(k, 'c_heir'); X.choose(k, 'R', r); flush(k);
  ok(!k.disciple, '除掉傳人：他不在了');
  const m = fresh({ realm: 2, top: 2, pool: 800 }, DEMON); put(m, 'd_master', { R: 0 }); X.choose(m, 'R', r); flush(m);
  ok(!m.bonds.shifu, '斬了師父：遺念不會留給他');
  // 下一世的陌生人叫得出你前世的名號
  const a = fresh({ realm: 8, top: 8 }, SECT); a.name = '陸淵'; a.title = { id: 'qingxu', inh: false }; a.q = []; a.cur = null; X.devAscend(a, r);
  while (a.cur.t !== 'end') X.choose(a, 'L', r);
  const b = X.rebirth(a, r); b.dark.step = 2; b.dark.next = 0; b.realm = 1; b.q = []; b.cur = null; X.advance(b, r);
  ok(b.cur.t === 'dark' && /清虛子/.test(X.view(b).tx), '下一世的陌生人叫出前世的名號：' + X.view(b).tx);
  b.cur = { t: 'dark', n: 1 }; const side = b.dark.sides[1]; X.choose(b, side, r);
  ok(b.sword === a.legacy.sword, '認出前世的劍：這一世的本命飛劍就是它');
}

// ── 新增 1：殺罰、淡泊只在元嬰之前累積 ──
{
  const st = fresh({ realm: 1, top: 1, pool: 300 }, SECT);
  put(st, 'a_jade'); X.choose(st, 'R', r); flush(st);
  ok(st.sha === 2 && st.dan === -1, '築基期殺人奪寶：殺罰 +2、淡泊 -1');
  put(st, 'a_vow'); X.choose(st, 'L', r); flush(st);
  ok(st.dan === 1, '求逍遙長生：淡泊 +2');
  st.realm = 4; st.top = 4;
  put(st, 'a_jade'); X.choose(st, 'R', r); flush(st);
  ok(st.sha === 2 && st.dan === 1, '化神之後不再變');
  const d = fresh({ realm: 1, top: 1, pool: 300, xiu: 100, dao: 100, mo: 5, stone: 0 }, SECT);
  d.q = [{ t: 'bt' }]; d.cur = null; X.advance(d, r); X.choose(d, 'L', r);
  ok(d.dd.blood === 1 && d.sha === 3, '血祭入魔：記下血祭，殺罰 +3');
}

// ── 新增 2、3：道號 ──
{
  ok(X.TITLES.length === 44 && X.TITLES.filter(t => t.r === 1).length === 17 && X.TITLES.filter(t => t.r === 2).length === 15 && X.TITLES.filter(t => t.r === 3).length === 12, '44 個道號（v2.0.0 加了佛門六個；v1.0.3 加了輪迴一脈四個）：藍 15、紫 13、金 10');
  ok(X.TBY.tingyu.name === '聽雨真人' && X.TBY.fulong.name === '伏龍真人', '改名：聽雨真人、伏龍真人');
  // 化神第 2～4 張卡出現，不耗壽命
  const st = fresh({ realm: 3, top: 3, pool: 1000, xiu: 100, dao: 100, stone: 60 }, SECT); st.name = '陸淵';
  st.q = [{ t: 'bt' }]; st.cur = null; X.advance(st, r); X.choose(st, 'L', r); flush(st);
  let g = 0; while (!(st.cur.t === 'sp' && st.cur.k === 'title') && g++ < 10) { X.choose(st, X.view(st).L.lock ? 'R' : 'L', r); flush(st); }
  ok(st.cur.t === 'sp' && st.cur.k === 'title' && st.rc >= 1 && st.rc <= 3, '道號在化神第 2～4 張卡出現（第 ' + (st.rc + 1) + ' 張）');
  const c0 = st.cards, v = X.view(st);
  ok(/聽雨真人/.test(v.tx) && (st.cur.o.includes('defer') || st.cur.o.length === 2), '宗門弟子：保底是聽雨真人');
  const pick = st.cur.o.findIndex(id => id !== 'defer');
  const res = X.choose(st, pick === 0 ? 'L' : 'R', r);
  ok(st.title && st.cards === c0 && res.facts.includes('title:' + st.title.id), '選了道號：不耗壽命，記下取得');
  // 只符合保底：可以先不取，煉虛再問一次
  const d = fresh({ realm: 4, top: 4, pool: 2000 }, SECT); d.name = '陸淵';
  ok(JSON.stringify(X.eligible(d, 'z').map(t => t.id)) === '["tingyu"]', '什麼都沒有的宗門弟子：只符合保底');
  d.q = [{ t: 'sp', k: 'title' }]; d.cur = null; X.advance(d, r);
  ok(d.cur.o.includes('defer') && d.cur.o.includes('tingyu'), '只符合保底：另一邊是「暫不取道號」');
  X.choose(d, d.cur.o[0] === 'defer' ? 'L' : 'R', r);
  ok(!d.title && d.tAsk === 1, '先不取道號');
  d.xiu = 100; d.dao = 100; d.stone = 60; d.q = [{ t: 'bt' }]; d.cur = null; X.advance(d, r); X.choose(d, 'L', r); flush(d);
  ok(d.realm === 5 && d.sched.some(s => s.sp === 'title' && s.fin), '煉虛時再問一次');
  d.q = [{ t: 'sp', k: 'title', fin: 1 }]; d.cur = null; X.advance(d, r);
  ok(d.cur.o.includes('never'), '第二次問：另一邊是「此生不取道號」');
  // 沒取名：無名的紫色道號一定在其中一邊
  let nl = 0;
  for (let i = 0; i < 50; i++) { const u = fresh({ realm: 4, top: 4, pool: 2000, dan: 20, sha: 20 }, SECT); u.name = '無名'; u.q = [{ t: 'sp', k: 'title' }]; u.cur = null; X.advance(u, r); if (u.cur.o.includes('wuming')) nl++; }
  ok(nl === 50, '沒取名的正道修士：無名劍客一定在其中一邊');
  const y = fresh({ realm: 4, top: 4, pool: 2000 }, SECT); y.name = '葉清';
  ok(X.eligible(y, 'z').some(t => t.id === 'yiye'), '名字裡有「葉」：一葉真人');
  const z = fresh({ realm: 4, top: 4, pool: 2000, items: { mirror: { d: 3 } } }, SECT); z.name = '陸淵';
  let top = 0; for (let i = 0; i < 40; i++) { z.q = [{ t: 'sp', k: 'title' }]; z.cur = null; X.advance(z, r); if (z.cur.o.includes('tianji')) top++; }
  ok(top === 40, '一邊一定是最難得的（帶著天機鏡：天機子）');
  ok(X.campOf(fresh({}, DEMON)) === 'm' && X.campOf(fresh({}, ROGUE)) === 's' && X.campOf(fresh({}, SECT)) === 'z', '陣營看身分：宗門正道、散修、魔修');
  // 金色進化：要帶著指定的道號、還在同一個陣營
  const t = fresh({ realm: 5, top: 5, pool: 4000, items: { mirror: { d: 3 } } }, SECT); t.title = { id: 'tianji', inh: false };
  let hits = 0; for (let i = 0; i < 400; i++) { t.cur = null; t.q = []; t.recent = []; X.advance(t, r); if (t.cur.id === 'z_kuitian') hits++; }
  ok(hits > 0, '天機子帶著天機鏡到了煉虛：會遇到「窺天」');
  t.role = { k: 'rogue', rank: 0 }; hits = 0;
  for (let i = 0; i < 400; i++) { t.cur = null; t.q = []; t.recent = []; X.advance(t, r); if (t.cur.id === 'z_kuitian') hits++; }
  ok(hits === 0, '換了陣營（離開宗門）：金色進化走不了');
  t.role = SECT; put(t, 'z_kuitian', { R: 0 }); X.choose(t, 'R', r);
  ok(t.title.id === 'tianyan' && allText(t).includes('天衍道君'), '窺天成功：天機子進化成天衍道君');
  ok(!X.titleInfo(t).evo, '進化成金色道號之後：沒有再往上的晉升條件');
  const war = fresh({ realm: 5, top: 5, pool: 4000 }, { k: 'demon', path: 'cult', rank: 0 }); war.title = { id: 'wanmo', inh: false };
  put(war, 'd_war', { R: 0 }); X.choose(war, 'R', r); flush(war);
  put(war, 'c_revenge', { R: 0 }); X.choose(war, 'R', r); flush(war);
  ok(war.dd.war === 2, '兩度擊退正道聯軍');
  hits = 0; for (let i = 0; i < 400; i++) { war.cur = null; war.q = []; war.recent = []; X.advance(war, r); if (war.cur.id === 'm_wanmo') hits++; }
  ok(hits > 0, '萬魔教主兩度擊退聯軍：會遇到萬魔朝宗');
  const bang = fresh({ realm: 5, top: 5, pool: 4000 }, DEMON); bang.name = '無名'; bang.title = { id: 'wumian', inh: false };
  put(bang, 'd_bang', { L: 0 });
  ok(/無面魔/.test(X.view(bang).tx), '誅魔榜上寫著你的道號');
  X.choose(bang, 'L', r); flush(bang);
  ok(bang.flags.erased, '煉虛之後從誅魔榜抹去名字');
}

// ── 使用者 12/22：濟世真人、赤練魔君的條件加嚴 ──
{
  const z = fresh({ realm: 4, top: 4, pool: 2000 }, SECT); z.name = '陸淵';
  z.dd.karma = 3;
  ok(!X.eligible(z, 'z').some(t => t.id === 'jishi'), '濟世真人：三次善緣回報還不夠');
  z.dd.karma = 4;
  ok(X.eligible(z, 'z').some(t => t.id === 'jishi'), '濟世真人：元嬰之前四次善緣回報');
  const s = fresh({ realm: 1, top: 1, pool: 300 }, SECT);
  put(s, 'a_jade'); X.choose(s, 'R', r); flush(s);
  put(s, 'm_village'); X.choose(s, 'R', r); flush(s);
  ok(s.dd.evil === 2, '殺人奪寶、屠村：記下兩件傷天害理的事');
  s.realm = 4; put(s, 'h_phoenix'); X.choose(s, 'L', r); flush(s);
  ok(s.dd.evil === 2, '化神之後做的不算');
  const m = fresh({ realm: 4, top: 4, pool: 2000 }, DEMON); m.name = '陸淵'; m.dd.blood = 1; m.dd.evil = 2;
  ok(!X.eligible(m, 'm').some(t => t.id === 'chilian'), '赤練魔君：血祭入魔、只做過兩件還不夠');
  m.dd.evil = 3;
  ok(X.eligible(m, 'm').some(t => t.id === 'chilian'), '赤練魔君：血祭入魔，元嬰之前做過三件傷天害理的事');
  m.dd.blood = 0;
  ok(!X.eligible(m, 'm').some(t => t.id === 'chilian'), '沒有血祭（例如合歡宗入魔）就沒有赤練魔君');
}

// ── 新增 4：名號 ──
{
  const st = fresh({ realm: 4, top: 4, pool: 2000 }, SECT);
  st.name = '陸淵';
  ok(X.callName(st) === '陸淵' && X.fullName(st) === '陸淵', '沒道號：用名字');
  st.title = { id: 'qingxu', inh: false };
  ok(X.callName(st) === '清虛子' && X.fullName(st) === '清虛子陸淵', '有道號：平常叫道號，榜單用道號加名字');
  st.name = '無名'; st.title = null;
  ok(X.callName(st) === '無名修士', '沒取名的正道：無名修士');
  st.role = DEMON;
  ok(X.callName(st) === '無名魔頭', '沒取名的魔修：無名魔頭');
  st.name = '陸淵'; st.title = { id: 'modao', inh: false };
  put(st, 'd_list');
  ok(/魔道子陸淵/.test(X.view(st).tx), '追殺名單寫著道號加名字');
  put(st, 'd_hunt');
  ok(/魔道子，納命來/.test(X.view(st).tx), '正道追兵叫你的道號');
  const e = fresh({ realm: 8, top: 8 }, SECT); e.name = '陸淵'; e.title = { id: 'tingyu', inh: false }; e.q = []; e.cur = null; X.devAscend(e, r);
  while (e.cur.t !== 'end') X.choose(e, 'L', r);
  ok(/聽雨真人陸淵終於飛昇成仙/.test(X.view(e).tx), '飛昇結局寫著你的名號');
  const ep = X.epitaph(e);
  ok(ep.title === '聽雨真人' && ep.name === '陸淵', '歷世紀錄記下道號');
}

// ── 新增 5：前人的傳說、上古傳承 ──
{
  const st = fresh({ realm: 1, top: 1, pool: 300 }, { k: 'sect', rank: 1 }); st.known = ['qingxu', 'modao'];
  put(st, 's_lib');
  ok(/清虛子/.test(X.view(st).tx) && !/魔道子/.test(X.view(st).tx), '收集過的正道道號，成了藏經閣裡前代祖師的手札');
  const n = fresh({ realm: 1, top: 1, pool: 300 }, { k: 'sect', rank: 1 }); put(n, 's_lib');
  ok(!/「/.test(X.view(n).tx), '沒收集過道號：照原本的文字');
  // 上古傳承：第二世起進入元嬰
  const p0 = X.CFG.inherit.p; X.CFG.inherit.p = 1;
  const a = fresh({ life: 2, realm: 2, top: 2, pool: 700, xiu: 100, dao: 100, stone: 60, known: ['tianmo', 'qingxu'] }, Object.assign({}, DEMON)); a.name = '陸淵';
  a.q = [{ t: 'bt' }]; a.cur = null; X.advance(a, r); X.choose(a, 'L', r); flush(a);
  ok(a.realm === 3 && a.sched.some(s => s.sp === 'inherit'), '第二世進入元嬰：排了上古傳承');
  a.sched.forEach(s => { if (s.sp === 'inherit') s.at = a.cards; }); a.q = []; a.cur = null; X.advance(a, r);
  ok(a.cur.t === 'sp' && a.cur.k === 'inherit' && a.cur.tid === 'tianmo', '魔修只會遇到魔道的前輩');
  const v = X.view(a);
  ok(/天魔子/.test(v.tx) && /魔道子/.test(v.tx) && /得到道號「魔道子」/.test(v.R.notes.join('')), '前輩是金色道號：傳下來的是它進化前的魔道子');
  const c0 = a.cards; X.choose(a, 'R', r);
  ok(a.title.id === 'modao' && a.title.inh && a.realm === 4 && a.cards === c0 + 1, '承其道統：得到魔道子，直接踏入化神');
  ok(a.hist[a.hist.length - 1].inh, '境界歷程記下上古傳承');
  const info = X.titleInfo(a);
  ok(info.inh && info.evo && info.evo.name === '天魔子' && /正道魁首/.test(info.evo.cond), '繼承來的道號：點開看得到晉升條件');
  flush(a); let g = 0, asked = false;
  while (g++ < 12) { if (a.cur.t === 'sp' && a.cur.k === 'title') asked = true; X.choose(a, X.view(a).L.lock ? 'R' : 'L', r); flush(a); }
  ok(!asked, '已經有道號：化神不再問');
  const one = fresh({ life: 1, realm: 2, top: 2, pool: 700, xiu: 100, dao: 100, stone: 60, known: ['modao'] }, Object.assign({}, DEMON));
  one.q = [{ t: 'bt' }]; one.cur = null; X.advance(one, r); X.choose(one, 'L', r);
  ok(!one.sched.some(s => s.sp === 'inherit'), '第一世不會遇到上古傳承');
  const nm = fresh({ life: 2, known: ['wuming', 'wuzun', 'qingxu'] }, SECT); nm.name = '陸淵';
  ok(JSON.stringify(X.inheritCands(nm)) === '["qingxu"]', '有名字的人承不到「無名」的道號');
  nm.name = '無名';
  ok(X.inheritCands(nm).length === 3, '沒取名就承得到');
  X.CFG.inherit.p = p0;
}

// ── 存檔相容：舊存檔補上新欄位 ──
{
  const old = JSON.parse(JSON.stringify(X.newGame(1)));
  for (const k of ['sha', 'dan', 'dd', 'places', 'keeps', 'bonds', 'sword', 'title', 'tAsk', 'known', 'will', 'vseen']) delete old[k];
  old.title = { id: 'not-a-title' }; old.known = ['tingyu', 'bogus'];
  X.advance(old, r);
  ok(old.sha === 0 && old.bonds.shifu && Array.isArray(old.places) && old.title === null && old.tAsk === 0, '舊存檔：補上殺罰、結緣、地點等欄位');
  ok(JSON.stringify(old.known) === '["tingyu"]', '存檔裡不認得的道號會被丟掉');
}

console.log(`\n通過 ${pass} 項，失敗 ${fail} 項`);
process.exit(fail ? 1 : 0);
