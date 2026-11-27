// 문제 생성기 & 학습 프리셋
const QTYPES = {
  yomi:   { area: 'moji', label: '漢字読み', ko: '한자 읽기' },
  hyoki:  { area: 'moji', label: '表記', ko: '표기' },
  ctx:    { area: 'moji', label: '文脈規定', ko: '문맥 규정' },
  para:   { area: 'moji', label: '言い換え類義', ko: '유의 표현' },
  usage:  { area: 'moji', label: '用法', ko: '용법' },
  mean:   { area: 'moji', label: '語彙の意味', ko: '단어 뜻' },
  kmean:  { area: 'moji', label: '漢字の意味', ko: '한자 뜻' },
  kyomi:  { area: 'moji', label: '漢字語の読み', ko: '한자어 읽기' },
  gion:   { area: 'moji', label: '擬音語・擬態語', ko: '의성어·의태어' },
  gform:  { area: 'grammar', label: '文法形式の判断', ko: '문법 형식' },
  order:  { area: 'grammar', label: '文の組み立て', ko: '문장 배열' },
  bunsho: { area: 'grammar', label: '文章の文法', ko: '글의 문법' },
  keigo:  { area: 'grammar', label: '敬語', ko: '경어' },
  jita:   { area: 'grammar', label: '自動詞・他動詞', ko: '자·타동사' },
  part:   { area: 'grammar', label: '助詞', ko: '조사' },
  rshort: { area: 'reading', label: '内容理解（短文）', ko: '단문' },
  rmid:   { area: 'reading', label: '内容理解（中文）', ko: '중문' },
  rlong:  { area: 'reading', label: '内容理解（長文）', ko: '장문' },
  rinfo:  { area: 'reading', label: '情報検索', ko: '정보검색' },
  conn:   { area: 'reading', label: '接続詞', ko: '접속사' },
  demo:   { area: 'reading', label: '指示語', ko: '지시어' },
  kadai:  { area: 'listening', label: '課題理解', ko: '과제 이해' },
  point:  { area: 'listening', label: 'ポイント理解', ko: '포인트 이해' },
  gaiyo:  { area: 'listening', label: '概要理解', ko: '개요 이해' },
  hatsuwa:{ area: 'listening', label: '発話表現', ko: '발화 표현' },
  sokuji: { area: 'listening', label: '即時応答', ko: '즉시 응답' },
};
const AREAS = { moji: '문자·어휘', grammar: '문법', reading: '독해', listening: '청해' };
const RTYPE = { '短文': 'rshort', '中文': 'rmid', '長文': 'rlong', '情報検索': 'rinfo' };

const Gen = (() => {
  // ---------- 데이터 정규화 ----------
  const V = DATA.vocabRaw.map(([w, r, m, p, lv, d, ex, ek, h]) => ({ w, r, m, p, lv, d, ex, ek, h, k: U.hasKanji(w) }));
  const K = DATA.kanjiRaw.map(([k, on, kun, m, ex, lv, d]) => ({
    k, on, kun, m, lv, d, exStr: ex,
    ex: ex.split('・').map(s => { const mm = s.match(/^(.+)\((.+)\)$/); return mm ? { w: mm[1], r: mm[2] } : null; }).filter(Boolean),
  }));
  const G = DATA.grammarRaw.map(([p, m, conn, ex, exk, q, o, exp, lv, d], i) => ({ id: i, p, m, conn, ex, exk, q, o, exp, lv, d }));
  const R = DATA.reading;
  const L = DATA.listening;
  const byId = (arr, id) => arr.find(x => x.id === id);

  const filt = (arr, f = {}) => arr.filter(x => (!f.lv || f.lv === 'all' || x.lv === f.lv) && (!f.d || +f.d === 0 || x.d === +f.d));

  // 선택지 섞기 (정답 인덱스 유지)
  const fin = (q) => {
    const pairs = q.opts.map((t, i) => ({ t, c: i === q.a }));
    const sh = q.noShuffle ? pairs : U.shuffle(pairs);
    q.opts = sh.map(p => p.t); q.a = sh.findIndex(p => p.c);
    delete q.noShuffle;
    return q;
  };
  const uniq = (arr) => [...new Set(arr)];
  const blank = '<span class="blank">（　　　）</span>';

  // ---------- 문자·어휘 ----------
  const okuriLen = (w) => (w.match(/[぀-ゟ]+$/) || [''])[0].length;
  const yomiPool = (v) => V.filter(x => x.k && x.w !== v.w && x.p === v.p && Math.abs(x.r.length - v.r.length) <= 1 && (okuriLen(v.w) === 0 || x.r.endsWith(v.r.slice(-okuriLen(v.w))))).map(x => x.r);
  const yomiQ = (v) => fin({
    id: `yomi-${v.w}`, type: 'yomi', lv: v.lv, d: v.d,
    inst: '＿＿の言葉の読み方として最もよいものを選びなさい。',
    prompt: v.ex.replace(v.w, `<u>${v.w}</u>`),
    opts: [v.r, ...U.yomiDistractors(v.r, 3, yomiPool(v), okuriLen(v.w))], a: 0,
    exp: `<b>${v.w}</b>（${v.r}）${v.m}<br>${v.ex}<br><span class="ko">${v.ek}</span>`,
  });
  const hyokiQ = (v) => fin({
    id: `hyoki-${v.w}`, type: 'hyoki', lv: v.lv, d: v.d,
    inst: '＿＿の言葉を漢字で書くとき、最もよいものを選びなさい。',
    prompt: v.ex.replace(v.w, `<u>${v.r}</u>`),
    opts: [v.w, ...v.h], a: 0,
    exp: `<b>${v.w}</b>（${v.r}）${v.m}<br><span class="ko">${v.ek}</span>`,
  });
  const ctxQ = (v) => {
    const others = U.shuffle(V.filter(x => x.p === v.p && x.w !== v.w && !v.ex.includes(x.w) && x.m !== v.m));
    const sameD = others.filter(x => Math.abs(x.d - v.d) <= 1);
    const dis = uniq([...sameD, ...others].map(x => x.w)).slice(0, 3);
    return fin({
      id: `ctx-${v.w}`, type: 'ctx', lv: v.lv, d: v.d,
      inst: '（　　）に入れるのに最もよいものを選びなさい。',
      prompt: v.ex.replace(v.w, blank),
      opts: [v.w, ...dis], a: 0,
      exp: `<b>${v.w}</b>（${v.r}）${v.m}<br>${v.ex}<br><span class="ko">${v.ek}</span>`,
    });
  };
  const meanQ = (v) => {
    const dis = uniq(U.shuffle(V.filter(x => x.p === v.p && x.m !== v.m)).map(x => x.m)).slice(0, 3);
    return fin({
      id: `mean-${v.w}`, type: 'mean', lv: v.lv, d: v.d,
      inst: '단어의 뜻으로 알맞은 것을 고르세요.',
      prompt: `<span class="big">${v.w}</span>${v.k ? `<div class="sub">${v.r}</div>` : ''}`,
      opts: [v.m, ...dis], a: 0,
      exp: `<b>${v.w}</b>（${v.r}）${v.m}<br>${v.ex}<br><span class="ko">${v.ek}</span>`,
    });
  };
  const paraQ = (p, i) => fin({
    id: `para-${i}`, type: 'para', lv: p.lv, d: p.d,
    inst: '＿＿に意味が最も近いものを選びなさい。',
    prompt: p.s.replace(/\[\[(.+?)\]\]/, '<u>$1</u>'),
    opts: p.o.slice(), a: 0,
    exp: `${p.s.replace(/\[\[(.+?)\]\]/, '<b>$1</b>')} ≒ <b>${p.o[0]}</b><br><span class="ko">${p.ko}</span>`,
  });
  const usageQ = (u, i) => fin({
    id: `usage-${i}`, type: 'usage', lv: u.lv, d: u.d,
    inst: '次の言葉の使い方として最もよいものを選びなさい。',
    prompt: `<span class="big">${u.w}</span>`,
    opts: u.o.slice(), a: 0, wide: true,
    exp: `정답: ${u.o[0]}<br>${u.exp}`,
  });
  const gionQ = (g) => {
    const [w, m, ex, exk, grp] = g;
    const dis = U.sample(DATA.gion.filter(x => x[4] !== grp && x[0] !== w), 3).map(x => x[0]);
    return fin({
      id: `gion-${w}`, type: 'gion', lv: 'N3', d: 2,
      inst: '（　　）に入れるのに最もよいものを選びなさい。',
      prompt: ex.replace(w, blank),
      opts: [w, ...dis], a: 0,
      exp: `<b>${w}</b> — ${m}<br>${ex}<br><span class="ko">${exk}</span>`,
    });
  };

  // ---------- 한자 ----------
  const kmeanQ = (k) => fin({
    id: `kmean-${k.k}`, type: 'kmean', lv: k.lv, d: k.d,
    inst: '한자의 뜻(음)으로 알맞은 것을 고르세요.',
    prompt: `<span class="big kanji">${k.k}</span>`,
    opts: [k.m, ...U.sample(K.filter(x => x.k !== k.k).map(x => x.m), 3)], a: 0,
    exp: `<b>${k.k}</b> ${k.m}<br>음독: ${k.on} / 훈독: ${k.kun}<br>${k.exStr}`,
  });
  const kyomiQ = (k) => {
    const e = U.pick(k.ex);
    return fin({
      id: `kyomi-${e.w}`, type: 'kyomi', lv: k.lv, d: k.d,
      inst: '한자어의 읽기로 알맞은 것을 고르세요.',
      prompt: `<span class="big">${e.w}</span>`,
      opts: [e.r, ...U.yomiDistractors(e.r, 3, K.flatMap(x => x.ex.map(y => y.r)).filter(y => Math.abs(y.length - e.r.length) <= 1), okuriLen(e.w))], a: 0,
      exp: `<b>${e.w}</b>（${e.r}）<br>「${k.k}」 ${k.m} — 음독: ${k.on} / 훈독: ${k.kun}<br>${k.exStr}`,
    });
  };

  // ---------- 문법 ----------
  const gformQ = (g) => fin({
    id: `gform-${g.id}`, type: 'gform', lv: g.lv, d: g.d,
    inst: '（　　）に入れるのに最もよいものを選びなさい。',
    prompt: g.q.replace('（　）', blank),
    opts: g.o.slice(), a: 0,
    exp: `<b>${g.p}</b> ${g.m}<br><span class="muted">접속: ${g.conn}</span><br>${g.exp}<br>예) ${g.ex} <span class="ko">${g.exk}</span>`,
  });
  const orderQ = (o, i) => {
    const slots = o.c.map((_, j) => j === o.star ? '<span class="slot star">★</span>' : '<span class="slot"></span>').join('');
    return fin({
      id: `order-${i}`, type: 'order', lv: o.lv, d: o.d,
      inst: '次の文の ★ に入る最もよいものを選びなさい。',
      prompt: `${o.pre}${slots}${o.post}`,
      opts: o.c.slice(), a: o.star,
      exp: `${o.pre}${o.c.map((c, j) => j === o.star ? `<b class="ok-t">${c}</b>` : c).join('')}${o.post}<br><span class="ko">${o.ko}</span>`,
    });
  };
  const bunshoQs = (b) => b.qs.map((x, i) => fin({
    id: `bunsho-${b.id}-${i}`, type: 'bunsho', lv: b.lv, d: b.d,
    inst: `文章を読んで、[${i + 1}] に入る最もよいものを選びなさい。`,
    prompt: `<b>[${i + 1}]</b>`, ref: { kind: 'bunsho', id: b.id, blank: i },
    opts: x.o.slice(), a: 0, exp: x.exp,
  }));
  const keigoQs = () => {
    const out = [];
    DATA.keigo.forEach((row, i) => {
      [[1, '尊敬語', '존경어'], [2, '謙譲語', '겸양어']].forEach(([col, jp, ko]) => {
        if (row[col] === '―') return;
        const correct = row[col];
        const pool = uniq([row[3 - col], ...DATA.keigo.filter((r, j) => j !== i).map(r => r[col])]).filter(x => x !== '―' && x !== correct);
        const dis = [];
        if (row[3 - col] !== '―') dis.push(row[3 - col]);
        U.shuffle(pool).forEach(x => { if (dis.length < 3 && !dis.includes(x)) dis.push(x); });
        out.push(fin({
          id: `keigo-${i}-${col}`, type: 'keigo', lv: 'N3', d: 2,
          inst: `「${row[0]}」(${row[3]})の${jp}(${ko})は？`,
          prompt: `<span class="big">${row[0]}</span><div class="sub">${jp}</div>`,
          opts: [correct, ...dis], a: 0,
          exp: `<b>${row[0]}</b> → 존경어: ${row[1]} / 겸양어: ${row[2]}<br><span class="muted">존경어 = 상대(윗사람)의 행동을 높임 / 겸양어 = 나의 행동을 낮춤</span>`,
        }));
      });
    });
    DATA.keigoQ.forEach((k, i) => out.push(fin({
      id: `keigoS-${i}`, type: 'keigo', lv: 'N3', d: 3,
      inst: '（　　）に入れるのに最もよいものを選びなさい。',
      prompt: k.s.replace('（　）', blank), opts: k.o.slice(), a: 0, exp: k.exp,
    })));
    return out;
  };
  const jitaQ = (j, i) => {
    const [ji, ta, noun, jiP, taP, m] = j;
    const useGa = Math.random() < 0.5;
    return fin({
      id: `jita-${i}-${useGa ? 'ga' : 'wo'}`, type: 'jita', lv: 'N4', d: 2,
      inst: '조사(が/を)를 보고 자동사·타동사를 고르세요.',
      prompt: `${noun}${useGa ? '<b>が</b>' : '<b>を</b>'}${blank}。`,
      opts: [jiP, taP], a: useGa ? 0 : 1,
      exp: `「〜が」+ 자동사 <b>${ji}</b> / 「〜を」+ 타동사 <b>${ta}</b> (${m})<br>상태 표현: ${noun}が${jiP.replace(/た$/, 'ている').replace(/だ$/, 'でいる')} / ${noun}が${taP.replace(/た$/, 'てある').replace(/だ$/, 'である')}`,
    });
  };
  const partQ = (p, i) => fin({
    id: `part-${i}`, type: 'part', lv: 'N4', d: 1,
    inst: '（　　）に入る助詞を選びなさい。',
    prompt: p.s.replace('（　）', blank), opts: p.o.slice(), a: 0, exp: p.exp,
  });

  // ---------- 독해 ----------
  const readingQs = (p) => p.qs.map((x, i) => fin({
    id: `r-${p.id}-${i}`, type: RTYPE[p.type], lv: p.lv, d: p.d,
    inst: x.q, prompt: '', ref: { kind: 'reading', id: p.id, ev: x.ev },
    opts: x.o.slice(), a: x.a, wide: true,
    exp: `${x.exp}${x.hint ? `<div class="tip">💡 전략: ${x.hint}</div>` : ''}`,
  }));
  const connQ = (c, i) => fin({
    id: `conn-${i}`, type: 'conn', lv: 'N3', d: 2,
    inst: '（　　）に入れるのに最もよい接続詞を選びなさい。',
    prompt: c.s.replace('（　）', blank), opts: c.o.slice(), a: 0,
    exp: `${c.exp}<br><span class="ko">${c.ko}</span>`,
  });
  const demoQ = (c, i) => fin({
    id: `demo-${i}`, type: 'demo', lv: 'N3', d: 2,
    inst: c.q, prompt: c.s, opts: c.o.slice(), a: 0, wide: true,
    exp: `${c.exp}<div class="tip">💡 지시어는 대부분 바로 앞 문장(또는 앞 문장의 일부)을 가리킵니다. 정답을 지시어 자리에 넣어 읽어 보세요.</div>`,
  });

  // ---------- 청해 ----------
  const listenQ = (l) => fin({
    id: `l-${l.id}`, type: l.type, lv: l.lv, d: l.d,
    inst: l.type === 'hatsuwa' ? '상황을 읽고(듣고), 알맞은 말을 고르세요.' : l.type === 'sokuji' ? '말을 듣고, 알맞은 대답을 고르세요.' : '음성을 듣고 질문에 답하세요.',
    prompt: '', ref: { kind: 'listen', id: l.id },
    opts: l.o.slice(), a: l.a, hideOpts: l.type === 'hatsuwa' || l.type === 'sokuji',
    exp: l.exp,
  });

  // ---------- 프리셋용 묶음 ----------
  const pools = {
    yomi: (f) => filt(V.filter(v => v.k), f).map(yomiQ),
    hyoki: (f) => filt(V.filter(v => v.h), f).map(hyokiQ),
    ctx: (f) => filt(V.filter(v => v.ex.includes(v.w)), f).map(ctxQ),
    mean: (f) => filt(V, f).map(meanQ),
    para: (f) => DATA.paraphrase.map((p, i) => ({ p, i })).filter(x => filt([x.p], f).length).map(x => paraQ(x.p, x.i)),
    usage: (f) => DATA.usage.map((p, i) => ({ p, i })).filter(x => filt([x.p], f).length).map(x => usageQ(x.p, x.i)),
    gion: () => DATA.gion.map(gionQ),
    kmean: (f) => filt(K, f).map(kmeanQ),
    kyomi: (f) => filt(K, f).map(kyomiQ),
    gform: (f) => filt(G, f).map(gformQ),
    order: (f) => DATA.order.map((o, i) => ({ o, i })).filter(x => filt([x.o], f).length).map(x => orderQ(x.o, x.i)),
    bunsho: (f) => filt(DATA.bunsho, f).flatMap(bunshoQs),
    keigo: () => keigoQs(),
    jita: () => DATA.jita.map(jitaQ),
    part: () => DATA.particles.map(partQ),
    conn: () => DATA.conn.map(connQ),
    demo: () => DATA.demo.map(demoQ),
  };
  Object.entries(RTYPE).forEach(([jp, t]) => { pools[t] = (f) => filt(R.filter(p => p.type === jp), f).flatMap(readingQs); });
  ['kadai', 'point', 'gaiyo', 'hatsuwa', 'sokuji'].forEach(t => { pools[t] = (f) => filt(L.filter(l => l.type === t), f).map(listenQ); });

  const take = (type, n, f = {}) => U.sample(pools[type](f), n);
  // 지문 단위로 묶어서 뽑기 (같은 지문의 문제는 연속 출제)
  const takePassages = (jpType, nPassages, f = {}) => U.sample(filt(R.filter(p => p.type === jpType), f), nPassages).flatMap(readingQs);
  const mix = (types, n, f) => {
    const all = types.flatMap(t => pools[t](f));
    return U.sample(all, n);
  };

  // 약점 집중: 정답률이 낮은 유형 + 복습 예정 오답
  const weak = () => {
    const st = Store.get().stats;
    const cand = Object.keys(pools).filter(t => !['kmean'].includes(t));
    const scored = cand.map(t => ({ t, s: st[t] })).filter(x => x.s && x.s.t >= 3).map(x => ({ t: x.t, acc: x.s.c / x.s.t })).sort((a, b) => a.acc - b.acc);
    let types = scored.filter(x => x.acc < 0.85).slice(0, 4).map(x => x.t);
    const fallback = ['rmid', 'conn', 'demo', 'rshort', 'gform', 'ctx'];
    fallback.forEach(t => { if (types.length < 4 && !types.includes(t)) types.push(t); });
    const qs = [];
    types.forEach(t => qs.push(...U.sample(pools[t]({}), t.startsWith('r') && t !== 'rinfo' ? 3 : 4)));
    const due = Store.dueList().slice(0, 5).map(w => w.q);
    return { qs: [...due, ...qs].filter((q, i, arr) => arr.findIndex(x => x.id === q.id) === i), types };
  };

  // 학습 프리셋 (7일 플랜에서 사용)
  const PRESETS = {
    'diag': { title: '진단 테스트', make: () => [
      ...take('yomi', 2, { lv: 'N4' }), ...take('yomi', 2, { lv: 'N3' }), ...take('hyoki', 2, { lv: 'N3' }), ...take('ctx', 2, { lv: 'N3' }),
      ...take('gform', 2, { lv: 'N4' }), ...take('gform', 3, { lv: 'N3' }), ...take('conn', 1),
      ...readingQs(byId(R, 'r3')), ...readingQs(byId(R, 'r6')).slice(0, 2),
      ...take('point', 1), ...take('sokuji', 1), ...take('hatsuwa', 1),
    ]},
    'vocab-n4': { title: 'N4 어휘 퀴즈', make: () => mix(['yomi', 'hyoki', 'ctx', 'mean'], 20, { lv: 'N4' }) },
    'moji-n3': { title: 'N3 한자읽기·표기', make: () => mix(['yomi', 'hyoki'], 20, { lv: 'N3' }) },
    'moji-apply': { title: '문맥규정·유의표현·용법', make: () => [...take('ctx', 8, { lv: 'N3' }), ...take('para', 6), ...take('usage', 4)] },
    'grammar-n4': { title: 'N4 문법 퀴즈', make: () => take('gform', 20, { lv: 'N4' }) },
    'grammar-n3-2': { title: 'N3 문법 ① (★★)', make: () => take('gform', 20, { lv: 'N3', d: 2 }) },
    'grammar-n3-3': { title: 'N3 문법 ② (★★★)', make: () => take('gform', 20, { lv: 'N3', d: 3 }) },
    'order': { title: '문장 배열(並べ替え)', make: () => take('order', 10) },
    'bunsho': { title: '文章の文法', make: () => pools.bunsho({}) },
    'conn': { title: '접속사 드릴', make: () => U.shuffle(pools.conn()) },
    'demo': { title: '지시어 드릴', make: () => U.shuffle(pools.demo()) },
    'keigo': { title: '경어 퀴즈', make: () => take('keigo', 15) },
    'jita': { title: '자·타동사 퀴즈', make: () => take('jita', 12) },
    'gion': { title: '의성어·의태어 퀴즈', make: () => take('gion', 12) },
    'part': { title: '조사 퀴즈', make: () => U.shuffle(pools.part()) },
    'kanji': { title: '한자 퀴즈', make: () => mix(['kmean', 'kyomi'], 20, {}) },
    'listen-1': { title: '청해: 과제이해·포인트이해', make: () => [...pools.kadai({}), ...pools.point({})] },
    'listen-2': { title: '청해: 개요·발화표현·즉시응답', make: () => [...pools.gaiyo({}), ...take('hatsuwa', 4), ...take('sokuji', 6)] },
    'reading-mix': { title: '독해 문제 연속 풀이', make: () => [...takePassages('短文', 2, { lv: 'N3' }), ...takePassages('中文', 1), ...takePassages('長文', 1), ...takePassages('情報検索', 1)] },
    'weak': { title: '약점 집중 퀴즈', make: () => weak().qs },
  };

  // 모의시험 구성
  const mock = (kind) => {
    const full = kind === 'full';
    const f3 = { lv: 'N3' };
    const moji = [
      ...take('yomi', full ? 6 : 3, f3), ...take('yomi', full ? 2 : 1, { lv: 'N4' }), ...take('hyoki', full ? 5 : 3, f3),
      ...take('ctx', full ? 6 : 3, f3), ...take('para', full ? 4 : 2), ...take('usage', full ? 3 : 1),
    ];
    const bun = U.pick(DATA.bunsho);
    const gram = [...take('gform', full ? 10 : 6, f3), ...take('order', full ? 3 : 2), ...(full ? bunshoQs(bun) : [])];
    const read = full
      ? [...takePassages('短文', 3, f3), ...takePassages('中文', 2), ...takePassages('長文', 1), ...takePassages('情報検索', 1)]
      : [...takePassages('短文', 2, f3), ...takePassages('中文', 1), ...takePassages('情報検索', 1)];
    const listen = full
      ? [...take('kadai', 2), ...take('point', 3), ...take('gaiyo', 2), ...take('hatsuwa', 2), ...take('sokuji', 4)]
      : [...take('kadai', 1), ...take('point', 1), ...take('gaiyo', 1), ...take('hatsuwa', 1), ...take('sokuji', 2)];
    return [
      { key: 'moji', name: '言語知識（文字・語彙）', time: (full ? 20 : 10) * 60, qs: moji },
      { key: 'gramread', name: '言語知識（文法）・読解', time: (full ? 55 : 30) * 60, qs: [...gram, ...read] },
      { key: 'listen', name: '聴解', time: 0, qs: listen },
    ];
  };

  return { V, K, G, R, L, byId, filt, pools, take, mix, PRESETS, mock, weak, readingQs, meanQ, yomiQ, gformQ, listenQ };
})();
