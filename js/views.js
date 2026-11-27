// 페이지 렌더링
const Views = (() => {
  const S = () => Store.get();
  const posLabel = { n: '명사', v: '동사', i: 'い형용사', na: 'な형용사', adv: '부사', k: '가타카나' };

  // ---------- 공통 컴포넌트 ----------
  const filterBar = (o = {}) => {
    const f = S().settings.filter;
    return `<div class="filter-bar">
      ${o.noLv ? '' : `<label>레벨 <select data-f="lv"><option value="all">전체</option><option value="N4" ${f.lv === 'N4' ? 'selected' : ''}>N4 (기초)</option><option value="N3" ${f.lv === 'N3' ? 'selected' : ''}>N3</option></select></label>`}
      ${o.noD ? '' : `<label>난이도 <select data-f="d"><option value="0">전체</option><option value="1" ${+f.d === 1 ? 'selected' : ''}>★ 기초</option><option value="2" ${+f.d === 2 ? 'selected' : ''}>★★ 기본</option><option value="3" ${+f.d === 3 ? 'selected' : ''}>★★★ 응용</option></select></label>`}
      ${o.n ? `<label>문항 수 <select data-f="n">${[10, 20, 30, 50].map(n => `<option ${+f.n === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
      ${o.extra || ''}
    </div>`;
  };
  const readFilter = (root) => {
    const f = { ...S().settings.filter };
    U.$$('[data-f]', root).forEach(s => f[s.dataset.f] = s.dataset.f === 'lv' ? s.value : +s.value);
    Store.setSetting('filter', f);
    return f;
  };
  const tabs = (items, cur) => `<div class="tabs">${items.map(([k, l]) => `<button class="tab ${k === cur ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>`;
  const bindTabs = (root, fn) => U.$$('.tab', root).forEach(b => b.onclick = () => fn(b.dataset.tab));
  const ttsBtn = (text) => `<button class="icon-btn tts" data-say="${U.esc(text)}" title="발음 듣기">🔊</button>`;
  const bindTTS = (root) => U.$$('[data-say]', root).forEach(b => b.onclick = (e) => { e.stopPropagation(); TTS.say(b.dataset.say); });
  const areaBars = () => {
    const a = Store.areaStats();
    return Object.entries(AREAS).map(([k, l]) => { const v = a[k] || { c: 0, t: 0 }; return Quiz.bar(l, v.c, v.t); }).join('');
  };

  // ---------- 대시보드 ----------
  const dashboard = (root) => {
    const s = S(); const day = Store.planDay(); const today = Store.today();
    const due = Store.dueList().length; const wrongN = Store.activeWrong().length;
    const a = Store.areaStats();
    const ranked = Object.keys(AREAS).map(k => ({ k, v: a[k] })).filter(x => x.v && x.v.t >= 5).sort((x, y) => x.v.c / x.v.t - y.v.c / y.v.t);
    const weakest = ranked[0];
    let planHTML;
    if (!day) {
      planHTML = `<div class="card hero">
        <h2>🔥 1주 집중모드</h2>
        <p>7일 동안 <b>문자·어휘 → 문법 → 독해 → 청해 → 모의시험</b>까지 완주하는 집중 커리큘럼입니다.<br>
        독해가 약한 학습자를 기준으로 <b>매일 독해 훈련</b>이 포함되어 있고, 틀린 문제는 자동으로 반복 학습됩니다.</p>
        <div class="days-strip">${DATA.plan.map(d => `<div class="dchip"><b>Day ${d.day}</b><span>${d.title}</span></div>`).join('')}</div>
        <div class="btn-row"><button class="btn primary big" id="startPlan">오늘부터 1주 집중모드 시작</button><a class="btn" href="#/run/diag">먼저 진단 테스트만 보기</a></div>
      </div>`;
    } else {
      const d = DATA.plan[day - 1];
      const done = d.tasks.filter((t, i) => s.plan.done[`d${day}-${i}`]).length;
      planHTML = `<div class="card hero">
        <div class="hero-top"><div><div class="muted">1주 집중모드 · 시작일 ${s.plan.start}</div><h2>Day ${day} / 7 — ${d.title}</h2><div class="focus">🎯 ${d.focus}</div></div>
        <div class="ring" style="--p:${U.pct(done, d.tasks.length)}"><span>${done}/${d.tasks.length}</span></div></div>
        <div class="days-strip">${DATA.plan.map(x => { const n = x.tasks.filter((t, i) => s.plan.done[`d${x.day}-${i}`]).length; return `<a class="dchip ${x.day === day ? 'cur' : ''} ${n === x.tasks.length ? 'done' : ''}" href="#/plan"><b>Day ${x.day}</b><span>${n}/${x.tasks.length}</span></a>`; }).join('')}</div>
        ${taskList(d, day)}
      </div>`;
    }
    const last = s.mocks.slice(-3).reverse();
    root.innerHTML = `
      ${planHTML}
      <div class="grid">
        <div class="card">
          <h3>📅 오늘의 학습</h3>
          <div class="stat-row"><div class="stat"><b>${today.t}</b><span>푼 문제</span></div><div class="stat"><b>${U.pct(today.c, today.t)}%</b><span>정답률</span></div><div class="stat"><b>${Store.streak()}</b><span>연속 학습일</span></div></div>
          <a class="btn ${due ? 'primary' : ''} block" href="#/review">🔁 복습할 문제 ${due}개 ${wrongN ? `<small>(오답노트 ${wrongN})</small>` : ''}</a>
        </div>
        <div class="card">
          <h3>📊 영역별 정답률</h3>
          <div class="type-bars">${areaBars()}</div>
          <p class="muted sm">${weakest ? `가장 약한 영역: <b>${AREAS[weakest.k]}</b> → <a href="#/run/weak">약점 집중 퀴즈</a>` : '문제를 풀면 약점 영역을 분석해 드립니다.'}</p>
        </div>
        <div class="card">
          <h3>⚡ 빠른 시작</h3>
          <div class="quick">
            <a class="qbtn" href="#/run/diag">🩺<span>진단 테스트</span></a>
            <a class="qbtn" href="#/run/weak">🎯<span>약점 집중</span></a>
            <a class="qbtn" href="#/run/reading-mix">📖<span>독해 연속</span></a>
            <a class="qbtn" href="#/mock">📝<span>모의시험</span></a>
          </div>
        </div>
        <div class="card">
          <h3>📝 최근 모의시험</h3>
          ${last.length ? `<table class="mini-tbl"><tr><th>날짜</th><th>총점</th><th>언어</th><th>독해</th><th>청해</th></tr>${last.map(m => `<tr><td>${m.date.slice(5, 10)}</td><td><b class="${m.pass ? 'ok-t' : 'ng-t'}">${m.total}</b></td><td>${m.sc.gengo}</td><td>${m.sc.dokkai}</td><td>${m.sc.choukai}</td></tr>`).join('')}</table>` : '<p class="muted">아직 응시 기록이 없습니다. Day 6에 실전형 모의시험을 보세요.</p>'}
          <a class="btn block" href="#/mock">모의시험 보기</a>
        </div>
      </div>
      <div class="card">
        <h3>📚 영역별 학습</h3>
        <div class="area-grid">
          <a href="#/vocab" class="area-card moji"><b>문자·어휘</b><span>漢字読み·表記·文脈·言い換え·用法</span><small>${Gen.V.length}단어</small></a>
          <a href="#/kanji" class="area-card moji"><b>한자</b><span>음독·훈독·한자어</span><small>${Gen.K.length}자</small></a>
          <a href="#/grammar" class="area-card grammar"><b>문법</b><span>문법형식·문장배열·글의 문법</span><small>${Gen.G.length}문형</small></a>
          <a href="#/reading" class="area-card reading"><b>독해 ★집중</b><span>전략·단문·중문·장문·정보검색</span><small>${Gen.R.length}지문</small></a>
          <a href="#/listening" class="area-card listening"><b>청해</b><span>과제·포인트·개요·발화·즉시응답</span><small>${Gen.L.length}문제</small></a>
          <a href="#/essentials" class="area-card ess"><b>필수 정리</b><span>경어·자타동사·의성어·조사·시험정보</span></a>
        </div>
      </div>`;
    const sp = U.$('#startPlan', root);
    if (sp) sp.onclick = () => { Store.startPlan(); U.toast('1주 집중모드를 시작합니다! Day 1 화이팅!'); dashboard(root); };
    bindTasks(root, () => dashboard(root));
  };
  const taskList = (d, day) => `<ul class="tasks">${d.tasks.map((t, i) => {
    const k = `d${day}-${i}`; const done = S().plan.done[k];
    return `<li class="${done ? 'done' : ''}"><label><input type="checkbox" data-task="${k}" ${done ? 'checked' : ''}></label><a href="${t.route}">${t.label}</a><span class="min">${t.min}분</span></li>`;
  }).join('')}</ul><div class="muted sm">예상 학습 시간: ${d.tasks.reduce((a, t) => a + t.min, 0)}분 · 퀴즈를 끝까지 풀면 자동으로 체크됩니다.</div>`;
  const bindTasks = (root, re) => U.$$('[data-task]', root).forEach(c => c.onchange = () => { Store.toggleTask(c.dataset.task); re(); });

  // ---------- 7일 플랜 ----------
  const plan = (root) => {
    const day = Store.planDay();
    root.innerHTML = `<div class="page-h"><h1>🗓 1주 집중 플랜</h1>
      <p class="muted">독해가 약한 학습자 기준: 매일 독해 포함 · 접속사/지시어 → 단문 → 중문 → 장문/정보검색 순으로 단계적 강화 · Day 6 모의시험 후 약점 보완</p>
      ${day ? `<button class="btn ghost sm" id="resetPlan">플랜 다시 시작</button>` : `<button class="btn primary" id="startPlan">오늘부터 시작</button>`}</div>
      ${DATA.plan.map(d => `<div class="card day-card ${d.day === day ? 'cur' : ''}"><h3>Day ${d.day} — ${d.title} ${d.day === day ? '<span class="badge warn">오늘</span>' : ''}</h3><div class="focus">🎯 ${d.focus}</div>${taskList(d, d.day)}</div>`).join('')}`;
    const sp = U.$('#startPlan', root); if (sp) sp.onclick = () => { Store.startPlan(); plan(root); };
    const rp = U.$('#resetPlan', root); if (rp) rp.onclick = () => { if (confirm('플랜 진행 상황을 초기화하고 오늘을 Day 1로 다시 시작할까요?')) { Store.startPlan(); plan(root); } };
    bindTasks(root, () => plan(root));
  };

  // ---------- 문자·어휘 ----------
  const vocab = (root, params) => {
    let tab = params.tab || 'list';
    const draw = () => {
      root.innerHTML = `<div class="page-h"><h1>문자·어휘</h1><p class="muted">N4 기초 + N3 핵심 어휘 · 실제 시험 형식(漢字読み·表記·文脈規定·言い換え類義·用法)으로 연습</p></div>
        ${tabs([['list', '📒 단어장'], ['card', '🃏 플래시카드'], ['quiz', '✏️ 유형별 퀴즈']], tab)}<div id="tabBody"></div>`;
      bindTabs(root, t => { tab = t; draw(); });
      const body = U.$('#tabBody', root);
      if (tab === 'list') vocabList(body);
      if (tab === 'card') flashcards(body, 'vocab');
      if (tab === 'quiz') quizBuilder(body, [['yomi', '漢字読み (한자 읽기)'], ['hyoki', '表記 (표기)'], ['ctx', '文脈規定 (문맥)'], ['para', '言い換え類義 (유의어)'], ['usage', '用法 (용법)'], ['mean', '단어 뜻']], ['yomi', 'hyoki', 'ctx'], '문자·어휘 퀴즈');
    };
    draw();
  };
  const vocabList = (body) => {
    body.innerHTML = `${filterBar({ extra: `<label>품사 <select id="pos"><option value="">전체</option>${Object.entries(posLabel).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label><input id="q" placeholder="검색 (일본어/뜻)" class="search">` })}
      <div class="muted sm" id="cnt"></div><div class="vlist" id="vl"></div>`;
    const draw = () => {
      const f = readFilter(body); const pos = U.$('#pos', body).value; const q = U.$('#q', body).value.trim();
      const list = Gen.filt(Gen.V, f).filter(v => (!pos || v.p === pos) && (!q || v.w.includes(q) || v.r.includes(q) || v.m.includes(q)));
      U.$('#cnt', body).textContent = `${list.length}개 단어 · ✓ 표시한 단어 ${list.filter(v => S().known[v.w]).length}개`;
      U.$('#vl', body).innerHTML = list.map(v => `<div class="vrow ${S().known[v.w] ? 'known' : ''}">
        <div class="vw"><ruby>${v.w}<rt>${v.k ? v.r : ''}</rt></ruby></div>
        <div class="vm"><b>${v.m}</b> <span class="badge">${posLabel[v.p]}</span> <span class="badge">${v.lv} ${U.stars(v.d)}</span><div class="vex">${v.ex}<div class="ko">${v.ek}</div></div></div>
        <div class="vact">${ttsBtn(v.w + '。' + v.ex)}<button class="icon-btn" data-known="${U.esc(v.w)}" title="외웠어요">${S().known[v.w] ? '✅' : '⬜'}</button></div>
      </div>`).join('');
      bindTTS(body);
      U.$$('[data-known]', body).forEach(b => b.onclick = () => { const k = b.dataset.known; S().known[k] = !S().known[k]; Store.save(); draw(); });
    };
    U.$$('select, input', body).forEach(e => e.oninput = draw);
    draw();
  };

  // 플래시카드 (어휘/한자 공용)
  const flashcards = (body, kind) => {
    body.innerHTML = `${filterBar({ extra: '<label><input type="checkbox" id="skipKnown" checked> 외운 단어 제외</label>' })}<div id="fc"></div>`;
    let deck = [], i = 0, flipped = false, stat = { k: 0, u: 0 };
    const build = () => {
      const f = readFilter(body); const skip = U.$('#skipKnown', body).checked;
      const src = kind === 'vocab' ? Gen.filt(Gen.V, f).filter(v => !skip || !S().known[v.w]) : Gen.filt(Gen.K, f).filter(k => !skip || !S().known['k:' + k.k]);
      deck = U.shuffle(src); i = 0; flipped = false; stat = { k: 0, u: 0 }; draw();
    };
    const draw = () => {
      const fc = U.$('#fc', body);
      if (!deck.length) { fc.innerHTML = '<div class="card"><p>카드가 없습니다. 필터를 바꾸거나 "외운 단어 제외"를 해제하세요.</p></div>'; return; }
      if (i >= deck.length) { fc.innerHTML = `<div class="card summary"><h3>한 바퀴 완료!</h3><p>알아요 ${stat.k} · 몰라요 ${stat.u} (몰라요 카드는 오답노트에 저장되었습니다)</p><button class="btn primary" id="again">다시 섞기</button></div>`; U.$('#again', fc).onclick = build; return; }
      const c = deck[i];
      const front = kind === 'vocab' ? `<div class="fc-w">${c.w}</div>` : `<div class="fc-w kanji">${c.k}</div>`;
      const back = kind === 'vocab'
        ? `<div class="fc-r">${c.r}</div><div class="fc-m">${c.m}</div><div class="fc-ex">${c.ex}<div class="ko">${c.ek}</div></div>`
        : `<div class="fc-m">${c.m}</div><div class="fc-r">음: ${c.on} / 훈: ${c.kun}</div><div class="fc-ex">${c.exStr}</div>`;
      fc.innerHTML = `<div class="fc-wrap"><div class="muted sm">${i + 1} / ${deck.length}</div>
        <div class="flashcard ${flipped ? 'flipped' : ''}" id="card">${front}${flipped ? `<div class="fc-back">${back}</div>` : '<div class="muted sm">클릭(또는 Space)하여 뒤집기</div>'}</div>
        <div class="btn-row center">${ttsBtn(kind === 'vocab' ? c.w : c.ex.map(e => e.w).join('、'))}<button class="btn ng" id="unk">😵 몰라요</button><button class="btn ok" id="kn">😊 알아요</button></div></div>`;
      bindTTS(fc);
      U.$('#card', fc).onclick = () => { flipped = !flipped; draw(); };
      U.$('#kn', fc).onclick = () => { stat.k++; S().known[kind === 'vocab' ? c.w : 'k:' + c.k] = true; Store.save(); i++; flipped = false; draw(); };
      U.$('#unk', fc).onclick = () => {
        stat.u++;
        const q = kind === 'vocab' ? Gen.meanQ(c) : Gen.pools.kmean({}).find(x => x.id === 'kmean-' + c.k);
        if (q) Store.record(q, false);
        i++; flipped = false; draw();
      };
    };
    const onKey = (e) => {
      if (!document.body.contains(body) || !U.$('#card', body)) { document.removeEventListener('keydown', onKey); return; }
      if (e.key === ' ') { e.preventDefault(); flipped = !flipped; draw(); }
      if (e.key === 'ArrowRight') U.$('#kn', body)?.click();
      if (e.key === 'ArrowLeft') U.$('#unk', body)?.click();
    };
    document.addEventListener('keydown', onKey);
    U.$$('select, input', body).forEach(e => e.onchange = build);
    build();
  };

  // 유형 선택 퀴즈 빌더
  const quizBuilder = (body, types, defaults, title, o = {}) => {
    body.innerHTML = `<div class="card">
      <h3>문제 유형 선택</h3>
      <div class="chk-grid">${types.map(([k, l]) => `<label class="chk"><input type="checkbox" value="${k}" ${defaults.includes(k) ? 'checked' : ''}> ${l} <span class="muted sm">${accText(k)}</span></label>`).join('')}</div>
      ${filterBar({ n: true, noLv: o.noLv, noD: o.noD })}
      <button class="btn primary big" id="go">퀴즈 시작</button>
      <p class="muted sm">틀린 문제는 오답노트에 자동 저장되어 10분 → 1일 → 2일 → 4일 간격으로 다시 출제됩니다.</p>
    </div>`;
    U.$('#go', body).onclick = () => {
      const sel = U.$$('.chk input:checked', body).map(c => c.value);
      if (!sel.length) return U.toast('유형을 하나 이상 선택하세요.');
      const f = readFilter(body);
      const make = () => Gen.mix(sel, f.n, f);
      Quiz.run(body, make(), { title, again: make });
    };
  };
  const accText = (t) => { const s = S().stats[t]; return s && s.t ? `(${U.pct(s.c, s.t)}% · ${s.t}회)` : ''; };

  // ---------- 한자 ----------
  const kanji = (root, params) => {
    let tab = params.tab || 'grid';
    const draw = () => {
      root.innerHTML = `<div class="page-h"><h1>한자</h1><p class="muted">N4·N3 핵심 한자 ${Gen.K.length}자 · 음독/훈독과 대표 한자어</p></div>
        ${tabs([['grid', '🈶 한자표'], ['card', '🃏 카드'], ['quiz', '✏️ 퀴즈']], tab)}<div id="tabBody"></div>`;
      bindTabs(root, t => { tab = t; draw(); });
      const body = U.$('#tabBody', root);
      if (tab === 'grid') kanjiGrid(body);
      if (tab === 'card') flashcards(body, 'kanji');
      if (tab === 'quiz') quizBuilder(body, [['kmean', '한자 뜻'], ['kyomi', '한자어 읽기']], ['kmean', 'kyomi'], '한자 퀴즈');
    };
    draw();
  };
  const kanjiGrid = (body) => {
    body.innerHTML = `${filterBar()}<div class="kgrid" id="kg"></div><div id="kd"></div>`;
    const draw = () => {
      const f = readFilter(body);
      U.$('#kg', body).innerHTML = Gen.filt(Gen.K, f).map(k => `<button class="ktile ${S().known['k:' + k.k] ? 'known' : ''}" data-k="${k.k}"><b>${k.k}</b><small>${k.m.split(' ')[0]}</small></button>`).join('');
      U.$$('.ktile', body).forEach(b => b.onclick = () => {
        const k = Gen.K.find(x => x.k === b.dataset.k);
        U.$('#kd', body).innerHTML = `<div class="card kdetail"><div class="kbig">${k.k}</div><div><h3>${k.m} <span class="badge">${k.lv} ${U.stars(k.d)}</span></h3>
          <p>음독: <b>${k.on}</b> · 훈독: <b>${k.kun}</b></p><ul>${k.ex.map(e => `<li>${e.w}（${e.r}）${ttsBtn(e.w)}</li>`).join('')}</ul></div></div>`;
        bindTTS(body); U.$('#kd', body).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    };
    U.$$('select', body).forEach(e => e.onchange = draw);
    draw();
  };

  // ---------- 문법 ----------
  const grammar = (root, params) => {
    let tab = params.tab || 'list';
    const draw = () => {
      root.innerHTML = `<div class="page-h"><h1>문법</h1><p class="muted">N4 복습 ${Gen.G.filter(g => g.lv === 'N4').length}개 + N3 ${Gen.G.filter(g => g.lv === 'N3').length}개 문형 · 文法形式の判断·文の組み立て·文章の文法</p></div>
        ${tabs([['list', '📘 문형 정리'], ['quiz', '✏️ 유형별 퀴즈']], tab)}<div id="tabBody"></div>`;
      bindTabs(root, t => { tab = t; draw(); });
      const body = U.$('#tabBody', root);
      if (tab === 'list') grammarList(body);
      if (tab === 'quiz') quizBuilder(body, [['gform', '文法形式の判断 (빈칸 문법)'], ['order', '文の組み立て (★ 문장 배열)'], ['bunsho', '文章の文法 (글의 문법)'], ['keigo', '敬語 (경어)'], ['jita', '自動詞・他動詞'], ['part', '助詞 (조사)']], ['gform', 'order'], '문법 퀴즈');
    };
    draw();
  };
  const grammarList = (body) => {
    body.innerHTML = `${filterBar({ extra: '<input id="q" class="search" placeholder="검색 (예: ばかり, ~덕분에)">' })}<div id="gl"></div>`;
    const draw = () => {
      const f = readFilter(body); const q = U.$('#q', body).value.trim();
      const list = Gen.filt(Gen.G, f).filter(g => !q || g.p.includes(q) || g.m.includes(q) || g.ex.includes(q));
      U.$('#gl', body).innerHTML = list.map(g => `<details class="gitem"><summary><b class="gp">${g.p}</b> <span>${g.m}</span> <span class="badge">${g.lv} ${U.stars(g.d)}</span> <span class="muted sm">${accFor('gform-' + g.id)}</span></summary>
        <div class="gbody"><div class="muted">접속: ${g.conn}</div><div class="gex">${g.ex} ${ttsBtn(g.ex)}<div class="ko">${g.exk}</div></div><div class="tip">💡 ${g.exp}</div>
        <button class="btn sm" data-gq="${g.id}">이 문형 문제 풀기</button></div></details>`).join('') || '<p class="muted">검색 결과가 없습니다.</p>';
      bindTTS(body);
      U.$$('[data-gq]', body).forEach(b => b.onclick = () => Quiz.run(body, [Gen.gformQ(Gen.G[+b.dataset.gq])], { title: '문형 확인' }));
    };
    U.$$('select, input', body).forEach(e => e.oninput = draw);
    draw();
  };
  const accFor = (id) => { const w = S().wrong[id]; return w ? (w.mastered ? '✅ 극복' : `❗ 오답 ${w.n}회`) : ''; };

  // ---------- 독해 ----------
  const reading = (root) => {
    const rec = S().reading;
    const groups = ['短文', '中文', '長文', '情報検索'];
    const desc = { '短文': '150~200자 · 1문제 · 목표 2~3분', '中文': '350자 · 3문제 · 목표 5~6분', '長文': '550자 · 4문제 · 목표 8~10분', '情報検索': '600자 · 2문제 · 목표 6분' };
    const a = Store.areaStats().reading;
    root.innerHTML = `<div class="page-h"><h1>독해 <span class="badge warn">집중 영역</span></h1>
      <p class="muted">독해가 약한 학습자를 위한 단계별 훈련: 후리가나·문장별 번역·접속사/지시어 하이라이트·근거 문장 표시·타이머</p></div>
      <div class="grid">
        <a class="card link-card" href="#/reading/strategy"><h3>🧭 독해 전략 6가지</h3><p class="muted">4단계 루틴, 정답 위치 신호, 유형별 공략, 오답 함정, 시간 배분</p></a>
        <div class="card"><h3>🔗 기초 드릴</h3><p class="muted">글의 흐름을 잡는 핵심 스킬</p><div class="btn-row"><a class="btn" href="#/run/conn">접속사 드릴 (${DATA.conn.length})</a><a class="btn" href="#/run/demo">지시어 드릴 (${DATA.demo.length})</a></div></div>
        <div class="card"><h3>📈 내 독해 실력</h3>${a ? Quiz.bar('독해 정답률', a.c, a.t) : '<p class="muted">아직 기록이 없습니다.</p>'}<a class="btn block" href="#/run/reading-mix">독해 문제 연속 풀이</a></div>
      </div>
      ${groups.map(g => `<div class="card"><h3>${g} <span class="muted sm">${desc[g]}</span></h3><div class="plist">${Gen.R.filter(p => p.type === g).map(p => {
        const r = rec[p.id];
        return `<a class="pitem" href="#/reading/${p.id}"><div><b>${p.title}</b><div class="muted sm">${p.lv} ${U.stars(p.d)} · ${p.qs.length}문제 · 목표 ${U.fmtTime(p.target)}</div></div>
          <div class="prec">${r ? `<span class="${r.lastScore === r.total ? 'ok-t' : 'ng-t'}">${r.lastScore}/${r.total}</span><small>${r.lastSec ? U.fmtTime(r.lastSec) : ''} · ${r.tries}회</small>` : '<span class="muted sm">미학습</span>'}</div></a>`;
      }).join('')}</div></div>`).join('')}`;
  };
  const strategy = (root) => {
    root.innerHTML = `<div class="page-h"><h1>🧭 독해 전략</h1><p class="muted">독해 점수는 "읽는 방법"을 바꾸면 가장 빨리 오릅니다.</p></div>
      ${DATA.readingStrategy.map(s => `<div class="card strat"><h3>${s.t}</h3><ul>${s.b.map(b => `<li>${b}</li>`).join('')}</ul></div>`).join('')}
      <div class="btn-row"><a class="btn primary" href="#/run/conn">접속사 드릴로 연습</a><a class="btn" href="#/reading/r3">단문 지문으로 적용해 보기</a><a class="btn ghost" href="#/reading">독해 목록</a></div>`;
    Store.completeRoute('#/reading/strategy');
  };

  // 지문 학습 화면
  const reader = (root, id) => {
    const p = Gen.byId(Gen.R, id);
    if (!p) { root.innerHTML = '<p>지문을 찾을 수 없습니다.</p>'; return; }
    const set = S().settings;
    const st = { furi: set.furi, trans: set.trans, hl: set.hl, ev: null };
    let timerOn = false, sec = 0, tId = null, graded = false;
    const answers = p.qs.map(() => -1);
    const list = Gen.R; const ix = list.indexOf(p); const nextP = list[ix + 1];
    window.__cleanup = () => { clearInterval(tId); TTS.stop(); };

    root.innerHTML = `<div class="page-h"><a href="#/reading" class="muted">← 독해 목록</a><h1>${p.title} <span class="badge">${p.type}</span> <span class="badge">${p.lv} ${U.stars(p.d)}</span></h1></div>
      <div class="reader-tools card">
        <div class="steps"><span class="muted sm">학습 단계:</span>
          <button class="btn sm" data-step="1" title="후리가나+번역+하이라이트">1단계 정독</button>
          <button class="btn sm" data-step="2" title="번역 끄고 흐름 파악">2단계 구조파악</button>
          <button class="btn sm" data-step="3" title="도움 없이 타이머">3단계 실전</button></div>
        <div class="toggles">
          <label><input type="checkbox" id="tFuri"> 후리가나</label>
          <label><input type="checkbox" id="tTrans"> 문장별 번역</label>
          <label><input type="checkbox" id="tHl"> <span class="hl-conn">접속사</span>·<span class="hl-dem">지시어</span>·<span class="hl-op">주장</span> 표시</label>
          <button class="btn sm" id="tts">🔊 본문 듣기</button>
          <span class="timer-box"><button class="btn sm" id="timerBtn">⏱ 타이머 시작</button> <b id="tm">0:00</b> <span class="muted sm">/ 목표 ${U.fmtTime(p.target)}</span></span>
        </div>
      </div>
      <div class="reader">
        <div class="card" id="pbox"></div>
        <details class="card words" ${st.trans ? 'open' : ''}><summary>📌 핵심 어휘 (${p.words.length})</summary><ul>${p.words.map(w => `<li><b>${w[0]}</b>（${w[1]}） ${w[2]}</li>`).join('')}</ul></details>
        <div class="card" id="qbox"></div>
      </div>`;
    const drawP = () => { U.$('#pbox', root).innerHTML = Ref.passage(p, st); };
    const drawQ = () => {
      U.$('#qbox', root).innerHTML = `<h3>問題</h3>${p.qs.map((q, qi) => {
        const ok = graded && answers[qi] === q.a;
        return `<div class="rq ${graded ? (ok ? 'ok' : 'ng') : ''}"><div class="rq-q"><b>問${qi + 1}</b> ${U.ruby(q.q)}</div>
          <div class="opts wide">${q.o.map((o, oi) => `<button class="opt ${answers[qi] === oi ? 'sel' : ''} ${graded && oi === q.a ? 'correct' : ''} ${graded && answers[qi] === oi && oi !== q.a ? 'wrong' : ''}" data-q="${qi}" data-o="${oi}" ${graded ? 'disabled' : ''}><span class="n">${oi + 1}</span><span class="t">${U.ruby(o)}</span></button>`).join('')}</div>
          ${!graded ? `<button class="btn ghost sm" data-hint="${qi}">💡 힌트: 어디를 봐야 할까?</button><div class="hint" id="hint${qi}"></div>` : `<div class="fb ${ok ? 'ok' : 'ng'}"><div class="fb-h">${ok ? '⭕ 정답' : `❌ 정답은 ${q.a + 1}번`}</div><div class="fb-b">${U.ruby(q.exp)}</div><div class="tip">💡 ${q.hint}</div>${q.ev ? `<button class="btn sm" data-ev="${qi}">📍 근거 문장 보기</button>` : ''}</div>`}
        </div>`;
      }).join('')}
      <div class="btn-row">${!graded ? '<button class="btn primary big" id="grade">채점하기</button>' : `<button class="btn" id="retry">다시 풀기</button>${nextP ? `<a class="btn primary" href="#/reading/${nextP.id}">다음 지문 ▶ ${nextP.title}</a>` : ''}<a class="btn ghost" href="#/reading">목록</a>`}</div>`;
      U.$$('[data-o]', root).forEach(b => b.onclick = () => { answers[+b.dataset.q] = +b.dataset.o; drawQ(); });
      U.$$('[data-hint]', root).forEach(b => b.onclick = () => { U.$('#hint' + b.dataset.hint, root).innerHTML = `<div class="tip">${p.qs[+b.dataset.hint].hint}</div>`; });
      U.$$('[data-ev]', root).forEach(b => b.onclick = () => { st.ev = p.qs[+b.dataset.ev].ev; drawP(); U.$('.sent.ev', root)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      const g = U.$('#grade', root);
      if (g) g.onclick = () => {
        if (answers.some(a => a < 0) && !confirm('답하지 않은 문제가 있습니다. 채점할까요?')) return;
        graded = true; clearInterval(tId); timerOn = false;
        const qs = Gen.readingQs(p);
        let score = 0;
        p.qs.forEach((q, qi) => { const ok = answers[qi] === q.a; if (ok) score++; const gq = qs[qi]; Store.record(gq, ok); });
        Store.recordReading(p.id, sec, score, p.qs.length);
        Store.completeRoute('#/reading/' + p.id);
        drawQ(); U.$('#timerBtn', root).textContent = '⏱ 타이머 시작';
        U.toast(`${score} / ${p.qs.length} 정답 ${sec ? '· 소요 ' + U.fmtTime(sec) + (sec > p.target ? ' (목표 초과)' : ' (목표 달성!)') : ''}`);
      };
      const r = U.$('#retry', root);
      if (r) r.onclick = () => { graded = false; answers.fill(-1); st.ev = null; sec = 0; U.$('#tm', root).textContent = '0:00'; drawP(); drawQ(); };
    };
    const syncToggles = () => { U.$('#tFuri', root).checked = st.furi; U.$('#tTrans', root).checked = st.trans; U.$('#tHl', root).checked = st.hl; };
    U.$('#tFuri', root).onchange = (e) => { st.furi = e.target.checked; drawP(); };
    U.$('#tTrans', root).onchange = (e) => { st.trans = e.target.checked; drawP(); };
    U.$('#tHl', root).onchange = (e) => { st.hl = e.target.checked; drawP(); };
    U.$$('[data-step]', root).forEach(b => b.onclick = () => {
      const s = +b.dataset.step;
      Object.assign(st, s === 1 ? { furi: true, trans: true, hl: true } : s === 2 ? { furi: true, trans: false, hl: true } : { furi: false, trans: false, hl: false });
      syncToggles(); drawP();
      if (s === 3 && !timerOn) U.$('#timerBtn', root).click();
      U.toast(['', '1단계: 번역과 함께 문장 구조를 이해하세요', '2단계: 접속사·지시어로 흐름을 잡으세요', '3단계: 실전처럼 목표 시간 안에!'][s]);
    });
    U.$('#tts', root).onclick = () => { const segs = p.p.flat().map(s => ({ text: s[0], gap: 200 })); TTS.play(segs); };
    U.$('#timerBtn', root).onclick = (e) => {
      timerOn = !timerOn; e.target.textContent = timerOn ? '⏸ 일시정지' : '⏱ 타이머 시작';
      clearInterval(tId);
      if (timerOn) tId = setInterval(() => { sec++; const el = U.$('#tm', root); if (!el) return clearInterval(tId); el.textContent = U.fmtTime(sec); el.classList.toggle('danger', sec > p.target); }, 1000);
    };
    syncToggles(); drawP(); drawQ();
  };

  // ---------- 청해 ----------
  const listening = (root) => {
    const info = {
      kadai: ['課題理解', '대화를 듣고 "다음에 무엇을 해야 하는지" 고르기', '「まず」「〜前に」「〜てから」 순서 표현에 집중'],
      point: ['ポイント理解', '이유·원인·가장 중요한 것 고르기', '처음 나오는 이유는 함정! 「実は」「一番」 뒤가 정답'],
      gaiyo: ['概要理解', '전체 주제·화자의 의도 파악', '선택지가 없는 상태로 들음 → 메모하며 전체 흐름 파악'],
      hatsuwa: ['発話表現', '상황(그림)에 맞는 말 고르기', '인사·부탁·사과 등 상황 표현 암기'],
      sokuji: ['即時応答', '짧은 말에 대한 적절한 대답', '질문의 의도(부탁/권유/확인/칭찬)를 파악'],
    };
    root.innerHTML = `<div class="page-h"><h1>청해</h1><p class="muted">브라우저 일본어 음성(TTS)으로 재생됩니다. ${TTS.supported ? (TTS.voices().length ? `사용 음성: ${TTS.voices()[0].name} 등 ${TTS.voices().length}개` : '⚠ 일본어 음성이 감지되지 않았습니다. Windows 설정 → 시간 및 언어 → 음성에서 일본어 음성을 추가하거나 Chrome/Edge를 사용하세요.') : '⚠ 이 브라우저는 음성 합성을 지원하지 않습니다.'}</p>
      <div class="btn-row"><button class="btn sm" id="testV">🔊 음성 테스트</button><a class="btn sm ghost" href="#/settings">속도·음성 설정</a></div></div>
      <div class="grid">${Object.entries(info).map(([t, [jp, d, tip]]) => `<div class="card"><h3>${jp} <span class="muted sm">${QTYPES[t].ko}</span></h3><p>${d}</p><div class="tip">💡 ${tip}</div>
        <p class="muted sm">${Gen.L.filter(l => l.type === t).length}문제 ${accText(t)}</p><button class="btn primary" data-lt="${t}">풀기</button></div>`).join('')}</div>
      <div class="btn-row"><a class="btn primary" href="#/run/listen-1">과제·포인트 이해 세트</a><a class="btn primary" href="#/run/listen-2">개요·발화·즉시응답 세트</a></div>`;
    U.$('#testV', root).onclick = () => TTS.play([{ text: 'こんにちは。日本語能力試験の聴解の練習を始めましょう。' }]);
    U.$$('[data-lt]', root).forEach(b => b.onclick = () => { const t = b.dataset.lt; Quiz.run(root, U.shuffle(Gen.pools[t]({})), { title: `청해 · ${QTYPES[t].label}` }); });
  };

  // ---------- 필수 정리 ----------
  const essentials = (root, params) => {
    let tab = params.sub || 'keigo';
    const draw = () => {
      root.innerHTML = `<div class="page-h"><h1>필수 정리</h1><p class="muted">일본어 학습자라면 반드시 알아야 할 항목 + 시험 정보</p></div>
        ${tabs([['keigo', '경어'], ['jita', '자·타동사'], ['gion', '의성어·의태어'], ['part', '조사'], ['exam', '시험 정보']], tab)}<div id="tabBody"></div>`;
      bindTabs(root, t => { tab = t; draw(); });
      const body = U.$('#tabBody', root);
      if (tab === 'keigo') {
        body.innerHTML = `<div class="card"><h3>경어 표 <span class="muted sm">존경어 = 상대를 높임 / 겸양어 = 나를 낮춤</span></h3>
          <div class="tbl-wrap"><table class="info"><thead><tr><th>보통어</th><th>뜻</th><th>존경어 (尊敬語)</th><th>겸양어 (謙譲語)</th></tr></thead><tbody>${DATA.keigo.map(r => `<tr><td><b>${r[0]}</b></td><td>${r[3]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table></div>
          <div class="tip">💡 규칙형: 존경 <b>お＋ます형＋になる</b> (お待ちになる) / 겸양 <b>お＋ます형＋する</b> (お待ちする) / 정중한 부탁 <b>お＋ます형＋ください</b></div>
          <a class="btn primary" href="#/run/keigo">경어 퀴즈</a></div>`;
      }
      if (tab === 'jita') {
        body.innerHTML = `<div class="card"><h3>자동사 · 타동사</h3><p class="muted">자동사: 「〜<b>が</b>」 저절로 그렇게 됨 · 타동사: 「〜<b>を</b>」 누군가 그렇게 함<br>상태: 자동사＋ている (窓が開いている) / 타동사＋てある (窓が開けてある = 누군가 의도적으로 열어 둠)</p>
          <div class="tbl-wrap"><table class="info"><thead><tr><th>자동사 (〜が)</th><th>타동사 (〜を)</th><th>뜻</th><th>예</th></tr></thead><tbody>${DATA.jita.map(r => `<tr><td><b>${r[0]}</b></td><td><b>${r[1]}</b></td><td>${r[5]}</td><td>${r[2]}が${r[3]} / ${r[2]}を${r[4]}</td></tr>`).join('')}</tbody></table></div>
          <a class="btn primary" href="#/run/jita">자·타동사 퀴즈</a></div>`;
      }
      if (tab === 'gion') {
        body.innerHTML = `<div class="card"><h3>의성어 · 의태어 (オノマトペ)</h3><div class="vlist">${DATA.gion.map(g => `<div class="vrow"><div class="vw">${g[0]}</div><div class="vm"><b>${g[1]}</b><div class="vex">${g[2]}<div class="ko">${g[3]}</div></div></div><div class="vact">${ttsBtn(g[2])}</div></div>`).join('')}</div>
          <a class="btn primary" href="#/run/gion">의성어·의태어 퀴즈</a></div>`;
        bindTTS(body);
      }
      if (tab === 'part') {
        body.innerHTML = `<div class="card"><h3>헷갈리는 조사</h3><div class="tbl-wrap"><table class="info"><tbody>
          <tr><td><b>に vs で</b></td><td>존재 장소 に (公園にいる) / 동작 장소 で (公園で遊ぶ)</td></tr>
          <tr><td><b>を (통과·출발)</b></td><td>橋を渡る · 道を歩く · 家を出る · バスを降りる</td></tr>
          <tr><td><b>に (도착·대상)</b></td><td>部屋に入る · バスに乗る · 先生に聞く · 母に似る</td></tr>
          <tr><td><b>が (대상)</b></td><td>日本語が分かる · 音楽が好きだ · 料理ができる · 水が欲しい</td></tr>
          <tr><td><b>で (수단·재료·범위)</b></td><td>バスで行く · 木で作る · 三人で行く · クラスで一番</td></tr>
          <tr><td><b>から vs より</b></td><td>재료(형태 변화) 米から作る · 비교 AよりBのほうが</td></tr>
          </tbody></table></div><a class="btn primary" href="#/run/part">조사 퀴즈</a></div>`;
      }
      if (tab === 'exam') {
        body.innerHTML = DATA.examInfo.map(s => `<div class="card strat"><h3>${s.t}</h3><ul>${s.b.map(b => `<li>${b}</li>`).join('')}</ul></div>`).join('');
        Store.completeRoute('#/essentials/exam');
      }
    };
    draw();
  };

  // ---------- 모의시험 ----------
  const mock = (root) => {
    const ms = S().mocks.slice().reverse();
    root.innerHTML = `<div class="page-h"><h1>📝 모의시험</h1><p class="muted">실제 N3 시험 구성·채점 방식(영역별 60점, 총 180점, 합격 95점 + 과락 19점)을 반영합니다. 문제는 매번 무작위로 구성됩니다.</p></div>
      <div class="grid">
        <div class="card"><h3>미니 모의시험</h3><p>약 40분 · 약 35문항</p><ul class="muted sm"><li>문자·어휘 13문항 (10분)</li><li>문법·독해 약 15문항 (30분)</li><li>청해 6문항</li></ul><button class="btn primary block" data-mock="mini">미니 시작</button></div>
        <div class="card"><h3>실전형 모의시험</h3><p>약 90분 · 약 65문항</p><ul class="muted sm"><li>문자·어휘 26문항 (20분)</li><li>문법·독해 약 35문항 (55분)</li><li>청해 13문항</li></ul><button class="btn primary block" data-mock="full">실전형 시작</button></div>
      </div>
      <div class="card"><h3>응시 기록</h3>${ms.length ? `<table class="mini-tbl full"><tr><th>일시</th><th>종류</th><th>언어지식</th><th>독해</th><th>청해</th><th>총점</th><th>판정</th><th></th></tr>${ms.map((m, i) => `<tr><td>${new Date(m.date).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td><td>${m.kind === 'full' ? '실전형' : '미니'}</td><td>${m.sc.gengo}</td><td>${m.sc.dokkai}</td><td>${m.sc.choukai}</td><td><b>${m.total}</b></td><td class="${m.pass ? 'ok-t' : 'ng-t'}">${m.pass ? '합격권' : '불합격'}</td><td><button class="btn sm ghost" data-res="${ms.length - 1 - i}">분석</button></td></tr>`).join('')}</table>` : '<p class="muted">아직 기록이 없습니다.</p>'}</div>`;
    U.$$('[data-mock]', root).forEach(b => b.onclick = () => {
      const kind = b.dataset.mock;
      Quiz.exam(root, Gen.mock(kind), { kind, title: kind === 'full' ? '실전형 모의시험' : '미니 모의시험' });
    });
    U.$$('[data-res]', root).forEach(b => b.onclick = () => Quiz.result(root, S().mocks[+b.dataset.res], null));
  };

  // ---------- 오답노트 ----------
  const review = (root) => {
    const due = Store.dueList(); const act = Store.activeWrong();
    const mastered = Object.values(S().wrong).filter(w => w.mastered).length;
    const byArea = {};
    act.forEach(w => { const a = (QTYPES[w.q.type] || {}).area || 'moji'; (byArea[a] = byArea[a] || []).push(w); });
    const nextDue = act.filter(w => w.due > Date.now()).sort((a, b) => a.due - b.due)[0];
    root.innerHTML = `<div class="page-h"><h1>🔁 오답노트 · 반복 학습</h1>
      <p class="muted">틀린 문제는 자동 저장되고 <b>10분 → 1일 → 2일 → 4일</b> 간격으로 다시 출제됩니다. 4번 연속 맞히면 "마스터"로 졸업합니다.</p></div>
      <div class="grid">
        <div class="card"><div class="stat-row"><div class="stat"><b>${due.length}</b><span>지금 복습</span></div><div class="stat"><b>${act.length}</b><span>오답노트</span></div><div class="stat"><b>${mastered}</b><span>마스터</span></div></div>
          <button class="btn primary block" id="doDue" ${due.length ? '' : 'disabled'}>지금 복습할 문제 풀기 (${due.length})</button>
          <button class="btn block" id="doAll" ${act.length ? '' : 'disabled'}>오답노트 전체 풀기 (${act.length})</button>
          ${nextDue ? `<p class="muted sm">다음 복습 예정: ${new Date(nextDue.due).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>` : ''}
        </div>
        <div class="card"><h3>영역별 오답</h3>${Object.entries(AREAS).map(([k, l]) => `<div class="bar-row"><div class="bar-l">${l}</div><div class="bar-v"><b>${(byArea[k] || []).length}</b>문제</div>${(byArea[k] || []).length ? `<button class="btn sm" data-area="${k}">이 영역만 풀기</button>` : ''}</div>`).join('')}</div>
      </div>
      ${act.length ? `<div class="card"><h3>오답 목록</h3><div class="wrong-list">${act.sort((a, b) => b.n - a.n).map(w => `<div class="wwrap"><div class="wmeta"><span>틀린 횟수 <b>${w.n}</b></span><span>복습 단계 ${w.box}/${Store.MASTER_BOX - 1}</span><span>${w.due <= Date.now() ? '<b class="ng-t">복습 필요</b>' : '다음: ' + new Date(w.due).toLocaleDateString('ko-KR')}</span><button class="icon-btn" data-del="${U.esc(w.q.id)}" title="삭제">🗑</button></div>${Quiz.wrongItem(w.q)}</div>`).join('')}</div></div>` : '<div class="card"><p>오답노트가 비어 있습니다. 문제를 풀어 보세요! 🎉</p></div>'}`;
    const runList = (list, title, rv) => Quiz.run(root, list.map(w => ({ ...w.q })), { title, review: rv, route: '#/review' });
    U.$('#doDue', root).onclick = () => runList(due, '오답 복습', true);
    U.$('#doAll', root).onclick = () => runList(U.shuffle(act), '오답노트 전체', false);
    U.$$('[data-area]', root).forEach(b => b.onclick = () => runList(byArea[b.dataset.area], `오답 복습 · ${AREAS[b.dataset.area]}`, false));
    U.$$('[data-del]', root).forEach(b => b.onclick = () => { if (confirm('이 문제를 오답노트에서 삭제할까요?')) { Store.removeWrong(b.dataset.del); review(root); } });
  };

  // ---------- 설정 ----------
  const settings = (root) => {
    const s = S().settings;
    const vs = TTS.voices();
    root.innerHTML = `<div class="page-h"><h1>⚙ 설정</h1></div>
      <div class="card settings">
        <h3>표시</h3>
        <label><input type="checkbox" id="sFuri" ${s.furi ? 'checked' : ''}> 독해 지문 후리가나 기본 표시</label>
        <label><input type="checkbox" id="sTrans" ${s.trans ? 'checked' : ''}> 독해 지문 번역 기본 표시</label>
        <label><input type="checkbox" id="sHl" ${s.hl ? 'checked' : ''}> 접속사·지시어·주장 하이라이트 기본 표시</label>
        <h3>음성 (청해·발음)</h3>
        <label>속도 <input type="range" id="sRate" min="0.6" max="1.2" step="0.05" value="${s.rate}"> <b id="rateV">${s.rate}</b></label>
        <label>음성 <select id="sVoice"><option value="">자동 선택</option>${vs.map(v => `<option ${v.name === s.voice ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>
        <label>모의시험 청해 재생 횟수 <select id="sPlays">${[1, 2, 3].map(n => `<option ${n === s.examPlays ? 'selected' : ''}>${n}</option>`).join('')}</select> <span class="muted sm">(실제 시험은 1회)</span></label>
        <button class="btn sm" id="testV">🔊 테스트</button>
        <h3>데이터</h3>
        <p class="muted sm">학습 기록은 이 브라우저(localStorage)에만 저장됩니다. 다른 기기로 옮길 때 내보내기/가져오기를 사용하세요.</p>
        <div class="btn-row"><button class="btn" id="exp">기록 내보내기 (JSON)</button><label class="btn">기록 가져오기<input type="file" id="imp" accept=".json" hidden></label><button class="btn ng" id="rst">모든 기록 초기화</button></div>
      </div>`;
    const bind = (id, k, fn = e => e.target.checked) => U.$(id, root).onchange = (e) => { Store.setSetting(k, fn(e)); };
    bind('#sFuri', 'furi'); bind('#sTrans', 'trans'); bind('#sHl', 'hl');
    U.$('#sRate', root).oninput = (e) => { Store.setSetting('rate', +e.target.value); U.$('#rateV', root).textContent = e.target.value; };
    bind('#sVoice', 'voice', e => e.target.value); U.$('#sVoice', root).addEventListener('change', () => TTS.pickVoice());
    bind('#sPlays', 'examPlays', e => +e.target.value);
    U.$('#testV', root).onclick = () => TTS.play([{ text: '会議は午後二時から、三階の小会議室で行います。' }]);
    U.$('#exp', root).onclick = () => {
      const blob = new Blob([Store.exportData()], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `jlpt-n3-record-${U.dayKey()}.json`; a.click();
    };
    U.$('#imp', root).onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader(); r.onload = () => { try { Store.importData(r.result); U.toast('가져오기 완료'); settings(root); } catch (err) { U.toast('파일 형식이 올바르지 않습니다.'); } }; r.readAsText(f);
    };
    U.$('#rst', root).onclick = () => { if (confirm('모든 학습 기록(통계·오답노트·플랜·모의시험)을 삭제합니다. 계속할까요?')) { Store.reset(); U.toast('초기화되었습니다.'); settings(root); } };
  };

  // ---------- 프리셋 실행 ----------
  const runPreset = (root, key) => {
    const p = Gen.PRESETS[key];
    if (!p) { root.innerHTML = '<p>알 수 없는 학습입니다.</p>'; return; }
    if (key === 'weak') {
      const w = Gen.weak();
      U.toast(`약점 유형: ${w.types.map(t => QTYPES[t].ko).join(', ')}`);
      Quiz.run(root, w.qs, { title: p.title, route: '#/run/' + key, again: () => Gen.weak().qs });
      return;
    }
    Quiz.run(root, p.make(), { title: p.title, route: '#/run/' + key, again: p.make });
  };

  return { dashboard, plan, vocab, kanji, grammar, reading, strategy, reader, listening, essentials, mock, review, settings, runPreset };
})();
