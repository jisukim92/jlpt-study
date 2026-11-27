// 공통 유틸리티
const U = (() => {
  const RUBY_RE = /\{([^|}]+)\|([^}]+)\}/g;

  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const sample = (arr, n) => shuffle(arr).slice(0, n);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  // 후리가나 마크업 → <ruby>
  const ruby = (t) => String(t ?? '').replace(RUBY_RE, '<ruby>$1<rt>$2</rt></ruby>');
  // 마크업 제거 (한자만)
  const plain = (t) => String(t ?? '').replace(RUBY_RE, '$1');
  // 읽기(가나)로 치환 — TTS용
  const kana = (t) => String(t ?? '').replace(RUBY_RE, '$2');

  // 접속사·지시어 하이라이트 (후리가나 블록 밖의 텍스트에만 적용)
  const CONN = ['しかし','ところが','だから','それで','そのため','それに','そのうえ','また','さらに','つまり','たとえば','なぜなら','ただし','なお','そこで','それとも','ところで','それから','そして','一方','だが','でも'];
  const DEM = ['こうした','そうした','こういう','そういう','あれほど','この','その','あの','これ','それ','あれ','そこ','ここ'];
  const HL_RE = new RegExp('(' + [...CONN, ...DEM].sort((a, b) => b.length - a.length).join('|') + ')', 'g');
  const OPINION_RE = /(べきだ|べきではない|のではないだろうか|ではないだろうか|ではないか|と思う|と考える|大切なのは|大事なのは|なければならない|たほうがいい|だろう。$)/;

  const hlPlain = (s, segStart) => s.replace(HL_RE, (m, _g, off) => {
    const prev = off === 0 ? (segStart ? '' : '_') : s[off - 1];
    const atStart = prev === '' || prev === '、' || prev === '。' || prev === '」' || prev === '「';
    if (CONN.includes(m)) {
      // でも·また·なお 등 짧은 접속사는 문장 첫머리/쉼표 뒤에서만
      if (['でも','また','なお','だが','一方'].includes(m) && !atStart) return m;
      return `<span class="hl-conn">${m}</span>`;
    }
    return `<span class="hl-dem">${m}</span>`;
  });
  const rubyHL = (t, on) => {
    if (!on) return ruby(t);
    const parts = String(t).split(/(\{[^}]+\})/);
    return parts.map((p, i) => p.startsWith('{') ? ruby(p) : hlPlain(p, i === 0)).join('');
  };
  const isOpinion = (t) => OPINION_RE.test(plain(t));

  const hasKanji = (s) => /[一-龯々]/.test(s);

  // 날짜
  const dayKey = (d = new Date()) => {
    const z = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  };
  const daysBetween = (a, b) => {
    const pa = new Date(a + 'T00:00:00'), pb = new Date(b + 'T00:00:00');
    return Math.round((pb - pa) / 86400000);
  };
  const fmtTime = (sec) => {
    sec = Math.max(0, Math.round(sec));
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  };
  const pct = (c, t) => t ? Math.round(c / t * 100) : 0;
  const stars = (d) => '★'.repeat(d) + '☆'.repeat(3 - d);

  // 한자 읽기 오답 생성 (장음·촉음·탁음 변형 — 실제 JLPT 漢字読み 스타일)
  const DAKU = {'か':'が','き':'ぎ','く':'ぐ','け':'げ','こ':'ご','さ':'ざ','し':'じ','す':'ず','せ':'ぜ','そ':'ぞ','た':'だ','ち':'ぢ','つ':'づ','て':'で','と':'ど','は':'ば','ひ':'び','ふ':'ぶ','へ':'べ','ほ':'ぼ'};
  const UNDAKU = Object.fromEntries(Object.entries(DAKU).map(([k, v]) => [v, k]));
  const HANDAKU = {'は':'ぱ','ひ':'ぴ','ふ':'ぷ','へ':'ぺ','ほ':'ぽ','ぱ':'は','ぴ':'ひ','ぷ':'ふ','ぺ':'へ','ぽ':'ほ','ば':'ぱ','ぶ':'ぷ'};
  const SMALL = 'ゃゅょっぁぃぅぇぉ';
  const ROWS = ['あいうえお','かきくけこ','がぎぐげご','さしすせそ','ざじずぜぞ','たちつてと','だぢづでど','なにぬねの','はひふへほ','ばびぶべぼ','まみむめも','らりるれろ'];
  const ROW_OF = {}; ROWS.forEach(row => [...row].forEach(c => ROW_OF[c] = row));
  const SOKUON_OK = 'かきくけこさしすせそたちつてとぱぴぷぺぽ';
  const valid = (x, r) => x && x !== r && x.length >= 2 && !SMALL.includes(x[0]) && x[0] !== 'ん'
    && !/っっ|んん|っん|っ$|ゃゃ|ゅゅ|ょょ/.test(x) && !new RegExp(`っ[^${SOKUON_OK}]`).test(x)
    && !/[あいうえおかがさざただなはばぱまやらわんっ][ゃゅょ]/.test(x);
  // r: 정답 읽기, okuri: 끝의 오쿠리가나 길이(변형 금지 구간), pool: 대체 후보
  const yomiDistractors = (r, n = 3, pool = [], okuri = 0) => {
    const lim = r.length - okuri; // 이 인덱스 이전만 변형
    const tiers = [new Set(), new Set(), new Set()];
    const add = (tier, x) => { if (valid(x, r)) tiers[tier].add(x); };
    const rep = (i, len, str) => r.slice(0, i) + str + r.slice(i + len);
    for (let i = 0; i < lim; i++) {
      const c = r[i], nx = r[i + 1];
      // tier0: 장음 유무, 요음 크기, 탁음/반탁음, 촉음 제거
      if (nx === 'う' && i + 1 < lim && 'こそとほよろどごぼょゅくすつふゆ'.includes(c)) add(0, rep(i + 1, 1, ''));
      if (nx === 'い' && i + 1 < lim && 'えけせてへめれね'.includes(c)) add(0, rep(i + 1, 1, ''));
      if ('ょゅ'.includes(c) && nx !== 'う') add(0, rep(i + 1, 0, 'う'));
      if ('こそとほよろどごぼ'.includes(c) && nx !== 'う' && i > 0 && i < lim - 1) add(0, rep(i + 1, 0, 'う'));
      if (c === 'ゅ' || c === 'ょ' || c === 'ゃ') add(0, rep(i, 1, { 'ゅ': 'ゆ', 'ょ': 'よ', 'ゃ': 'や' }[c]));
      if ((c === 'ゆ' || c === 'よ' || c === 'や') && i > 0 && 'きしちにひみりぎじびぴ'.includes(r[i - 1])) add(0, rep(i, 1, { 'ゆ': 'ゅ', 'よ': 'ょ', 'や': 'ゃ' }[c]));
      if (DAKU[c]) add(0, rep(i, 1, DAKU[c]));
      if (UNDAKU[c]) add(0, rep(i, 1, UNDAKU[c]));
      if (HANDAKU[c]) add(0, rep(i, 1, HANDAKU[c]));
      if (c === 'っ') { add(0, rep(i, 1, '')); add(0, rep(i, 1, 'つ')); add(0, rep(i, 1, 'く')); }
      // tier1: 촉음 삽입, (끝이 아닌) ん 제거
      if (i > 0 && SOKUON_OK.includes(c) && !SMALL.includes(r[i - 1]) && !'んっう'.includes(r[i - 1])) add(1, rep(i, 0, 'っ'));
      if (c === 'ん' && i > 0 && i < r.length - 1) add(1, rep(i, 1, ''));
      // tier2: 같은 행의 다른 모음 (예: や→よ)
      if (ROW_OF[c] && i < lim) U_shuffle([...ROW_OF[c]].filter(x => x !== c)).slice(0, 2).forEach(x => add(2, rep(i, 1, x)));
    }
    const res = [];
    tiers.forEach(t => shuffle([...t]).forEach(x => { if (res.length < n && !res.includes(x)) res.push(x); }));
    if (res.length < n) shuffle(pool.filter(p => p !== r && !res.includes(p))).forEach(p => { if (res.length < n) res.push(p); });
    return res;
  };
  const U_shuffle = (a) => shuffle(a);

  // DOM 헬퍼
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const toast = (msg) => {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2200);
  };

  return { shuffle, sample, pick, esc, ruby, plain, kana, rubyHL, isOpinion, hasKanji, dayKey, daysBetween, fmtTime, pct, stars, yomiDistractors, $, $$, toast };
})();

// 일본어 음성 (Web Speech API)
const TTS = (() => {
  let voice = null;
  let queue = [];
  let playing = false;
  const supported = 'speechSynthesis' in window;
  const pickVoice = () => {
    if (!supported) return;
    const vs = speechSynthesis.getVoices().filter(v => /ja[-_]JP|^ja$/i.test(v.lang));
    const pref = Store.get().settings.voice;
    voice = vs.find(v => v.name === pref) || vs.find(v => /Google/.test(v.name)) || vs[0] || null;
  };
  if (supported) {
    speechSynthesis.onvoiceschanged = pickVoice;
    setTimeout(pickVoice, 100);
  }
  const voices = () => supported ? speechSynthesis.getVoices().filter(v => /ja[-_]JP|^ja$/i.test(v.lang)) : [];
  const stop = () => { queue = []; playing = false; if (supported) speechSynthesis.cancel(); };
  // segs: [{text, pitch, gap}] 순서대로 재생. Chrome의 긴 문장 끊김 방지를 위해 문장 단위로 분할
  const play = (segs, onend) => {
    if (!supported) { U.toast('이 브라우저는 음성 합성을 지원하지 않습니다.'); onend && onend(); return; }
    stop();
    if (!voice) pickVoice();
    const rate = Store.get().settings.rate || 0.9;
    segs.forEach(s => {
      const txt = U.kana(s.text);
      txt.split(/(?<=[。？！?])/).filter(x => x.trim()).forEach(part => queue.push({ text: part, pitch: s.pitch ?? 1, rate: s.rate ?? rate }));
      if (s.gap) queue.push({ pause: s.gap });
    });
    playing = true;
    const next = () => {
      if (!playing) return;
      const item = queue.shift();
      if (!item) { playing = false; onend && onend(); return; }
      if (item.pause) { setTimeout(next, item.pause); return; }
      const u = new SpeechSynthesisUtterance(item.text);
      u.lang = 'ja-JP';
      if (voice) u.voice = voice;
      u.rate = item.rate;
      u.pitch = item.pitch;
      u.onend = () => setTimeout(next, 250);
      u.onerror = () => setTimeout(next, 50);
      speechSynthesis.speak(u);
    };
    next();
  };
  const say = (text) => play([{ text }]);
  const PITCH = { M: 0.75, F: 1.35, N: 1.0 };
  return { play, say, stop, voices, pickVoice, PITCH, get supported() { return supported; }, get playing() { return playing; } };
})();
