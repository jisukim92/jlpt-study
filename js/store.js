// 학습 기록 저장소 (localStorage)
const Store = (() => {
  const KEY = 'jlpt-n3-study-v1';
  const MIN = 60000, DAY = 86400000;
  // 오답 복습 간격(라이트너 박스): 틀림 → 10분 → 1일 → 2일 → 4일 후 정답이면 '마스터'
  const INTERVALS = [10 * MIN, 1 * DAY, 2 * DAY, 4 * DAY];
  const MASTER_BOX = 4;

  const defaults = () => ({
    settings: { furi: true, trans: false, hl: true, rate: 0.9, voice: '', filter: { lv: 'all', d: 0, n: 20 }, examPlays: 2 },
    stats: {},     // type → {c, t}
    wrong: {},     // qid → {q, box, due, n, last, mastered}
    history: {},   // 'YYYY-MM-DD' → {c, t}
    plan: { start: null, done: {} },
    reading: {},   // passageId → {best, tries, lastSec, lastScore}
    mocks: [],
    known: {},     // 단어 '알아요' 표시
  });

  let s;
  const load = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      const d = defaults();
      s = raw ? { ...d, ...raw, settings: { ...d.settings, ...(raw.settings || {}), filter: { ...d.settings.filter, ...((raw.settings || {}).filter || {}) } }, plan: { ...d.plan, ...(raw.plan || {}) } } : d;
    } catch (e) { s = defaults(); }
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { console.warn(e); } };
  load();

  const get = () => s;

  // 문제 풀이 기록
  // opts.review: 오답노트 복습 모드 / 반환값: 복습 상태 메시지
  const record = (q, ok, opts = {}) => {
    const t = q.type;
    s.stats[t] = s.stats[t] || { c: 0, t: 0 };
    s.stats[t].t++; if (ok) s.stats[t].c++;
    const dk = U.dayKey();
    s.history[dk] = s.history[dk] || { c: 0, t: 0 };
    s.history[dk].t++; if (ok) s.history[dk].c++;
    const now = Date.now();
    let msg = '';
    const w = s.wrong[q.id];
    if (!ok) {
      const e = w || { n: 0 };
      e.q = slim(q); e.box = 0; e.n = (e.n || 0) + 1; e.due = now + INTERVALS[0]; e.last = now; e.mastered = false;
      s.wrong[q.id] = e;
      msg = '오답노트에 저장 (10분 뒤 복습)';
    } else if (w && !w.mastered) {
      if (now >= w.due - 60000 || opts.review) {
        w.box = Math.min(w.box + 1, MASTER_BOX);
        if (w.box >= MASTER_BOX) { w.mastered = true; msg = '🎉 이 문제를 완전히 익혔습니다!'; }
        else { w.due = now + INTERVALS[w.box]; msg = `복습 단계 ${w.box}/${MASTER_BOX - 1} → 다음 복습: ${w.box === 1 ? '내일' : INTERVALS[w.box] / DAY + '일 후'}`; }
      } else msg = '정답! (복습 예정 시각이 되면 다시 출제됩니다)';
    }
    save();
    return msg;
  };
  // 저장 용량 절약용: 질문 객체에서 필요한 필드만
  const slim = (q) => ({ id: q.id, type: q.type, inst: q.inst, prompt: q.prompt, opts: q.opts, a: q.a, exp: q.exp, ref: q.ref, lv: q.lv, d: q.d, hideOpts: q.hideOpts });

  const dueList = () => {
    const now = Date.now();
    return Object.values(s.wrong).filter(w => !w.mastered && w.due <= now).sort((a, b) => a.due - b.due);
  };
  const activeWrong = () => Object.values(s.wrong).filter(w => !w.mastered);
  const removeWrong = (id) => { delete s.wrong[id]; save(); };

  // 영역별 정답률
  const areaStats = () => {
    const out = {};
    Object.entries(s.stats).forEach(([t, v]) => {
      const a = (QTYPES[t] || {}).area; if (!a) return;
      out[a] = out[a] || { c: 0, t: 0 };
      out[a].c += v.c; out[a].t += v.t;
    });
    return out;
  };

  const today = () => s.history[U.dayKey()] || { c: 0, t: 0 };
  const streak = () => {
    let n = 0; const d = new Date();
    if (!s.history[U.dayKey(d)]) d.setDate(d.getDate() - 1);
    while (s.history[U.dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  };

  // 7일 플랜
  const planDay = () => {
    if (!s.plan.start) return 0;
    return Math.min(7, Math.max(1, U.daysBetween(s.plan.start, U.dayKey()) + 1));
  };
  const startPlan = () => { s.plan = { start: U.dayKey(), done: {} }; save(); };
  const resetPlan = () => { s.plan = { start: null, done: {} }; save(); };
  const toggleTask = (key) => { s.plan.done[key] = !s.plan.done[key]; save(); };
  // 해당 경로의 과제를 (오늘까지의 날짜 범위에서) 완료 처리
  const completeRoute = (route) => {
    const cur = planDay(); if (!cur) return;
    let marked = false;
    DATA.plan.forEach(day => {
      if (day.day > cur) return;
      day.tasks.forEach((t, i) => {
        const k = `d${day.day}-${i}`;
        if (t.route === route && !s.plan.done[k] && !marked) { s.plan.done[k] = true; marked = true; }
      });
    });
    if (marked) save();
  };

  const recordReading = (id, sec, score, total) => {
    const r = s.reading[id] || { tries: 0, best: 0 };
    r.tries++; r.lastSec = sec; r.lastScore = score; r.total = total;
    r.best = Math.max(r.best || 0, score);
    s.reading[id] = r; save();
  };
  const addMock = (m) => { s.mocks.push(m); save(); };
  const setSetting = (k, v) => { s.settings[k] = v; save(); };

  const exportData = () => JSON.stringify(s, null, 1);
  const importData = (txt) => { const o = JSON.parse(txt); localStorage.setItem(KEY, JSON.stringify(o)); load(); };
  const reset = () => { localStorage.removeItem(KEY); load(); };

  return { get, save, record, dueList, activeWrong, removeWrong, areaStats, today, streak, planDay, startPlan, resetPlan, toggleTask, completeRoute, recordReading, addMock, setSetting, exportData, importData, reset, MASTER_BOX };
})();
