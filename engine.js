/* engine.js — 修仙問道：純遊戲邏輯（不碰畫面），網頁與 Node 模擬共用。
 *
 * 數值模型（可在 CFG 調整）：
 *  - 四屬性：修為 xiu、道心 dao、靈石 stone 皆為 0–100；壽命以「剩餘年數 pool」計，顯示為 pool / 上限。
 *  - 壽元上限 cap(r) = 100 × 2^r（煉氣100、築基200、金丹400…）。首次突破：剩餘壽元保留，再加上「上限增加的量」。
 *  - 一張卡的年數 = 該境界新增壽元 ÷ 25（魔修 ÷ 20；奪舍後 ÷ 22，魔修 ÷ 17）。
 *  - 事件的修為、道心、壽命增減先乘上 CFG.eff（配合每境 25 張卡校準）；壽命增減以「目前境界壽元上限的百分比」計。
 *  - 元嬰之前，事件的折壽改用選項裡的 e（較輕的版本）。
 *  - 道心歸零：跌回下一境，上限降回該境，超出的壽元暫存；重返原境界時歸還。煉氣期歸零則走火入魔。
 *  - 事件文字可用 {丹}{品}{年}{階}{脈}{妖}：依目前境界（與身分）換成對應的丹藥、品階、年份、功法品階、靈脈、妖獸階數。
 *    標了 rare 的事件有 CFG.rareP 的機率是「高兩階的機緣」：文字升兩階，標 use 的選項增益乘 CFG.rareAmp。
 *
 * 物品（最多同時持有三件）：
 *  - 天機鏡：看得出確定效果的升降；一世最多得到兩次。
 *  - 菩提珠：九條善緣的回報；道心下降減輕一級；衝關失敗時替你擋下並破境；可捏碎直接晉升；撐三個境界；可帶入輪迴；入魔即碎。
 *  - 太阿劍：築基後第一次打鬥賭局獲勝、或金丹後對垂死老修說「信」而得；打鬥更常見、勝算多兩成五、勝利收穫 ×1.5；
 *  - 打鬥賭局：對手有實力（同境界的初期／中期／後期／大圓滿），勝算＝你這個境界的修為 − 對手 + 50（％），最低 5%；
 *    被奪走就拿不回來；轉世帶不走，但會成為前世暗線裡的那柄劍，來世可在鑄劍坊重新取回。
 *  - 持有物品越多，物品類事件越少（CFG.itemW）；身上沒有寶物時，「強索異寶」的事件大幅減少。
 *
 * 身分：st.role = { k: 'sect' | 'rogue' | 'demon', rank, traitor, hunted, path }
 *  - 宗門職位：外門弟子 → 內門弟子 → 真傳弟子 → 執事 → 長老 → 掌門；晉升要通過考核，成功率看隱藏的「威望」（st.prestige）。
 *  - 執事、長老、掌門突破時直接帶著 20／30／40% 的修為；魔教教主 30%；合歡宗聖子 25%、宗主 40%。
 *  - 魔修路線 path：'wanted' 正道通緝、'lone' 散魔、'cult' 魔教教主、'hehuan' 合歡宗（rank 0 聖子、1 宗主）。
 *
 * 魔道：魔念 st.mo 達 CFG.moGate 後，每次突破的「佈陣護法」都換成「血祭」：必定破境，但從此墮入魔道（在宗門裡就被逐出）。
 *  - 魔修：每境 20 張卡；事件增減放大（增加與花費 × demonAmp、減少 × demonLoss）；道心改為魔念；渡劫多兩重天劫。
 *
 * 合歡：築基期必定遇到一次合歡宗仙子；赴約後有了「合歡」等級，金丹起每個境界至少遇到等級次的合歡事件。
 *  - 赴約讓等級升一級（1：修為大增、2：修為增加但道心微損、3：修為道心一起倒退），連續謝絕兩次降一級。
 *  - 升到 3 級，下一張必定是「大合歡」：沉淪即結局「鼎爐」；反客為主的成功率為道心％（至少三成）再加一成，最多十成（v2.0.5）。
 *  - 收服之後可選擇加入合歡宗（成為聖子；正派會因此叛出宗門、成為魔修）；煉虛時可試著取代宗主。
 *
 * 奪舍：渡劫失敗（天劫中道心歸零或壽元耗盡）時可以奪舍，回到元嬰重修；物品、身分全失，見過的事件不再出現，
 *  壽元固定為（剩餘的一半＋CFG.duo.base），突破不再增加也不會失敗，天劫多一重。一世只能奪舍一次。
 *
 * 前世暗線：飛昇時把這一世真正經歷過的劍、地、人、物留作「人間遺念」；轉世後在煉氣到金丹之間依序考四題。
 *  劍是結丹後取名的本命飛劍（太阿劍在手就是太阿）；地是這一世去過的地方；人是結過緣、此刻還在的人；物是身上的信物。
 *  渡劫前有兩張「交代後事」（不耗壽命）：劍留在哪裡、信物留給誰，選項都來自這一世的經歷。
 *
 * 道號（v1.0.2）：化神第 2～4 張卡（不耗壽命）由修真界擬兩個道號讓你選，看身分（正道／魔道／散修）、經歷、寶物與名字；
 *  只符合保底時可以先不取，煉虛時再問一次。金色道號只能由指定的道號在之後的境界以特殊事件進化；化神之後換了陣營就走不了。
 *  殺罰 st.sha、淡泊 st.dan：煉氣到元嬰之間的選擇會增減（data.js 的 EVENTS.SD），過了元嬰就不再變；只在測試的「顯示實際數值」看得到。
 *  道號的收集跨世保存（由畫面那端保存，開局時放進 st.known）；收集過的道號會在劇情裡被當成前人的傳說提起。
 *  上古傳承：第二世起第一次進入元嬰時有機會遇到，承其道統就得到那個道號（金色的拿它進化前的道號）並直接踏入化神；
 *  點畫面下方的名號看得到晉升條件（v2.0.6 起，自己擬到的前身也看得到）。
 *  輪迴一脈（v1.0.3）：接上前世道果、直入大乘時立刻擬道號，一邊必定是輪迴道君（魔修是輪迴魔君），另一邊照常擬；
 *  輪迴道君、輪迴魔君只能這樣拿到，也不會被上古傳承傳下去。輪迴道君只分正魔（宗門、散修都算），可進化成混沌帝君；輪迴魔君可進化成萬象天魔。
 *  金色進化一世只有一次機會：帶著前身道號碰上會進化的事件，不論選哪邊、成敗，這次就是那一次（st.flags['evo:金色道號']）。
 *  v2.0.6：取得前身時多一張不耗歲月的提示（EVO_HINT）；事件畫面標出會進化的那一邊（view().evoSide，畫面拖過去會發金光）；
 *  機會用掉卻沒進化，再排一張不耗歲月的提示。
 *
 * 世界（v2.0.0）：每一世都是玄微世界本源的一次推演，起點都是問道宗。跨世的世界狀態由畫面那端保存，開局時放進 st.wd（mkWorld）：
 *  - 天缺：只看點亮的正道、魔道道號（散修不算）。正派多是正盛、魔派多是魔盛、一樣多是均勢；魔派金色比正派金色多就是失控。
 *    第二世起，開場第一張改成玄微真人依天缺說的話；魔盛、失控時正魔對立事件提早一個境界、權重加倍；正盛時心魔權重加倍，另有兩張心魔事件。
 *  - 宗門：開局只有問道宗與合歡宗。v2.0.2 起：帶著太阿劍飛昇解鎖劍閣；天機鏡第一次因為衝關失敗而碎解鎖天機門；
 *    第一次升上長老前一級的職位（問道宗的執事）解鎖執法殿；用菩提珠晉升一個境界時聽見梵音解鎖佛門。解鎖的當下出現說明卡，
 *    下一世起才會出現。有宗門解鎖時，開場之後出現問道卡，從問道宗與已解鎖的宗門挑兩個。
 *    各宗職位名稱、掌門稱呼、師父不同（SECTS），共用的宗門事件用 {宗}{掌}{律}{職:n} 換字；佛門沒有職位，不遇到看職位的事件。
 *  - 佛門：金丹起境界改稱舍利、法相、顯聖、涅槃、彼岸、寂滅；結丹時魔念夠重可以凝成血舍利，成為魔佛（算魔修），之後不再改變。
 *  - 殘卷：正魔金色道號各一卷，共十卷。十卷齊了，下一世開頭出現終局選擇：現在就補天，或這一世飛昇時決定（沒入魔是補天、以魔飛昇是撕天）。
 *    大結局之後，天缺開場、正魔之勢與終局都不再出現。
 *
 * 成就：每次選擇記下發生的事（facts），ACH 依狀態與這些事判斷是否達成；成就紀錄由畫面那端保存。
 */
(function (root) {
  'use strict';
  const REALMS = ['煉氣', '築基', '金丹', '元嬰', '化神', '煉虛', '合體', '大乘', '渡劫'];
  const CFG = {
    startDao: 70, startStone: 50,
    daoAfterBreak: 70,            // 突破後道心回到七成（新境界，心境需重新磨合）
    xiuAfterFall: 70, daoAfterFall: 40,
    passiveXiu: 0,
    btCost: 30, btRate: 0.8,      // 突破：佈陣護法所需靈石／硬闖成功率（衝關失敗的懲罰不變）
    btFail: { x: -25, d: -20, l: -3 },
    recent: 10,                   // 最近出現過的事件暫不重複
    genW: 7, specW: 10,           // 通用事件／境界事件的抽取權重
    cards: 25,                    // 每個境界新增的壽元可撐幾張卡
    demonCards: 20,               // 魔修
    eff: 0.70,                    // 事件的修為、道心、壽命增減倍率（v2.0.0 依模擬校準：均勢天缺下，各宗門一般玩家從頭玩飛昇都在六成以上）
    effQi: 0.82,                  // 煉氣期另外用的倍率：開局沒有前一境留下的壽元，要快一點
    demonAmp: 1.17,               // 魔修：事件裡屬性增加（與花費）的放大倍率
    demonLoss: 1.15,             // 魔修：事件裡屬性減少的放大倍率
    moGate: 3,                    // 魔念至少這麼多，突破時就會出現血祭
    moResist: 2,                  // 拒絕血祭（直接衝關），魔念消退的量
    bloodLife: 10,                // 血祭奪來的壽元（佔新境界壽元上限的百分比）
    rareP: 0.07, rareAmp: 1.6,    // 高兩階機緣：出現機率／增益倍率
    carry: { sect: [0, 0, 0, 20, 30, 40], cult: 30, hehuan: [25, 40] },   // 突破時直接帶著的修為（％）
    prestige: { start: 10, full: 60, cap: [1, 1, 1, 1, 0.85, 0.7] },        // 威望：起始值、加成滿額所需、各職位考核成功率上限
    itemW: [1, 0.5, 0.25, 0],     // 持有 0／1／2／3 件物品時，物品類事件的權重倍率
    leakNoItem: 0.15,             // 身上沒有寶物時，「強索異寶」的權重倍率
    mirrorMax: 2,                 // 天機鏡一世最多得到幾次
    itemP: 0.5,                   // 寶物事件真的拿到寶物的機率（卡面與預覽都不透露，選了才知道）
    itemRepeat: 2,                // 同一張取得寶物的事件，一個境界裡最多出現幾次
    taie: { bonus: 0.25, amp: 1.5, w: 1.6 },   // 太阿劍：打鬥賭局勝算加多少、勝利收穫倍率、打鬥事件的權重倍率
    // 打鬥賭局的對手：同境界的哪個階段（數字是換算成修為的實力）；各類對手出現各階段的機率
    fight: {
      stage: { 初期: 30, 中期: 50, 後期: 70, 大圓滿: 90 },
      tier: {
        weak: [['初期', 0.4], ['中期', 0.6]],
        mid: [['中期', 0.6], ['後期', 0.4]],
        strong: [['後期', 0.6], ['大圓滿', 0.4]],
        boss: [['大圓滿', 1]],
      },
      min: 0.05,
      demonUp: 0.7,               // 魔修遇到的對手，有這個機率再強一個階段（正道追殺魔修，派出來的人更強）
    },
    bodhi: { dur: 3, karma: 3 },  // 菩提珠撐幾個境界；第幾次善緣回報才給（前幾次給靈藥、丹藥、功法）
    hh: {
      lv: { 1: { x: 28 }, 2: { x: 14, d: -6 }, 3: { x: -15, d: -15 } },  // 赴約後升到該級時的效果
      minP: 0.3,                  // 大合歡：反客為主的最低成功率（加成之前）
      bonus: 0.1,                 // 大合歡：在道心％（最低三成）之外再加的成功率，最多十成（v2.0.5，使用者 12/23）
      coup: [0.35, 0.1, 0.85],    // 取代合歡宗主：基礎、每級合歡加成、上限
      sageUp: 0.3,                // 聖子雙修後合歡升一級的機率
      furnace: 1.5,               // 收了鼎爐之後，事件帶來的修為 × 1.5
    },
    duo: { base: 17000, demonBase: 21500, keep: 0.5, cards: 22, demonCards: 17 },   // 奪舍壽元＝剩餘的一半＋base（依模擬校準到飛昇率約四成）
    // 殺罰、淡泊算「高」「極高」的門檻 [高, 極高]：各陣營分開算（魔修殺孽本來就重），依模擬校準到「高」約三成、「極高」約一成
    trait: { z: { sha: [9, 12], dan: [7, 10] }, m: { sha: [21, 24], dan: [6, 9] }, s: { sha: [9, 12], dan: [10, 13] } },
    inherit: { p: 0.6 },          // 第二世起，第一次進入元嬰時遇到上古傳承的機率（還要收集過同陣營的道號）
    world: { zm: 2, xinmo: 2 },   // 魔盛／失控時正魔對立事件的權重倍率；正盛時心魔事件的權重倍率
  };
  const cap = r => 100 * 2 ** r;
  const grant = r => (r === 0 ? 100 : 100 * 2 ** (r - 1));
  const per = r => grant(r) / CFG.cards;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const F = (st, f) => { (st.facts || (st.facts = [])).push(f); };   // 記下這次選擇發生的事
  const KEYS = ['x', 'l', 's', 'd'];
  const BIG = { x: 20, d: 12, s: 20, l: 10 };   // 預覽圓點：達到這個量就顯示大點（壽命為上限的 %）
  const isDemon = st => !!(st.role && st.role.k === 'demon');
  const cardsOf = st => (st.duo ? (isDemon(st) ? CFG.duo.demonCards : CFG.duo.cards) : (isDemon(st) ? CFG.demonCards : CFG.cards));
  const perOf = st => grant(st.realm) / cardsOf(st);
  const lifeCap = st => (st.duo ? st.duo.cap : cap(st.realm));
  const pick = (a, rng) => a[Math.floor((rng || Math.random)() * a.length)];

  // ── 依境界換字：丹藥、品階、年份、功法品階、靈脈；丹藥名稱依身分不同 ──
  const TIER = {
    丹: ['聚氣丹', '凝元丹', '金元丹', '養嬰丹', '化神丹', '煉虛丹', '合道丹', '大乘丹', '九轉金丹'],
    品: ['一品', '二品', '三品', '四品', '五品', '六品', '七品', '八品', '九品'],
    年: ['百年', '三百年', '千年', '三千年', '五千年', '萬年', '三萬年', '十萬年', '百萬年'],
    階: ['黃階', '黃階', '玄階', '玄階', '地階', '地階', '天階', '天階', '仙階'],
    脈: ['細小靈脈', '下品靈脈', '中品靈脈', '中品靈脈', '上品靈脈', '上品靈脈', '極品靈脈', '極品靈脈', '仙品靈脈'],
    妖: ['一階', '二階', '三階', '四階', '五階', '六階', '七階', '八階', '九階'],
  };
  const DAN = {
    demon: ['血氣丹', '血元丹', '魔元丹', '嬰魔丹', '化魔丹', '虛魔丹', '合魔丹', '大魔丹', '天魔丹'],
    hehuan: ['合歡丹', '合歡丹', '陰陽丹', '陰陽丹', '和合丹', '和合丹', '大合歡丹', '大合歡丹', '極樂丹'],
  };
  const danOf = st => (isDemon(st) ? (st.role.path === 'hehuan' ? DAN.hehuan : DAN.demon) : TIER.丹);
  const hiOf = st => (st.cur && st.cur.t === 'ev' && st.cur.hi) || 0;
  // 名號：{稱} 平常的稱呼（有道號用道號，沒有用名字；沒取名就是無名修士／無名魔頭）、{全} 榜單與公開場合（道號加名字）；
  // {傳} 這張卡提到的前人道號（收集過的道號）；{人:key} 結過緣的人的名字；{徒} 徒弟的名字
  // v2.0.0：{宗} 宗門名、{掌} 掌門的稱呼、{律} 宗門裡管刑罰的地方、{職:n} 第 n 級職位（依你所在的宗門）；{榜} 發誅魔榜的地方
  const fmt = (s, st) => (s && s.indexOf('{') >= 0
    ? s.replace(/\{(丹|品|年|階|脈|妖)\}/g, (_, k) => {
      const t = clamp(st.realm + (k === '脈' || k === '妖' ? 0 : hiOf(st)), 0, 8);
      return (k === '丹' ? danOf(st) : TIER[k])[t];
    }).replace(/\{(稱|全|傳|徒)\}/g, (_, k) => (k === '稱' ? callName(st) : k === '全' ? fullName(st) : k === '傳' ? legendName(st) : (st.disciple && st.disciple.n) || '徒兒'))
      .replace(/\{人:(\w+)\}/g, (_, k) => bondName(st, k))
      .replace(/\{(宗|掌|律)\}/g, (_, k) => { const S = sectDef(st); return k === '宗' ? S.name : k === '掌' ? S.head : S.law; })
      .replace(/\{職:(\d)\}/g, (_, n) => rankName(st, +n))
      .replace(/\{榜\}/g, () => (sectOn(st, 'tianji') ? '天機門' : '問道宗'))
    : s);

  // ── 物品定義 ── dur 耐久（菩提珠＝還能撐幾個境界；0＝沒有耐久）；reveal 看得出確定效果的升降；fragile 道心破碎時一起碎
  //    onBad 碰運氣賭輸時的損耗；fateBreak 逆天之舉（選項標 fate）賭輸時直接碎裂
  const ITEMS = {
    mirror: {
      name: '天機鏡', g: '鏡', dur: 3, reveal: true, fragile: true, onBad: 1, fateBreak: true,
      tip: '拖動卡片時，確定會發生的效果會顯示升降箭頭；碰運氣的選項它照不透，標成吉凶未定。',
      desc: '拖動卡片時，確定會發生的效果會顯示升降箭頭（▲升、▼降）；碰運氣的選項照不透，標成吉凶未定。',
    },
    bodhi: {
      name: '菩提珠', g: '珠', dur: 3, life: true,
      tip: '持有時，事件讓道心下降的幅度減輕一級；衝關失敗時，它會替你擋下並讓你破境。也可以點它捏碎，直接晉升下一個境界。',
      desc: '持有時，事件讓道心下降的幅度減輕一級。衝關失敗時，它會替你擋下反噬、讓你順勢破境，然後化為齏粉。也可以在這裡捏碎它，直接晉升下一個境界。',
    },
    taie: {
      name: '太阿劍', g: '劍', dur: 0,
      tip: '持有時，你會更常捲入打鬥；打鬥的勝算多兩成五，打贏的收穫多五成。',
      desc: '持有時，你會更常捲入打鬥；打鬥的勝算多兩成五，打贏的收穫多五成。',
    },
  };
  const heldIds = st => Object.keys(st.items || {}).filter(id => ITEMS[id]);
  const heldN = st => heldIds(st).length;
  const TAIE_GIFT = '老修士笑了，顫抖著把一柄古劍塞進你手裡：「這是太阿。若真有來世……替我看看。」';

  const INTRO = [
    '左右滑動卡片做出抉擇。拖動時，上方印記下會浮現圓點，代表這個選擇牽動哪些屬性。',
    '修為與道心皆圓滿，方能衝擊下一境界。道心若碎，境界跌落；壽元耗盡，一切成空。',
  ];
  const BT_TX = [
    '煉氣圓滿，丹田靈氣如潮。是時候築就道基了。',
    '道基穩固，周身靈力漸漸凝聚成團，結丹在即。',
    '金丹之上隱現裂紋，碎丹成嬰的時機到了。',
    '元嬰神光內斂，可試著以神御嬰，化神而出。',
    '神念遍及千里，已觸到虛空的門檻。',
    '法身與真身遙相呼應，合體之機已至。',
    '天地法則觸手可及，大乘之境近在眼前。',
    '大乘圓滿，天地間開始醞釀屬於你的雷劫。',
  ];
  const BLOOD_TX = {
    sect: '瓶頸鬆動之際，耳邊響起一個陰冷的聲音：「何必苦苦衝關？同門的精血，足以助你一步登天……」',
    rogue: '瓶頸鬆動之際，耳邊響起一個陰冷的聲音：「何必苦苦衝關？山下那一村生靈的精血，足以助你一步登天……」',
    fo: '舍利將成未成，隱隱泛著血光。耳邊有個聲音說：「何必苦苦壓著魔念？讓它凝進舍利裡，你會比誰都強。」',
  };
  const BT = {
    L: { t: '佈陣護法再衝關', cost: CFG.btCost },
    R: { t: '直接閉關衝擊', rand: [{ p: CFG.btRate }, Object.assign({ p: 1 - CFG.btRate }, CFG.btFail)] },
  };
  const BT_DUO = { L: { t: '凝神破境', dAfter: 10 }, R: { t: '一鼓作氣破境', xAfter: 10 } };
  const sectish = st => !!(st.role && st.role.k === 'sect');
  // 心有魔念：每次突破的「佈陣護法」都換成血祭（入魔之後就不再出現）
  //   佛門弟子只在結丹（築基→金丹）時分正魔：魔念夠重就能凝成血舍利，成為魔佛；結丹之後不再改變
  const foSect = st => !!(st.role && st.role.k === 'sect' && st.role.s === 'fo');
  const canBlood = st => !isDemon(st) && !st.duo && (st.mo || 0) >= CFG.moGate && (!foSect(st) || st.realm === 1);
  function btOf(st) {
    if (st.duo) return BT_DUO;
    if (canBlood(st)) return { L: foSect(st) ? { t: '凝成血舍利', blood: true, fo: true } : { t: sectish(st) ? '血祭同門，強行破境' : '血祭一村生靈，強行破境', blood: true }, R: BT.R };
    return BT;
  }

  const THUNDER = { dmg: { mirror: 1 }, why: '天雷劈落，' };
  const TRIB = [
    { tx: '九霄之上雷雲翻湧，第一重天雷轟然劈落！',
      L: Object.assign({ t: '祭出法寶硬抗', cost: 25, d: -8 }, THUNDER),
      R: Object.assign({ t: '以肉身硬接', d: -30 }, THUNDER) },
    { tx: '第二重是心魔劫，過往種種在眼前一一重現。',
      L: Object.assign({ t: '服下清心丹', cost: 25, d: -5 }, THUNDER),
      R: Object.assign({ t: '直面心魔', fate: true, tag: 'demon', rand: [
        { p: 0.5, d: 10, m: '你斬斷了最後一絲執念，道心反而更加澄明。' },
        { p: 0.5, d: -35, m: '心魔趁虛而入，道心幾近崩裂。' }] }, THUNDER) },
    { tx: '第三重滅世神雷降下，天地為之變色！',
      L: Object.assign({ t: '傾盡靈石佈下大陣', cost: 30, d: -15 }, THUNDER),
      R: Object.assign({ t: '以道心硬撼天威', d: -40 }, THUNDER) },
  ];
  // 魔修渡劫要多扛兩重天劫
  const TRIB_MO = [
    { tx: '血煞劫降臨。死在你手上的冤魂化作血雨，傾盆而下！',
      L: Object.assign({ t: '以魔功煉化血雨', cost: 20, d: -8 }, THUNDER),
      R: Object.assign({ t: '任由血雨沖刷魔軀', d: -25 }, THUNDER) },
    { tx: '誅魔神雷降臨。天道要把你這個魔頭，從世間徹底抹去！',
      L: Object.assign({ t: '燃燒壽元，硬扛神雷', l: -6, d: -8 }, THUNDER),
      R: Object.assign({ t: '以魔念對撼天道', fate: true, rand: [
        { p: 0.5, d: 10, m: '神雷在你的魔念前寸寸崩散。' },
        { p: 0.5, d: -35, m: '神雷貫體而過，你的魔念幾乎潰散。' }] }, THUNDER) },
  ];
  // 奪舍之身：天道察覺異樣，再多一重
  const TRIB_DUO = { tx: '奪來的肉身終究不是你的。天道察覺異樣，降下最後一重問心神雷！',
    L: { t: '以殘存的修為硬撐', cost: 25, d: -10 },
    R: { t: '捨下肉身，以神魂應劫', fate: true, rand: [
      { p: 0.5, d: 10, m: '神魂在雷光中越發凝實，這具肉身終於真正成了你的。' },
      { p: 0.5, d: -35, m: '雷光直劈神魂，你幾乎被打散。' }] } };
  const tribList = st => TRIB.concat(isDemon(st) ? TRIB_MO : [], st.duo ? [TRIB_DUO] : []);
  const tribN = st => tribList(st).length;
  const tribOf = (st, n) => tribList(st)[Math.min(n, tribN(st) - 1)];
  const WAVE = ['一', '二', '三', '四', '五', '六', '七'];
  // 天劫卡的插圖：前三重共用、魔修兩重、奪舍那一重各自一張
  const tribArt = (st, n) => 'trib' + (n < TRIB.length ? n : isDemon(st) && n < TRIB.length + TRIB_MO.length ? n : 5);

  // 奪舍卡
  const DUO_CARD = {
    L: { t: '就此兵解，轉世重修' },
    R: { t: '奪舍重修' },
  };

  // ── 前世暗線：飛昇時把這一世真正經歷過的劍、地、人、物，留作「人間遺念」 ──
  const SWORDS = ['青冥', '赤霄', '龍淵', '承影', '湛盧', '魚腸', '純鈞', '巨闕'];
  const DISC_NAMES = ['林照', '寧兒', '陳默', '阿蠻', '柳青', '小石頭'];
  const SHIFU = '玄微真人';
  // 結過緣的人：t 稱呼（t2 是之後重逢時的稱呼）、n 名字、w 留遺念時的優先順序、say 第一次報上名字時的提示
  //   hh 只有合歡宗出身才算（收服了聖女就是她，否則是宗主；自己當了宗主就只剩聖女）；cult 只有魔教教主才算
  const BOND = {
    shifu: { t: '師父', n: SHIFU, w: 1 },
    bro: { t: '師兄', n: '顧川', w: 0 },
    loan: { t: '同門', n: '陸遠', t2: '故交', w: 4, say: '同門陸遠千恩萬謝地走了' },
    girl: { t: '少女', n: '蘇晚', t2: '女掌門', w: 4, say: '少女說她叫蘇晚' },
    youth: { t: '少年', n: '沈舟', t2: '故人', w: 4, say: '少年咬著牙報上名字：沈舟' },
    achild: { t: '分你半塊餅的', n: '阿月', t2: '正道長老', w: 7, say: '小女孩說她叫阿月' },
    debt: { t: '當年救下的魔修', n: '厲寒', t2: '魔頭', w: 4, say: '那名魔修說他叫厲寒，這條命欠你的' },
    ally: { t: '結盟的散修', n: '韓七', w: 3, say: '結盟的散修裡，帶頭的叫韓七' },
    partner: { t: '散魔', n: '鬼七', w: 3, say: '那名散魔說他叫鬼七' },
    elder: { t: '魔道前輩', n: '屠蒼', w: 2, say: '魔道前輩自稱屠蒼' },
    hhlord: { t: '合歡宗主', n: '花解語', w: 9, hh: 'lord', say: '合歡宗主花解語親手把聖子令牌交給了你' },
    saint: { t: '聖女', n: '白芷', w: 10, hh: 'saint', say: '聖女白芷從此對你言聽計從' },
    hufa: { t: '左護法', n: '梅三娘', w: 2, cult: true, say: '左護法梅三娘替你打理教務' },
    kin: { t: '故鄉的後人', n: '小福', w: -1 },
  };
  // 去過的地方（事件 → 地點）；洞府、故鄉人人都有
  const PLACE = { cave: '閉關多年的洞府', home: '凡間故鄉的老屋', peak: '看過雲海的那座山巔', temple: '借住過的古寺', vein: '後山那條靈脈旁',
    library: '藏經閣頂樓', sect: '宗門後山', market: '散修野市', wild: '荒山深處', realm: '五族秘境', rift: '虛空裂縫旁', mirrors: '鏡室裡',
    chess: '古松下的殘局旁', fisher: '江畔的釣台', stele: '那塊道碑前', stage: '論劍台下', battle: '正魔大戰的古戰場', inn: '避過雨的破廟',
    graves: '亂葬崗', bsea: '血海之濱', ruins: '上古魔宗遺址', bmarket: '魔域黑市後巷', waste: '魔域深處', altar: '血月祭壇下', pool: '魔教總壇血池旁', hhall: '合歡宗桃花塢',
    fosi: '修行過的寺院', jianzhong: '劍閣的劍塚', xingtai: '天機門的觀星台' };
  const PLACE_OF = { g_home: 'home', g_home2: 'home', g_cloud: 'peak', n_x3: 'temple', g_vein: 'vein', g_vein_k: 'vein', s_lib: 'library', g_rain: 'inn',
    r_market: 'market', r_vein: 'wild', r_free: 'wild', h_realm: 'realm', h_rift: 'rift', h_mirror: 'mirrors', b_chess: 'chess', k_fisher: 'fisher',
    k_stele: 'stele', s_summit: 'stage', b_tourney: 'stage', o_war: 'battle', h_war: 'battle', d_war: 'battle', d_corpse: 'graves', d_sea: 'bsea',
    d_ruin: 'ruins', d_market: 'bmarket', d_wild: 'waste', d_altar: 'altar', d_pool: 'pool', hh_s1: 'hhall', hh_s1_k: 'hhall',
    fo_bell: 'fosi', fo_sweep: 'fosi', fo_ku: 'fosi', jg_zhong: 'jianzhong', tj_star: 'xingtai', fo_huang: 'temple' };
  // 信物：身分的令牌優先，其次是這一世收下、還帶在身上的東西；都沒有就是自己寫的修行手札（天機鏡不入輪迴，不當信物）
  const KEEP = { notes: '一卷親手寫的修行手札', talis: '那張雷紋殘符', tuna: '師父傳下的吐納心法', jade: '那塊羊脂靈玉', rod: '江畔漁翁送的釣竿',
    scroll: '那幅天河圖', stele: '那塊上古道碑', sutra: '大黑狗叼來的古經', tea: '女掌門送的茶盞',
    zhangmen: '掌門令', elder: '長老令牌', jiaozhu: '教主令', shengzi: '合歡宗的聖子令牌', zongzhu: '合歡宗主令',
    gezhu: '閣主令', menzhu: '門主令', dianzhu: '殿主令' };
  const VERB = { sect: '供', rogue: '埋', demon: '沉', cult: '留', hehuan: '藏' };

  // ── 宗門（v2.0.0）── 問道宗是每一世推演的起點；其餘宗門要解鎖之後才會出現在問道卡（解鎖方式見 unlockSect）
  //   by：v2.0.0 時「帶著這個道號飛昇」解鎖；現在只用在舊進度換算（更新前點亮過就直接解鎖）
  //   head 掌門的稱呼、law 管刑罰的地方、ranks 職位（佛門沒有職位）、shifu 師父、pick 問道卡上的說明、tok 掌門信物
  const SECTS = {
    wd: { name: '問道宗', head: '掌門', law: '執法堂', ranks: ['外門弟子', '內門弟子', '真傳弟子', '執事', '長老', '掌門'], shifu: SHIFU, pick: '循序漸進，從外門弟子做起', tok: 'zhangmen' },
    jian: { name: '劍閣', head: '閣主', law: '戒律院', ranks: ['外閣劍徒', '內閣劍侍', '真傳劍子', '執劍使', '劍閣長老', '閣主'], shifu: '凌霄劍主', pick: '以劍入道，劍修的去處', tok: 'gezhu', by: 'taiezun' },
    tianji: { name: '天機門', head: '門主', law: '戒律司', ranks: ['外門卦童', '觀星弟子', '真傳弟子', '司命執事', '天機長老', '門主'], shifu: '青冥子', pick: '觀星卜卦，推演天機', tok: 'menzhu', by: 'tianyan' },
    zhifa: { name: '執法殿', head: '殿主', law: '刑司', ranks: ['巡察弟子', '執法弟子', '緝魔使', '判官', '執法長老', '殿主'], shifu: '嚴律真人', pick: '執正道之法，緝拿魔修', tok: 'dianzhu', by: 'wuzun' },
    fo: { name: '佛門', head: '方丈', law: '戒律院', ranks: null, shifu: '慧覺大師', pick: '青燈古佛，沒有職位，金丹時分正魔' },
  };
  const SECT_IDS = Object.keys(SECTS);
  // 佛門的境界：煉氣、築基、渡劫照舊，金丹到大乘改稱
  const FO_REALM = [null, null, '舍利', '法相', '顯聖', '涅槃', '彼岸', '寂滅', null];
  const sectId = st => (st.role && SECTS[st.role.s] ? st.role.s : 'wd');
  const sectDef = st => SECTS[sectId(st)];
  // 佛門的人：還在佛門（正佛、佛門弟子），或是魔佛
  const isFo = st => !!st.role && ((st.role.k === 'sect' && st.role.s === 'fo') || (st.role.k === 'demon' && st.role.path === 'fo'));
  const rankName = (st, n) => { const R = sectDef(st).ranks; return R ? R[clamp(n, 0, R.length - 1)] : '佛門弟子'; };
  // 這一世開局時已解鎖的宗門（問道宗一定在）
  const sectOn = (st, s) => s === 'wd' || !!(st.wd && st.wd.sects && st.wd.sects.includes(s));
  const legCtx = st => { const R = st.role || {}; return isDemon(st) ? (R.path === 'hehuan' ? 'hehuan' : R.path === 'cult' ? 'cult' : 'demon') : R.k === 'sect' ? 'sect' : 'rogue'; };
  // 結過緣、此刻還在的人，依優先順序排好
  function bondList(st) {
    const R = st.role || {}, hh = isDemon(st) && R.path === 'hehuan', B = st.bonds || {}, out = [];
    for (const k of Object.keys(B)) {
      const b = B[k], T = BOND[k] || {};
      if (!b || k === 'kin') continue;
      if (T.hh && !hh) continue;
      if (T.hh === 'lord' && (R.rank || B.saint)) continue;
      if (T.cult && !(isDemon(st) && R.path === 'cult')) continue;
      out.push({ key: k, t: b.t, n: b.n, w: b.w, disc: false });
    }
    const D = st.disciple;
    if (D) out.push({ key: 'disc', t: D.k === 'heir' ? '傳人' : '徒兒', n: D.n, w: 9, disc: true });
    out.sort((a, b) => b.w - a.w);
    if (out.length < 2) out.push({ key: 'kin', t: BOND.kin.t, n: BOND.kin.n, w: -1, disc: false });
    return out;
  }
  const bondName = (st, k) => (st.bonds && st.bonds[k] ? st.bonds[k].n : BOND[k] ? BOND[k].n : '');
  function addBond(st, k) {
    const T = BOND[k];
    if (!T || st.bonds[k]) return;
    st.bonds[k] = { t: T.t, n: T.n, w: T.w };
    if (T.say) st.notes.push(T.say);
  }
  function bondUp(st, k) {   // 重逢：關係更深，稱呼也換了
    const T = BOND[k];
    if (!T) return;
    if (!st.bonds[k]) st.bonds[k] = { t: T.t, n: T.n, w: T.w };
    const b = st.bonds[k];
    if (b.up) return;
    b.up = 1; b.w += 2; if (T.t2) b.t = T.t2;
  }
  // 劍可以留的地方：這一世去過的（還在宗門就加上宗門後山），再加上人人都有的洞府、故鄉
  const placeSpec = st => (st.places || []).filter(k => PLACE[k]).concat(st.role && st.role.k === 'sect' && !(st.places || []).includes('sect') ? ['sect'] : []);
  function tokenOf(st) {
    const R = st.role || {};
    if (R.k === 'sect' && R.rank >= 5 && sectDef(st).tok) return sectDef(st).tok;
    if (R.k === 'sect' && R.rank === 4 && sectDef(st).ranks) return 'elder';
    if (isDemon(st) && R.path === 'cult') return 'jiaozhu';
    if (isDemon(st) && R.path === 'hehuan') return R.rank ? 'zongzhu' : 'shengzi';
    const k = (st.keeps || []).filter(x => KEEP[x]);
    return k.length ? k[k.length - 1] : 'notes';
  }
  const swordOf = st => (st.items && st.items.taie ? '太阿' : st.sword || '');
  // 交代後事沒做完（例如測試捷徑直接飛昇）就替你挑：劍留在去過的地方、信物留給最親近的人
  function makeLegacy(st, rng) {
    const ctx = legCtx(st), W = st.will || {}, people = bondList(st), spec = placeSpec(st);
    const place = PLACE[W.place] ? W.place : spec.length ? pick(spec, rng) : 'cave';
    const person = people.find(p => p.key === W.person) || people[0];
    const tok = KEEP[W.token] ? W.token : tokenOf(st);
    const sword = swordOf(st) || pick(SWORDS, rng), dem = isDemon(st);
    const story = `飛昇之際，你把本命${dem ? '魔' : '飛'}劍「${sword}」${VERB[ctx]}在${PLACE[place]}，${KEEP[tok]}留給了${person.t}${person.n}。若有來世，願能想起。`;
    return { ctx, verb: VERB[ctx], sword, place: PLACE[place], person: { t: person.t, n: person.n, disc: !!person.disc }, token: KEEP[tok], story,
      me: st.title || named(st) ? callName(st) : '' };
  }
  const DARK = [
    { key: 'place', a: 'dark_place', realm: 0, gap: 4, sp: () => '怪夢', g: '夢', k: 's', fx: { d: 4 }, mg: '地',
      tx: () => '你一連幾夜夢見同一處地方，腳下埋著什麼。夢裡有人問：「這是哪裡？」',
      label: v => v, memo: (v, D) => { const vb = D.keys.verb || '埋'; return `${vb.length === 1 ? vb + '劍' : vb}之地：${v}`; } },
    { key: 'sword', a: 'dark_sword', realm: 0, gap: 3, sp: () => '鑄劍坊', g: '劍', k: 'o', fx: { x: 8 }, mg: '劍',
      tx: () => '鑄劍坊角落掛著兩柄生鏽的古劍，劍身各刻著兩個字，其中一柄讓你心頭一顫。',
      label: v => `取下「${v}」`, memo: v => `本命飛劍「${v}」` },
    { key: 'person', a: 'dark_person', realm: 1, gap: 2, sp: () => '陌生人', g: '故', k: 'p', fx: { d: 6 }, mg: '人',
      tx: D => { const me = D.keys.me || ''; return D.keys.person.disc ? `一個年輕人攔住你，眼眶泛紅：「${me}師父……是你嗎？」` : `街角有人攔住你，怔怔地望著你：「${me ? me + '，' : ''}你……還記得我是誰嗎？」`; },
      label: v => `你是${v.t}${v.n}`, memo: v => `故人：${v.t}${v.n}` },
    { key: 'token', a: 'dark_token', realm: 2, gap: 0, sp: D => D.keys.person.n, g: '信', k: 'p', fx: { d: 6 }, mg: '物',
      tx: D => `${D.keys.person.n}解開一個舊布包：「當年你走之前，留給我的是什麼？」`,
      label: v => v, memo: v => `信物：${v}` },
  ];
  const DARK_END = {
    tx: '飛劍、舊地、故人、信物一一歸位，前世的記憶如潮水般湧回。前世的道果，正在召喚你。',
    L: { t: '此世從頭修起', x: 40, d: 20 }, R: { t: '接上前世道果，直入大乘' },
  };

  let EV = [], BY = {}, SD = {}, EVO = {};
  function setData(list) { EV = list; BY = {}; list.forEach(e => { BY[e.id] = e; }); SD = list.SD || {}; EVO = {}; }
  const has = id => !!BY[id];

  function newGame(life) {
    return norm({
      v: 1, life: life || 1, name: null, realm: 0, top: 0,
      xiu: 0, dao: CFG.startDao, stone: CFG.startStone, mo: 0,
      pool: cap(0), years: 0, escrow: {},
      cards: 0, rc: 0, falls: 0, used: {}, sched: [], recent: [], hist: [],
      items: {}, notes: [], dark: null, legacy: null, facts: [], log: {}, roleFx: null, karma: 0, rseen: {}, flags: {},
      sha: 0, dan: 0, places: [], keeps: [], sword: null, title: null, tAsk: 0, known: [], will: null, vseen: {},
      role: { k: 'sect', rank: 0, traitor: false, hunted: false },
      q: [{ t: 'intro', n: 0 }, { t: 'intro', n: 1 }], cur: null, end: null,
    });
  }
  // 補齊舊存檔沒有的欄位
  function norm(st) {
    st.items = st.items || {}; st.notes = st.notes || []; st.log = st.log || {}; st.mo = st.mo || 0;
    st.role = st.role || { k: 'sect', rank: 0, traitor: false, hunted: false };
    if (st.prestige == null) st.prestige = CFG.prestige.start;
    st.got = st.got || { mirror: heldIds(st).includes('mirror') ? 1 : 0, bodhi: 0, taie: 0 };
    st.hh = st.hh || { lv: 0, dec: 0, closed: false, sched: st.top >= 1, furnace: false, joined: false, done: false };
    st.ties = st.ties || {};
    if (st.karma == null) st.karma = 0;   // 這一世已經得到幾次善緣回報
    if (st.name != null) st.name = cleanName(st.name) || '無名';   // 舊存檔或被改過的存檔，名號也只留純文字
    st.rseen = st.rseen || {};
    st.flags = st.flags || {};             // 這一世發生過、會影響之後事件的事（例：收服了聖女）             // 各境界裡，取得寶物的事件各出現過幾次
    if (st.duoUsed == null) st.duoUsed = false;
    // v1.0.2：殺罰、淡泊、事蹟、去過的地方、結過緣的人、信物、本命飛劍、道號
    if (st.sha == null) st.sha = 0;
    if (st.dan == null) st.dan = 0;
    st.dd = Object.assign({ win: 0, karma: 0, mkt: 0, war: 0, blood: 0, betray: 0, evil: 0 }, st.dd || {});
    st.places = Array.isArray(st.places) ? st.places : [];
    st.keeps = Array.isArray(st.keeps) ? st.keeps : [];
    if (!st.bonds || typeof st.bonds !== 'object') { st.bonds = {}; for (const k of ['shifu', 'bro']) st.bonds[k] = { t: BOND[k].t, n: BOND[k].n, w: BOND[k].w }; }
    if (st.tAsk == null) st.tAsk = 0;
    st.known = Array.isArray(st.known) ? st.known.filter(id => TBY[id]) : [];
    if (st.title && !TBY[st.title.id]) st.title = null;
    st.vseen = st.vseen || {};
    // v2.0.0：這一世開局時的世界（天缺、已解鎖的宗門、殘卷、大結局）；舊存檔進行中的這一世沒有，就當作還沒有世界
    if (st.wd === undefined) {
      st.wd = null;
      // 舊存檔：正道大能的變體前面多了問道宗太上長老，進行中的那張卡與出現次數往後挪一格，卡上的人不變
      if (st.cur && st.cur.id === 'd_judge' && st.cur.vi != null) st.cur.vi += 1;
      if (Array.isArray(st.vseen.d_judge)) st.vseen.d_judge = [0].concat(st.vseen.d_judge);
    }
    // 魔修身上不會有菩提珠：v1.0.3 以血祭入魔時菩提珠不會碎，讀到這種存檔就讓它碎掉
    if (st.items.bodhi && isDemon(st)) shatterBodhi(st, '魔氣早已侵入菩提珠，它承受不住，碎成了齏粉。');
    return st;
  }

  // ── 物品 ──
  const seers = st => Object.keys(st.items).filter(id => ITEMS[id] && ITEMS[id].reveal);
  const canBodhi = st => !st.got.bodhi && !st.items.bodhi && !isDemon(st) && heldN(st) < 3;
  const bodhiDue = st => canBodhi(st) && (st.karma || 0) >= CFG.bodhi.karma - 1;
  function canGain(st, id) {
    if (!ITEMS[id] || st.items[id] || heldN(st) >= 3) return false;
    if (id === 'mirror') return (st.got.mirror || 0) < CFG.mirrorMax;
    if (id === 'bodhi') return canBodhi(st);
    if (id === 'taie') return !st.got.taie && !st.taieLost;
    return true;
  }
  function gain(st, id) {
    if (!canGain(st, id)) return false;
    const I = ITEMS[id];
    st.items[id] = { d: I.dur };
    st.got[id] = (st.got[id] || 0) + 1;
    F(st, 'gain:' + id);
    st.q.push({ t: 'msg', sp: I.name, g: I.g, k: 'o', a: id, tx: `你得到了「${I.name}」。${I.tip}` });
    return true;
  }
  function loseItem(st, id, why) {
    if (!st.items[id]) return;
    delete st.items[id];
    if (id === 'taie') st.taieLost = true;
    F(st, 'lose:' + id);
    st.notes.push(why || `失去了${ITEMS[id].name}`);
  }
  function hurt(st, id, n, why) {
    const it = st.items[id];
    if (!it || !n || !ITEMS[id].dur || ITEMS[id].life) return;
    it.d -= n;
    if (it.d <= 0) {
      delete st.items[id];
      F(st, 'break:' + id);
      st.q.push({ t: 'msg', sp: ITEMS[id].name, g: '碎', k: 'x', a: 'shatter', tx: `${why || ''}${ITEMS[id].name}承受不住，碎成了幾片。` });
    } else st.notes.push(`${why || ''}${ITEMS[id].name}多了${n > 1 ? '兩' : '一'}道裂痕`);
  }
  function useItems(st, o, rng) {
    if (o.gain) gain(st, o.gain);
    if (o.lose) {
      const id = o.lose === 'any' ? pick(heldIds(st), rng) : o.lose;
      if (id && st.items[id]) loseItem(st, id, o.lose === 'any' ? `${ITEMS[id].name}被奪走了` : null);
    }
    if (o.fix && st.items[o.fix]) { st.items[o.fix].d = ITEMS[o.fix].dur; F(st, 'fix:' + o.fix); st.notes.push(`${ITEMS[o.fix].name}修補如新`); }
    if (o.dmg) for (const id in o.dmg) hurt(st, id, o.dmg[id], o.why);
  }
  // 碰運氣賭輸（抽到最後一個、也就是壞的結果）：天機鏡受損；逆天之舉直接碎
  function badLuck(st, fate) {
    for (const id of Object.keys(st.items)) {
      const I = ITEMS[id];
      if (!I || !I.dur || I.life) continue;
      if (fate && I.fateBreak) hurt(st, id, st.items[id].d, '逆天而行，賭輸了。');
      else if (I.onBad) hurt(st, id, I.onBad, '凶兆應驗，');
    }
  }
  function shatterBodhi(st, tx) {
    if (!st.items.bodhi) return;
    delete st.items.bodhi;
    F(st, 'break:bodhi');
    st.q.push({ t: 'msg', sp: '菩提珠', g: '碎', k: 'x', a: 'shatter', tx });
  }

  // ── 身分 ──
  const RANKS = ['外門弟子', '內門弟子', '真傳弟子', '執事', '長老', '掌門'];
  const DEMON_TITLE = ['煉氣魔修', '築基魔修', '金丹魔修', '元嬰魔君', '化神魔尊', '煉虛魔聖', '合體魔帝', '大乘魔祖', '渡劫天魔'];
  const roleName = st => {
    const R = st.role || { k: 'sect', rank: 0 };
    if (R.k === 'demon') {
      if (R.path === 'hehuan') return R.rank ? '合歡宗主' : '合歡宗聖子';
      if (st.duo) return '奪舍散魔';
      if (R.path === 'fo') return '魔佛';
      return R.path === 'cult' ? '魔教教主' : R.path === 'lone' ? '散魔' : '正道通緝';
    }
    if (st.duo) return '奪舍散修';
    if (R.k === 'sect' && R.s === 'fo') return st.realm >= 2 ? '正佛' : '佛門弟子';
    return R.k === 'sect' ? rankName(st, R.rank) : R.hunted ? '叛宗散修' : R.expelled ? '被逐散修' : '散修';
  };
  // 境界的名稱：r 境界、dem 是否魔修、fo 是否佛門（金丹到大乘改稱舍利……寂滅）
  const rName = (r, dem, fo) => (fo && FO_REALM[r] ? FO_REALM[r] : dem ? DEMON_TITLE[r] : REALMS[r] + '期');
  const realmName = st => rName(st.realm, isDemon(st), isFo(st));
  const titleOf = st => (isFo(st) && FO_REALM[st.realm] ? FO_REALM[st.realm] : isDemon(st) ? DEMON_TITLE[st.realm] : REALMS[st.realm]);
  const carryOf = st => {
    const R = st.role || {};
    if (R.k === 'sect') return CFG.carry.sect[R.rank] || 0;
    if (R.k === 'demon' && R.path === 'cult') return CFG.carry.cult;
    if (R.k === 'demon' && R.path === 'hehuan') return CFG.carry.hehuan[R.rank ? 1 : 0];
    return 0;
  };
  const prestigeAdd = (st, n) => { if (n && sectish(st)) st.prestige = clamp((st.prestige || 0) + n, 0, 100); };
  // 考核成功率：最低五成，威望越高越接近該職位的上限
  const examP = (st, rank) => {
    const c = CFG.prestige.cap[rank] != null ? CFG.prestige.cap[rank] : 1;
    return Math.min(c, 0.5 + (c - 0.5) * Math.min(1, (st.prestige || 0) / CFG.prestige.full));
  };
  function useRole(st, o, rng) {
    const R = st.role;
    const ranked = R.k === 'sect' && !!sectDef(st).ranks;   // 佛門沒有職位
    if (o.promote != null && ranked && o.promote > R.rank) {
      R.rank = o.promote; F(st, 'rank:' + R.rank); st.roleFx = { t: rankName(st, R.rank), bad: false };
      if (R.rank >= 3) unlockSect(st, 'zhifa');   // 第一次得到執法的身分（問道宗的執事）：執法殿
    }
    if (o.demote && ranked && R.rank > 0) {
      R.rank -= 1; F(st, 'demote'); st.roleFx = { t: '降為' + rankName(st, R.rank), bad: true };
    }
    if (o.leave && R.k === 'sect') {
      const kind = o.leave;
      R.k = 'rogue'; R.traitor = kind === 'defect'; R.hunted = R.traitor; R.expelled = kind === 'expel';
      if (kind === 'defect') st.dd.betray = 1;
      st.prestige = kind === 'quit' ? Math.round((st.prestige || 0) * 0.8) : 0;   // 正式離宗保留八成威望，叛逃、被逐清零
      F(st, kind);
      st.roleFx = { t: kind === 'defect' ? '叛出師門' : kind === 'expel' ? '逐出宗門' : '散修', bad: kind !== 'quit' };
      // 正式離宗（請辭、還俗）：一世有一次回宗門的機會，幾張卡之後師父捎來口信；叛逃、被逐的沒有
      if (kind === 'quit' && !st.flags.backOffer && !st.duo && has('r_back')) { st.flags.backOffer = 1; st.sched.push({ id: 'r_back', at: st.cards + 4 + Math.floor((rng || Math.random)() * 8) }); }
    }
    if (o.back && R.k === 'rogue' && !R.hunted && !R.expelled && !st.duo) {   // 回到原本的宗門、原本的位子
      st.role = { k: 'sect', rank: R.rank || 0, traitor: false, hunted: false, s: sectId(st) };
      F(st, 'return');
      st.roleFx = { t: `${sectDef(st).name}・${roleName(st)}`, bad: false };
    }
    if (o.pardon && R.hunted && R.k === 'rogue') { R.hunted = false; F(st, 'pardon'); st.notes.push('宗門不再追殺你了'); }
    if (o.rejoin && R.k === 'rogue') {
      if (R.hunted) F(st, 'pardon');
      st.role = { k: 'sect', rank: 0, traitor: false, hunted: false, s: sectId(st) }; F(st, 'rejoin');   // 回到原本的宗門
      st.roleFx = { t: roleName(st), bad: true };
    }
    if (o.path && R.k === 'demon') {
      R.path = o.path; R.hunted = o.path !== 'cult'; F(st, 'path:' + o.path);
      st.roleFx = { t: o.path === 'cult' ? '魔教教主' : '散魔', bad: true };
    }
  }
  function bag(st) {
    return heldIds(st).map(id => {
      const I = ITEMS[id];
      return { id, name: I.name, g: I.g, d: st.items[id].d, dur: I.dur, life: !!I.life, desc: I.desc };
    });
  }

  // ── 道號 ── camp z 正道、m 魔道、s 散修；r 1 藍、2 紫、3 金；base 保底；nameless 沒取名才有；evo 會進化成的金色道號；from 由哪個道號進化
  const CAMP = { z: '正道', m: '魔道', s: '散修' };
  const RANK_T = ['', '藍', '紫', '金'];
  const RANK_W = ['', '常見', '少見', '稀有'];
  const named = st => !!st.name && st.name !== '無名';
  // 殺罰（sha）、淡泊（dan）有沒有到這個陣營的「高」（lv 0）或「極高」（lv 1）
  const trait = (st, k, lv) => (k === 'sha' ? st.sha : st.dan) >= CFG.trait[campOf(st)][k][lv || 0];
  const hasName = (st, ch) => named(st) && st.name.includes(ch);
  const TITLES = [
    { id: 'tingyu', camp: 'z', r: 1, name: '聽雨真人', base: true, cond: '化神時身在宗門。' },
    { id: 'qingxu', camp: 'z', r: 1, name: '清虛子', cond: '元嬰之前淡泊名利。', test: st => trait(st, 'dan') },
    { id: 'fulong', camp: 'z', r: 1, name: '伏龍真人', cond: '元嬰之前殺伐果斷。', test: st => trait(st, 'sha') },
    { id: 'wenjian', camp: 'z', r: 1, name: '問劍子', evo: 'taiezun', cond: '元嬰之前，打鬥賭局贏過三次。', test: st => st.dd.win >= 3 },
    { id: 'jishi', camp: 'z', r: 1, name: '濟世真人', cond: '元嬰之前，等到四次善緣回報。', test: st => st.dd.karma >= 4 },
    { id: 'tianji', camp: 'z', r: 2, name: '天機子', evo: 'tianyan', cond: '化神時帶著天機鏡。', test: st => !!st.items.mirror },
    { id: 'yuheng', camp: 'z', r: 2, name: '玉衡真人', cond: '化神時已是宗門長老。', test: st => st.role.k === 'sect' && st.role.rank >= 4 },
    { id: 'yiye', camp: 'z', r: 2, name: '一葉真人', cond: '名字裡有「葉」。', test: st => hasName(st, '葉') },
    { id: 'wuming', camp: 'z', r: 2, name: '無名劍客', evo: 'wuzun', nameless: true, cond: '這一世沒有取名。', test: st => !named(st) },
    { id: 'lunhuiz', camp: 'z', r: 2, name: '輪迴道君', evo: 'hundun', leap: true, orth: true, cond: '轉世之後接上前世道果，直入大乘。' },
    { id: 'tianyan', camp: 'z', r: 3, name: '天衍道君', from: 'tianji', cond: '天機子在煉虛之後帶著天機鏡「窺天」，逆天成功。' },
    { id: 'taiezun', camp: 'z', r: 3, name: '太阿劍尊', from: 'wenjian', cond: '問劍子在煉虛之後帶著太阿劍，勝過劍靈。' },
    { id: 'wuzun', camp: 'z', r: 3, name: '無名天尊', from: 'wuming', cond: '無名劍客在天下大會或正魔大戰勝出之後，依舊不留名號。' },
    { id: 'hundun', camp: 'z', r: 3, name: '混沌帝君', from: 'lunhuiz', orth: true, cond: '輪迴道君請進了那位等了六千年的前世故友，喚醒前世的記憶。' },
    // v2.0.0 佛門（fo）：佛門的人只擬佛門道號，其他人擬不到佛門道號
    { id: 'liaochen', camp: 'z', r: 1, name: '了塵禪師', base: true, fo: true, cond: '化神時是正佛。' },
    { id: 'jingang', camp: 'z', r: 2, name: '金剛尊者', evo: 'dari', fo: true, cond: '化神時是正佛，而且渡化過妖王或捨身救過人。', test: st => !!(st.flags.foDu || st.flags.foShe) },
    { id: 'dari', camp: 'z', r: 3, name: '大日如來', from: 'jingang', fo: true, cond: '金剛尊者在煉虛之後普照眾生。' },
    { id: 'modao', camp: 'm', r: 1, name: '魔道子', base: true, evo: 'tianmo', cond: '化神時已入魔道。' },
    { id: 'xueshou', camp: 'm', r: 1, name: '血手人屠', cond: '元嬰之前殺孽極重。', test: st => trait(st, 'sha', 1) },
    { id: 'youming', camp: 'm', r: 1, name: '幽冥子', cond: '元嬰之前淡泊名利。', test: st => trait(st, 'dan') },
    { id: 'chilian', camp: 'm', r: 1, name: '赤練魔君', cond: '以血祭入魔，而且元嬰之前做過三件以上傷天害理的事。', test: st => !!st.dd.blood && st.dd.evil >= 3 },
    { id: 'guimian', camp: 'm', r: 1, name: '鬼面郎', cond: '化神時是散魔，不屬於魔教，也不屬於合歡宗。', test: st => ['lone', 'wanted'].includes(st.role.path) },
    { id: 'wanmo', camp: 'm', r: 2, name: '萬魔教主', evo: 'wanzun', cond: '化神時是魔教教主。', test: st => st.role.path === 'cult' },
    { id: 'jile', camp: 'm', r: 2, name: '極樂真君', cond: '化神時是合歡宗聖子或宗主。', test: st => st.role.path === 'hehuan' },
    { id: 'xiaosha', camp: 'm', r: 2, name: '蕭殺魔君', cond: '名字裡有「蕭」。', test: st => hasName(st, '蕭') },
    { id: 'wumian', camp: 'm', r: 2, name: '無面魔', evo: 'wuxiang', nameless: true, cond: '這一世沒有取名。', test: st => !named(st) },
    { id: 'lunhuim', camp: 'm', r: 2, name: '輪迴魔君', evo: 'wanxiang', leap: true, cond: '入魔之後接上前世道果，直入大乘。' },
    { id: 'tianmo', camp: 'm', r: 3, name: '天魔子', from: 'modao', cond: '魔道子在大乘期的最後，斬落正道魁首。' },
    { id: 'wanzun', camp: 'm', r: 3, name: '萬魔天尊', from: 'wanmo', cond: '萬魔教主兩度擊退正道聯軍，受萬魔朝拜。' },
    { id: 'wuxiang', camp: 'm', r: 3, name: '無相天魔', from: 'wumian', cond: '無面魔在煉虛之後，從誅魔榜上抹去自己的名字。' },
    { id: 'wanxiang', camp: 'm', r: 3, name: '萬象天魔', from: 'lunhuim', cond: '輪迴魔君在神魔殘魂相爭時坐收漁利，把神魔都吞了。' },
    { id: 'xueyi', camp: 'm', r: 1, name: '血衣僧', base: true, fo: true, cond: '化神時是魔佛。' },
    { id: 'xiuluo', camp: 'm', r: 2, name: '修羅尊者', evo: 'mieshi', fo: true, cond: '化神時是魔佛，而且以殺止殺過。', test: st => !!st.flags.foKill },
    { id: 'mieshi', camp: 'm', r: 3, name: '滅世古佛', from: 'xiuluo', fo: true, cond: '修羅尊者在煉虛之後吞盡萬千怨魂，以殺證佛。' },
    { id: 'xianyun', camp: 's', r: 1, name: '閒雲散人', base: true, cond: '化神時是散修。' },
    { id: 'duxing', camp: 's', r: 1, name: '獨行客', evo: 'mengzhu', cond: '元嬰之前殺伐果斷。', test: st => trait(st, 'sha') },
    { id: 'yehe', camp: 's', r: 1, name: '野鶴道人', evo: 'xiaoyao', cond: '元嬰之前淡泊名利。', test: st => trait(st, 'dan') },
    { id: 'shihuang', camp: 's', r: 1, name: '拾荒真人', cond: '元嬰之前，在野市、地攤淘過兩次寶。', test: st => st.dd.mkt >= 2 },
    { id: 'duanya', camp: 's', r: 1, name: '斷崖客', cond: '曾經叛出宗門。', test: st => !!st.dd.betray },
    { id: 'puti', camp: 's', r: 2, name: '菩提居士', cond: '化神時帶著菩提珠。', test: st => !!st.items.bodhi },
    { id: 'gujian', camp: 's', r: 2, name: '孤劍散仙', cond: '化神時帶著太阿劍。', test: st => !!st.items.taie },
    { id: 'linxia', camp: 's', r: 2, name: '林下散人', cond: '名字裡有「林」。', test: st => hasName(st, '林') },
    { id: 'xiaoyao', camp: 's', r: 3, name: '逍遙天君', from: 'yehe', cond: '野鶴道人在煉虛之後淡泊至極、婉拒所有招攬，乘風而去。' },
    { id: 'mengzhu', camp: 's', r: 3, name: '散仙盟主', from: 'duxing', cond: '獨行客在合體之後統合天下散修。' },
  ];
  const TBY = Object.fromEntries(TITLES.map(t => [t.id, t]));
  const campOf = st => (isDemon(st) ? 'm' : st.role && st.role.k === 'sect' ? 'z' : 's');
  // 道號合不合現在的陣營：一般看正道／魔道／散修；標了 orth 的（輪迴一脈）只分正魔，宗門、散修都算
  const campFits = (st, T) => (T.orth ? !isDemon(st) : campOf(st) === T.camp);
  const titleName = st => (st.title && TBY[st.title.id] ? TBY[st.title.id].name : '');
  function callName(st) { return titleName(st) || (named(st) ? st.name : isDemon(st) ? '無名魔頭' : '無名修士'); }
  function fullName(st) { const t = titleName(st); return t && named(st) ? t + st.name : callName(st); }
  function legendName(st) { const id = st.cur && st.cur.lg; return (id && TBY[id] && TBY[id].name) || '前輩'; }
  const baseOf = id => (TBY[id] && TBY[id].from) || id;
  const eligible = (st, camp) => TITLES.filter(t => t.camp === camp && t.r < 3 && !t.leap && !!t.fo === isFo(st) && (t.base || (t.test && t.test(st))));
  // 擬的兩個道號：一邊是條件符合中最難得的（紫色優先；沒取名時一定是無名的那個），另一邊隨機放另一個符合的；
  // 只符合保底時，另一邊是「暫不取道號」（煉虛時再問一次；那一次就是「此生不取道號」）
  function titlePair(st, rng, last) {
    const el = eligible(st, campOf(st)), base = el.find(t => t.base), rest = el.filter(t => !t.base), no = last ? 'never' : 'defer';
    if (!rest.length) return [base.id, no];
    const nl = rest.find(t => t.nameless), top = Math.max(...rest.map(t => t.r));
    const A = nl || pick(rest.filter(t => t.r === top), rng);
    return [A.id, pick(el.filter(t => t !== A), rng).id];
  }
  const shuffle2 = (p, rng) => (rng() < 0.5 ? p : [p[1], p[0]]);
  const titleChoices = (st, rng, last) => shuffle2(titlePair(st, rng, last), rng);
  // 接上前世道果：立刻擬道號。一邊必定是輪迴道君（魔修是輪迴魔君），另一邊是照常擬出的那個最難得的；已經有道號（上古傳承）就是保留它
  const leapChoices = (st, rng) => shuffle2([isDemon(st) ? 'lunhuim' : 'lunhuiz', st.title && TBY[st.title.id] ? st.title.id : titlePair(st, rng, true)[0]], rng);
  function setTitle(st, id, inh) {
    if (!TBY[id]) return;
    st.title = { id, inh: !!inh }; st.tAsk = 2;
    st.sched = st.sched.filter(x => x.sp !== 'title');
    F(st, 'title:' + id);
  }
  // 佛門的人選了輪迴一脈的道號（接上前世道果時）：離開佛門。佛門弟子、正佛成為散修；魔佛成為散魔，照樣被追殺。不算請辭，沒有回去的口信
  function leaveFo(st, say) {
    const dem = isDemon(st);
    st.role = dem ? { k: 'demon', path: 'lone', rank: 0, traitor: !!st.role.traitor, hunted: true } : { k: 'rogue', rank: 0, traitor: false, hunted: false };
    F(st, 'fo:leave');
    st.roleFx = { t: dem ? '散魔' : '散修', bad: dem };
    say('離開佛門', '佛', dem ? 'fo_blood' : 'fo_shifu', dem ? '前世的魔性壓過了佛性。你離開了佛門，從此是個散魔。' : '前世的道果與佛門的清規容不下彼此。你拜別慧覺大師，離開了佛門，從此是個散修。');
  }
  // 金色道號：帶著指定的道號、還在同一個陣營，而且這一世還沒用掉那唯一的一次機會，才進化得了
  const canEvolve = (st, gid) => { const G = TBY[gid]; return !!G && !!st.title && G.from === st.title.id && campFits(st, G) && !st.flags['evo:' + gid]; };
  // 一張事件可能讓哪些道號進化（選項或結果裡的 evolve）
  const evoIdsOf = e => EVO[e.id] || (EVO[e.id] = [...new Set(['L', 'R', 'Rx'].flatMap(s => (e[s] ? [e[s].evolve, ...(e[s].rand || []).map(o => o.evolve)] : [])).filter(Boolean))]);
  function evolve(st, gid) {
    const G = TBY[gid];
    if (!canEvolve(st, gid)) return false;
    st.title = { id: gid, inh: !!st.title.inh };
    F(st, 'title:' + gid); F(st, 'evolve');
    st.q.push({ t: 'msg', sp: '道號', g: '號', k: 'x', a: 'x_title', tx: `從此，修真界都稱你為「${G.name}」。` });
    return true;
  }
  // v2.0.6 取得金色道號的前身時，多一張不耗歲月的提示：前身和金色道號的關係、進化的條件
  const EVO_HINT = {
    taiezun: '「問劍子」之名傳開那夜，你夢見一柄古劍懸在天上，劍下有人稱你「太阿劍尊」。煉虛之後帶著太阿劍、勝過劍靈，就能走到那一步。一世只有一次機會。',
    tianyan: '天機鏡映出一個陌生的名號：「天衍道君」。天機子在煉虛之後若還帶著天機鏡，以鏡窺天、逆天成功，就能應驗這個名號。一世只有一次機會。',
    wuzun: '人們只知道你叫「無名劍客」。老劍客說，上一個這樣的人後來被稱作「無名天尊」：他在天下大會或正魔大戰勝出之後，史官來問，依舊沒留下名號。一世只有一次機會。',
    hundun: '人們稱你「輪迴道君」，你卻想起一個更古老的名號：「混沌帝君」。有個故人等了你六千年；若他找上門來，請他進來吧。一世只有一次機會。',
    dari: '慧覺大師看著你說：「金剛尊者之上，還有大日如來。」煉虛之後，若你入定時身後升起大日，就去普照眾生吧。一世只有一次機會。',
    tianmo: '魔域流傳著一個名號：「天魔子」。上一個這樣被稱呼的魔道子，在大乘期的最後，斬落了擋在渡劫之前的正道魁首。一世只有一次機會。',
    wanzun: '總壇深處有一張空著的白骨王座。老魔說，萬魔教主要兩度擊退正道聯軍，才坐得上去、受萬魔朝拜，成為「萬魔天尊」。一世只有一次機會。',
    wuxiang: '沒有名字的魔頭，人們叫你「無面魔」。傳說有人在煉虛之後從誅魔榜上抹去自己的名字，從此無名無相，成了「無相天魔」。一世只有一次機會。',
    wanxiang: '人們稱你「輪迴魔君」，識海深處的殘魂卻低聲喚你「萬象天魔」。等神魔殘魂在你識海中相爭，坐收漁利、把它們都吞了，就能應驗這個名號。一世只有一次機會。',
    mieshi: '修羅尊者的名號傳開之後，第一縷怨魂找上了你，喚你「滅世古佛」。煉虛之後，若萬千怨魂向你叩首，吞下它們，就能以殺證佛。一世只有一次機會。',
    mengzhu: '一個散修攔住你：「獨行客，天下散修缺一個能讓宗門坐下來談的人。」合體之後，若群修推你出面，就統合他們，成為「散仙盟主」。一世只有一次機會。',
    xiaoyao: '有人說，野鶴道人走到盡頭，就是「逍遙天君」：煉虛之後淡泊至極，婉拒所有宗門的招攬，最後乘風而去。一世只有一次機會。',
  };
  const EVO_SP = { sp: '金色道號', g: '金', k: 'x', a: 'x_title' };
  // 剛取得的道號是金色道號的前身、這一世還進化得了：排一張提示
  function hintEvo(st) {
    const T = st.title && TBY[st.title.id], G = T && T.evo && TBY[T.evo];
    if (G && canEvolve(st, G.id)) st.q.push(Object.assign({ t: 'msg', tx: EVO_HINT[G.id] || `再進一步，就是「${G.name}」：${G.cond}一世只有一次機會。` }, EVO_SP));
  }
  // 這張事件是金色道號的機會時，往哪一邊選才可能進化（鎖住的那邊不算）
  function evoSideOf(st, e, v) {
    const gid = evoIdsOf(e).find(g => canEvolve(st, g));
    if (!gid) return null;
    return ['L', 'R'].find(s => { const o = optFor(st, e, s); return !!o && !v[s].lock && (o.evolve === gid || (o.rand || []).some(r => r.evolve === gid)); }) || null;
  }
  // 畫面下方點名號時的說明：金色道號的前身都看得到晉升條件（v2.0.6 起不限繼承來的），這一世錯過了也會註明
  function titleInfo(st) {
    if (!st.title || !TBY[st.title.id]) return null;
    const T = TBY[st.title.id], E = T.evo && TBY[T.evo];
    return { id: T.id, name: T.name, r: T.r, rank: RANK_T[T.r], rw: RANK_W[T.r], camp: CAMP[T.camp], cond: T.cond, inh: !!st.title.inh,
      evo: E ? { name: E.name, cond: E.cond, miss: !canEvolve(st, E.id) } : null, top: st.title.inh && !E };
  }
  // 上古傳承：收集過、和現在同一個陣營的道號；有名字的人不會承到「無名」的道號
  const inheritCands = st => (st.known || []).filter(id => { const T = TBY[id], B = TBY[baseOf(id)]; return !!T && !!B && !B.leap && T.camp === campOf(st) && !(B.nameless && named(st)) && !!B.fo === isFo(st); });

  // ── 世界（v2.0.0）──
  // 殘卷：正魔金色道號各一卷（點亮那個金色道號就得到）
  const SCROLLS = [
    { id: 'tianyan', name: '窺天', tx: '天機鏡裡沒有未來，只有無數個相同的清晨：無數個你，站在同一座山門前。你算了三天三夜才敢相信，問道宗早在萬年前就覆滅了。眼前的一切，是有人在推演；你的每一個道號，都是一次推演的答案。' },
    { id: 'taiezun', name: '劍靈', tx: '劍靈記得上古那一戰：域外天魔從天外壓下來，這方世界的修士一個接一個迎上去。最後一劍斬退了天魔，也在天上斬開一道再也合不起來的口子。' },
    { id: 'wuzun', name: '無名', tx: '那一戰之後，活下來的人太少。功法、陣圖、宗門的名號，一樣一樣失傳。斬退天魔的那些人，一個名字也沒留下，就像你。' },
    { id: 'hundun', name: '故人', tx: '等了你六千年的故人，在你想起一切的那一刻散成了光。前世遇到的人，都只是曾經存在過的投影。真正一直在等你的，只有每一世都把你領進山門的玄微真人。' },
    { id: 'dari', name: '大日', tx: '大日升起時，你看清了天缺的邊緣，像一道一直沒有癒合的傷。佛說，傷要用自己去補。補天缺要的不是神通，是有人願意交出一身道果。' },
    { id: 'tianmo', name: '魁首', tx: '正道魁首倒下前說：「你每吸一口魔氣，天上的口子就大一分。」你這才知道，魔念從來不是你的，是從天缺外面漏進來的。' },
    { id: 'wanzun', name: '萬魔', tx: '萬魔朝拜那天，你看見魔氣從天上某處垂下來，像一條河。歷代教主都知道：天缺開得越大，魔道越盛。' },
    { id: 'wuxiang', name: '無相', tx: '抹去名字之後，你在合歡宗禁地看見一張沒有臉的畫像。合歡宗是這方世界唯一沒斷傳承的宗門，因為它的傳承不屬於這方世界，是域外天魔留下的。' },
    { id: 'wanxiang', name: '萬象', tx: '你吞下的殘魂裡，有上古修士的記憶，也有域外天魔的。天魔在等天缺徹底撕開；而另一雙眼睛，從你第一世起就一直看著你，那是這方世界的本源。' },
    { id: 'mieshi', name: '滅世', tx: '寂滅之中，你看見了天缺之外：那裡沒有仙界，只有一個又一個被撕開的世界，全成了域外的一部分。天缺一旦徹底撕開，這方世界也會是其中之一。' },
  ];
  // 第二世起，開場第一張改成玄微真人依天缺說的話
  const OPEN = {
    none: '「又來了一個。」玄微真人看了你很久：「上一個沒能走到最後。你呢？」',
    jun: '「入門吧。」他抬頭看天，像在看一道舊傷：「天上那道口子，不大不小。」',
    zs: '「天上那道口子，比上一次小了些。」他頓了頓：「越是這種時候，心魔越不安分。守好你的心。」',
    ms: '「天上那道口子又裂大了。」遠處隱隱傳來廝殺聲：「這一世，正魔之爭會來得早一些。」',
    sk: '「天缺……快壓不住了。」他第一次露出疲態：「域外的東西一天比一天多。這一次，你一定要走到最後。」',
  };
  const TIER_NAME = { none: '尚無道號', jun: '均勢', zs: '正盛', ms: '魔盛', sk: '失控' };
  // 開局時的世界：known 收集過的道號、W 畫面那端保存的世界（sects 已解鎖的宗門、end 大結局）、life 第幾世
  //   tier 天缺（第一世與大結局之後沒有）；sects 已解鎖的宗門；over 大結局之後；ten 十卷齊、該出現終局選擇
  function mkWorld(known, W, life) {
    W = W || {};
    const ks = (known || []).filter(id => TBY[id]);
    const zs = ks.filter(id => TBY[id].camp === 'z'), ms = ks.filter(id => TBY[id].camp === 'm');
    const zg = zs.filter(id => TBY[id].r === 3).length, mg = ms.filter(id => TBY[id].r === 3).length;
    const over = !!W.end, on = life >= 2 && !over;
    const tier = !on ? null : !(zs.length + ms.length) ? 'none' : mg > zg ? 'sk' : zs.length > ms.length ? 'zs' : ms.length > zs.length ? 'ms' : 'jun';
    return { tier, sects: SECT_IDS.filter(s => s !== 'wd' && W.sects && W.sects[s]), over, ten: on && SCROLLS.every(S => ks.includes(S.id)) };
  }
  // 新的一世剛開始（還沒有任何一張卡）：十卷齊就先選終局，有宗門解鎖就問道
  function worldStart(st) {
    if (!st.wd || st.cards || st.cur || st.wdStarted) return;
    st.wdStarted = true;
    if (st.wd.ten && !st.wd.over) st.q.push({ t: 'sp', k: 'fin' });
    if (st.wd.sects.length) st.q.push({ t: 'sp', k: 'wen' });
  }
  // 部署 v2.0.0 之前的進度：點亮過天衍道君、無名天尊、太阿劍尊，對應的宗門直接解鎖；拿過菩提珠（得到、捏碎、擋下任一成就），佛門也直接解鎖
  // v2.0.2：有「位列長老」成就的也解鎖執法殿（只有執事升得上長老，執事就是執法的身分）
  // v2.0.3：有「鏡花水月」成就（天機鏡碎過）的也解鎖天機門；有「劍歸故主」成就（轉世後認出前世的太阿劍，前世帶著它飛昇過）的也解鎖劍閣
  function retroSects(titleIds, achIds) {
    const t = new Set(titleIds || []), a = new Set(achIds || []);
    const out = SECT_IDS.filter(s => SECTS[s].by && t.has(SECTS[s].by));
    if (a.has('elder') && !out.includes('zhifa')) out.push('zhifa');
    if (a.has('shatter') && !out.includes('tianji')) out.push('tianji');
    if (a.has('taieback') && !out.includes('jian')) out.push('jian');
    if (a.has('bodhi') || a.has('bodhiuse') || a.has('bodhiguard')) out.push('fo');
    return SECT_IDS.filter(s => out.includes(s));
  }
  const moTier = st => !!(st.wd && (st.wd.tier === 'ms' || st.wd.tier === 'sk'));
  const zsTier = st => !!(st.wd && st.wd.tier === 'zs');
  const ZM_IDS = ['o_purge', 'o_war', 'o_duel', 'd_war', 'd_judge', 'd_bang'];   // 正魔對立事件
  const XINMO_IDS = ['g_demon'];                                                  // 心魔事件（另有標 wq: 'zs' 的兩張只在正盛出現）
  function joinSect(st, s) {
    const S = SECTS[s] || SECTS.wd;
    st.role = { k: 'sect', rank: 0, traitor: false, hunted: false, s };
    st.bonds.shifu = { t: '師父', n: S.shifu, w: 1 };
    F(st, 'sect:' + s);
    st.roleFx = { t: `${S.name}・${roleName(st)}`, bad: false };
  }

  // ── 特殊卡：本命飛劍、道號、交代後事不耗壽命也不算一件事；上古傳承和一般事件一樣過一段歲月 ──
  // v2.0.0：問道（wen）、終局選擇（fin）也不耗壽命
  const SPC = { sword: 1, title: 1, will: 1, inherit: 1, wen: 1, fin: 1 };
  const INH_L = { t: '拜三拜，只取遺物', x: 24, s: 25 };
  function spOk(st, s) {
    if (s.sp === 'title') return !st.title && st.tAsk < 2 && st.realm >= (s.fin ? 5 : 4);
    if (s.sp === 'sword') return !st.sword && st.realm >= 2;
    if (s.sp === 'inherit') return !st.title && !st.duo && st.realm === 3 && inheritCands(st).length > 0;
    return false;
  }
  const schedSp = (st, sp, at, fin) => { if (!st.sched.some(x => x.sp === sp)) st.sched.push(fin ? { sp, at, fin: 1 } : { sp, at }); };
  function prepSp(st, c, rng) {
    if (c.k === 'sword') { const a = pick(SWORDS, rng); c.o = [a, pick(SWORDS.filter(x => x !== a), rng)]; }
    else if (c.k === 'title') c.o = c.lp ? leapChoices(st, rng) : titleChoices(st, rng, !!c.fin || st.tAsk >= 1);
    else if (c.k === 'will' && c.n === 0) {
      if (!swordOf(st)) st.sword = pick(SWORDS, rng);
      const spec = placeSpec(st), A = spec.length ? pick(spec, rng) : 'cave';
      c.o = [A, pick(spec.concat(['cave', 'home']).filter(x => x !== A), rng)];
      if (rng() < 0.5) c.o.reverse();
    } else if (c.k === 'will') { const bs = bondList(st); c.o = [bs[0].key, bs[1].key]; c.tok = tokenOf(st); }
    else if (c.k === 'inherit') { const cs = inheritCands(st); c.tid = cs.length ? pick(cs, rng) : null; }
    else if (c.k === 'wen') {   // 問道：從問道宗與已解鎖的宗門隨機挑兩個
      const pool = ['wd'].concat(c.all ? SECT_IDS.filter(s => s !== 'wd') : (st.wd ? st.wd.sects : [])), a = pick(pool, rng);
      c.o = pool.length > 1 ? [a, pick(pool.filter(x => x !== a), rng)] : ['wd', 'wd'];
    } else if (c.k === 'fin') c.o = ['now', 'wait'];
  }
  // 事件的變體（例如正道大能有問道宗、劍閣、佛門、天機門、執法殿）：沒出現過的先出現；標了 need 的要那個宗門解鎖了才會出現
  function pickVar(st, e, rng) {
    const seen = st.vseen[e.id] || [], ok = e.vars.map((v, i) => (!v.need || sectOn(st, v.need) ? i : -1)).filter(i => i >= 0);
    const idx = ok.length ? ok : e.vars.map((_, i) => i), m = Math.min(...idx.map(i => seen[i] || 0));
    return pick(idx.filter(i => (seen[i] || 0) === m), rng);
  }
  // 變體可以換掉選項的文字、對手強弱與結果的話
  function baseOpt(st, e, side) {
    let o = e[side];
    const c = st.cur;
    if (o && e.vars && c && c.id === e.id && c.vi != null && e.vars[c.vi] && e.vars[c.vi][side]) {
      const W = e.vars[c.vi][side];
      o = Object.assign({}, o);
      if (W.t) o.t = W.t;
      if (W.foe) o.foe = W.foe;
      if (W.m2 && o.rand) o.rand = o.rand.map((r, i) => (W.m2[i] ? Object.assign({}, r, { m: W.m2[i] }) : r));
    }
    return o;
  }

  // ── 抽卡 ──
  const isFight = e => !!((e.L && e.L.fight) || (e.R && e.R.fight));
  const gainsMirror = e => (e.L && e.L.gain === 'mirror') || (e.R && e.R.gain === 'mirror');
  const isGainEv = e => !!((e.L && (e.L.gain || e.L.taie)) || (e.R && (e.R.gain || e.R.taie)));
  const isChance = e => !!(e.once || e.rare || e.item || e.bodhi || (e.L && e.L.taie));   // 機緣：只出現一次的、高階寶物、物品類
  // 合歡的邀約：這條線已經結束（收服了仙子、入了合歡宗、斷了念頭、奪舍）就不該再來
  const hhDead = (st, id) => { const e = BY[id], H = st.hh || {}; if (!e || !e.hh) return false;
    if (e.hh === 'meet') return !!(H.done || H.closed || H.joined || !H.lv || st.duo);
    if (e.hh === 'first') return !!(H.done || H.closed || H.lv || st.duo);
    return false; };
  // 事件的身分條件：who 身分、sect 宗門、rank 職位、path 魔修路線、hunted 被追殺、calm 只給沒被追殺、也不是被逐出的散修
  function whoOk(st, e) {
    const Ro = st.role, dem = isDemon(st), sid = sectId(st);
    if (e.noDemon && dem) return false;
    if (e.notPath && dem && e.notPath.includes(Ro.path)) return false;
    if (e.who === 'sect') {
      if (Ro.k !== 'sect') return false;
      if (e.sect) return e.sect.includes(sid) && (!e.rank || (Ro.rank >= e.rank[0] && Ro.rank <= e.rank[1]));   // 宗門專屬事件
      if (sid === 'fo') return !e.rank && !e.noFo;                       // 佛門沒有職位：看職位的共用事件不會遇到
      return !e.rank || (Ro.rank >= e.rank[0] && Ro.rank <= e.rank[1]);
    }
    if (e.who === 'rogue') return Ro.k === 'rogue' && (!e.hunted || Ro.hunted) && (!e.calm || (!Ro.hunted && !Ro.expelled && !st.duo));
    if (e.who === 'orth') return !dem;
    if (e.who === 'demon') return dem && (!e.path || e.path.includes(Ro.path)) && (!e.hunted || Ro.hunted) && (e.rank == null || (Ro.rank || 0) === e.rank);
    return true;
  }
  // 排好的後續事件：身分已經不合（例如等著回宗的散修先入了魔）就作廢
  const stale = (st, id) => { const e = BY[id]; return !!e && !!e.chain && !!e.who && !whoOk(st, e); };
  function draw(st, rng) {
    st.sched = st.sched.filter(s => (s.sp ? spOk(st, s) : !hhDead(st, s.id) && !stale(st, s.id)));
    const D = st.dark;
    if (D && D.ok && D.step < DARK.length && st.realm >= DARK[D.step].realm && st.cards >= D.next) return { t: 'dark', n: D.step };
    const i = st.sched.findIndex(s => s.at <= st.cards && (s.sp || has(s.id)));
    if (i >= 0) { const s = st.sched.splice(i, 1)[0]; return s.sp ? Object.assign({ t: 'sp', k: s.sp }, s.fin ? { fin: 1 } : {}) : { t: 'ev', id: s.id }; }
    const okCond = e => !e.cond ||
      (e.cond === 'xfull' && st.xiu >= 100 && st.dao < 100) ||
      (e.cond === 'dfull' && st.dao >= 100 && st.xiu < 100);
    const okReq = e => {
      const q = e.req;
      if (!q) return true;
      if (q.has && !st.items[q.has]) return false;
      if (q.not && st.items[q.not]) return false;
      if (q.cracked && !(st.items[q.cracked] && st.items[q.cracked].d < ITEMS[q.cracked].dur)) return false;
      if (q.furnace && !(st.hh.furnace && !st.hh.joined)) return false;
      if (q.noFlag && st.flags[q.noFlag]) return false;
      if (q.flag && !st.flags[q.flag]) return false;
      if (q.war && (st.dd.war || 0) < q.war) return false;
      if (q.dan && !trait(st, 'dan', q.dan === 'top' ? 1 : 0)) return false;
      if (q.title) { const T = TBY[q.title]; if (!T || !st.title || st.title.id !== q.title || !campFits(st, T)) return false; }
      return true;
    };
    const mo = moTier(st);
    const okWho = e => whoOk(st, e);
    // 正魔之勢：魔盛、失控時正魔對立事件提早一個境界
    const okMin = e => (e.minR == null || st.realm >= e.minR - (mo && ZM_IDS.includes(e.id) ? 1 : 0)) && (e.minC == null || st.cards >= e.minC);
    const okGot = e => !gainsMirror(e) || (st.got.mirror || 0) < CFG.mirrorMax;
    const okRep = e => !isGainEv(e) || ((st.rseen[st.realm] || {})[e.id] || 0) < CFG.itemRepeat;
    // 世界：need 要那個宗門解鎖了才會出現；wq 只在這種天缺出現
    const okWorld = e => (!e.need || sectOn(st, e.need)) && (!e.wq || !!(st.wd && st.wd.tier === e.wq));
    let cand = EV.filter(e => !e.chain && okCond(e) && okReq(e) && okWho(e) && okMin(e) && okGot(e) && okRep(e) && okWorld(e) && (!e.r || e.r.includes(st.realm)) && !(e.once && st.used[e.id]));
    if (st.duo) cand = cand.filter(e => !(isChance(e) && st.duo.seen[e.id]));   // 奪舍：見過的機緣不再出現
    const fresh = cand.filter(e => !st.recent.includes(e.id));
    if (fresh.length) cand = fresh;
    const n = heldN(st);
    const w = e => {
      let v = e.w || (e.r || e.who ? CFG.specW : CFG.genW);
      if (e.item) v *= CFG.itemW[Math.min(3, n)];
      if (e.id === 'b_leak' && !n) v *= CFG.leakNoItem;
      if (st.items.taie && isFight(e)) v *= CFG.taie.w;
      if (mo && ZM_IDS.includes(e.id)) v *= CFG.world.zm;              // 魔盛、失控：正魔對立更常出現
      if (zsTier(st) && XINMO_IDS.includes(e.id)) v *= CFG.world.xinmo;  // 正盛：心魔更常作祟
      return v;
    };
    const pos = cand.filter(e => w(e) > 0);
    if (pos.length) cand = pos;
    let x = rng() * cand.reduce((a, e) => a + w(e), 0);
    for (const e of cand) { x -= w(e); if (x <= 0) return { t: 'ev', id: e.id }; }
    return { t: 'ev', id: cand[cand.length - 1].id };
  }

  function pickIdx(rand, r) {
    for (let i = 0; i < rand.length; i++) { r -= rand[i].p; if (r < 0) return i; }
    return rand.length - 1;
  }

  const pickW = (list, rng) => { let x = rng(); for (const [v, w] of list) { if ((x -= w) <= 0) return v; } return list[list.length - 1][0]; };
  function advance(st, rng) {
    norm(st);
    worldStart(st);   // 新的一世：十卷齊先選終局、有宗門解鎖就問道（排在開場的話之後）
    if (st.cur && st.cur.t === 'ev' && !has(st.cur.id)) st.cur = null;   // 舊存檔的事件已被移除
    if (st.cur && st.cur.t === 'blood') st.cur = { t: 'bt' };            // 舊存檔：血祭卡改成突破卡
    if (st.cur && st.cur.t === 'sp' && !SPC[st.cur.k]) st.cur = null;                 // 不認得的特殊卡
    // 舊存檔（v1.0.2 以前）：接上前世道果之後沒有立刻擬道號，這一世就補上（天劫、奪舍進行中的不插）
    if (!st.end && !st.title && st.tAsk < 2 && (st.hist || []).some(h => h.leap) && !(st.cur && ['trib', 'duo', 'end'].includes(st.cur.t))
      && ![st.cur, ...st.q].some(x => x && x.t === 'sp' && x.k === 'title' && x.lp)) st.q.unshift({ t: 'sp', k: 'title', lp: 1 });
    if (!st.cur) st.cur = st.q.length ? st.q.shift() : (st.end ? { t: 'end', kind: st.end.kind } : draw(st, rng));
    if (st.cur.t === 'sp' && !st.cur.o && st.cur.tid == null) {
      prepSp(st, st.cur, rng);
      if (st.cur.k === 'inherit' && !st.cur.tid) { st.cur = null; return advance(st, rng); }   // 沒有可以傳承的道號了
    }
    const c = st.cur;
    if (c.t === 'ev' && BY[c.id]) {
      const e = BY[c.id];
      if (e.vars && c.vi == null) c.vi = pickVar(st, e, rng);
      if (e.lg && c.lg === undefined) { const ls = (st.known || []).filter(id => TBY[id] && e.lg.includes(TBY[id].camp)); c.lg = ls.length ? pick(ls, rng) : null; }
    }
    if (c.t === 'ev' && c.hi == null) c.hi = BY[c.id] && BY[c.id].rare && rng() < CFG.rareP ? 2 : 0;
    if (c.t === 'ev' && !c.foe && BY[c.id]) {
      c.foe = {};
      const ST = Object.keys(CFG.fight.stage), dem = isDemon(st);
      for (const s of ['L', 'R']) { const o = baseOpt(st, BY[c.id], s); if (o && o.fight && o.rand) { const up = dem && rng() < CFG.fight.demonUp ? 1 : 0; c.foe[s] = ST[Math.min(ST.length - 1, ST.indexOf(pickW(CFG.fight.tier[o.foe || 'mid'], rng)) + up)]; } }
    }
    if (!c.roll && (c.t === 'ev' || c.t === 'bt' || c.t === 'trib')) {
      c.roll = {};   // 結果先決定並存檔，避免重新整理就換結果
      for (const s of ['L', 'R']) { const ch = choiceOf(st, s); if (ch && ch.rand) c.roll[s] = pickIdx(ch.rand, rng()); }
    }
    if (c.t === 'ev' && !c.ir) {
      c.ir = {};
      for (const s of ['L', 'R']) { const ch = choiceOf(st, s); if (ch && (ch.gainP || ch.taie)) c.ir[s] = rng() < CFG.itemP; }
    }
  }

  // ── 選項：依狀態決定實際內容 ──
  const HH_MSG = {
    1: '一夜纏綿，靈力在兩人之間流轉不息，你的修為突飛猛進。',
    2: '修為仍在增長，只是醒來時，你發現自己越來越想念那種滋味。',
    3: '這一次你沒能守住精元，修為倒退，心神也被掏空了大半。',
  };
  // 打鬥勝算：你在這個境界的修為和對手的實力相比；太阿劍在手再加兩成五
  function fightP(st, stage) {
    const F = CFG.fight, base = Math.max(F.min, Math.min(1, (st.xiu - F.stage[stage] + 50) / 100));
    return Math.round(Math.min(1, base + (st.items && st.items.taie ? CFG.taie.bonus : 0)) * 100) / 100;
  }
  const withOdds = (o, p) => Object.assign({}, o, { rand: [Object.assign({}, o.rand[0], { p }), Object.assign({}, o.rand[1], { p: 1 - p })] });
  function optFor(st, e, side) {
    let o = baseOpt(st, e, side);
    if (!o) return o;
    if (e.bodhi && side === 'R') o = bodhiDue(st) ? Object.assign({}, e.Rx || o, { gain: 'bodhi', gainP: true, hit: e.bh }) : (e.Rx || o);
    if (o.ifItem && heldN(st) > 0) o = Object.assign({}, o, o.ifItem);
    if (e.hh === 'first' && side === 'R') o = Object.assign({}, o, CFG.hh.lv[1], { m: HH_MSG[1] });
    if (e.hh === 'meet' && side === 'R') { const nl = Math.min(3, (st.hh.lv || 0) + 1); o = Object.assign({}, o, CFG.hh.lv[nl], { m: HH_MSG[nl] }); }
    if (o.odds === 'big') o = withOdds(o, Math.min(1, Math.max(CFG.hh.minP, st.dao / 100) + CFG.hh.bonus));
    if (o.odds === 'coup') { const [a, b, c] = CFG.hh.coup; o = withOdds(o, Math.min(c, a + b * (st.hh.lv || 0))); }
    if (o.exam) o = Object.assign(withOdds(o, examP(st, o.rand[0].promote)), { noLuck: true });
    if (o.fight && o.rand && o.rand.length === 2) {
      const stage = (st.cur && st.cur.id === e.id && st.cur.foe && st.cur.foe[side]) || '中期', p = fightP(st, stage);
      let [g, b] = o.rand;
      if (st.items.taie) { const amp = v => (v > 0 ? v * CFG.taie.amp : v || 0); g = Object.assign({}, g, { x: amp(g.x), d: amp(g.d), s: amp(g.s) }); }
      o = Object.assign({}, o, { odds: 'fight', foe: stage, rand: [Object.assign({}, g, { p }), Object.assign({}, b, { p: 1 - p })] });
    }
    return o;
  }
  function choiceOf(st, side) {
    const c = st.cur;
    if (c.t === 'ev') return optFor(st, BY[c.id], side);
    if (c.t === 'bt') return btOf(st)[side];
    if (c.t === 'trib') return tribOf(st, c.n)[side];
    if (c.t === 'duo') return DUO_CARD[side];
    if (c.t === 'sp') return c.k === 'inherit' && side === 'L' ? INH_L : { t: '' };
    if (c.t === 'dark') {
      const D = st.dark;
      if (c.n >= DARK.length) return DARK_END[side];
      const def = DARK[c.n], v = side === D.sides[c.n] ? D.keys[def.key] : D.decoy[def.key];
      return Object.assign({ t: def.label(v) }, def.fx);
    }
    return null;
  }
  const evOf = st => (st.cur && st.cur.t === 'ev' ? BY[st.cur.id] : null);

  // 道心下降的級距：菩提珠讓下降減輕一級
  const LADDER = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 35, 40, 50];
  function stepDown(m) {
    let i = LADDER.length - 1;
    while (i >= 0 && LADDER[i] > m) i--;
    if (i < 0) return 0;
    return LADDER[i] === m ? (i > 0 ? LADDER[i - 1] : 0) : LADDER[i];
  }
  // 選項（或機率結果）對這名玩家的實際效果
  function effOf(st, o, ev) {
    const src = ev && o.e && st.realm < 3 ? Object.assign({}, o, o.e) : o;   // 元嬰之前：較輕的版本
    let x = src.x || 0, d = src.d || 0, s = src.s || 0, l = src.l || 0, cost = src.cost || 0;
    if (ev) {
      if (o.use && hiOf(st)) { if (x > 0) x *= CFG.rareAmp; if (d > 0) d *= CFG.rareAmp; if (l > 0) l *= CFG.rareAmp; if (s > 0) s *= CFG.rareAmp; }
      if (o.fight && !o.rand && st.items && st.items.taie) { if (x > 0) x *= CFG.taie.amp; if (d > 0) d *= CFG.taie.amp; if (s > 0) s *= CFG.taie.amp; }
    }
    if (d < 0 && st.items && st.items.bodhi) d = -stepDown(-d);
    if (ev) { const k = st.realm === 0 ? CFG.effQi : CFG.eff; x *= k; d *= k; l *= k; }
    if (ev && x > 0 && st.hh && st.hh.furnace) x *= CFG.hh.furnace;
    if (ev && isDemon(st)) {
      const k = v => v * (v > 0 ? CFG.demonAmp : CFG.demonLoss);
      x = k(x); d = k(d); s = k(s); l = k(l); cost = Math.round(cost * CFG.demonAmp);
    }
    return { x, d, s, l, cost };
  }
  // 一個選項各種可能的總效果（確定效果＋各機率分支，靈石已扣掉花費）
  function outcomes(st, ch, ev) {
    const b = effOf(st, ch, ev), base = { x: b.x, d: b.d, s: b.s - b.cost, l: b.l };
    if (!ch.rand) return [base];
    return ch.rand.map(p => { const q = effOf(st, p, ev); return { x: base.x + q.x, d: base.d + q.d, s: base.s + q.s, l: base.l + q.l }; });
  }
  function dots(st, ch, ev) {
    const m = { x: 0, l: 0, s: 0, d: 0 };
    if (!ch) return m;
    for (const o of outcomes(st, ch, ev)) for (const k of KEYS) if (o[k]) m[k] = Math.max(m[k], Math.abs(o[k]) >= BIG[k] ? 2 : 1);
    return m;
  }

  const opt = t => ({ t, cost: false, lock: false, dots: { x: 0, l: 0, s: 0, d: 0 }, dirs: null, notes: [] });
  const pct = p => `${Math.round(p * 100)}%`;
  function cv(st, ch, ev) {
    const c = effOf(st, ch, ev).cost;
    const v = { t: fmt(ch.t, st), cost: !!c, lock: !!c && st.stone < c, dots: dots(st, ch, ev), dirs: null, notes: [] };
    // 不需要天機鏡也看得到的提示
    if (ch.exam) v.notes.push(`考核：成敗取決於你在宗門的威望`);
    if (ch.odds === 'fight') v.notes.push(`對手：${REALMS[st.realm]}${ch.foe}｜勝算約 ${pct(ch.rand[0].p)}` + (st.items.taie ? '（含太阿劍 +25%）' : ''));
    else if (ch.odds && ch.rand) v.notes.push(`成功機率約 ${pct(ch.rand[0].p)}`);
    if (ch.join) v.notes.push(...(isDemon(st) ? ['成為合歡宗聖子'] : sectish(st) ? ['叛出宗門，墮入魔道', '成為合歡宗聖子'] : ['墮入魔道', '成為合歡宗聖子']));
    if (ch.end === 'ding') v.notes.push('從此淪為鼎爐，這一世就此結束');
    if (!seers(st).length) return v;
    // 持有天機鏡：確定的效果顯示升降；各分支方向不一致的標成吉凶未定（q）
    const outs = outcomes(st, ch, ev);
    v.dots = {}; v.dirs = {};
    for (const k of KEYS) {
      const mag = Math.max(...outs.map(o => Math.abs(o[k])));
      const signs = new Set(outs.map(o => Math.sign(o[k])));
      v.dots[k] = mag ? (mag >= BIG[k] ? 2 : 1) : 0;
      v.dirs[k] = signs.size > 1 ? 'q' : Math.sign(outs[0][k]);
    }
    if (ch.rand && !ch.noLuck && !ch.odds) v.notes.push(ch.fate ? '天機鏡照不透：逆天之舉，吉凶各半' : '天機鏡照不透：吉凶各半');
    for (const id of Object.keys(st.items)) {
      const I = ITEMS[id], left = st.items[id].d;
      if (!I || !I.dur || I.life) continue;
      if (ch.lose === id) { v.notes.push(`會失去${I.name}`); continue; }
      const sure = (ch.dmg && ch.dmg[id]) || 0;
      if (sure) v.notes.push(sure >= left ? `${I.name}會碎` : `${I.name}會裂一道`);
      const bad = ch.rand && !ch.noLuck ? ch.rand[ch.rand.length - 1] : null;
      if (!bad) continue;
      if (bad.lose === id) { v.notes.push(`賭輸會失去${I.name}`); continue; }
      const hit = ch.fate && I.fateBreak ? left : ((bad.dmg && bad.dmg[id]) || 0) + (I.onBad || 0);
      if (hit) v.notes.push(sure + hit >= left ? `賭輸${I.name}會碎` : `賭輸${I.name}會裂${hit > 1 ? '兩' : '一'}道`);
    }
    return v;
  }

  const ZERO = () => ({ x: 0, l: 0, s: 0, d: 0 });
  function view(st) {
    const c = st.cur;
    switch (c.t) {
      case 'intro': {
        // 第二世起（大結局之前），第一張改成玄微真人依天缺說的話
        const sp = st.wd && st.wd.sects && st.wd.sects.length ? SHIFU : `師父・${SHIFU}`;   // 有別的宗門可選時，他不一定是你的師父
        if (c.n === 0 && st.wd && st.wd.tier) return { sp, g: '玄', k: 'p', a: 'intro', tx: OPEN[st.wd.tier], L: opt('弟子明白'), R: opt('弟子明白') };
        return { sp, g: '師', k: 'p', a: 'intro', tx: INTRO[c.n], L: opt('弟子明白'), R: opt('弟子明白') };
      }
      case 'msg': return { sp: fmt(c.sp, st), g: c.g, k: c.k, a: c.a, tx: c.tx, L: opt('繼續'), R: opt('繼續') };
      case 'ev': {
        const e = BY[c.id], dem = isDemon(st), hh = dem && st.role.path === 'hehuan', sid = sectId(st);
        let tx = (hh && e.txH) || (dem && e.txD) || e.tx;
        if (e.txS && e.txS[sid] && !dem) tx = e.txS[sid];                  // 依你所在的宗門換掉的文字（v2.0.0）
        if (e.txF && st.flags[e.txF.flag]) tx = e.txF.tx;
        if (e.txT && st.title && st.title.id === e.txT.title) tx = e.txT.tx;   // 帶著某個道號時看到的文字          // 發生過某件事之後的文字（例：前任教主死了，換新教主）
        if (c.lg && e.txL) tx = e.txL;                              // 提到前人道號的文字
        const V = e.vars && c.vi != null ? e.vars[c.vi] : null;     // 變體
        if (V && V.tx) tx = V.tx;
        const v = { sp: fmt((V && V.sp) || e.sp, st), g: (V && V.g) || e.g, k: e.k, a: (V && V.a) || (e.aS && e.aS[sid]) || e.id, tx: fmt(tx, st), L: cv(st, optFor(st, e, 'L'), e), R: cv(st, optFor(st, e, 'R'), e) };
        if (c.hi) v.rare = true;
        const es = evoSideOf(st, e, v);
        if (es) v.evoSide = es;                                      // 往這邊拖，卡片會發出金光（v2.0.6）
        return v;
      }
      case 'bt': {
        const B = btOf(st);
        if (st.duo) return { sp: '破境', g: '關', k: 'x', a: 'bt', tx: '奪舍之身道基早已穩固，這一關不會再失敗。', L: cv(st, B.L, null), R: cv(st, B.R, null) };
        const blood = !!B.L.blood, sect = sectish(st), fo = !!B.L.fo;
        const v = { sp: blood ? (fo ? '血舍利' : '心魔') : '瓶頸鬆動', g: blood ? '血' : '關', k: blood ? 'b' : 'x', a: blood ? (fo ? 'fo_blood' : 'bt_blood') : 'bt',
          tx: blood ? BLOOD_TX[fo ? 'fo' : sect ? 'sect' : 'rogue'] : BT_TX[st.realm], L: cv(st, B.L, null), R: cv(st, B.R, null) };
        if (blood) {
          v.bloodSide = 'L';
          v.L.dots = ZERO(); v.L.dirs = null;
          v.L.notes = fo ? ['必定破境', '從此成為魔佛，仍是佛門的人', '正道人人得而誅之'] : ['必定破境', sect ? '從此墮入魔道，被逐出宗門' : '從此墮入魔道', '正道人人得而誅之'];
        }
        v.R.dots = ZERO(); v.R.dirs = null;   // 成敗看不出來
        v.R.notes = [];
        if (st.items.bodhi) v.R.notes.push('衝關失敗時，菩提珠會替你擋下');
        for (const id of Object.keys(st.items)) {
          const I = ITEMS[id];
          if (!I || !I.onBad) continue;
          const fail = st.items[id].d <= I.onBad ? `衝關失敗${I.name}會碎` : `衝關失敗${I.name}會裂一道`;
          v.R.notes.push(`${I.name}照不透生死關`, fail);
          if (blood) v.L.notes.push('鏡中隱約有一團黑氣');
        }
        return v;
      }
      case 'sp': return spView(st, c);
      case 'trib': { const T = tribOf(st, c.n); return { sp: '天劫', g: '雷', k: 'x', a: tribArt(st, c.n), tx: T.tx, L: cv(st, T.L, null), R: cv(st, T.R, null), wave: `第${WAVE[c.n]}重／共${WAVE[tribN(st) - 1]}重` }; }
      case 'duo': {
        const est = Math.round(Math.max(0, st.pool) * CFG.duo.keep + (isDemon(st) ? CFG.duo.demonBase : CFG.duo.base));
        const v = { sp: '殘魂', g: '奪', k: 'x', a: 'duo', tx: '天雷散去，你的肉身已化為焦土，只剩一縷殘魂飄在空中。不遠處的山洞裡，一名元嬰修士正在閉關……', L: opt(DUO_CARD.L.t), R: opt(DUO_CARD.R.t) };
        v.L.notes = ['這一世就此結束'];
        v.R.notes = ['回到元嬰期，物品與身分全都留不住', `壽元約 ${est} 年，突破不再增加`, '見過的機緣不會再遇到，天劫多一重'];
        return v;
      }
      case 'dark': {
        const D = st.dark, L = cv(st, choiceOf(st, 'L'), null), R = cv(st, choiceOf(st, 'R'), null);
        if (c.n >= DARK.length) return { sp: '前世', g: '憶', k: 'x', a: 'darkEnd', tx: DARK_END.tx, L, R };
        const def = DARK[c.n];
        return { sp: def.sp(D), g: def.g, k: def.k, a: def.a, tx: def.tx(D), L, R, darkSide: D.sides[c.n] };
      }
      case 'end': {
        const e = st.end, dem = e.dem != null ? e.dem : isDemon(st), R = REALMS[e.realm], who = fullName(st);
        let tx, head, art;
        if (e.fin) {   // 大結局
          tx = e.kind === 'fin' ? `十卷殘卷化作道果，${who}在山門前補上了天缺。這方世界的推演，到此為止。`
            : e.fin === 'butian' ? `修行 ${e.years} 年、歷經 ${e.cards} 件事，${who}渡過天劫，卻沒有走進天門，而是以一身道果補上了天缺。`
              : `修行 ${e.years} 年、歷經 ${e.cards} 件事，${who}以魔證道，撕開了天缺。`;
          head = e.fin === 'butian' ? ['補天', '補'] : ['撕天', '裂']; art = 'end_' + e.fin;
        } else if (e.kind === 'up') {
          tx = e.duo
            ? `借來的肉身終究扛過了${WAVE[(e.waves || 4) - 1]}重天劫。修行 ${e.years} 年、歷經 ${e.cards} 件事，${who}以奪舍之身${dem ? '化為天魔' : '飛昇成仙'}。`
            : dem ? `${who}以魔證道，硬生生扛過${WAVE[(e.waves || 5) - 1]}重天劫。修行 ${e.years} 年、歷經 ${e.cards} 件事，化為天魔，飛昇而去。`
              : `九重天劫散去，仙光自天而降。修行 ${e.years} 年、歷經 ${e.cards} 件事，${who}終於飛昇成仙。`;
          head = dem ? ['天魔飛昇', '魔'] : ['飛昇', '仙']; art = dem ? 'end_demonup' : 'end_up';
        } else if (e.kind === 'qi') { tx = `道心崩毀，走火入魔。${who}修行 ${e.years} 年，終究沒能踏上仙途。`; head = ['走火入魔', '魔']; art = 'end_qi'; }
        else if (e.kind === 'ding') { tx = `${who}成了合歡宗仙子的鼎爐。一身修為被一點一點採去，最後連自己是誰都忘了。修行 ${e.years} 年，止步${rName(e.realm, dem, e.fo)}。`; head = ['鼎爐', '爐']; art = 'end_ding'; }
        else if (e.kind === 'jie') {
          tx = e.duo ? `奪來的肉身沒能扛過天劫，連同${who}的殘魂一起化作飛灰。修行 ${e.years} 年，歷經 ${e.cards} 件事。`
            : `天劫之下肉身盡毀。${who}沒有奪舍，就此兵解，轉入輪迴。修行 ${e.years} 年，歷經 ${e.cards} 件事。`;
          head = ['兵解', '解']; art = 'end_jie';
        } else { tx = `壽元耗盡。${who}在${e.fo && FO_REALM[e.realm] ? '「' + FO_REALM[e.realm] + '」之境' : dem ? DEMON_TITLE[e.realm] + '之境' : R + '期'}坐化，修行 ${e.years} 年，歷經 ${e.cards} 件事。`; head = ['坐化', '終']; art = 'end_age'; }
        return { sp: head[0], g: head[1], k: 'x', a: art, tx, end: e.kind, L: opt('轉世重修'), R: opt('轉世重修') };
      }
    }
  }

  // 特殊卡的畫面
  function spView(st, c) {
    const dem = isDemon(st);
    if (c.k === 'wen') {
      const lab = s => Object.assign(opt(`拜入${SECTS[s].name}`), { notes: [SECTS[s].pick, `師父：${SECTS[s].shifu}`] });
      return { sp: '問道', g: '問', k: 'x', a: 'x_wen', tx: '玄微真人把你帶到山腳的岔路口，兩條山道各通往一座山門：「這一世，你想問什麼道？」', L: lab(c.o[0]), R: lab(c.o[1]) };
    }
    if (c.k === 'fin') return { sp: SHIFU, g: '天', k: 'x', a: 'x_fin',
      tx: '十卷殘卷在你識海裡拼成一整片天。玄微真人第一次說出自己的來歷：他是這方世界的本源，推演了無數次，就為了這一刻。',
      L: Object.assign(opt('現在就補上天缺'), { notes: ['立刻進入大結局「補天」'] }),
      R: Object.assign(opt('這一世飛昇時再決定'), { notes: ['沒入魔就飛昇是補天，以魔飛昇是撕天', '沒飛昇，下一世開頭再選一次'] }) };
    if (c.k === 'sword') return { sp: dem ? '本命魔劍' : '本命飛劍', g: '劍', k: 'o', a: 'x_sword',
      tx: `結丹之後，你終於能以心血溫養一柄本命${dem ? '魔' : '飛'}劍。劍成之日，它等著你替它取名。`,
      L: opt(`取名「${c.o[0]}」`), R: opt(`取名「${c.o[1]}」`) };
    if (c.k === 'title') {
      const lab = id => {
        if (id === 'defer') return Object.assign(opt('暫不取道號'), { notes: ['煉虛時會再問一次'] });
        if (id === 'never') return Object.assign(opt('此生不取道號'), { notes: ['這一世不會再問'] });
        const T = TBY[id];
        if (st.title && st.title.id === id) return Object.assign(opt(`保留「${T.name}」`), { notes: [`${RANK_T[T.r]}・${RANK_W[T.r]}`, '目前的道號'] });
        if (T.leap && isFo(st)) return Object.assign(opt(`就叫「${T.name}」，離開佛門`), { notes: [`${RANK_T[T.r]}・${RANK_W[T.r]}`, dem ? '從此成為散魔' : '從此成為散修'] });
        return Object.assign(opt(`就叫「${T.name}」`), { notes: [`${RANK_T[T.r]}・${RANK_W[T.r]}`, (st.known || []).includes(id) ? '前世收集過' : '新的道號'] });
      };
      const head = c.lp ? '前世的道果一一歸位，修真界也想起了你前世的名號，為你擬了道號：' : c.fin ? '修真界又為你擬了道號，這一次總該選一個了：' : st.realm === 4 ? '踏入化神之後，你的名字開始在修真界流傳，眾人也為你擬了道號：'
        : `踏入${REALMS[st.realm]}期之後，修真界終於有人為你擬了道號：`;
      return { sp: '道號', g: '號', k: 'x', a: 'x_title', tx: head + c.o.filter(id => TBY[id]).map(id => `「${TBY[id].name}」`).join('、') + '。', L: lab(c.o[0]), R: lab(c.o[1]) };
    }
    if (c.k === 'will') {
      if (c.n === 0) {
        const vb = VERB[legCtx(st)];
        return { sp: '交代後事', g: '劍', k: 'x', a: 'x_will', tx: `天劫將至。在那之前，你得替本命${dem ? '魔' : '飛'}劍「${swordOf(st)}」找個歸宿。`,
          L: opt(`${vb}在${PLACE[c.o[0]]}`), R: opt(`${vb}在${PLACE[c.o[1]]}`) };
      }
      const bl = bondList(st), who = k => bl.find(b => b.key === k) || { t: '', n: '' }, A = who(c.o[0]), B = who(c.o[1]);
      return { sp: '交代後事', g: '信', k: 'x', a: 'x_will2', tx: `還有${KEEP[c.tok]}。這件東西，你想留給誰？`, L: opt(`留給${A.t}${A.n}`), R: opt(`留給${B.t}${B.n}`) };
    }
    const T = TBY[c.tid], B = TBY[baseOf(c.tid)];
    const R = Object.assign(opt('承其道統'), { notes: [`得到道號「${B.name}」`, `直接踏入${REALMS[Math.min(8, st.realm + 1)]}期`] });
    return { sp: '上古傳承', g: '承', k: 's', a: 'x_inherit',
      tx: `洞府深處，一位前輩的遺蛻盤坐不動。石壁上刻著他生前的道號：「${T.name}」。` + (T.r === 3 ? `旁邊一行小字，記著他早年的道號「${B.name}」。` : ''),
      L: cv(st, INH_L, {}), R };
  }

  function apply(st, o, ev) {
    const e = effOf(st, o, ev);
    if (e.x) st.xiu = clamp(st.xiu + e.x, 0, 100);
    if (e.d) st.dao = Math.min(100, st.dao + e.d);
    if (e.s) st.stone = clamp(st.stone + e.s, 0, 100);
    if (e.l) st.pool = Math.min(lifeCap(st), st.pool + (e.l / 100) * cap(st.realm));
    if (o.mo) { st.mo = (st.mo || 0) + o.mo; F(st, 'mo'); }
  }

  // 寶物事件的結果：卡片出現時已經擲好（舊存檔沒有就現擲）
  const itemRoll = (st, side, rng) => (st.cur && st.cur.ir && st.cur.ir[side] != null ? st.cur.ir[side] : rng() < CFG.itemP);
  function pay(st, ch, rng, who, side, ev) {
    const i = ch.rand ? (st.cur && st.cur.roll && st.cur.roll[side] != null ? st.cur.roll[side] : pickIdx(ch.rand, rng())) : -1;
    const p = i >= 0 ? ch.rand[i] : null, good = !!p && i === 0, bad = !!p && i === ch.rand.length - 1;
    const seeing = seers(st).length > 0;
    if (ch.rand && !ch.noLuck) {
      const gb = bad ? 'bad' : 'good';
      F(st, 'bet:' + gb);
      if (ch.fate) { F(st, 'fate:' + gb); if (seeing) F(st, 'fate:' + gb + ':seer'); }
      if (ch.tag) F(st, ch.tag + ':' + gb);
    } else if (ch.tag) F(st, ch.tag);
    if (ch.exam) F(st, good ? 'exam:pass' : 'exam:fail');
    const c = effOf(st, ch, ev).cost;
    if (c) st.stone -= c;
    apply(st, Object.assign({}, ch, { cost: 0 }), ev);
    if (p) apply(st, p, ev);
    prestigeAdd(st, (ch.pr || 0) + ((p && p.pr) || 0));
    const m = (p && p.m) || ch.m, art = who.a || (who.aS && who.aS[sectId(st)]) || who.id;
    if (m) st.q.push({ t: 'msg', sp: who.sp, g: who.g, k: who.k, a: art, tx: fmt(m, st) });
    let chI = ch;
    if (ch.gain && ch.gainP) {
      const can = canGain(st, ch.gain), won = can && itemRoll(st, side, rng);
      const say = t => st.q.push({ t: 'msg', sp: who.sp, g: who.g, k: who.k, a: who.a || who.id, tx: fmt(t, st) });
      if (won) { if (ch.hit) say(ch.hit); }
      else { chI = Object.assign({}, ch, { gain: null }); if (can && ch.miss) say(ch.miss); }
    }
    useItems(st, chI, rng);
    if (p) useItems(st, p, rng);
    useRole(st, ch, rng);
    if (p) useRole(st, p, rng);
    if (ch.disciple) { st.disciple = { k: ch.disciple, n: pick(DISC_NAMES, rng) }; F(st, 'disciple'); st.notes.push(`${ch.disciple === 'heir' ? '收了傳人' : '收了徒兒'}${st.disciple.n}`); }
    if (ch.tie) st.ties[ch.tie] = 1;
    if (ch.taie && canGain(st, 'taie')) {           // 垂死老修：信（一半機率真的拿到）
      if (itemRoll(st, side, rng)) {
        st.q.push({ t: 'msg', sp: who.sp, g: who.g, k: who.k, a: who.a || who.id, tx: TAIE_GIFT });
        gain(st, 'taie'); F(st, 'taie:after');
      } else if (ch.miss) st.q.push({ t: 'msg', sp: who.sp, g: who.g, k: who.k, a: who.a || who.id, tx: fmt(ch.miss, st) });
    }
    // 太阿劍：築基之後第一次打鬥賭局，贏了就得到
    if (ch.fight && ch.rand && st.realm >= 1 && !st.taieTry && canGain(st, 'taie')) {
      st.taieTry = true;
      if (good) {
        st.q.push({ t: 'msg', sp: '太阿劍', g: '劍', k: 'o', a: 'taie', tx: '打鬥中，對手身後一柄古劍忽然錚錚作響，自己飛進了你的掌心。' });
        gain(st, 'taie'); F(st, 'taie:fight');
      }
    }
    if (bad && !ch.noLuck) badLuck(st, !!ch.fate);
    if (ch.n) st.sched.push({ id: ch.n.id, at: st.cards + 1 + ch.n.a[0] + Math.floor(rng() * (ch.n.a[1] - ch.n.a[0] + 1)) });
    if (ev && ev.hh) hhPick(st, ev, side, rng);
    if (ev && ev.bodhi) { st.karma = (st.karma || 0) + 1; if (st.realm <= 3) st.dd.karma++; }
    // 事蹟（元嬰之前的才算進道號）：打鬥賭局勝場、野市淘寶、傷天害理的事；擊退正道聯軍不限境界
    if (ch.fight && ch.rand && good && st.realm <= 3) st.dd.win++;
    if (ch.tag === 'evil' && st.realm <= 3) st.dd.evil++;
    if (ch.mkt && st.realm <= 3) st.dd.mkt++;
    if (ch.tag === 'war' && good) st.dd.war++;
    // 殺罰、淡泊：煉氣到元嬰之間才會變
    if (ev && st.realm <= 3 && SD[ev.id] && SD[ev.id][side]) { const T = SD[ev.id][side]; st.sha += T[0] || 0; st.dan += T[1] || 0; }
    if (ev && PLACE_OF[ev.id] && !st.places.includes(PLACE_OF[ev.id])) st.places.push(PLACE_OF[ev.id]);
    const fx = Object.assign({}, ch, p || {});
    if (fx.flag) st.flags[fx.flag] = 1;
    if (fx.bond) addBond(st, fx.bond);
    if (ev && ev.bond2) bondUp(st, ev.bond2);
    if (fx.unbond) delete st.bonds[fx.unbond];
    if (fx.undisc) st.disciple = null;
    if (fx.keep && !st.keeps.includes(fx.keep)) st.keeps.push(fx.keep);
    if (fx.unkeep) st.keeps = st.keeps.filter(k => k !== fx.unkeep);
    if (fx.evolve) evolve(st, fx.evolve);
    // 帶著前身道號碰上會進化的事件：不論選哪邊、成敗，這一世的機會就用掉了；沒進化就排一張不耗歲月的提示（v2.0.6）
    if (ev) for (const gid of evoIdsOf(ev)) if (canEvolve(st, gid)) {
      st.flags['evo:' + gid] = 1;
      const G = TBY[gid], P = TBY[G.from], tried = ch.evolve === gid || (ch.rand || []).some(o => o.evolve === gid);
      st.q.push(Object.assign({ t: 'msg', tx: `${tried ? '功虧一簣。' : '你沒有踏出那一步。'}這一世，「${G.name}」與你無緣了；往後哪一世再帶著「${P.name}」的道號，還有機會。` }, EVO_SP));
    }
    if (fx.furnace) { st.hh.furnace = true; st.hh.done = true; F(st, 'hh:furnace'); }
    if (fx.dropFurnace) { st.hh.furnace = false; F(st, 'hh:drop'); }
    if (fx.join) joinHehuan(st);
    if (fx.coup) { st.role.rank = 1; F(st, 'hh:lord'); st.roleFx = { t: '合歡宗主', bad: true }; }
    if (fx.next) st.q.push({ t: 'ev', id: fx.next });               // 先交代這次的結果，再接下一張
    if (fx.end) st.endNow = fx.end;
  }

  // ── 合歡 ──
  function hhPick(st, e, side, rng) {
    const H = st.hh;
    if (e.hh === 'first') {
      if (side === 'L') { H.closed = true; F(st, 'hh:no'); } else { H.lv = 1; H.dec = 0; F(st, 'hh:yes'); }
      return;
    }
    if (e.hh === 'meet') {
      if (side === 'L') {
        H.dec = (H.dec || 0) + 1;
        if (H.dec >= 2) {
          H.lv = Math.max(0, H.lv - 1); H.dec = 0;
          if (!H.lv) H.closed = true;
          st.notes.push(H.lv ? '合歡的念頭淡了一些' : '你終於斬斷了合歡的念頭');
          F(st, 'hh:down');
        }
      } else {
        H.dec = 0; H.lv = Math.min(3, (H.lv || 0) + 1); F(st, 'hh:yes');
        if (H.lv >= 3) st.q.push({ t: 'ev', id: 'hh_big' });      // 這次相會的結果說完，下一張就是大合歡
      }
      return;
    }
    if (e.hh === 'sage' && side === 'R' && H.lv < 5 && rng() < CFG.hh.sageUp) { H.lv += 1; st.notes.push('合歡功又精進了一層'); F(st, 'hh:up'); }
  }
  function scheduleHH(st, rng) {
    const H = st.hh;
    if (st.realm < 2 || !H.lv || H.closed || H.done || H.joined || st.duo) return;
    const ids = ['hh_m1', 'hh_m2', 'hh_m3', 'hh_m4'];
    for (let i = 0; i < H.lv; i++) st.sched.push({ id: pick(ids, rng), at: st.cards + 2 + Math.floor(rng() * 11) });
  }
  function joinHehuan(st) {
    const wasSect = sectish(st), wasDemon = isDemon(st);
    if (wasSect) { F(st, 'defect'); st.dd.betray = 1; }
    st.role = { k: 'demon', path: 'hehuan', rank: 0, hunted: false, traitor: wasSect };
    st.prestige = 0; st.hh.joined = true; st.hh.done = true;
    shatterBodhi(st, '你踏進合歡宗山門的那一刻，菩提珠碎成了齏粉。');
    F(st, 'hh:join'); if (!wasDemon) F(st, 'demon:hehuan');
    st.roleFx = { t: '合歡宗聖子', bad: true };
  }

  function finish(st, kind, rng) {
    st.q = st.q.filter(c => c.t === 'msg');
    st.end = { kind, realm: st.realm, years: Math.round(st.years), cards: st.cards, duo: !!st.duo, dem: isDemon(st), waves: tribN(st), fo: isFo(st) || undefined };
    F(st, 'end:' + kind);
    if (kind === 'up' && st.duo) F(st, 'duo:up');
    if (kind === 'up' && st.items.taie) unlockSect(st, 'jian');   // 帶著太阿劍飛昇：劍閣（說明卡在人間遺念之前）
    // 大結局：十卷齊、選了「這一世飛昇時再決定」，而且這一世飛昇了（沒入魔是補天，以魔飛昇是撕天）
    if (kind === 'up' && st.endPend && !(st.wd && st.wd.over)) { st.end.fin = isDemon(st) ? 'sitian' : 'butian'; F(st, 'fin:' + st.end.fin); }
    if (kind === 'up') {
      const L = st.legacy = makeLegacy(st, rng || Math.random);
      st.q.push({ t: 'msg', sp: '人間遺念', g: '念', k: 'x', a: 'legacy', tx: L.story });
    }
    if (st.end.fin) pushFinale(st, st.end.fin);
    st.q.push({ t: 'end', kind });
  }
  // 大結局的兩張卡：補天或撕天，再加尾聲
  const FINALE = {
    butian: { sp: '補天', g: '補', a: 'fin_butian', tx: '你把一身道果化作萬道金光，一寸一寸填進天缺。域外的風停了。玄微真人望著完整的天空，身影慢慢淡去：「推演，到此為止。」' },
    sitian: { sp: '撕天', g: '裂', a: 'fin_sitian', tx: '你以魔證道，一把撕開了天缺。域外的力量傾瀉而下，天地從此換了顏色。玄微真人沒有攔你，只是散成了漫天微光。' },
  };
  function pushFinale(st, k) {
    const E = FINALE[k];
    st.q.push({ t: 'msg', sp: E.sp, g: E.g, k: 'x', a: E.a, tx: E.tx }, { t: 'msg', sp: '尾聲', g: '古', k: 'x', a: 'fin_epi', tx: '千萬年後，今日的一切，也成了上古。' });
  }
  // 用菩提珠晉升一個境界時聽見梵音：佛門的傳承回到推演之中，下一世起出現在問道卡
  function fanyin(st) {
    if (st.flags.fanyin) return;
    st.flags.fanyin = 1; F(st, 'fanyin');
    const nu = unlockSect(st, 'fo', true);
    st.q.push({ t: 'msg', sp: '梵音', g: '梵', k: 'x', a: 'fanyin', tx: '破境的那一刻，碎去的菩提珠化作點點金光。你聽見遠方傳來梵音，像是有人在很久以前替你誦過經。' + (nu ? UNLOCK_TAIL('佛門') : '') });
  }
  // ── 宗門解鎖（v2.0.2）：解鎖的當下出現說明卡，下一世起出現在問道卡；已經解鎖、或這一世已經解鎖過的不再提 ──
  //   劍閣：帶著太阿劍飛昇　天機門：天機鏡第一次因為衝關失敗而碎　執法殿：第一次升上長老前一級的職位（問道宗的執事）　佛門：用菩提珠破境聽見梵音
  const UNLOCK_TAIL = name => `這一切落進了推演之中：下一世起，問道的岔路口會多一條通往${name}的路。`;
  const UNLOCK = {
    jian: { sp: '太阿劍', g: '劍', a: 'unl_jian', tx: '你帶著太阿劍飛昇。劍鳴響徹九天，天下的劍修都聽見了。' },
    tianji: { sp: '碎鏡', g: '鏡', a: 'unl_tianji', tx: '鏡子碎了，每一片碎片裡都還映著一角天機。' },
    zhifa: { sp: '執法', g: '律', a: 'unl_zhifa', tx: '小宗小派都有人執法，更何況一方天地。升任{職:3}之後，你替{宗}立下的規矩，比你想的走得更遠。' },
  };
  function unlockSect(st, s, quiet) {
    if (sectOn(st, s) || st.flags['unl:' + s]) return false;
    st.flags['unl:' + s] = 1; F(st, 'unlock:' + s);
    const U = UNLOCK[s];
    if (U && !quiet) st.q.push({ t: 'msg', sp: U.sp, g: U.g, k: 'x', a: U.a, tx: fmt(U.tx, st) + UNLOCK_TAIL(SECTS[s].name) });
    return true;
  }

  // 轉世：飛昇後的下一世帶著前世暗線；菩提珠可帶入輪迴
  function rebirth(st, rng) {
    const ns = newGame(st.life + 1);
    if (st.items && st.items.bodhi) { ns.items.bodhi = { d: st.items.bodhi.d }; ns.got.bodhi = 1; }
    if (st.end && st.end.kind === 'up' && st.legacy) {
      const L = st.legacy;
      const other = (a, v) => pick(a.filter(x => x !== v), rng);
      const ppl = Object.keys(BOND).filter(k => k !== 'kin').map(k => ({ t: BOND[k].t2 || BOND[k].t, n: BOND[k].n })).filter(p => p.n !== L.person.n);
      const decoyPerson = L.person.disc ? { t: L.person.t, n: other(DISC_NAMES, L.person.n), disc: true } : Object.assign({ disc: false }, pick(ppl, rng));
      ns.dark = {
        keys: L,
        decoy: { sword: other(SWORDS.concat(['太阿']), L.sword), place: other(Object.values(PLACE), L.place), person: decoyPerson, token: other(Object.values(KEEP), L.token) },
        sides: DARK.map(() => (rng() < 0.5 ? 'L' : 'R')), step: 0, next: 2, got: [], ok: true, done: false,
      };
      ns.q.unshift({ t: 'msg', sp: '轉世', g: '輪', k: 'x', a: 'rebirth', tx: '你又一次睜開眼。這世間明明陌生，卻總有幾處讓你心頭一動。' });
    }
    return ns;
  }

  // 接上前世道果：跨過中間境界，壽元照突破規則補足
  function leap(st, to) {
    st.pool = Math.min(cap(to), st.pool + cap(to) - cap(st.realm));
    st.hist.push({ r: to, rc: st.rc, cards: st.cards, years: Math.round(st.years), leap: true });
    st.realm = to; st.top = Math.max(st.top, to); st.escrow = {};
    st.xiu = carryOf(st); st.dao = CFG.daoAfterBreak; st.rc = 0;
    F(st, 'leap');
    if (isDemon(st) && st.role.path === 'wanted' && !st.sched.some(s => s.id === 'd_path')) st.sched.push({ id: 'd_path', at: st.cards + 1 });
    st.q.push({ t: 'msg', sp: '前世道果', g: REALMS[to][0], k: 'x', a: 'leap', tx: `前世的道果一一歸位，你一步跨過數個大境界，直入${REALMS[to]}期。接下來，只待渡劫飛昇。` });
    st.sched = st.sched.filter(x => x.sp !== 'title');
    st.q.push({ t: 'sp', k: 'title', lp: 1 });   // 道果歸位，立刻擬道號（必定有輪迴道君／輪迴魔君可選）
  }

  function memo(st) {
    const D = st.dark;
    if (!D) return { list: [], ok: true, done: false };
    return { list: D.got.map(n => ({ g: DARK[n].mg, text: DARK[n].memo(D.keys[DARK[n].key], D) })), ok: D.ok, done: D.done };
  }

  function rise(st, rng) {
    rng = rng || Math.random;
    const to = st.realm + 1, first = to > st.top, dem = isDemon(st);
    if (st.duo) { st.top = Math.max(st.top, to); F(st, first ? 'rise:' + to : 'back'); }
    else if (first) { st.pool += cap(to) - cap(st.realm); st.top = to; F(st, 'rise:' + to); }
    else { st.pool += st.escrow[to] || 0; delete st.escrow[to]; F(st, 'back'); }
    if (first && to === 2 && !dem && !(st.mo > 0)) F(st, 'pure');
    if (first && to === 2 && foSect(st)) { F(st, 'fo:zheng'); st.roleFx = { t: '正佛', bad: false }; }   // 佛門弟子結丹，成為正佛
    if (dem && to >= 3 && st.role.path === 'wanted' && !st.sched.some(s => s.id === 'd_path')) st.sched.push({ id: 'd_path', at: st.cards + 1 });
    const fo = isFo(st) && !!FO_REALM[to];
    st.hist.push({ r: to, rc: st.rc, cards: st.cards, years: Math.round(st.years), dm: dem || undefined, back: !first || undefined, duo: st.duo ? true : undefined, fo: fo || undefined });
    st.realm = to; st.pool = Math.min(st.pool, lifeCap(st));
    const carry = carryOf(st);
    st.xiu = carry; st.dao = CFG.daoAfterBreak; st.rc = 0;
    const tail = carry ? `你以${roleName(st)}之身破境，一入新境便帶著${carry}%的修為。` : '';
    const RN = rName(to, dem, fo);
    st.q.push({ t: 'msg', sp: '突破', g: (fo ? FO_REALM[to] : dem ? DEMON_TITLE[to] : REALMS[to])[0], k: 'x', a: 'rise',
      tx: (st.duo ? `奪舍之身再破一境，你踏入了${dem && !fo ? DEMON_TITLE[to] + '之境' : RN}。壽元不會再增加了。`
        : fo ? (first ? `你證得「${FO_REALM[to]}」之境！${dem ? '魔焰更盛，壽元也隨之暴漲，只是歲月流逝得比旁人更快。' : '壽元大增，往後的歲月也流轉得更快了。'}`
          : `你重返「${FO_REALM[to]}」之境，先前被收回的壽元也一併歸還。`)
        : dem ? (first ? `你突破為${DEMON_TITLE[to]}！魔焰更盛，壽元也隨之暴漲，只是歲月流逝得比旁人更快。`
          : `你重返${DEMON_TITLE[to]}之境，先前被收回的壽元也一併歸還。`)
          : first ? `你踏入了${REALMS[to]}期！壽元大增，往後的歲月也流轉得更快了。`
            : `你重返${REALMS[to]}期，先前被天道收回的壽元，也一併歸還。`) + tail });
    // 菩提珠：每進入一個境界少一格
    const B = st.items.bodhi;
    if (B) {
      B.d -= 1;
      if (B.d <= 0) shatterBodhi(st, '菩提珠陪你走過了三個境界，終於化作塵土。');
      else st.notes.push(`菩提珠還能陪你 ${B.d} 個境界`);
    }
    if (!st.duo) {
      if (to === 2 && !st.sword) schedSp(st, 'sword', st.cards + 1 + Math.floor(rng() * 2));
      if (to === 3 && first && st.life >= 2 && !st.title && !st.inhSeen && inheritCands(st).length && rng() < CFG.inherit.p) { st.inhSeen = true; schedSp(st, 'inherit', st.cards + 3 + Math.floor(rng() * 10)); }
      if (to === 4 && !st.title && !st.tAsk) schedSp(st, 'title', st.cards + 1 + Math.floor(rng() * 3));
      if (to === 5 && !st.title && st.tAsk === 1) schedSp(st, 'title', st.cards + 1 + Math.floor(rng() * 3), 1);
    }
    if (to === 1 && !st.hh.sched && !st.duo) { st.hh.sched = true; st.sched.push({ id: 'b_hehuan', at: st.cards + 2 + Math.floor(rng() * 5) }); }
    if (dem && st.role.path === 'hehuan' && !st.role.rank && to === 5 && !st.used.hh_coup) st.sched.push({ id: 'hh_coup', at: st.cards + 2 + Math.floor(rng() * 5) });
    scheduleHH(st, rng);
  }

  // 血祭破境：必定突破，從此墮入魔道；在宗門裡就被逐出，並遭正道通緝
  function becomeDemon(st, rng) {
    const sect = sectish(st), to = st.realm + 1;
    st.role = { k: 'demon', path: 'wanted', hunted: true, traitor: true, rank: 0 };
    st.prestige = 0;
    F(st, 'demon');
    st.dd.blood = 1;
    if (st.realm <= 3) st.sha += 3;
    st.q.push({ t: 'msg', sp: '血祭', g: '血', k: 'b', a: 'blood',
      tx: sect ? `你以同門精血強行破境，連他們殘存的壽元也一併奪來。從此你是${DEMON_TITLE[to]}，宗門除名，正道通緝。`
        : `你以一村生靈的精血強行破境，連他們殘存的壽元也一併奪來。從此你是${DEMON_TITLE[to]}，正道人人得而誅之。` });
    shatterBodhi(st, '血光沖天的那一刻，菩提珠碎成了齏粉。');
    rise(st, rng);
    st.hist[st.hist.length - 1].blood = true;
    st.pool = Math.min(lifeCap(st), st.pool + CFG.bloodLife / 100 * cap(st.realm));
    st.roleFx = { t: DEMON_TITLE[st.realm], bad: true };
  }

  // 佛門弟子結丹時凝成血舍利：必定破境，從此是魔佛（算魔修，正道通緝，但仍是佛門的人）
  function becomeMofo(st, rng) {
    st.role = { k: 'demon', path: 'fo', s: 'fo', hunted: true, traitor: false, rank: 0 };
    st.prestige = 0;
    F(st, 'fo:mo');
    if (st.realm <= 3) st.sha += 2;
    st.q.push({ t: 'msg', sp: '血舍利', g: '血', k: 'b', a: 'fo_blood', tx: '舍利在你體內凝成，卻是一片血紅。從此你是魔佛，正道人人得而誅之。' });
    shatterBodhi(st, '血舍利凝成的那一刻，菩提珠碎成了齏粉。');
    rise(st, rng);
    st.hist[st.hist.length - 1].sheli = true;
    st.roleFx = { t: '魔佛', bad: true };
  }

  function fall(st) {
    const from = st.realm, to = from - 1, dem = isDemon(st);
    let extra = 0;
    if (!st.duo) {
      extra = Math.max(0, st.pool - cap(to));
      st.pool -= extra;
      if (extra) st.escrow[from] = (st.escrow[from] || 0) + extra;
    }
    st.realm = to; st.xiu = CFG.xiuAfterFall; st.dao = CFG.daoAfterFall; st.falls++; st.rc = 0;
    F(st, 'fall');
    st.q = st.q.filter(c2 => c2.t === 'msg');
    st.q.push({ t: 'msg', sp: dem ? '魔念潰散' : '道心破碎', g: '碎', k: 'x', a: 'fall',
      tx: (dem ? `魔念潰散，境界跌回${REALMS[to]}期。` : `道心崩碎，境界跌回${REALMS[to]}期。`) +
        (st.duo ? '奪舍之身的壽元不會因此改變。' : extra ? `多出的壽元暫被天道收回，重返${REALMS[from]}期時便會歸還。` : '若壽元耗盡前回不去，便只能坐化。') });
    for (const id of Object.keys(st.items)) {
      if (!ITEMS[id] || !ITEMS[id].fragile) continue;
      delete st.items[id];
      F(st, 'break:' + id);
      st.q.push({ t: 'msg', sp: ITEMS[id].name, g: '碎', k: 'x', a: 'shatter', tx: `道心碎裂的那一刻，${ITEMS[id].name}也跟著碎了。` });
    }
  }

  function settle(st) {
    if (st.pool <= 0) { st.pool = 0; return finish(st, 'age'); }
    if (st.dao <= 0) {
      st.dao = 0;
      if (st.realm === 0) return finish(st, 'qi');
      return fall(st);
    }
    if (st.xiu >= 100 && st.dao >= 100 && !st.q.some(c => c.t === 'bt' || c.t === 'trib' || c.t === 'duo' || (c.t === 'sp' && c.k === 'will') || (c.t === 'ev' && c.id === 'd_last'))) {
      if (st.realm === REALMS.length - 1) {
        if (!(st.will && st.will.person)) st.q.push({ t: 'sp', k: 'will', n: 0 }, { t: 'sp', k: 'will', n: 1 });
        st.q.push({ t: 'trib', n: 0 });
      } else if (st.realm === 7 && isDemon(st) && has('d_last') && !st.used.d_last) st.q.push({ t: 'ev', id: 'd_last' });   // 正道魁首只在大乘的最後出現一次
      else st.q.push({ t: 'bt' });
    }
  }

  // 渡劫失敗：肉身被毀。一世可以奪舍一次
  function tribFail(st, rng) {
    F(st, 'tribfall');
    st.q = st.q.filter(x => x.t === 'msg');
    if (!st.duoUsed) st.q.push({ t: 'duo' });
    else finish(st, 'jie', rng);
  }
  function enterDuo(st) {
    const dem = isDemon(st), keep = Math.max(0, st.pool) * CFG.duo.keep + (dem ? CFG.duo.demonBase : CFG.duo.base);
    const lost = heldIds(st).length;
    st.duo = { cap: Math.round(keep), seen: Object.assign({}, st.used), at: st.cards };
    st.duoUsed = true;
    st.items = {};
    st.role = dem ? { k: 'demon', path: 'lone', hunted: false, traitor: false, rank: 0 } : { k: 'rogue', rank: 0, traitor: false, hunted: false };
    st.prestige = 0;
    Object.assign(st.hh, { lv: 0, dec: 0, closed: true, done: true, furnace: false, joined: false });
    st.sched = []; st.q = st.q.filter(x => x.t === 'msg'); st.escrow = {};
    st.realm = 3; st.xiu = 0; st.dao = CFG.daoAfterBreak; st.rc = 0; st.pool = st.duo.cap;
    st.hist.push({ r: 3, rc: 0, cards: st.cards, years: Math.round(st.years), duo: true, dm: dem || undefined });
    F(st, 'duo');
    st.q.push({ t: 'msg', sp: '奪舍', g: '奪', k: 'x', a: 'duo_in',
      tx: `你的殘魂撲進那名元嬰修士的識海，把他擠了出去。${lost ? '身上的寶物全留在了舊的肉身裡。' : ''}這具肉身還剩約 ${st.duo.cap} 年壽元，往後突破不會再增加。` });
    st.roleFx = { t: '奪舍重修', bad: true };
  }

  // 菩提珠：捏碎它，直接晉升下一個境界
  const canUseBodhi = st => !!(st.items && st.items.bodhi) && !st.end && st.realm < REALMS.length - 1 && !!st.cur && ['ev', 'msg', 'intro', 'dark'].includes(st.cur.t);
  function useBodhi(st, rng) {
    if (!canUseBodhi(st)) return { ok: false };
    st.facts = []; st.notes = []; st.roleFx = null;
    const c = st.cur;
    st.cur = null;
    st.q = st.q.filter(x => x.t !== 'bt');   // 原本排著的突破卡作廢，到了新境界重新累積
    const before = st.q.length;
    delete st.items.bodhi;
    F(st, 'bodhi:use');
    st.q.push({ t: 'msg', sp: '菩提珠', g: '珠', k: 'o', a: 'bodhi', tx: '你捏碎菩提珠，佛光自指間迸開，瓶頸應聲而破。' });
    rise(st, rng);
    fanyin(st);
    const added = st.q.splice(before);   // 破境的訊息排在最前面，原本的卡接在後面
    st.q.unshift(...added, c);
    advance(st, rng);
    for (const f of st.facts) st.log[f] = (st.log[f] || 0) + 1;
    return { ok: true, rz: 1, fell: false, notes: st.notes.slice(), facts: st.facts.slice(), roleFx: st.roleFx, delta: { x: 0, d: 0, s: 0, l: 0 } };
  }

  // 做出選擇。回傳 { ok:false } 代表靈石不足；restart:true 代表要轉世。
  function choose(st, side, rng) {
    const c = st.cur;
    st.notes = []; st.facts = []; st.roleFx = null; st.log = st.log || {};
    const b = { x: st.xiu, d: st.dao, s: st.stone, l: st.pool / lifeCap(st), r: st.realm, k: st.role.k };
    let dl = 0; // 事件本身造成的壽命增減（不含每張卡固定流逝的歲月）
    switch (c.t) {
      case 'end': return { ok: true, restart: true };
      case 'intro': case 'msg': break;
      case 'ev': {
        const e = BY[c.id], ch = optFor(st, e, side);
        const cost = effOf(st, ch, e).cost;
        if (cost && st.stone < cost) return { ok: false };
        st.used[e.id] = 1;
        if (isGainEv(e)) { const m = st.rseen[st.realm] || (st.rseen[st.realm] = {}); m[e.id] = (m[e.id] || 0) + 1; }
        if (e.vars && c.vi != null) { const m = st.vseen[e.id] || (st.vseen[e.id] = []); m[c.vi] = (m[c.vi] || 0) + 1; }
        st.recent.push(e.id); if (st.recent.length > CFG.recent) st.recent.shift();
        F(st, `ev:${e.id}:${side}`);
        if (e.chain) F(st, 'chain:' + e.id);
        if (c.hi) F(st, 'rare');
        const p0 = st.pool;
        pay(st, ch, rng, e, side, e);
        dl = st.pool - p0;
        const y = perOf(st);
        st.pool -= y; st.years += y; st.cards++; st.rc++;
        if (CFG.passiveXiu) st.xiu = clamp(st.xiu + CFG.passiveXiu, 0, 100);
        if (st.endNow) { const k = st.endNow; delete st.endNow; finish(st, k, rng); }
        else settle(st);
        break;
      }
      case 'bt': {
        const B = btOf(st), ch = B[side];
        if (ch.cost && st.stone < ch.cost) return { ok: false };
        if (ch.blood && ch.fo) { F(st, 'bt:blood'); becomeMofo(st, rng); break; }
        if (ch.blood) { F(st, 'bt:blood'); becomeDemon(st, rng); break; }
        if (B.L.blood && side === 'R') { st.mo = Math.max(0, (st.mo || 0) - CFG.moResist); F(st, 'resist'); }
        if (ch.cost) st.stone -= ch.cost;
        const ok = !ch.rand || (c.roll && c.roll[side] != null ? c.roll[side] : pickIdx(ch.rand, rng())) === 0;
        F(st, ok ? (side === 'L' ? 'bt:guard' : 'bt:raw') : 'bt:fail');
        if (ok) {
          rise(st, rng);
          if (ch.dAfter) st.dao = Math.min(100, st.dao + ch.dAfter);
          if (ch.xAfter) st.xiu = Math.min(100, st.xiu + ch.xAfter);
        } else if (st.items.bodhi) {
          delete st.items.bodhi; F(st, 'bodhi:guard');
          st.q.push({ t: 'msg', sp: '菩提珠', g: '珠', k: 'o', a: 'bodhi', tx: '靈力逆衝的那一瞬，菩提珠替你擋下了反噬，化作齏粉。你順勢破境。' });
          rise(st, rng);
          fanyin(st);
        } else {
          const hadM = !!st.items.mirror;
          apply(st, CFG.btFail); dl = -1;
          st.q.push({ t: 'msg', sp: '衝關失敗', g: '挫', k: 'x', a: 'btfail', tx: '靈力逆衝經脈，衝關失敗。修為與道心都受了損，還折了些壽元。' });
          badLuck(st, false);
          settle(st);
          if (hadM && !st.items.mirror) unlockSect(st, 'tianji');   // 天機鏡因為衝關失敗而碎：天機門
        }
        break;
      }
      case 'trib': {
        const ch = tribOf(st, c.n)[side];
        if (ch.cost && st.stone < ch.cost) return { ok: false };
        pay(st, ch, rng, { sp: '天劫', g: '雷', k: 'x', a: tribArt(st, c.n) }, side, null);
        if (st.pool <= 0 || st.dao <= 0) { st.pool = Math.max(0, st.pool); st.dao = Math.max(0, st.dao); tribFail(st, rng); }
        else if (c.n < tribN(st) - 1) st.q.push({ t: 'trib', n: c.n + 1 });
        else finish(st, 'up', rng);
        break;
      }
      case 'sp': {
        const i = side === 'L' ? 0 : 1, say = (sp, g, a, tx) => st.q.push({ t: 'msg', sp, g, k: 'x', a, tx });
        F(st, 'sp:' + c.k);
        if (c.k === 'wen') {
          const sk = c.o[i];
          joinSect(st, sk);
          say('問道', '問', 'x_wen', `你拜入${SECTS[sk].name}，師父是${SECTS[sk].shifu}。`);
        } else if (c.k === 'fin') {
          if (side === 'L') {                       // 現在就補天：這一世就此結束
            st.q = [];
            st.end = { kind: 'fin', fin: 'butian', realm: st.realm, years: Math.round(st.years), cards: st.cards, duo: false, dem: false, waves: 0 };
            F(st, 'end:fin'); F(st, 'fin:butian');
            pushFinale(st, 'butian');
            st.q.push({ t: 'end', kind: 'fin' });
          } else { st.endPend = 1; F(st, 'fin:wait'); st.q.unshift({ t: 'msg', sp: SHIFU, g: '天', k: 'x', a: 'x_fin', tx: '玄微真人點了點頭：「那就讓這一世來決定。」' }); }   // 先回話，再問道
        } else if (c.k === 'sword') { st.sword = c.o[i]; say(isDemon(st) ? '本命魔劍' : '本命飛劍', '劍', 'x_sword', `你以心血溫養劍胚，替它取名「${st.sword}」。從此劍隨心動。`); }
        else if (c.k === 'title') {
          const id = c.o[i];
          st.sched = st.sched.filter(x => x.sp !== 'title');
          if (st.title && st.title.id === id) { st.tAsk = 2; say('道號', '號', 'x_title', `你還是用原本的道號「${TBY[id].name}」。`); }
          else if (id === 'defer') { st.tAsk = 1; say('道號', '號', 'x_title', '你笑著推辭了：「道號這種東西，等到了煉虛再說吧。」'); }
          else if (id === 'never') { st.tAsk = 2; say('道號', '號', 'x_title', '你還是推辭了。這一世，你就用自己的名字走下去。'); }
          else {
            const out = TBY[id].leap && isFo(st);
            setTitle(st, id, false); say('道號', '號', 'x_title', `從此，修真界都稱你為「${TBY[id].name}」。`);
            if (out) leaveFo(st, say);
            hintEvo(st);
          }
        } else if (c.k === 'will') {
          st.will = Object.assign({}, st.will);
          if (c.n === 0) st.will.place = c.o[i]; else { st.will.person = c.o[i]; st.will.token = c.tok; }
        } else {                                   // 上古傳承：和一般事件一樣過一段歲月
          if (side === 'L') { apply(st, INH_L, {}); say('上古傳承', '承', 'x_inherit', '你對著遺蛻拜了三拜，只帶走了洞府裡的靈石與丹藥。'); }
          const y = perOf(st);
          st.pool -= y; st.years += y; st.cards++; st.rc++;
          if (side === 'R') {
            const id = baseOf(c.tid);
            st.q = st.q.filter(x => x.t !== 'bt');
            setTitle(st, id, true); F(st, 'inherit');
            say('上古傳承', '承', 'x_inherit', `你承了前輩的道統。石壁上的字一個個亮起，化作一道靈光沒入眉心——從此，你就是「${TBY[id].name}」。`);
            hintEvo(st);
            rise(st, rng); st.hist[st.hist.length - 1].inh = true;
          }
          settle(st);
        }
        break;
      }
      case 'duo': {
        if (side === 'R') enterDuo(st);
        else finish(st, 'jie', rng);
        break;
      }
      case 'dark': {
        const D = st.dark;
        if (c.n >= DARK.length) {                 // 前世道果
          D.done = true; F(st, 'dark:done');
          if (side === 'R') leap(st, 7);
          else { apply(st, DARK_END.L); st.q.push({ t: 'msg', sp: '前世', g: '憶', k: 'x', a: 'darkEnd', tx: '你把前世的記憶收進心底。這一世，你想用自己的腳步重新走一遍。' }); }
          break;
        }
        const def = DARK[c.n];
        apply(st, choiceOf(st, side));
        if (side === D.sides[c.n]) {
          D.got.push(c.n); D.step = c.n + 1; D.next = st.cards + 1 + def.gap; F(st, 'dark:ok');
          st.notes.push(`想起了前世：${def.memo(D.keys[def.key], D)}`);
          if (def.key === 'sword') st.sword = D.keys.sword;      // 認出前世的劍，這一世的本命飛劍就是它
          if (def.key === 'person' && D.keys.person) st.bonds.past = { t: D.keys.person.disc ? '前世的' + D.keys.person.t : '故人', n: D.keys.person.n, w: 6 };
          if (def.key === 'sword' && D.keys.sword === '太阿' && canGain(st, 'taie')) {
            st.q.push({ t: 'msg', sp: '太阿劍', g: '劍', k: 'o', a: 'taie', tx: '你取下那柄古劍，劍身上的鏽一片片剝落——是太阿。它認得你。' });
            gain(st, 'taie'); F(st, 'taie:dark');
          }
          if (D.step === DARK.length) st.q.push({ t: 'dark', n: DARK.length });
        } else {
          D.ok = false; D.got = []; D.missed = c.n; F(st, 'dark:miss');
          st.q.push({ t: 'msg', sp: '前世', g: '逝', k: 'x', a: 'miss', tx: '那一瞬的熟悉感消失了。記憶的碎片從指縫間溜走，你錯過了接上前世的機會。' });
        }
        const y = perOf(st);
        st.pool -= y; st.years += y; st.cards++; st.rc++;
        settle(st);
        break;
      }
    }
    st.cur = null;
    advance(st, rng);
    const a = { x: st.xiu, d: st.dao, s: st.stone, l: st.pool / lifeCap(st), r: st.realm };
    const sg = v => (v > 0.001 ? 1 : v < -0.001 ? -1 : 0);
    for (const f of st.facts) st.log[f] = (st.log[f] || 0) + 1;
    return { ok: true, rz: a.r - b.r, fell: a.r < b.r, notes: st.notes.slice(), facts: st.facts.slice(), roleFx: st.roleFx,
      becameDemon: b.k !== 'demon' && isDemon(st), duo: st.facts.includes('duo'),
      delta: { x: sg(a.x - b.x), d: sg(a.d - b.d), s: sg(a.s - b.s), l: sg(dl) } };
  }

  // ── 測試捷徑 ──
  function devSet(st, patch, rng) {
    st.facts = [];
    Object.assign(st, patch);
    st.cur = null; st.q = st.q.filter(c => c.t === 'msg');
    settle(st); advance(st, rng);
  }
  function devAscend(st, rng) {
    st.facts = [];
    st.cur = null; st.q = []; st.realm = 8; st.top = Math.max(st.top, 8);
    finish(st, 'up', rng); advance(st, rng);
  }
  function devGain(st, id, rng) {
    st.facts = [];
    st.cur = null; st.q = st.q.filter(c => c.t === 'msg');
    if (id === 'bodhi' && st.got) st.got.bodhi = 0;
    if (id === 'taie') st.taieLost = false;
    if (st.got && id !== 'bodhi') st.got[id] = 0;
    gain(st, id); advance(st, rng);
  }
  function devSp(st, k, rng) {
    st.facts = [];
    st.cur = null; st.q = st.q.filter(c => c.t === 'msg');
    if (k === 'title' || k === 'inherit') { st.title = null; st.tAsk = 0; }
    if (k === 'will') { st.will = null; st.q.push({ t: 'sp', k: 'will', n: 0 }, { t: 'sp', k: 'will', n: 1 }); }
    else if (k === 'inherit' && !inheritCands(st).length) st.q.push({ t: 'msg', sp: '測試', g: '試', k: 'x', a: 'test', tx: `還沒有收集過${CAMP[campOf(st)]}的道號（有名字的人也承不到「無名」的道號），遇不到上古傳承。` });
    else st.q.push({ t: 'sp', k });
    advance(st, rng);
  }
  // 入魔路線：築基圓滿、心有魔念的真傳弟子，眼前就是可以血祭的突破卡
  function devDemon(st, rng) {
    const ns = newGame(st.life);
    Object.assign(ns, { realm: 1, top: 1, cards: 28, years: 140, pool: 120, xiu: 100, dao: 100, stone: 45, mo: 5, q: [], hist: [{ r: 1, rc: 14, cards: 14, years: 70 }] });
    ns.role = { k: 'sect', rank: 2, traitor: false, hunted: false };
    ns.hh.sched = true; ns.hh.closed = true;
    ns.cur = { t: 'bt' };
    advance(ns, rng);
    return ns;
  }
  // 正派金丹路線：剛結丹的真傳弟子，毫無魔念
  function devOrtho(st, rng) {
    const ns = newGame(st.life);
    Object.assign(ns, { realm: 2, top: 2, cards: 28, years: 140, pool: 265, xiu: 0, dao: 70, stone: 45, mo: 0, hist: [{ r: 1, rc: 14, cards: 14, years: 70 }, { r: 2, rc: 14, cards: 28, years: 140 }] });
    ns.role = { k: 'sect', rank: 2, traitor: false, hunted: false };
    ns.prestige = 20;
    ns.hh.sched = true; ns.hh.closed = true;
    ns.q = [{ t: 'msg', sp: '測試路線', g: '試', k: 'x', a: 'test', tx: '你是正派宗門的真傳弟子，剛結成金丹，心中沒有半點魔念。從這裡開始修行。' }];
    advance(ns, rng);
    return ns;
  }
  // 合歡路線：金丹期的真傳弟子，已和合歡宗仙子有過兩段露水姻緣，下一張就是第三次相會
  function devHehuan(st, rng) {
    const ns = devOrtho(st, rng);
    Object.assign(ns.hh, { lv: 2, dec: 0, closed: false, done: false, sched: true });
    ns.q = [{ t: 'msg', sp: '測試路線', g: '試', k: 'x', a: 'test', tx: '你是剛結丹的真傳弟子，和合歡宗仙子已有兩段露水姻緣（合歡二級）。下一張就是第三次相會。' }, { t: 'ev', id: 'hh_m1' }];
    ns.cur = null; advance(ns, rng);
    return ns;
  }
  // 奪舍路線：渡劫期的天劫失敗，殘魂正在選擇要不要奪舍
  function devDuo(st, rng) {
    const ns = newGame(st.life);
    Object.assign(ns, { realm: 8, top: 8, cards: 150, years: 30000, pool: 9000, xiu: 100, dao: 0, stone: 30, mo: 0 });
    ns.role = { k: 'sect', rank: 4, traitor: false, hunted: false };
    ns.hh.sched = true; ns.hh.closed = true;
    for (let i = 0; i < 120; i++) if (EV[i]) ns.used[EV[i].id] = 1;   // 假裝這一世已經見過不少機緣
    ns.q = []; ns.cur = { t: 'duo' };
    return ns;
  }

  // ── v2.0.0 測試捷徑：宗門、佛門、金色進化、天缺與終局 ──
  // 這一世改投某個宗門（境界不變；這一世也當作已解鎖）
  function devSect(st, s, rng) {
    st.facts = [];
    st.cur = null; st.q = st.q.filter(c => c.t === 'msg');
    if (st.wd && s !== 'wd' && !st.wd.sects.includes(s)) st.wd.sects.push(s);
    joinSect(st, s);
    advance(st, rng);
  }
  // 立刻問道：從問道宗與全部宗門挑兩個
  function devWen(st, rng) {
    st.facts = [];
    st.cur = null; st.q = st.q.filter(c => c.t === 'msg');
    st.q.push({ t: 'sp', k: 'wen', all: 1 });
    advance(st, rng);
  }
  // 佛門路線：pure 築基圓滿、毫無魔念（結丹成正佛）；mo 築基圓滿、魔念深重（可凝血舍利）；zheng 剛結丹的正佛；mofo 剛凝成血舍利的魔佛
  function devFo(st, kind, rng) {
    const ns = newGame(st.life);
    ns.wd = st.wd; ns.wdStarted = true;
    Object.assign(ns, { realm: 1, top: 1, cards: 28, years: 140, pool: 120, xiu: 100, dao: 100, stone: 45, mo: kind === 'mo' ? 5 : 0, q: [], hist: [{ r: 1, rc: 14, cards: 14, years: 70 }] });
    joinSect(ns, 'fo');
    ns.hh.sched = true; ns.hh.closed = true;
    if (kind === 'pure' || kind === 'mo') { ns.cur = { t: 'bt' }; ns.facts = []; ns.roleFx = null; advance(ns, rng); return ns; }
    Object.assign(ns, { realm: 2, top: 2, pool: 265, xiu: 0, dao: 70, hist: ns.hist.concat([{ r: 2, rc: 14, cards: 28, years: 140, fo: true }]) });
    if (kind === 'mofo') { ns.role = { k: 'demon', path: 'fo', s: 'fo', hunted: true, traitor: false, rank: 0 }; ns.hist[1].dm = true; ns.hist[1].sheli = true; }
    ns.q = [{ t: 'msg', sp: '測試路線', g: '試', k: 'x', a: 'test', tx: kind === 'mofo' ? '你是剛凝成血舍利的魔佛。從這裡開始修行。' : '你是剛結成舍利的正佛。從這裡開始修行。' }];
    ns.facts = []; ns.roleFx = null; advance(ns, rng);
    return ns;
  }
  // 金色進化（佛門）：煉虛期、帶著前身道號，下一張就是會進化的事件
  function devEvo(st, gid, rng) {
    const ns = newGame(st.life);
    ns.wd = st.wd; ns.wdStarted = true;
    Object.assign(ns, { realm: 5, top: 5, cards: 90, years: 2500, pool: 2600, xiu: 40, dao: 70, stone: 60, q: [], hist: [2, 3, 4, 5].map((r, i) => ({ r, rc: 14, cards: 20 * (i + 1), years: 100 * (i + 1), fo: true })) });
    joinSect(ns, 'fo');
    if (gid === 'mieshi') ns.role = { k: 'demon', path: 'fo', s: 'fo', hunted: true, traitor: false, rank: 0 };
    ns.title = { id: TBY[gid].from, inh: false }; ns.tAsk = 2;
    ns.hh.sched = true; ns.hh.closed = true;
    ns.q = [{ t: 'ev', id: gid === 'mieshi' ? 'm_mieshi' : 'z_dari' }];
    ns.facts = []; ns.roleFx = null; advance(ns, rng);
    return ns;
  }
  // 下一張就是指定的事件（例如只在正盛出現的心魔事件）
  function devEv(st, id, rng) {
    st.facts = [];
    st.cur = null; st.q = st.q.filter(c => c.t === 'msg');
    if (has(id)) st.q.push({ t: 'ev', id });
    advance(st, rng);
  }
  // 測試：宗門解鎖的三種情境（還沒解鎖的宗門才會出現說明卡）
  //   jian 這一世帶著太阿劍直接飛昇；tianji 築基圓滿、天機鏡只剩一道，直接衝關必定失敗；zhifa 金丹真傳弟子，下一張是接任執事的考核（必過）
  function devUnl(st, s, rng) {
    if (s === 'jian') { devGain(st, 'taie', rng); devAscend(st, rng); return st; }
    if (s === 'zhifa') {
      const ns = devOrtho(st, rng);
      ns.q.push({ t: 'ev', id: 's_p3', roll: { L: 0, R: 0 } });
      return ns;
    }
    const ns = newGame(st.life);
    Object.assign(ns, { realm: 1, top: 1, cards: 14, years: 70, pool: 120, xiu: 100, dao: 100, stone: 40, mo: 0, hist: [{ r: 1, rc: 14, cards: 14, years: 70 }] });
    ns.role = { k: 'sect', rank: 1, traitor: false, hunted: false };
    ns.items.mirror = { d: 1 }; ns.got.mirror = 1;
    ns.hh.sched = true; ns.hh.closed = true;
    ns.q = [{ t: 'msg', sp: '測試路線', g: '試', k: 'x', a: 'test', tx: '你築基圓滿，身上的天機鏡只剩一道。下一張衝關，往右直接衝關會失敗。' }, { t: 'bt', roll: { L: 0, R: 1 } }];
    advance(ns, rng);
    return ns;
  }
  // 終局選擇卡
  function devFin(st, rng) {
    st.facts = [];
    st.cur = null; st.q = st.q.filter(c => c.t === 'msg');
    st.q.push({ t: 'sp', k: 'fin' });
    advance(st, rng);
  }
  // 已選「這一世飛昇時再決定」，直接飛昇（dem：以魔修之身）
  function devFinUp(st, dem, rng) {
    st.endPend = 1;
    if (dem && !isDemon(st)) st.role = { k: 'demon', path: 'lone', hunted: false, traitor: false, rank: 0 };
    if (!dem && isDemon(st)) st.role = { k: 'rogue', rank: 0, traitor: false, hunted: false };
    devAscend(st, rng);
  }

  // ── 成就 ── test(st, f)：st 為目前狀態，f 為這次選擇發生的事（Set）；secret 為未解鎖時顯示的提示
  const KIND = ['c_loan', 'c_pig', 'c_girl', 'c_youth', 'c_orphan', 'c_dog', 'c_weak', 'c_phoenix', 'c_talis'];
  // 名號是玩家輸入的任意字串，只當純文字：拿掉空白、控制字元、零寬與文字方向控制字元，最多 8 個字；
  // 顯示時一律用 textContent，不放進 innerHTML、屬性或網址
  function cleanName(n) {
    if (n == null || typeof n === 'object') return '';
    const s = String(n).normalize('NFC').replace(/[\s\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, '');
    return Array.from(s).slice(0, 8).join('');
  }
  function epitaph(st) {
    if (!st.end) return null;
    const e = st.end, dem = e.dem != null ? e.dem : isDemon(st);
    const end = e.fin ? (e.fin === 'butian' ? '補天' : '撕天') : e.kind === 'up' ? (dem ? '天魔飛昇' : '飛昇成仙') : e.kind === 'qi' ? '走火入魔' : e.kind === 'ding' ? '淪為鼎爐' : e.kind === 'jie' ? '兵解' : '坐化';
    return { life: st.life, name: cleanName(st.name) || '無名', title: titleName(st), end, realm: rName(e.realm, dem, e.fo), years: e.years, duo: !!e.duo };
  }
  const ended = (st, kind) => !!(st.end && st.end.kind === kind);
  const ACH_CATS = ['境界', '身分', '正魔', '合歡', '佛門', '結局', '道心', '物品', '因果', '輪迴'];
  const HUNT = '有些路，一旦走了就回不了頭。', NEXT = '飛昇之後，或許還有下一段緣。', MO = '心術不正的人，突破時或許會聽見某個聲音。';
  const HH = '築基期會遇到一位合歡宗仙子。';
  const FOS = '佛門要等梵音響起之後，才會出現在山腳的岔路口。', FIN = '有些事，要走過很多世才看得見。';
  const ACH = [
    { id: 'r1', cat: '境界', g: '築', name: '初窺門徑', desc: '突破至築基期。', test: st => st.top >= 1 },
    { id: 'r2', cat: '境界', g: '丹', name: '金丹大道', desc: '突破至金丹期。', test: st => st.top >= 2 },
    { id: 'r4', cat: '境界', g: '神', name: '神遊太虛', desc: '突破至化神期。', test: st => st.top >= 4 },
    { id: 'r7', cat: '境界', g: '乘', name: '大乘之境', desc: '抵達大乘期。', test: st => st.top >= 7 },
    { id: 'up', cat: '境界', g: '仙', name: '白日飛昇', desc: '渡過天劫，飛昇成仙。', test: st => ended(st, 'up') },
    { id: 'fast', cat: '境界', g: '速', name: '一日千里', desc: '以不到一百二十張卡飛昇。', test: st => ended(st, 'up') && st.cards < 120 },
    { id: 'old', cat: '境界', g: '壽', name: '萬年老怪', desc: '修行超過一萬年。', test: st => st.years >= 10000 },
    { id: 'inner', cat: '身分', g: '內', name: '嶄露頭角', desc: '通過考核，晉升內門弟子。', test: (st, f) => f.has('rank:1') },
    { id: 'core', cat: '身分', g: '傳', name: '天之驕子', desc: '成為掌門的真傳弟子。', test: (st, f) => f.has('rank:2') },
    { id: 'elder', cat: '身分', g: '老', name: '位列長老', desc: '出任宗門長老。', test: (st, f) => f.has('rank:4') },
    { id: 'master', cat: '身分', g: '掌', name: '一宗之主', desc: '接掌宗門，成為掌門。', test: (st, f) => f.has('rank:5') },
    { id: 'fame', cat: '身分', g: '望', name: '眾望所歸', desc: '在宗門裡的威望累積到頂。', test: st => sectish(st) && (st.prestige || 0) >= CFG.prestige.full },
    { id: 'flunk', cat: '身分', g: '落', name: '名落孫山', desc: '宗門考核落選一次。', test: (st, f) => f.has('exam:fail') },
    { id: 'quit', cat: '身分', g: '鶴', name: '閒雲野鶴', desc: '辭別師門，成為散修。', test: (st, f) => f.has('quit') },
    { id: 'defect', cat: '身分', g: '叛', name: '叛出師門', desc: '叛逃宗門，被下了追殺令。', secret: HUNT, test: (st, f) => f.has('defect') && !f.has('hh:join') },
    { id: 'escape', cat: '身分', g: '逃', name: '亡命天涯', desc: '在宗門追殺中逃出生天。', secret: HUNT, test: (st, f) => f.has('hunt:good') },
    { id: 'pardon', cat: '身分', g: '了', name: '恩怨了結', desc: '了結叛宗的恩怨：贖罪、擊敗執法長老，或回宗認錯。', secret: HUNT, test: (st, f) => f.has('pardon') },
    { id: 'rogueup', cat: '身分', g: '野', name: '散修成仙', desc: '以散修之身飛昇。', test: st => ended(st, 'up') && st.role && st.role.k === 'rogue' && !st.duo },
    { id: 'pure', cat: '正魔', g: '淨', name: '道心無垢', desc: '結丹之前，從沒做過一件虧心事。', test: (st, f) => f.has('pure') },
    { id: 'purge', cat: '正魔', g: '除', name: '斬妖除魔', desc: '在剿魔任務中得勝。', test: (st, f) => f.has('purge:good') },
    { id: 'purge3', cat: '正魔', g: '衛', name: '除魔衛道', desc: '一世之中三度剿魔得勝。', test: st => (st.log['purge:good'] || 0) >= 3 },
    { id: 'resist', cat: '正魔', g: '拒', name: '懸崖勒馬', desc: '突破時拒絕了血祭的誘惑。', secret: MO, test: (st, f) => f.has('resist') },
    { id: 'mo', cat: '正魔', g: '魔', name: '一念成魔', desc: '以血祭強行破境，墮入魔道。', secret: MO, test: (st, f) => f.has('demon') },
    { id: 'dhunt', cat: '正魔', g: '殺', name: '以殺止殺', desc: '以魔修之身反殺正道追兵。', secret: MO, test: (st, f) => f.has('dhunt:good') },
    { id: 'lone', cat: '正魔', g: '散', name: '逍遙散魔', desc: '以魔修之身逍遙獨行，成為散魔。', secret: MO, test: (st, f) => f.has('path:lone') },
    { id: 'cult', cat: '正魔', g: '教', name: '魔教教主', desc: '開宗立派，成為魔教教主。', secret: MO, test: (st, f) => f.has('path:cult') },
    { id: 'warwin', cat: '正魔', g: '焰', name: '魔焰滔天', desc: '以魔教教主之身，擊退正道聯軍。', secret: MO, test: (st, f) => f.has('war:good') },
    { id: 'demonup', cat: '正魔', g: '天', name: '天魔飛昇', desc: '以魔修之身飛昇。', secret: MO, test: st => ended(st, 'up') && isDemon(st) },
    { id: 'hh1', cat: '合歡', g: '春', name: '春風一度', desc: '答應合歡宗仙子的邀約。', secret: HH, test: (st, f) => f.has('hh:yes') },
    { id: 'hhno', cat: '合歡', g: '守', name: '坐懷不亂', desc: '斬斷合歡的念頭。', secret: HH, test: (st, f) => f.has('hh:no') || (f.has('hh:down') && st.hh.closed) },
    { id: 'hhfurn', cat: '合歡', g: '爐', name: '反客為主', desc: '在大合歡中反將仙子收為鼎爐。', secret: HH, test: (st, f) => f.has('hh:furnace') },
    { id: 'hhjoin', cat: '合歡', g: '歡', name: '合歡聖子', desc: '加入合歡宗，成為聖子。', secret: HH, test: (st, f) => f.has('hh:join') },
    { id: 'hhlord', cat: '合歡', g: '主', name: '合歡宗主', desc: '取代合歡宗主。', secret: HH, test: (st, f) => f.has('hh:lord') },
    { id: 'ding', cat: '合歡', g: '沉', name: '溫柔鄉', desc: '淪為合歡宗仙子的鼎爐。', secret: HH, test: st => ended(st, 'ding') },
    // v2.0.0 佛門
    { id: 'fanyin', cat: '佛門', g: '梵', name: '梵音入耳', desc: '用菩提珠破境時聽見梵音。', secret: '善有善報，報在一串珠子上。', test: (st, f) => f.has('fanyin') },
    { id: 'sheli', cat: '佛門', g: '舍', name: '結成舍利', desc: '佛門弟子結丹，成為正佛。', secret: FOS, test: (st, f) => f.has('fo:zheng') },
    { id: 'xuesheli', cat: '佛門', g: '血', name: '血舍利', desc: '佛門弟子結丹時入魔，成為魔佛。', secret: FOS, test: (st, f) => f.has('fo:mo') },
    { id: 'jimie', cat: '佛門', g: '寂', name: '寂滅', desc: '佛門走到寂滅（大乘）。', secret: FOS, test: st => isFo(st) && st.realm >= 7 },
    { id: 'lidi', cat: '佛門', g: '佛', name: '立地成佛', desc: '以正佛之身飛昇。', secret: FOS, test: st => ended(st, 'up') && isFo(st) && !isDemon(st) },
    { id: 'fomo', cat: '佛門', g: '念', name: '佛魔一念', desc: '以魔佛之身飛昇。', secret: FOS, test: st => ended(st, 'up') && isFo(st) && isDemon(st) },
    { id: 'age', cat: '結局', g: '終', name: '壽終坐化', desc: '壽元耗盡，坐化一次。', test: st => ended(st, 'age') },
    { id: 'qi', cat: '結局', g: '魔', name: '走火入魔', desc: '在煉氣期道心崩毀。', test: st => ended(st, 'qi') },
    { id: 'close', cat: '結局', g: '劫', name: '功虧一簣', desc: '在渡劫期坐化，或在天劫中肉身被毀。', test: (st, f) => (ended(st, 'age') && st.end.realm === 8) || f.has('tribfall') },
    { id: 'jie', cat: '結局', g: '解', name: '兵解轉世', desc: '天劫失敗後，沒有奪舍，就此兵解。', test: st => ended(st, 'jie') && !st.duo },
    { id: 'butian', cat: '結局', g: '補', name: '補天', desc: '以一身道果補上天缺。', secret: FIN, test: st => !!(st.end && st.end.fin === 'butian') },
    { id: 'sitian', cat: '結局', g: '裂', name: '撕天', desc: '以魔證道，撕開天缺。', secret: FIN, test: st => !!(st.end && st.end.fin === 'sitian') },
    { id: 'fall', cat: '道心', g: '碎', name: '道心破碎', desc: '第一次跌落境界。', test: (st, f) => f.has('fall') },
    { id: 'back', cat: '道心', g: '回', name: '浪子回頭', desc: '跌境之後，重返原本的境界。', test: (st, f) => f.has('back') && !st.duo },
    { id: 'demon', cat: '道心', g: '斬', name: '斬卻心魔', desc: '直面心魔（或直視往事），並且勝出。', test: (st, f) => f.has('demon:good') },
    { id: 'mirror', cat: '物品', g: '鏡', name: '天機在握', desc: '得到天機鏡。', test: (st, f) => f.has('gain:mirror') },
    { id: 'fix', cat: '物品', g: '圓', name: '破鏡重圓', desc: '請煉器師修好天機鏡。', test: (st, f) => f.has('fix:mirror') },
    { id: 'fate', cat: '物品', g: '逆', name: '逆天改命', desc: '帶著天機鏡行逆天之舉，並且賭贏。', test: (st, f) => f.has('fate:good:seer') },
    { id: 'shatter', cat: '物品', g: '花', name: '鏡花水月', desc: '天機鏡碎了。', test: (st, f) => f.has('break:mirror') },
    { id: 'sell', cat: '物品', g: '沽', name: '待價而沽', desc: '把天機鏡賣給黑市掮客。', test: (st, f) => f.has('sell') },
    { id: 'bodhi', cat: '物品', g: '珠', name: '菩提有緣', desc: '得到菩提珠。', secret: '善有善報，報在一串珠子上。', test: (st, f) => f.has('gain:bodhi') },
    { id: 'bodhiuse', cat: '物品', g: '悟', name: '一念破境', desc: '捏碎菩提珠，直接晉升下一個境界。', secret: '善有善報，報在一串珠子上。', test: (st, f) => f.has('bodhi:use') },
    { id: 'bodhiguard', cat: '物品', g: '護', name: '菩提護道', desc: '衝關失敗時，菩提珠替你擋下了反噬。', secret: '善有善報，報在一串珠子上。', test: (st, f) => f.has('bodhi:guard') },
    { id: 'taie', cat: '物品', g: '阿', name: '太阿在手', desc: '得到太阿劍。', secret: '名劍擇主：打一場硬仗，或相信來世。', test: (st, f) => f.has('gain:taie') },
    { id: 'rare', cat: '物品', g: '緣', name: '天降機緣', desc: '遇上高兩階的丹藥、靈藥或功法。', test: (st, f) => f.has('rare') },
    { id: 'pig', cat: '因果', g: '豬', name: '橘豬報恩', desc: '等到落水的橘豬回來報恩。', secret: '善待一頭掉進水裡的豬。', test: (st, f) => f.has('chain:c_pig') },
    { id: 'karma', cat: '因果', g: '因', name: '善有善報', desc: '一世之中，等到三段善因結出的果。', test: st => KIND.filter(k => st.log && st.log['chain:' + k]).length >= 3 },
    { id: 'evil', cat: '因果', g: '狠', name: '心狠手辣', desc: '做下傷天害理的事：殺人奪寶、屠村滅口、夜襲凡人……', secret: '有些事，修仙之人不該做。', test: (st, f) => f.has('evil') },
    { id: 'broke', cat: '因果', g: '空', name: '身無分文', desc: '靈石花到一顆不剩。', test: st => st.stone <= 0 },
    { id: 'rich', cat: '因果', g: '富', name: '富甲一方', desc: '靈石存滿。', test: st => st.stone >= 100 },
    { id: 'life2', cat: '輪迴', g: '輪', name: '再入輪迴', desc: '第一次轉世重修。', test: st => st.life >= 2 },
    { id: 'dark1', cat: '輪迴', g: '憶', name: '前塵往事', desc: '轉世之後，想起第一段前世記憶。', secret: NEXT, test: st => !!(st.dark && st.dark.got.length) },
    { id: 'dark4', cat: '輪迴', g: '果', name: '前世今生', desc: '想起全部前世記憶，接上前世道果。', secret: NEXT, test: (st, f) => f.has('leap') },
    { id: 'miss', cat: '輪迴', g: '過', name: '擦肩而過', desc: '錯過接上前世的機會。', secret: NEXT, test: (st, f) => f.has('dark:miss') },
    { id: 'taieback', cat: '輪迴', g: '歸', name: '劍歸故主', desc: '轉世後在鑄劍坊認出前世的太阿劍。', secret: NEXT, test: (st, f) => f.has('taie:dark') },
    { id: 'duo', cat: '輪迴', g: '奪', name: '借屍還魂', desc: '天劫失敗後奪舍重修。', secret: '天劫失敗，未必就是盡頭。', test: (st, f) => f.has('duo') },
    { id: 'duoup', cat: '輪迴', g: '再', name: '二世飛昇', desc: '以奪舍之身渡劫飛昇。', secret: '天劫失敗，未必就是盡頭。', test: (st, f) => f.has('duo:up') },
  ];
  function achCheck(st, facts) {
    const f = new Set(facts || []);
    return ACH.filter(a => { try { return !!a.test(st, f); } catch (e) { return false; } }).map(a => a.id);
  }

  function bars(st) {
    return { x: st.xiu / 100, l: st.pool / lifeCap(st), s: st.stone / 100, d: Math.max(0, st.dao) / 100 };
  }

  const API = { REALMS, CFG, ITEMS, RANKS, DEMON_TITLE, ACH, ACH_CATS, cap, grant, per, perOf, cardsOf, lifeCap, setData, newGame, rebirth, advance, view, choose,
    choiceOf, optFor, evOf, effOf, outcomes, bars, dots, bag, memo, roleName, realmName, titleOf, isDemon, achCheck, fmt, examP, carryOf, stepDown,
    canUseBodhi, useBodhi, canGain, tribN, fightP, epitaph, cleanName,
    TITLES, TBY, CAMP, RANK_T, RANK_W, titleInfo, callName, fullName, campOf, eligible, inheritCands, bondList, BOND, PLACE, KEEP,
    SECTS, SECT_IDS, FO_REALM, SCROLLS, OPEN, TIER_NAME, mkWorld, worldStart, sectId, isFo, rankName, rName, joinSect, retroSects, whoOk,
    devSet, devGain, devAscend, devDemon, devOrtho, devHehuan, devDuo, devSp, devSect, devWen, devFo, devEvo, devEv, devFin, devFinUp, devUnl, EVO_HINT };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.XX = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
