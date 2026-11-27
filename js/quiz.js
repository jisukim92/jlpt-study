// 퀴즈 실행기 (연습 모드) + 모의시험 실행기 (시험 모드) + 지문/청해 렌더링
const Ref = (() => {
  // 독해 지문 HTML
  const passage = (p, o = {}) => {
    const set = Store.get().settings;
    const furi = o.furi ?? set.furi, trans = o.trans ?? set.trans, hl = o.hl ?? false;
    const ev = o.ev; // [pi, si] 근거 문장
    const sent = (s, pi, si) => {
      const isEv = ev && ev[0] === pi && ev[1] === si;
      const op = hl && U.isOpinion(s[0]);
      return `<span class="sent${isEv ? ' ev' : ''}${op ? ' hl-op' : ''}" data-p="${pi}" data-s="${si}">${U.rubyHL(s[0], hl)}</span>${trans ? `<span class="tr">${U.esc(s[1])}</span>` : ''}`;
    };
    let html = `<div class="passage ${furi ? '' : 'no-furi'} ${trans ? 'with-tr' : ''}">`;
    html += `<div class="p-title">${U.esc(p.title)} <span class="badge">${p.type}</span></div>`;
    p.p.forEach((para, pi) => { html += `<p>${para.map((s, si) => sent(s, pi, si)).join('')}</p>`; });
    if (p.table) {
      html += `<div class="tbl-wrap"><table class="info"><thead><tr>${p.table.head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${p.table.rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    }
    if (p.notes) html += `<ul class="notes">${p.notes.map((n, i) => `<li>※ ${sent(n, 99, i)}</li>`).join('')}</ul>`;
    html += '</div>';
    return html;
  };
  // 文章の文法 본문
  const bunsho = (b, blankIdx, showKo) => {
    const t = U.esc(b.text).replace(/\[(\d)\]/g, (m, n) => `<span class="bblank${+n - 1 === blankIdx ? ' cur' : ''}">${n}</span>`).replace(/\n/g, '</p><p>');
    return `<div class="passage"><div class="p-title">${U.esc(b.title)}</div><p>${t}</p>${showKo ? `<p class="ko">${U.esc(b.ko)}</p>` : ''}</div>`;
  };
  // 청해 재생용 세그먼트
  const listenSegs = (l, q) => {
    const segs = [];
    const P = TTS.PITCH;
    if (l.type === 'hatsuwa') {
      segs.push({ text: l.intro, pitch: P.N, gap: 600 });
    } else if (l.type === 'sokuji') {
      // 바로 발화
    } else {
      segs.push({ text: l.intro, pitch: P.N, gap: 700 });
    }
    (l.lines || []).forEach(([sp, t]) => segs.push({ text: t, pitch: P[sp] || 1, gap: 250 }));
    if (l.type === 'kadai' || l.type === 'point' || l.type === 'gaiyo') {
      segs.push({ text: l.q, pitch: P.N, gap: 300, rate: 0.9 });
    }
    if (q && (l.type === 'hatsuwa' || l.type === 'sokuji')) {
      q.opts.forEach((o, i) => segs.push({ text: `${i + 1}。${o}`, pitch: P.N, gap: 500 }));
    }
    return segs;
  };
  const script = (l) => {
    const lines = (l.lines || []).map(([sp, t, ko]) => `<div class="line"><b class="sp sp-${sp}">${{ M: '男', F: '女', N: 'ナ' }[sp]}</b><div>${U.esc(t)}<div class="ko">${U.esc(ko)}</div></div></div>`).join('');
    return `<div class="script">${l.intro ? `<div class="line"><b class="sp sp-N">状況</b><div>${U.esc(l.intro)}</div></div>` : ''}${lines}${l.q ? `<div class="line"><b class="sp sp-N">質問</b><div>${U.esc(l.q)}</div></div>` : ''}</div>`;
  };
  return { passage, bunsho, listenSegs, script };
})();

const Quiz = (() => {
  let activeKey = null;
  const detachKey = () => { if (activeKey) document.removeEventListener('keydown', activeKey); activeKey = null; };
  // ---------- 연습 모드 ----------
  // opts: {title, route, review(bool), onDone}
  const run = (root, questions, opts = {}) => {
    TTS.stop();
    if (!questions.length) { root.innerHTML = `<div class="card"><h2>${U.esc(opts.title || '퀴즈')}</h2><p>조건에 맞는 문제가 없습니다. 필터를 바꿔 보세요.</p><a class="btn" href="#/">대시보드로</a></div>`; return; }
    const qs = questions.map(q => ({ ...q }));
    const res = []; // {q, choice, ok}
    let idx = 0, answered = false;
    let showOpts = {};
    let refState = { furi: Store.get().settings.furi, trans: false, hl: false };
    let plays = 0;

    const render = () => {
      const q = qs[idx];
      answered = false; plays = 0;
      const t = QTYPES[q.type] || {};
      root.innerHTML = `
        <div class="quiz">
          <div class="qhead">
            <div class="qtitle">${U.esc(opts.title || '퀴즈')}${opts.review ? ' <span class="badge warn">복습</span>' : ''}</div>
            <div class="qmeta"><span class="badge area-${t.area}">${AREAS[t.area] || ''} · ${t.label}</span> ${q.lv ? `<span class="badge">${q.lv} ${U.stars(q.d || 1)}</span>` : ''} <span class="qnum">${idx + 1} / ${qs.length}</span></div>
            <div class="progress"><div style="width:${idx / qs.length * 100}%"></div></div>
          </div>
          <div class="qbody">
            ${refHTML(q)}
            <div class="qmain">
              <div class="qinst">${U.ruby(q.inst || '')}</div>
              ${q.prompt ? `<div class="qprompt">${U.ruby(q.prompt)}</div>` : ''}
              <div class="opts ${q.wide ? 'wide' : ''}">${q.opts.map((o, i) => `<button class="opt" data-i="${i}"><span class="n">${i + 1}</span><span class="t">${q.hideOpts && !showOpts[q.id] ? '<span class="muted">(음성으로 듣기)</span>' : U.ruby(o)}</span></button>`).join('')}</div>
              ${q.hideOpts ? `<button class="btn ghost sm" id="showOpts">선택지 텍스트 ${showOpts[q.id] ? '숨기기' : '보기 (힌트)'}</button>` : ''}
              <div class="feedback"></div>
              <div class="qnav"><button class="btn ghost" id="quitBtn">그만하기</button><button class="btn primary" id="nextBtn" disabled>${idx === qs.length - 1 ? '결과 보기' : '다음 ▶'}</button></div>
            </div>
          </div>
          <div class="kbd-hint">키보드: 1~4 선택 · Enter 다음 · Space 음성 재생</div>
        </div>`;
      bindRef(q);
      U.$$('.opt', root).forEach(b => b.onclick = () => choose(+b.dataset.i));
      U.$('#nextBtn', root).onclick = next;
      U.$('#quitBtn', root).onclick = () => { TTS.stop(); if (res.length) summary(); else location.hash = '#/'; };
      const so = U.$('#showOpts', root);
      if (so) so.onclick = () => { showOpts[q.id] = !showOpts[q.id]; U.$$('.opt .t', root).forEach((el, i) => el.innerHTML = showOpts[q.id] || answered ? U.ruby(q.opts[i]) : '<span class="muted">(음성으로 듣기)</span>'); so.textContent = `선택지 텍스트 ${showOpts[q.id] ? '숨기기' : '보기 (힌트)'}`; };
      // 청해 자동 재생
      if (q.ref && q.ref.kind === 'listen') setTimeout(() => playListen(q), 400);
    };

    const refHTML = (q) => {
      if (!q.ref) return '';
      if (q.ref.kind === 'reading') {
        const p = Gen.byId(Gen.R, q.ref.id);
        return `<div class="qref"><div class="ref-tools">
          <label><input type="checkbox" data-k="furi" ${refState.furi ? 'checked' : ''}> 후리가나</label>
          <label><input type="checkbox" data-k="trans" ${refState.trans ? 'checked' : ''}> 번역</label>
          <label><input type="checkbox" data-k="hl" ${refState.hl ? 'checked' : ''}> 접속사·지시어 표시</label>
        </div><div class="ref-body">${Ref.passage(p, refState)}</div></div>`;
      }
      if (q.ref.kind === 'bunsho') {
        const b = DATA.bunsho.find(x => x.id === q.ref.id);
        return `<div class="qref"><div class="ref-body">${Ref.bunsho(b, q.ref.blank)}</div></div>`;
      }
      if (q.ref.kind === 'listen') {
        const l = Gen.byId(Gen.L, q.ref.id);
        return `<div class="qref listen"><div class="listen-box">
          <button class="btn primary big-play" id="playBtn">▶ 음성 재생</button>
          <button class="btn ghost" id="stopBtn">■ 정지</button>
          ${l.type === 'hatsuwa' ? `<div class="situation">📷 상황: ${U.esc(l.intro)}</div>` : ''}
          ${!TTS.supported ? '<div class="warn-box">이 브라우저는 일본어 음성을 지원하지 않습니다. Chrome/Edge를 권장합니다. 아래 스크립트 보기로 학습하세요.</div>' : ''}
          <details class="script-toggle"><summary>스크립트 보기 (정답 확인 후 권장)</summary>${Ref.script(l)}</details>
        </div></div>`;
      }
      return '';
    };
    const bindRef = (q) => {
      U.$$('.ref-tools input', root).forEach(inp => inp.onchange = () => {
        refState[inp.dataset.k] = inp.checked;
        const p = Gen.byId(Gen.R, q.ref.id);
        U.$('.ref-body', root).innerHTML = Ref.passage(p, { ...refState, ev: answered ? q.ref.ev : null });
      });
      const pb = U.$('#playBtn', root);
      if (pb) { pb.onclick = () => playListen(q); U.$('#stopBtn', root).onclick = () => TTS.stop(); }
    };
    const playListen = (q) => {
      const l = Gen.byId(Gen.L, q.ref.id);
      plays++;
      const pb = U.$('#playBtn', root); if (pb) pb.textContent = '🔊 재생 중…';
      TTS.play(Ref.listenSegs(l, q), () => { const b = U.$('#playBtn', root); if (b) b.textContent = `▶ 다시 듣기 (${plays}회 재생)`; });
    };

    const choose = (i) => {
      if (answered) return;
      answered = true;
      const q = qs[idx];
      const ok = i === q.a;
      const msg = Store.record(q, ok, { review: opts.review });
      res.push({ q, choice: i, ok });
      U.$$('.opt', root).forEach((b, j) => {
        b.disabled = true;
        if (j === q.a) b.classList.add('correct');
        if (j === i && !ok) b.classList.add('wrong');
        if (q.hideOpts) U.$('.t', b).innerHTML = U.ruby(q.opts[j]);
      });
      U.$('.feedback', root).innerHTML = `<div class="fb ${ok ? 'ok' : 'ng'}"><div class="fb-h">${ok ? '⭕ 정답!' : `❌ 오답 — 정답은 ${q.a + 1}번`}</div><div class="fb-b">${U.ruby(q.exp || '')}</div>${msg ? `<div class="fb-m">${msg}</div>` : ''}</div>`;
      if (q.ref && q.ref.kind === 'reading' && q.ref.ev) {
        const p = Gen.byId(Gen.R, q.ref.id);
        U.$('.ref-body', root).innerHTML = Ref.passage(p, { ...refState, ev: q.ref.ev });
        const evEl = U.$('.sent.ev', root); if (evEl) evEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      if (q.ref && q.ref.kind === 'listen') { const d = U.$('.script-toggle', root); if (d) d.open = true; }
      if (q.ref && q.ref.kind === 'bunsho') {
        const b = DATA.bunsho.find(x => x.id === q.ref.id);
        U.$('.ref-body', root).innerHTML = Ref.bunsho(b, q.ref.blank, idx === qs.length - 1 || (qs[idx + 1] || {}).ref?.id !== b.id);
      }
      const nb = U.$('#nextBtn', root); nb.disabled = false; nb.focus();
    };
    const next = () => {
      TTS.stop();
      if (idx < qs.length - 1) { idx++; render(); window.scrollTo(0, 0); }
      else summary();
    };

    const summary = () => {
      TTS.stop();
      detachKey();
      const c = res.filter(r => r.ok).length;
      const byT = {};
      res.forEach(r => { const t = r.q.type; byT[t] = byT[t] || { c: 0, t: 0 }; byT[t].t++; if (r.ok) byT[t].c++; });
      const wrong = res.filter(r => !r.ok);
      if (opts.route) Store.completeRoute(opts.route);
      const p = U.pct(c, res.length);
      root.innerHTML = `
        <div class="card summary">
          <h2>${U.esc(opts.title || '퀴즈')} 결과</h2>
          <div class="score-big ${p >= 70 ? 'good' : p >= 50 ? 'mid' : 'bad'}">${c} / ${res.length} <small>(${p}%)</small></div>
          <p class="muted">${p >= 80 ? '훌륭합니다! 다음 단계로 넘어가세요.' : p >= 60 ? '좋아요. 틀린 문제를 한 번 더 확인하세요.' : '오답노트에 저장되었습니다. 해설을 꼼꼼히 읽고 다시 도전하세요.'}</p>
          <div class="type-bars">${Object.entries(byT).map(([t, v]) => bar(QTYPES[t].label + ' · ' + QTYPES[t].ko, v.c, v.t)).join('')}</div>
          <div class="btn-row">
            ${wrong.length ? '<button class="btn primary" id="retryWrong">틀린 문제 다시 풀기</button>' : ''}
            <button class="btn" id="retryAll">처음부터 다시</button>
            ${opts.again ? '<button class="btn" id="newSet">새 문제로 풀기</button>' : ''}
            <a class="btn ghost" href="#/">대시보드</a>
          </div>
          ${wrong.length ? `<h3>틀린 문제 해설</h3><div class="wrong-list">${wrong.map(r => wrongItem(r.q, r.choice)).join('')}</div>` : ''}
        </div>`;
      const rw = U.$('#retryWrong', root);
      if (rw) rw.onclick = () => run(root, wrong.map(r => r.q), { ...opts, title: (opts.title || '') + ' (오답 재도전)', route: null });
      U.$('#retryAll', root).onclick = () => run(root, questions, opts);
      const ns = U.$('#newSet', root); if (ns) ns.onclick = () => run(root, opts.again(), opts);
      opts.onDone && opts.onDone(res);
    };

    const onKey = (e) => {
      if (!document.body.contains(root.querySelector('.quiz'))) { document.removeEventListener('keydown', onKey); return; }
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const q = qs[idx];
      if (/^[1-4]$/.test(e.key) && !answered && +e.key <= q.opts.length) choose(+e.key - 1);
      else if (e.key === 'Enter' && answered) { e.preventDefault(); next(); }
      else if (e.key === ' ' && q.ref && q.ref.kind === 'listen') { e.preventDefault(); playListen(q); }
    };
    detachKey();
    activeKey = onKey;
    document.addEventListener('keydown', onKey);
    render();
  };

  const bar = (label, c, t) => `<div class="bar-row"><div class="bar-l">${label}</div><div class="bar"><div style="width:${U.pct(c, t)}%" class="${U.pct(c, t) >= 70 ? 'good' : U.pct(c, t) >= 50 ? 'mid' : 'bad'}"></div></div><div class="bar-v">${c}/${t} (${U.pct(c, t)}%)</div></div>`;

  // 오답 문제 카드 (요약·오답노트·모의시험 결과 공용)
  const wrongItem = (q, choice) => {
    let ctx = '';
    if (q.ref && q.ref.kind === 'reading') { const p = Gen.byId(Gen.R, q.ref.id); ctx = `<details><summary>지문 보기: ${U.esc(p.title)}</summary>${Ref.passage(p, { ev: q.ref.ev, trans: true, furi: true })}</details>`; }
    if (q.ref && q.ref.kind === 'listen') { const l = Gen.byId(Gen.L, q.ref.id); ctx = `<details><summary>스크립트 보기</summary>${Ref.script(l)}</details>`; }
    if (q.ref && q.ref.kind === 'bunsho') { const b = DATA.bunsho.find(x => x.id === q.ref.id); ctx = `<details><summary>본문 보기</summary>${Ref.bunsho(b, q.ref.blank, true)}</details>`; }
    const t = QTYPES[q.type] || {};
    return `<div class="witem">
      <div class="w-h"><span class="badge area-${t.area}">${t.label}</span></div>
      <div class="w-q">${U.ruby(q.inst || '')}${q.prompt ? `<div class="qprompt sm">${U.ruby(q.prompt)}</div>` : ''}</div>
      ${ctx}
      <div class="w-a">${choice != null && choice >= 0 ? `<span class="ng-t">내 답: ${U.ruby(q.opts[choice])}</span> → ` : choice === -1 ? '<span class="ng-t">무응답</span> → ' : ''}<span class="ok-t">정답: ${U.ruby(q.opts[q.a])}</span></div>
      <div class="w-e">${U.ruby(q.exp || '')}</div>
    </div>`;
  };

  // ---------- 모의시험 (시험 모드) ----------
  const exam = (root, sections, meta) => {
    TTS.stop(); detachKey();
    let si = 0;
    const answers = sections.map(s => s.qs.map(() => -1));
    const plays = sections.map(s => s.qs.map(() => 0));
    const spent = sections.map(() => 0);
    let timer = null, left = 0, qi = 0, started = 0;
    const maxPlays = Store.get().settings.examPlays || 2;
    // 다른 페이지로 이동하면 타이머·음성 정리
    window.__cleanup = () => { clearInterval(timer); TTS.stop(); };

    const intro = () => {
      clearInterval(timer); TTS.stop();
      const s = sections[si];
      root.innerHTML = `<div class="card exam-intro">
        <div class="muted">${meta.title} · 섹션 ${si + 1} / ${sections.length}</div>
        <h2>${s.name}</h2>
        <p>문항 수: <b>${s.qs.length}</b> ${s.time ? `· 제한 시간: <b>${s.time / 60}분</b>` : '· 시간 제한 없음 (음성 재생 최대 ' + maxPlays + '회)'}</p>
        <ul class="muted">
          <li>시험 중에는 정답·해설이 표시되지 않습니다.</li>
          <li>문항 번호를 눌러 자유롭게 이동할 수 있고, 시간이 끝나면 자동 제출됩니다.</li>
          ${s.key === 'listen' ? '<li>실제 시험은 1회만 재생됩니다. 발화표현·즉시응답은 선택지가 음성으로만 나옵니다.</li>' : ''}
          ${s.key === 'gramread' ? '<li>⏱ 권장: 문법 15분 → 독해에 나머지 시간. 정보검색은 마지막에 있지만 먼저 풀어도 됩니다.</li>' : ''}
        </ul>
        <button class="btn primary big" id="startSec">시작하기</button>
      </div>`;
      U.$('#startSec', root).onclick = startSec;
    };
    const startSec = () => {
      const s = sections[si]; qi = 0; started = Date.now();
      if (s.time) {
        left = s.time;
        timer = setInterval(() => {
          left--; const tEl = U.$('#timer', root);
          if (tEl) { tEl.textContent = U.fmtTime(left); tEl.classList.toggle('danger', left < 60); }
          if (left <= 0) { clearInterval(timer); U.toast('시간 종료! 자동 제출됩니다.'); submitSec(true); }
        }, 1000);
      }
      renderQ();
    };
    const renderQ = () => {
      const s = sections[si]; const q = s.qs[qi]; const t = QTYPES[q.type];
      const ans = answers[si];
      root.innerHTML = `<div class="quiz exam">
        <div class="qhead">
          <div class="qtitle">${s.name}</div>
          <div class="qmeta"><span class="badge area-${t.area}">${t.label}</span> <span class="qnum">${qi + 1} / ${s.qs.length}</span> ${s.time ? `<span class="timer" id="timer">${U.fmtTime(left)}</span>` : ''}</div>
          <div class="palette">${s.qs.map((_, i) => `<button class="pal ${i === qi ? 'cur' : ''} ${ans[i] >= 0 ? 'done' : ''}" data-i="${i}">${i + 1}</button>`).join('')}</div>
        </div>
        <div class="qbody">
          ${examRef(q)}
          <div class="qmain">
            <div class="qinst">${U.ruby(q.inst || '')}</div>
            ${q.prompt ? `<div class="qprompt">${U.ruby(q.prompt)}</div>` : ''}
            <div class="opts ${q.wide ? 'wide' : ''}">${q.opts.map((o, i) => `<button class="opt ${ans[qi] === i ? 'sel' : ''}" data-i="${i}"><span class="n">${i + 1}</span><span class="t">${q.hideOpts ? `<span class="muted">${i + 1}번</span>` : U.ruby(o)}</span></button>`).join('')}</div>
            <div class="qnav">
              <button class="btn" id="prevQ" ${qi === 0 ? 'disabled' : ''}>◀ 이전</button>
              ${qi < s.qs.length - 1 ? '<button class="btn primary" id="nextQ">다음 ▶</button>' : '<button class="btn primary" id="subSec">섹션 제출</button>'}
            </div>
            <div class="muted sm">미응답: ${ans.filter(a => a < 0).length}문항</div>
          </div>
        </div>
      </div>`;
      U.$$('.pal', root).forEach(b => b.onclick = () => { TTS.stop(); qi = +b.dataset.i; renderQ(); });
      U.$$('.opt', root).forEach(b => b.onclick = () => { ans[qi] = +b.dataset.i; U.$$('.opt', root).forEach(x => x.classList.toggle('sel', x === b)); U.$$('.pal', root)[qi].classList.add('done'); });
      const pv = U.$('#prevQ', root); pv.onclick = () => { TTS.stop(); qi--; renderQ(); };
      const nx = U.$('#nextQ', root); if (nx) nx.onclick = () => { TTS.stop(); qi++; renderQ(); window.scrollTo(0, 0); };
      const sb = U.$('#subSec', root); if (sb) sb.onclick = () => submitSec(false);
      const pb = U.$('#playBtn', root);
      if (pb) pb.onclick = () => {
        if (plays[si][qi] >= maxPlays) { U.toast(`재생 횟수(${maxPlays}회)를 모두 사용했습니다.`); return; }
        plays[si][qi]++;
        pb.textContent = '🔊 재생 중…';
        const l = Gen.byId(Gen.L, q.ref.id);
        TTS.play(Ref.listenSegs(l, q), () => { const b = U.$('#playBtn', root); if (b) b.textContent = `▶ 재생 (${plays[si][qi]}/${maxPlays})`; });
      };
    };
    const examRef = (q) => {
      if (!q.ref) return '';
      if (q.ref.kind === 'reading') return `<div class="qref"><div class="ref-body">${Ref.passage(Gen.byId(Gen.R, q.ref.id), { trans: false, hl: false })}</div></div>`;
      if (q.ref.kind === 'bunsho') return `<div class="qref"><div class="ref-body">${Ref.bunsho(DATA.bunsho.find(x => x.id === q.ref.id), q.ref.blank)}</div></div>`;
      if (q.ref.kind === 'listen') {
        const l = Gen.byId(Gen.L, q.ref.id);
        return `<div class="qref listen"><div class="listen-box"><button class="btn primary big-play" id="playBtn">▶ 재생 (${plays[si][qi]}/${maxPlays})</button>${l.type === 'hatsuwa' ? `<div class="situation">📷 상황: ${U.esc(l.intro)}</div>` : ''}</div></div>`;
      }
      return '';
    };
    const submitSec = (auto) => {
      const unans = answers[si].filter(a => a < 0).length;
      if (!auto && unans && !confirm(`미응답 ${unans}문항이 있습니다. 제출할까요?`)) return;
      clearInterval(timer); TTS.stop();
      spent[si] = Math.round((Date.now() - started) / 1000);
      si++;
      if (si < sections.length) intro(); else finish();
    };
    const finish = () => {
      // 득점 구분: 언어지식(문자·어휘·문법) / 독해 / 청해 — 각 60점 환산
      const all = [];
      sections.forEach((s, i) => s.qs.forEach((q, j) => all.push({ q, choice: answers[i][j], ok: answers[i][j] === q.a })));
      all.forEach(r => Store.record(r.q, r.ok));
      const grp = { gengo: { c: 0, t: 0 }, dokkai: { c: 0, t: 0 }, choukai: { c: 0, t: 0 } };
      all.forEach(r => {
        const a = QTYPES[r.q.type].area;
        const g = a === 'reading' ? 'dokkai' : a === 'listening' ? 'choukai' : 'gengo';
        grp[g].t++; if (r.ok) grp[g].c++;
      });
      const sc = Object.fromEntries(Object.entries(grp).map(([k, v]) => [k, v.t ? Math.round(v.c / v.t * 60) : 0]));
      const total = sc.gengo + sc.dokkai + sc.choukai;
      const pass = total >= 95 && sc.gengo >= 19 && sc.dokkai >= 19 && sc.choukai >= 19;
      const byT = {};
      all.forEach(r => { const t = r.q.type; byT[t] = byT[t] || { c: 0, t: 0 }; byT[t].t++; if (r.ok) byT[t].c++; });
      const m = { date: new Date().toISOString(), kind: meta.kind, sc, total, pass, byT, spent };
      Store.addMock(m);
      Store.completeRoute('#/mock');
      result(root, m, all);
    };
    intro();
  };

  const result = (root, m, all) => {
    const weakTypes = Object.entries(m.byT).map(([t, v]) => ({ t, acc: v.c / v.t })).sort((a, b) => a.acc - b.acc).slice(0, 3);
    const secRow = (name, v) => `<div class="sec-score ${v < 19 ? 'fail' : ''}"><div>${name}</div><div class="v">${v}<small> / 60</small></div>${v < 19 ? '<div class="flag">과락 위험 (19점 미만)</div>' : ''}</div>`;
    const wrongs = all ? all.filter(r => !r.ok) : [];
    root.innerHTML = `<div class="card summary">
      <h2>모의시험 결과 <span class="muted sm">${m.kind === 'full' ? '실전형' : '미니'} · ${new Date(m.date).toLocaleString('ko-KR')}</span></h2>
      <div class="pass-box ${m.pass ? 'pass' : 'fail'}">
        <div class="total">${m.total}<small> / 180</small></div>
        <div class="verdict">${m.pass ? '합격 가능권 🎉' : '불합격 위험'}</div>
        <div class="muted sm">합격 기준: 총점 95점 이상 + 각 영역 19점 이상</div>
      </div>
      <div class="sec-scores">${secRow('言語知識<br><small>문자·어휘·문법</small>', m.sc.gengo)}${secRow('読解<br><small>독해</small>', m.sc.dokkai)}${secRow('聴解<br><small>청해</small>', m.sc.choukai)}</div>
      <h3>문제 유형별 정답률</h3>
      <div class="type-bars">${Object.entries(m.byT).map(([t, v]) => bar(QTYPES[t].label + ' · ' + QTYPES[t].ko, v.c, v.t)).join('')}</div>
      <div class="advice"><h3>📌 분석 & 추천</h3><ul>
        ${weakTypes.map(w => `<li><b>${QTYPES[w.t].label}(${QTYPES[w.t].ko})</b> 정답률 ${Math.round(w.acc * 100)}% → ${advice(w.t)}</li>`).join('')}
        ${m.sc.dokkai < 30 ? '<li>독해 점수가 낮습니다. <a href="#/reading/strategy">독해 전략</a>을 다시 읽고, 지문 학습에서 <b>번역 OFF + 타이머 ON</b>으로 연습하세요.</li>' : ''}
      </ul>
      <div class="btn-row"><a class="btn primary" href="#/run/weak">약점 집중 퀴즈</a><a class="btn" href="#/review">오답노트</a><a class="btn ghost" href="#/mock">모의시험 메뉴</a></div></div>
      ${wrongs.length ? `<h3>틀린 문제 (${wrongs.length})</h3><div class="wrong-list">${wrongs.map(r => wrongItem(r.q, r.choice)).join('')}</div>` : ''}
    </div>`;
  };
  const advice = (t) => ({
    yomi: '장음(う)·촉음(っ)·탁음 구별에 주의. 문자·어휘 > 한자 읽기 퀴즈 반복.',
    hyoki: '모양이 비슷한 한자를 구별하세요. 한자 카드 학습 추천.',
    ctx: '예문 단위로 단어를 외우세요. 단어장의 예문 듣기 활용.',
    para: '유의어를 짝으로 외우세요.', usage: '단어의 대표 콜로케이션(함께 쓰는 말)을 익히세요.',
    gform: '문형의 "접속 형태"를 먼저 확인하는 습관을 들이세요.', order: '★ 앞뒤부터 연결 가능한 조각을 짝지어 보세요.',
    bunsho: '빈칸 앞뒤 문장의 관계(역접/첨가/결론)를 먼저 파악하세요.',
    rshort: '마지막 문장과 「〜てください」에 주목.', rmid: '문제 순서 = 본문 순서. 문단별로 근거를 찾으세요.',
    rlong: '마지막 문단에서 필자의 주장을 찾으세요.', rinfo: '조건에 번호를 매기고 표에서 지워 나가세요. ※주의사항 필수 확인.',
    conn: '접속사 드릴 반복.', demo: '지시어 자리에 정답을 넣어 읽어 보세요.',
    kadai: '「まず」「〜てから」 순서 표현에 집중.', point: '「実は」「一番」 뒤를 주목.',
    gaiyo: '세부가 아니라 전체 주제를 들으세요.', hatsuwa: '상황별 인사 표현을 외우세요.', sokuji: '질문의 의도(부탁/권유/확인)를 파악하세요.',
  }[t] || '해당 유형을 반복 학습하세요.');

  return { run, exam, result, wrongItem, bar, detachKey };
})();
