// 라우터 & 초기화
(() => {
  const root = document.getElementById('app');
  const route = () => {
    if (window.__cleanup) { try { window.__cleanup(); } catch (e) { } window.__cleanup = null; }
    TTS.stop();
    Quiz.detachKey();
    const hash = location.hash || '#/';
    const [path, qs] = hash.slice(1).split('?');
    const parts = path.split('/').filter(Boolean);
    const params = Object.fromEntries(new URLSearchParams(qs || ''));
    const [page, sub] = parts;
    U.$$('nav a').forEach(a => a.classList.toggle('on', (a.getAttribute('href').split('/')[1] || '') === (page || '')));
    window.scrollTo(0, 0);
    root.innerHTML = '';
    try {
      switch (page) {
        case undefined: Views.dashboard(root); break;
        case 'plan': Views.plan(root); break;
        case 'vocab': Views.vocab(root, params); break;
        case 'kanji': Views.kanji(root, params); break;
        case 'grammar': Views.grammar(root, params); break;
        case 'reading':
          if (!sub) Views.reading(root);
          else if (sub === 'strategy') Views.strategy(root);
          else Views.reader(root, sub);
          break;
        case 'listening': Views.listening(root); break;
        case 'essentials': Views.essentials(root, { sub }); break;
        case 'mock': Views.mock(root); break;
        case 'review': Views.review(root); break;
        case 'settings': Views.settings(root); break;
        case 'run': Views.runPreset(root, sub); break;
        default: root.innerHTML = '<div class="card"><p>페이지를 찾을 수 없습니다.</p><a class="btn" href="#/">홈으로</a></div>';
      }
    } catch (e) {
      console.error(e);
      root.innerHTML = `<div class="card"><h3>오류가 발생했습니다</h3><pre>${U.esc(e.stack || e)}</pre><a class="btn" href="#/">홈으로</a></div>`;
    }
    // 오답 복습 배지
    const n = Store.dueList().length;
    const b = document.getElementById('dueBadge');
    if (b) { b.textContent = n; b.hidden = !n; }
    document.querySelector('nav').classList.remove('open');
  };
  window.addEventListener('hashchange', route);
  // 현재 페이지와 같은 링크를 눌러도 화면을 새로 그림 (예: 퀴즈 도중 메뉴 클릭)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a && a.getAttribute('href') === (location.hash || '#/')) { e.preventDefault(); route(); }
  });
  document.getElementById('menuBtn').onclick = () => document.querySelector('nav').classList.toggle('open');
  route();
})();
