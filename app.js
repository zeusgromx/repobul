'use strict';
const $ = id => document.getElementById(id);
const nf = new Intl.NumberFormat('tr-TR');
const rtf = new Intl.RelativeTimeFormat('tr', { numeric: 'auto' });
const DAY = 864e5, PER_PAGE = 20, API_LIMIT = 1000, RISING_DAYS = 90;
const TITLE = document.title;
// Doldurulunca footer'da İletişim ve Geri bildirim bağlantıları görünür. Örnek: 'merhaba@siteadi.com'
const CONTACT_EMAIL = '';
const LICENSES = ['mit', 'apache-2.0', 'gpl-2.0', 'gpl-3.0', 'agpl-3.0', 'lgpl-2.1', 'lgpl-3.0',
  'bsd-2-clause', 'bsd-3-clause', 'mpl-2.0', 'isc', 'unlicense', 'cc0-1.0', 'epl-2.0', 'bsl-1.0'];
// [görünen ad, aranan kelime]
const TOPICS = [['SEO', 'seo'], ['E-ticaret', 'ecommerce'], ['Yapay zekâ', 'ai agent'], ['PDF araçları', 'pdf'],
  ['Fatura', 'invoice'], ['Randevu', 'appointment booking'], ['Yedekleme', 'backup'], ['Site şablonu', 'website template']];

const POPULAR = ['React dashboard', 'AI agents', 'Laravel CRM', 'Next.js'];
const COLLECTIONS = [
  ['Web geliştirme', [['Site şablonu', 'website template'], ['Yönetim paneli', 'admin dashboard'], ['Blog', 'blog cms'], ['SEO', 'seo']]],
  ['İş ve ticaret', [['E-ticaret', 'ecommerce'], ['Fatura', 'invoice'], ['Müşteri takibi', 'crm'], ['Randevu', 'appointment booking']]],
  ['Yapay zekâ', [['Yapay zekâ ajanları', 'ai agent'], ['Sohbet botu', 'chatbot'], ['Yerel modeller', 'local llm'], ['Görsel üretimi', 'image generation']]],
  ['Araçlar', [['PDF', 'pdf'], ['Yedekleme', 'backup'], ['Otomasyon', 'workflow automation'], ['Ekran kaydı', 'screen recorder']]],
];

const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

/* ---- Tarayıcıda saklama ---- */
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
};
const getFavs = () => store.get('repobul-favoriler', []);
const isFav = id => getFavs().some(f => f.id === id);
function toggleFav(repo) {
  const favs = getFavs(), i = favs.findIndex(f => f.id === repo.id);
  if (i >= 0) {
    if (favs[i].note && !confirm('Bu kaydı kaldırırsan notun da silinir. Kaldırılsın mı?')) return;
    favs.splice(i, 1);
  } else favs.unshift({ ...repo, note: '' });
  if (!store.set('repobul-favoriler', favs)) alert('Tarayıcın kayda izin vermiyor, repo saklanamadı.');
  paintFavs();
}
function paintFavs() {
  const ids = new Set(getFavs().map(f => f.id));
  $('favCount').textContent = ids.size || '';
  for (const b of document.querySelectorAll('.fav')) {
    const on = ids.has(Number(b.dataset.id));
    b.setAttribute('aria-pressed', on);
    b.title = on ? 'Kaydedilenlerden çıkar' : 'Kaydet';
  }
  if (openRepo) $('pFav').textContent = ids.has(openRepo.id) ? 'Kaydedilenlerden çıkar' : 'Kaydet';
}

/* ---- Görünüm ---- */
const systemDark = matchMedia('(prefers-color-scheme: dark)');
function paintTheme() {
  const chosen = document.documentElement.dataset.theme, now = chosen || (systemDark.matches ? 'dark' : 'light');
  $('theme').dataset.now = now;
  $('themeSelect').value = chosen || '';
  for (const b of document.querySelectorAll('[data-theme-set]')) b.setAttribute('aria-pressed', b.dataset.themeSet === (chosen || ''));
  $('theme').title = now === 'dark' ? 'Aydınlık moda geç' : 'Karanlık moda geç';
  $('theme').setAttribute('aria-label', $('theme').title);
  document.querySelector('meta[name=theme-color]').content = now === 'dark' ? '#0d0f15' : '#f5f7fb';
}
$('theme').onclick = () => {
  setTheme($('theme').dataset.now === 'dark' ? 'light' : 'dark');
};
function setTheme(next) {
  document.documentElement.dataset.theme = next;
  store.set('repobul-tema', next);
  paintTheme();
}
for (const b of document.querySelectorAll('[data-theme-set]')) b.onclick = () => setTheme(b.dataset.themeSet);
$('themeSelect').onchange = () => setTheme($('themeSelect').value);
systemDark.addEventListener('change', paintTheme);

/* ---- GitHub ---- */
const responses = new Map(); // geri tuşunda aynı aramayı yeniden harcama
async function github(url, accept) {
  let res;
  try { res = await fetch(url, { headers: { Accept: accept }, signal: AbortSignal.timeout(20000) }); }
  catch { throw new Error("GitHub'a bağlanılamadı. İnternetini kontrol edip tekrar dene."); }
  if (res.status === 403 || res.status === 429) {
    const reset = Number(res.headers.get('x-ratelimit-reset')) * 1000 - Date.now();
    const sec = Number(res.headers.get('retry-after')) || (reset > 0 ? Math.ceil(reset / 1000) : 60);
    const wait = sec > 90 ? `${Math.ceil(sec / 60)} dakika` : `${sec} saniye`;
    throw new Error(`GitHub'ın ücretsiz kullanım sınırına ulaştın. ${wait} sonra tekrar dene.`);
  }
  if (res.status === 422) throw new Error('GitHub bu aramayı kabul etmedi. Kişi ya da kurum adını kontrol et, ya da filtreleri azalt.');
  if (!res.ok) throw Object.assign(new Error(`GitHub hata verdi (${res.status}). Biraz sonra tekrar dene.`), { status: res.status });
  return res;
}
async function searchGithub(kind, params, pick) {
  const url = `https://api.github.com/search/${kind}?` + new URLSearchParams({ per_page: PER_PAGE, ...params });
  if (!responses.has(url)) {
    const data = await (await github(url, 'application/vnd.github+json')).json();
    if (responses.size > 30) responses.delete(responses.keys().next().value);
    responses.set(url, { total: data.total_count, items: data.items.map(pick) });
  }
  return responses.get(url);
}
const searchRepos = (q, sort, page) => searchGithub('repositories', { q, order: 'desc', page, ...(sort !== 'match' && { sort }) }, r => ({
  id: r.id, name: r.full_name, url: r.html_url, avatar: r.owner.avatar_url,
  description: r.description || '', stars: r.stargazers_count, forks: r.forks_count, language: r.language,
  license: r.license && (r.license.spdx_id === 'NOASSERTION' ? 'Özel lisans' : r.license.spdx_id),
  topics: (r.topics || []).slice(0, 4), homepage: r.homepage || '', pushed: r.pushed_at, created: r.created_at,
}));
// Repolar dışındaki sekmeler: [sekme adı, sayaçtaki adı, arama]
const searchAccounts = type => f => searchGithub('users', { q: `${f.q} type:${type}`, sort: 'followers', order: 'desc', page: f.page },
  u => ({ account: true, name: u.login, avatar: u.avatar_url, url: u.html_url }));
const TYPES = {
  kullanicilar: ['Kullanıcılar', 'kullanıcı', searchAccounts('user')],
  organizasyonlar: ['Organizasyonlar', 'organizasyon', searchAccounts('org')],
  konular: ['Konular', 'konu', f => searchGithub('topics', { q: f.q || 'is:featured', page: f.page },
    t => ({ topic: t.name, name: t.display_name || t.name, description: t.short_description || '' }))],
};
const since = days => new Date(Date.now() - days * DAY).toISOString().slice(0, 10);
function buildQuery(f) {
  const parts = [f.q];
  // GitHub bir aramada en fazla 5 NOT kabul eder.
  for (const w of f.not.split(/[\s,]+/).filter(Boolean).slice(0, 5)) parts.push('NOT ' + w);
  if (f.q && f.where) parts.push('in:' + f.where);
  for (const l of f.lang.split(',').filter(Boolean)) parts.push(`language:"${l}"`); // birden çok dil: herhangi biri
  if (f.min || f.max) parts.push(`stars:${f.min || '*'}..${f.max || '*'}`);
  if (f.topic) parts.push('topic:' + f.topic);
  if (f.owner) parts.push('user:' + f.owner);
  if (f.easy) parts.push('good-first-issues:>0');
  if (!f.archived) parts.push('archived:false');
  if (f.tab === 'yukselen') parts.push('created:>=' + since(RISING_DAYS));
  else {
    if (Number(f.days)) parts.push('pushed:>=' + since(Number(f.days)));
    if (f.created) parts.push('created:>=' + since(Number(f.created)));
  }
  if (f.license === 'acik') parts.push(...LICENSES.map(l => 'license:' + l));
  else if (f.license !== 'tumu') parts.push('license:' + f.license);
  return parts.filter(Boolean).join(' ');
}

/* ---- Çeviri ---- */
let nativePromise = null;   // tarayıcının cihaz içi çevirmeni (Chrome / Edge)
let nativeStalled = store.get('repobul-takildi', 0) > Date.now() - DAY; // çevirmen yanıt vermiyorsa beklemeden yedeğe geç
let quotaDone = false;      // yedek servisin günlük sınırı
const stallWaiters = [];

// Dil paketi ilk kez inecekse tarayıcı, çağrının tıklama anında yapılmasını ister.
function prepareTranslator() {
  if (nativePromise || !('Translator' in self)) return;
  // Bazı tarayıcılarda çevirmen var görünür ama hiç yanıt vermez; 8 sn hareketsizlikte yedeğe geçilir.
  let timer;
  const alive = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { nativeStalled = true; store.set('repobul-takildi', Date.now()); $('trStatus').textContent = ''; stallWaiters.splice(0).forEach(f => f(null)); }, 8000);
  };
  alive();
  nativePromise = Translator.create({
    sourceLanguage: 'en', targetLanguage: 'tr',
    monitor(m) {
      m.addEventListener('downloadprogress', e => {
        alive();
        nativeStalled = false;
        $('trStatus').textContent = e.loaded < 1
          ? `İlk kullanım için hazırlanıyor (yalnızca bir kez): %${Math.round(e.loaded * 100)}` : '';
      });
    },
  }).catch(e => {
    console.warn('Cihaz içi çeviri açılamadı, yedek servis kullanılacak:', e);
    nativePromise = null;
    return null;
  }).then(t => {
    clearTimeout(timer);
    nativeStalled = false;
    store.set('repobul-takildi', 0);
    $('trStatus').textContent = '';
    return t;
  });
}
const getNative = () => nativeStalled ? null
  : Promise.race([nativePromise, new Promise(ok => stallWaiters.push(ok))]);

function quotaNote() {
  $('trStatus').textContent = 'Yedek çeviri servisinin günlük sınırı doldu, kalan açıklamalar İngilizce gösteriliyor. Sınırsız çeviri için sayfayı güncel Chrome ile aç.';
}
async function myMemory(text, pair) {
  const key = pair + ':' + text, saved = store.get('repobul-ceviri', {});
  if (Object.hasOwn(saved, key)) return saved[key];
  if (quotaDone) { quotaNote(); return null; }
  try {
    const res = await fetch('https://api.mymemory.translated.net/get?' + new URLSearchParams({ q: text.slice(0, 450), langpair: pair }),
      { signal: AbortSignal.timeout(15000) });
    const data = await res.json();
    if (res.status === 429 || data.quotaFinished || Number(data.responseStatus) === 429) {
      quotaDone = true;
      quotaNote();
      return null;
    }
    const out = Number(data.responseStatus) === 200 && data.responseData?.translatedText;
    if (!out) return null;
    const entries = Object.entries(store.get('repobul-ceviri', {})).slice(-400);
    store.set('repobul-ceviri', Object.fromEntries([...entries, [key, out]]));
    return out;
  } catch { return null; }
}
const translations = new Map(); // aynı metin aynı oturumda bir kez çevrilir
function toTurkish(text) {
  if (!translations.has(text)) {
    translations.set(text, translateText(text).then(tr => {
      if (!tr) translations.delete(text);
      return tr;
    }));
  }
  return translations.get(text);
}
async function translateText(text) {
  const native = await getNative();
  if (native) {
    try { return await native.translate(text, { signal: AbortSignal.timeout(20000) }); } catch (e) { console.warn(e); }
  }
  return myMemory(text, 'en|tr');
}
// Türkçe ya da Latin alfabesi dışındaki metinler İngilizce çevirmene gönderilmez.
function needsTranslation(text) {
  if (/[ğışĞİŞ]/.test(text)) return false;
  const letters = text.match(/\p{L}/gu) || [];
  return letters.length > 0 && letters.filter(c => /\p{Script=Latin}/u.test(c)).length >= letters.length * 0.7;
}
// Kısa özet: emoji ve bağlantıları at, ilk cümleleri yaklaşık 180 karaktere kadar al.
function shorten(text) {
  const clean = text.replace(/https?:\/\/\S+/g, '').replace(/:[a-z0-9_+-]+:/g, '')
    .replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '').replace(/\s+/g, ' ').trim();
  if (clean.length <= 180) return clean;
  let out = '';
  for (const s of clean.split(/(?<=[.!?])\s+/)) {
    if (out && (out + ' ' + s).length > 180) break;
    out = out ? out + ' ' + s : s;
    if (out.length >= 80) break;
  }
  return out.length <= 200 ? out : out.slice(0, 180).replace(/\s+\S*$/, '') + '…';
}

/* ---- Repo satırı ---- */
function ago(iso) {
  const days = Math.floor((Date.now() - new Date(iso)) / DAY);
  if (days < 1) return 'bugün';
  if (days < 30) return rtf.format(-days, 'day');
  if (days < 365) return rtf.format(-Math.floor(days / 30), 'month');
  return rtf.format(-Math.floor(days / 365), 'year');
}
function health(repo) {
  const days = (Date.now() - new Date(repo.pushed)) / DAY;
  const [cls, text] = days < 90 ? ['ok', 'Aktif'] : days < 365 ? ['slow', 'Yavaşlamış'] : ['old', 'Bırakılmış olabilir'];
  return el('span', { className: 'health ' + cls, textContent: text, title: 'Son kod güncellemesinin tarihine göre tahmin edilir.' });
}
// Aynı yazılım dili her yerde aynı rengi alır.
const LANG_COLORS = { Python: 4, Vue: 1, JavaScript: 2, Shell: 2, Rust: 3, Java: 3, Ruby: 3, HTML: 3, PHP: 4, 'C#': 1, CSS: 4, TypeScript: 5, Go: 5, 'C++': 5 };
function langColor(lang) {
  if (!lang) return 'var(--muted)';
  if (Object.hasOwn(LANG_COLORS, lang)) return `var(--g${LANG_COLORS[lang]})`;
  let n = 0;
  for (const c of lang) n = (n * 31 + c.charCodeAt(0)) % 9973;
  return `var(--g${n % 5 + 1})`;
}
function svg(d, cls) {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  return t.content.firstChild;
}
const STAR = 'm12 2.6 2.9 6 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z';
const MARK = 'M6 3h12v18l-6-4.5L6 21z';
const FORK = 'M7 3.5a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0-4.4zM17 3.5a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0-4.4zM12 16a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0-4.4zM7 7.9V10q0 2 2 2h6q2 0 2-2V7.9M12 12v4';
const SCALE = 'M12 4v16M8 20h8M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z';
function langTag(lang) {
  const s = el('span', { className: 'lang', textContent: lang });
  s.style.setProperty('--c', langColor(lang));
  return s;
}
const shortNum = n => n < 1000 ? nf.format(n) : new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(n / 1000) + ' bin';
const fact = (icon, text, title) => el('span', { className: 'fact', title }, svg(icon, 'line'), text);
function metaParts(repo, { rising, stale, panel } = {}) {
  const days = d => (Date.now() - new Date(d)) / DAY;
  return [
    repo.language && langTag(repo.language),
    fact(STAR, shortNum(repo.stars), `${nf.format(repo.stars)} yıldız`),
    repo.forks !== undefined && fact(FORK, shortNum(repo.forks), `${nf.format(repo.forks)} çatal (kopya)`),
    fact(SCALE, repo.license || 'Lisans yok', 'Lisans'),
    rising && `Günde yaklaşık ${nf.format(Math.round(repo.stars / Math.max(1, days(repo.created))))} yıldız`,
    rising ? 'Açıldı: ' + ago(repo.created) : !stale && 'Güncellendi: ' + ago(repo.pushed),
    // Listede yalnızca uyarı gerektiren durum yazılır.
    !stale && (panel || days(repo.pushed) >= 90) && health(repo),
  ].filter(Boolean).map(t => typeof t === 'string' ? el('span', { textContent: t }) : t);
}
const avatarUrl = (repo, size) => { const u = new URL(repo.avatar); u.searchParams.set('s', size); return u.href; };

function addRepo(repo, jobs, opts = {}) {
  const [owner, name] = repo.name.split('/');
  const a = el('a', { className: 'repo', href: repo.url, target: '_blank', rel: 'noopener' },
    el('span', { className: 'owner', textContent: owner + ' / ' }), el('span', { className: 'name', textContent: name }));
  a.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return; // yeni sekmede açmak isteyen GitHub'a gider
    e.preventDefault();
    openPanel(repo);
  });
  const fav = el('button', { type: 'button', className: 'fav', onclick: () => {
    toggleFav(repo);
    if (opts.fav && !isFav(repo.id)) showFavs();
  } }, svg(MARK, 'mark'));
  fav.dataset.id = repo.id;
  fav.setAttribute('aria-label', repo.name + ' reposunu kaydet');
  const short = shorten(repo.description);
  const p = el('p', { className: 'desc', textContent: short || 'Açıklama eklenmemiş.' });
  const li = el('li', {},
    el('div', { className: 'top' }, el('img', { src: avatarUrl(repo, 140), alt: '', loading: 'lazy', width: 70, height: 70 }), a, fav), p);
  if (repo.topics.length) {
    li.append(el('div', { className: 'tags' }, ...repo.topics.slice(0, 3).map(t =>
      el('button', { type: 'button', textContent: t, title: `“${t}” etiketli repolar`, onclick: () => go({ topic: t }) }))));
  }
  if (opts.fav) {
    const note = el('input', { className: 'note', value: repo.note || '', placeholder: 'Not ekle', maxLength: 300 });
    note.setAttribute('aria-label', repo.name + ' için not');
    note.addEventListener('input', () => {
      const favs = getFavs(), f = favs.find(x => x.id === repo.id);
      if (f) { f.note = note.value; store.set('repobul-favoriler', favs); }
    });
    li.append(note);
  }
  li.append(el('div', { className: 'meta' }, ...metaParts(repo, opts)));
  li.hidden = true; // Türkçesi hazır olunca reveal() gösterir
  $('list').append(li);
  if (!short) p.classList.add('pending');
  jobs.push({ li, p, text: short, done: !needsTranslation(short) });
}
// Kullanıcı, organizasyon ya da konu satırı: tıklayınca ona ait repolar listelenir.
function addOther(item, jobs) {
  const short = item.account ? '' : shorten(item.description);
  const p = el('p', { className: 'desc', textContent: short || (item.account ? 'Repolarını listelemek için tıkla.' : 'Bu konudaki repoları listelemek için tıkla.') });
  if (!short) p.classList.add('pending');
  const li = el('li', {}, el('div', { className: 'top' },
    item.account ? el('img', { className: 'round', src: avatarUrl(item, 140), alt: '', loading: 'lazy', width: 70, height: 70 }) : el('span', { className: 'hash', textContent: '#', ariaHidden: 'true' }),
    el('a', { className: 'repo', href: urlFor(item.account ? { owner: item.name, days: '0', license: 'tumu' } : { topic: item.topic }) }, el('span', { className: 'name', textContent: item.name }))), p);
  li.append(el('div', { className: 'meta' }, el('a', { className: 'ext', target: '_blank', rel: 'noopener',
    href: item.url || 'https://github.com/topics/' + encodeURIComponent(item.topic), textContent: item.account ? 'GitHub profili' : "GitHub'da aç" })));
  li.hidden = true;
  $('list').append(li);
  jobs.push({ li, p, text: short, done: !needsTranslation(short) });
}
// Özet yapay zekâyla değil, sayfadaki repoların gerçek verileriyle kurulur.
function paintSummary(items) {
  const link = repo => el('button', { type: 'button', className: 'link', textContent: repo.name.split('/')[1], title: repo.name, onclick: () => openPanel(repo) });
  const byStars = [...items].sort((a, b) => b.stars - a.stars), top = byStars[0];
  const young = byStars.find(r => r !== top && Date.now() - new Date(r.created) < 730 * DAY && new Date(r.created) > new Date(top.created));
  const count = {};
  for (const r of items) if (r.language) count[r.language] = (count[r.language] || 0) + 1;
  const [lang, n] = Object.entries(count).sort((a, b) => b[1] - a[1])[0] || [];
  $('sumText').replaceChildren('Bu sayfada en çok yıldız alan repo ', link(top), ` (${shortNum(top.stars)}).`,
    ...(young ? [' Daha yeni bir proje istersen ', link(young), ` ${ago(young.created)} açıldı.`] : []),
    ...(n > 2 ? [` En yaygın dil ${lang}.`] : []));
  $('summary').hidden = false;
}
const WAIT_TEXT = 'Repolar listeleniyor, bu birkaç saniye sürebilir…';
let skipTimer;
function showWait(text) {
  clearTimeout(skipTimer);
  $('wait').hidden = !text;
  $('waitText').textContent = text;
  $('skipWait').hidden = true;
}
// Repoları Türkçesi hazır oldukça, sırasını bozmadan gösterir. Hepsi görününce true döner.
async function reveal(jobs, run) {
  const queue = jobs.filter(j => !j.done);
  let shown = 0, skipped = false;
  const update = () => {
    while (shown < jobs.length && (jobs[shown].done || skipped)) jobs[shown++].li.hidden = false;
    if (shown === jobs.length) showWait('');
  };
  showWait($('waitText').textContent || WAIT_TEXT);
  $('skipWait').onclick = () => { skipped = true; update(); };
  skipTimer = setTimeout(() => { $('skipWait').hidden = false; }, 10000);
  update();
  const worker = async () => {
    while (queue.length && run === state) {
      const job = queue.shift(), tr = await toTurkish(job.text);
      if (tr) { job.p.textContent = tr; job.p.title = job.text; } else job.p.lang = 'en';
      job.done = true;
      if (run === state) update();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return run === state;
}

/* ---- Önizleme paneli ---- */
let openRepo = null;
function readmeBlocks(md, repoName, budget) {
  const html = md.slice(0, 40000)
    .replace(/^---\n[\s\S]*?\n---\n/, '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^\s*(```|~~~)[\s\S]*?^\s*\1.*$/gm, '\n')
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, t) => `\n\n# ${t.replace(/\s+/g, ' ').trim()}\n\n`)
    .replace(/<\/?(p|div|br|li|tr|table)[^>]*>/gi, '\n\n')
    .replace(/!\[[^\]]*\](\([^)]*\)|\[[^\]]*\])/g, '')
    .replace(/^\s*[-*+]\s*\[[^\]]*\]\(#[^)]*\).*$/gm, '')
    .replace(/\[([^\]]*)\](\([^)]*\)|\[[^\]]*\])/g, '$1');
  // DOMParser betik çalıştırmaz; yalnızca düz metni alıyoruz.
  const text = new DOMParser().parseFromString(html, 'text/html').body.textContent;
  const blocks = [];
  let used = 0, items = 0;
  for (const raw of text.split(/\n\s*\n|\n(?=\s*(?:[-*+]|\d+\.)\s)|\n(?=#)|(?<=^#[^\n]*)\n/m)) {
    let t = raw.trim();
    if (!t || /^(\||\[[^\]]+\]:|[-=*_\s]+$)/.test(t)) continue;
    const type = /^#{1,6}\s/.test(t) ? 'h4' : /^([-*+]|\d+\.)\s/.test(t) ? 'item' : 'p';
    t = t.replace(/^(#{1,6}|[-*+]|\d+\.|>)\s+/, '').replace(/^\[!\w+\]\s*/, '').replace(/[*`]|__/g, '').replace(/(?<!\w)_([^_]+)_(?!\w)/g, '$1')
      .replace(/https?:\/\/\S+/g, '').replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '').replace(/\s+/g, ' ').trim();
    if (type === 'h4') {
      if (t && t.toLowerCase() !== repoName.toLowerCase()) blocks.push({ type, t });
      items = 0;
      continue;
    }
    const menu = (t.match(/[|•·]/g) || []).length >= 2; // dil ya da bağlantı menüsü
    if (t.length < (type === 'item' ? 8 : 30) || menu || (type === 'item' && ++items > 6)) continue;
    if (t.length > 420) t = t.slice(0, 400).replace(/\s+\S*$/, '') + '…';
    blocks.push({ type, t });
    used += t.length;
    if (used >= budget) break;
  }
  return blocks.filter((b, i) => b.type !== 'h4' || (blocks[i + 1] && blocks[i + 1].type !== 'h4'));
}
async function getReadme(name) {
  // Önce sınırı olmayan ham dosya, bulunamazsa API (saatte 60 istek).
  try {
    const res = await fetch(`https://raw.githubusercontent.com/${name}/HEAD/README.md`, { signal: AbortSignal.timeout(15000) });
    if (res.ok) return await res.text();
  } catch { /* API ile dene */ }
  try { return await (await github(`https://api.github.com/repos/${name}/readme`, 'application/vnd.github.raw')).text(); }
  catch (e) { if (e.status === 404) return ''; throw e; }
}
async function openPanel(repo) {
  prepareTranslator();
  openRepo = repo;
  $('pName').textContent = repo.name;
  $('pAvatar').src = avatarUrl(repo, 80);
  $('pMeta').replaceChildren(...metaParts(repo, { panel: true }));
  $('pGithub').href = repo.url;
  $('pSite').hidden = !/^https?:\/\//i.test(repo.homepage);
  if (!$('pSite').hidden) $('pSite').href = repo.homepage;
  const translateDesc = needsTranslation(repo.description);
  $('pDesc').textContent = translateDesc ? 'Hazırlanıyor…' : repo.description;
  $('pDesc').classList.toggle('pending', translateDesc);
  $('pReadme').replaceChildren();
  $('pStatus').textContent = 'Tanıtım yazısı getiriliyor…';
  paintFavs();
  if (!$('panel').open) $('panel').showModal();
  $('panel').scrollTop = 0;
  const current = () => openRepo === repo;
  if (translateDesc) {
    toTurkish(repo.description.slice(0, 450)).then(tr => {
      if (!current()) return;
      $('pDesc').textContent = tr || repo.description;
      $('pDesc').classList.remove('pending');
    });
  }
  try {
    const md = await getReadme(repo.name);
    const native = await getNative();
    if (!current()) return;
    // Yedek servisin günlük sınırı küçük: onunla daha kısa bir bölüm çevrilir.
    const blocks = readmeBlocks(md, repo.name.split('/')[1], native ? 1500 : 600);
    if (!blocks.length) { $('pStatus').textContent = 'Bu repoda gösterilebilecek bir tanıtım yazısı yok.'; return; }
    $('pStatus').textContent = 'Hazırlanıyor…';
    let missed = false;
    for (const b of blocks) {
      const need = needsTranslation(b.t), tr = need ? await toTurkish(b.t) : null;
      if (!current()) return;
      if (need && !tr) missed = true;
      $('pReadme').append(el(b.type === 'h4' ? 'h4' : 'p', { className: b.type === 'item' ? 'item' : '', textContent: tr || b.t }));
    }
    $('pStatus').textContent = missed ? 'Bazı bölümler çevrilemedi, özgün hâliyle gösteriliyor.' : "Yazının baş kısmı. Tamamı GitHub'da.";
  } catch (e) { if (current()) $('pStatus').textContent = e.message; }
}
$('panel').addEventListener('close', () => { openRepo = null; });
$('panel').addEventListener('click', e => { if (e.target === $('panel') && e.clientX < $('panel').getBoundingClientRect().left) $('panel').close(); });
$('pClose').onclick = () => $('panel').close();
$('pFav').onclick = () => {
  toggleFav(openRepo);
  if (state?.favs) showFavs();
};

/* ---- Sonuçlar ---- */
let state = null;
function resetResults(title) {
  $('title').textContent = title;
  $('title').hidden = !title;
  for (const id of ['list', 'suggest', 'pages', 'active']) $(id).replaceChildren();
  $('status').className = '';
  $('status').textContent = '';
  $('pageNote').textContent = $('trStatus').textContent = '';
  $('retry').hidden = $('pages').hidden = $('summary').hidden = true;
  showWait('');
}
async function loadPage() {
  const run = state, f = run.params, rising = f.tab === 'yukselen', type = TYPES[f.type];
  $('retry').hidden = true;
  $('status').className = '';
  $('status').textContent = '';
  showWait(type ? WAIT_TEXT.replace('Repolar', 'Sonuçlar') : WAIT_TEXT);
  try {
    // Aranan kelime yoksa "en alakalı" sıralamasının anlamı kalmaz.
    const data = await (type ? type[2](f) : searchRepos(buildQuery(f), rising || (!f.q && f.sort === 'match') ? 'stars' : f.sort, f.page));
    if (run !== state) return;
    const total = data.total, last = Math.ceil(Math.min(total, API_LIMIT) / PER_PAGE);
    if (type && !f.q) $('title').textContent = `Öne çıkan ${type[0].toLocaleLowerCase('tr')}`;
    else if (f.q || !rising) {
      $('title').textContent = `${nf.format(total)} ${type ? type[1] : 'repo'}`;
      $('title').hidden = false;
    }
    if (rising && !type) $('status').textContent = total ? `Son ${RISING_DAYS} günde açılan, en çok yıldız alan repolar.` : `Son ${RISING_DAYS} günde açılmış uygun repo yok. Sıralamayı ya da filtreleri değiştir.`;
    else if (!total) $('status').textContent = type ? 'Sonuç yok. Daha kısa ya da İngilizce yaz.' : 'Sonuç yok. Daha kısa ya da İngilizce yaz, filtreleri azalt.';
    const jobs = [];
    for (const item of data.items) if (type) addOther(item, jobs); else addRepo(item, jobs, { rising });
    paintFavs();
    if (!type && f.q && f.page === '1' && data.items.length > 2) paintSummary(data.items);
    if (!type && f.q && !f.q.includes(':') && (total < 200 || /[çğıöşü]/i.test(f.q))) suggestEnglish(run);
    if (await reveal(jobs, run)) {
      paintPages(f, last);
      if (total > API_LIMIT) $('pageNote').textContent = `GitHub ilk ${nf.format(API_LIMIT)} sonucu gösterir.` + (type ? '' : ' Gerisi için filtreleri kullan.');
    }
  } catch (e) {
    if (run !== state) return;
    showWait('');
    $('status').className = 'error';
    $('status').textContent = e.message;
    $('retry').hidden = false;
  }
}
function paintPages(f, last) {
  const cur = Number(f.page), box = $('pages');
  box.hidden = last < 2;
  if (last < 2) return;
  const link = (page, text, label) => {
    const a = el('a', { href: urlFor({ ...f, page: String(page) }), textContent: text });
    a.setAttribute('aria-label', label || 'Sayfa ' + page);
    if (page === cur) a.setAttribute('aria-current', 'page');
    return a;
  };
  const near = cur <= 3 ? [1, 2, 3, 4, 5] : cur >= last - 2 ? [last - 4, last - 3, last - 2, last - 1, last] : [cur - 1, cur, cur + 1];
  const nums = [...new Set([1, ...near, last])].filter(n => n >= 1 && n <= last).sort((a, b) => a - b);
  const out = [];
  if (cur > 1) out.push(link(cur - 1, '‹', 'Önceki sayfa'));
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) out.push(el('span', { textContent: '…' }));
    out.push(link(n, String(n)));
  });
  if (cur < last) out.push(link(cur + 1, '›', 'Sonraki sayfa'));
  box.replaceChildren(...out);
}
// Repoların çoğu İngilizce: Türkçe aramada İngilizce karşılığını öner.
async function suggestEnglish(run) {
  const en = (await myMemory(run.params.q, 'tr|en'))?.toLowerCase().replace(/[.!?"]/g, '').trim();
  if (run !== state || !en || en === run.params.q.toLowerCase()) return;
  $('suggest').replaceChildren('Daha çok sonuç için İngilizcesiyle ara: ',
    el('button', { type: 'button', className: 'link', textContent: en, onclick: () => go({ ...run.params, q: en, page: '1' }) }));
}
async function showFavs() {
  const all = getFavs(), last = Math.max(1, Math.ceil(all.length / PER_PAGE));
  const page = Math.min(Number(readUrl().page), last), slice = () => getFavs().slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const favs = slice(), run = state = { favs: true };
  resetResults('Kaydedilenler');
  $('status').textContent = all.length ? `${all.length} kayıtlı repo.` : 'Henüz kaydettiğin repo yok. Sonuçlarda bir reponun yanındaki yer imi simgesine bas.';
  const draw = fresh => {
    const jobs = [];
    $('list').replaceChildren();
    for (const f of slice()) {
      const now = fresh?.get(f.id);
      addRepo({ ...f, ...now }, jobs, { fav: true, stale: !now });
    }
    paintFavs();
    reveal(jobs, run);
  };
  draw();
  paintPages({ ...DEFAULTS, tab: 'favoriler', page: String(page) }, last);
  // Yıldız ve güncelleme bilgisi kaydedildiği günden kalmasın diye tek aramayla tazele.
  if (!favs.length) return;
  try {
    const { items } = await searchRepos(favs.map(f => 'repo:' + f.name).join(' ') + ' fork:true', 'stars', 1);
    if (run === state && !document.activeElement?.classList.contains('note')) draw(new Map(items.map(r => [r.id, r])));
  } catch (e) { console.warn('Kaydedilenler tazelenemedi:', e); }
}

/* ---- Adres çubuğu ve filtreler ---- */
const digits = v => v.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 7);
const word = v => v.trim().replace(/[^\w.+#-]/g, '');
const LANGS = [...document.querySelectorAll('#advForm [name=lang]')].map(i => i.value);
// Her filtre: adresteki adı, varsayılanı, izin verilen değerler ya da temizleyici.
const FIELDS = {
  q: { url: 'q', clean: v => v.trim().slice(0, 200) },
  tab: { url: 'sekme', ok: ['yukselen', 'favoriler'] },
  type: { url: 'tur', ok: Object.keys(TYPES) },
  sort: { url: 'sirala', def: 'match', ok: ['stars', 'updated'] },
  where: { url: 'nerede', ok: ['name', 'description', 'readme'] },
  not: { url: 'haric', clean: v => v.replace(/[^\p{L}\p{N}\s.+#-]/gu, ' ').trim().slice(0, 80) },
  lang: { url: 'dil', clean: v => LANGS.filter(l => v.split(',').includes(l)).join(',') },
  min: { url: 'enaz', clean: digits },
  max: { url: 'encok', clean: digits },
  days: { url: 'gun', def: '180', ok: ['30', '365', '0'] },
  created: { url: 'acilis', ok: ['30', '180', '365', '1095'] },
  license: { url: 'lisans', def: 'acik', ok: ['tumu', 'mit', 'apache-2.0', 'gpl-3.0', 'agpl-3.0', 'bsd-3-clause', 'mpl-2.0'] },
  topic: { url: 'etiket', clean: v => word(v.trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-')) },
  owner: { url: 'sahip', clean: v => word(v.trim().replace(/^@/, '')) },
  easy: { url: 'kolay', ok: ['1'] },
  archived: { url: 'arsiv', ok: ['1'] },
  detail: { url: 'detay', ok: ['1'] }, // aramasız detaylı arama ekranı
  page: { url: 'sayfa', def: '1', clean: v => String(Math.min(API_LIMIT / PER_PAGE, Math.max(1, Number(digits(v)) || 1))) },
};
const DEFAULTS = Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, f.def || '']));
function normalize(raw) {
  const out = {};
  for (const [k, f] of Object.entries(FIELDS)) {
    const v = String(raw[k] ?? DEFAULTS[k]);
    out[k] = f.clean ? f.clean(v) : f.ok.includes(v) ? v : DEFAULTS[k];
  }
  if (out.min && out.max && Number(out.min) > Number(out.max)) [out.min, out.max] = [out.max, out.min];
  return out;
}
function readUrl() {
  const p = new URLSearchParams(location.search);
  return normalize(Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, p.get(f.url) ?? undefined])));
}
function urlFor(params) {
  const f = normalize(params), p = new URLSearchParams();
  for (const k in FIELDS) if (f[k] !== DEFAULTS[k]) p.set(FIELDS[k].url, f[k]);
  if (p.size > 1) p.delete('detay');
  return p.size ? '?' + p : location.pathname;
}
function visit(url) {
  prepareTranslator();
  const target = new URL(url, location.href);
  if (target.href !== location.href) history.pushState(null, '', target);
  route();
}
const go = params => visit(urlFor(params));

const optionText = (name, value) => [...document.forms.advForm[name].options].find(o => o.value === value)?.textContent;
// Yalnızca varsayılandan farklı filtreler etiket olarak görünür.
function paintActive(f) {
  const rising = f.tab === 'yukselen';
  const chips = [
    f.q && f.where && ['where', optionText('where', f.where)],
    f.not && ['not', 'Geçmesin: ' + f.not],
    ...f.lang.split(',').filter(Boolean).map(l => ['lang', l, f.lang.split(',').filter(x => x !== l).join(',')]),
    f.min && ['min', `En az ${nf.format(f.min)} yıldız`],
    f.max && ['max', `En fazla ${nf.format(f.max)} yıldız`],
    !rising && f.days !== DEFAULTS.days && f.days !== '0' && ['days', 'Güncelleme: ' + optionText('days', f.days).toLowerCase()],
    !rising && f.created && ['created', 'Açılış: ' + optionText('created', f.created).toLowerCase()],
    !['tumu', DEFAULTS.license].includes(f.license) && ['license', 'Lisans: ' + optionText('license', f.license)],
    f.topic && ['topic', '#' + f.topic],
    f.owner && ['owner', 'Sahibi: ' + f.owner],
    f.easy && ['easy', 'Yeni katkıcılara uygun'],
    f.archived && ['archived', 'Arşivlenmişler dahil'],
  ].filter(Boolean);
  $('active').replaceChildren(...chips.map(([key, text, rest]) => {
    const b = el('button', { type: 'button', textContent: text, title: 'Bu filtreyi kaldır', onclick: () => go({ ...f, [key]: rest ?? DEFAULTS[key], page: '1' }) });
    b.append(el('span', { textContent: '×', ariaHidden: 'true' }));
    return b;
  }));
}
function fillAdv(f) {
  const langs = f.lang.split(',');
  for (const input of document.forms.advForm.elements) {
    if (!(input.name in FIELDS)) continue;
    if (input.name === 'lang') input.checked = langs.includes(input.value);
    else if (input.type === 'radio') input.checked = f[input.name] === input.value;
    else if (input.type === 'checkbox') input.checked = f[input.name] === '1';
    else input.value = f[input.name];
  }
  // Kapalı bölümde seçili filtre varsa bölüm açık gelir.
  if ($('moreLangs').querySelector(':checked')) $('moreLangs').open = true;
  if (['where', 'not', 'max', 'created', 'topic', 'owner', 'easy', 'archived'].some(k => f[k])) $('moreAdv').open = true;
}
function readAdv() {
  const out = { lang: '' };
  for (const input of document.forms.advForm.elements) {
    if (!(input.name in FIELDS)) continue;
    if (input.name === 'lang') { if (input.checked) out.lang += ',' + input.value; }
    else if (input.type === 'radio') { if (input.checked) out[input.name] = input.value; }
    else out[input.name] = input.type === 'checkbox' ? (input.checked ? '1' : '') : input.value;
  }
  return out;
}
const narrow = matchMedia('(max-width: 980px)');
let advAllowed = false;
function setAdv(open) {
  $('adv').hidden = !open;
  $('results').classList.toggle('noAdv', !open);
  $('toggleAdv').setAttribute('aria-expanded', open);
}
narrow.addEventListener('change', () => setAdv(advAllowed && !narrow.matches));

/* ---- Açılış ve gezinme ---- */
function chip(label, q) { return el('button', { type: 'button', textContent: label, onclick: () => go({ q }) }); }
function paintStart() {
  const recent = store.get('repobul-son', []);
  $('recentInfo').textContent = recent.length ? `Son aramalar: ${recent.length} kayıt` : 'Son arama kaydı yok';
  $('clearRecent').disabled = !recent.length;
  $('ideas').replaceChildren(...[...new Set([...recent, ...TOPICS.map(t => t[1])])].map(value => el('option', { value })));
}
$('popular').replaceChildren(...POPULAR.map(q => chip(q, q)));
$('apps').replaceChildren(...COLLECTIONS.map(([title, items]) => el('section', {},
  el('h2', { textContent: title }), el('div', { className: 'chips' }, ...items.map(([label, q]) => chip(label, q))))));

// Ana sayfadaki üç trend repo: Trendler sayfasının ilk üçü. Arama hakkını korumak için 6 saat saklanır.
function trendCard(repo) {
  const a = el('a', { href: repo.url, target: '_blank', rel: 'noopener', title: repo.name },
    el('img', { src: avatarUrl(repo, 92), alt: '', width: 46, height: 46 }),
    el('b', { textContent: repo.name }),
    el('span', { className: 'facts' }, ...[repo.language && langTag(repo.language),
      fact(STAR, shortNum(repo.stars), 'Yıldız sayısı')].filter(Boolean)));
  a.onclick = e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    openPanel(repo);
  };
  return el('li', {}, a);
}
let trendsBusy = false;
async function paintTrends() {
  const saved = store.get('repobul-trend', null);
  const show = items => { $('trends').replaceChildren(...items.map(trendCard)); $('trendNote').textContent = ''; };
  if (saved?.items?.length) show(saved.items);
  if (trendsBusy || (saved?.items?.length && Date.now() - saved.time < 6 * 36e5)) return;
  if (!saved?.items?.length) $('trends').replaceChildren(...[1, 2, 3].map(() => el('li', { className: 'ghost' })));
  trendsBusy = true;
  try {
    const items = (await searchRepos(buildQuery({ ...DEFAULTS, tab: 'yukselen' }), 'stars', '1')).items.slice(0, 3);
    store.set('repobul-trend', { time: Date.now(), items });
    show(items);
  } catch (e) {
    if (!saved?.items?.length) { $('trends').replaceChildren(); $('trendNote').textContent = 'Trendler yüklenemedi. ' + e.message; }
  } finally { trendsBusy = false; }
}
function route() {
  const f = readUrl(), home = urlFor(f) === location.pathname, favs = f.tab === 'favoriler';
  if ($('panel').open) $('panel').close();
  const apply = () => {
    document.body.dataset.view = home ? 'home' : 'results';
    $('start').hidden = !home;
    $('results').hidden = home;
    $('q').value = f.q;
    const rising = f.tab === 'yukselen', type = !favs && f.type;
    $('sort').value = rising ? 'trend' : !f.q && f.sort === 'match' ? 'stars' : f.sort;
    $('sort').options[0].disabled = !f.q;
    $('sort').hidden = favs || !!type || !!f.detail || (rising && !f.q);
    $('types').hidden = home || favs || !f.q;
    $('types').replaceChildren(...[['', 'Repolar'], ...Object.entries(TYPES).map(([k, t]) => [k, t[0]])].map(([k, label]) => {
      const a = el('a', { href: urlFor({ ...f, type: k, page: '1' }), textContent: label });
      if (k === f.type) a.setAttribute('aria-current', 'page');
      return a;
    }));
    fillAdv(f);
    for (const l of document.querySelectorAll('.notRising')) l.hidden = rising;
    $('navFavs').setAttribute('aria-pressed', favs);
    // Geniş ekranda hep açık; dar ekranda her yeni sonuçta kapanır.
    advAllowed = !home && !favs && !type;
    $('toggleAdv').hidden = !advAllowed;
    setAdv(advAllowed && (!narrow.matches || !!f.detail));
    if ($('apps').matches(':popover-open')) $('apps').hidePopover();
    for (const d of document.querySelectorAll('.sheet[open]')) d.close();
  };
  const changed = (document.body.dataset.view === 'home') !== home;
  if (changed && document.startViewTransition) document.startViewTransition(apply); else apply();
  scrollTo(0, 0);
  const what = favs ? 'Kaydedilenler' : f.detail ? 'Detaylı arama' : f.q || f.owner || f.topic || (f.type === 'konular' ? 'Öne çıkan konular' : f.tab ? 'Trendler' : 'Detaylı arama');
  document.title = home ? TITLE : `${what}${f.page > 1 ? ` (sayfa ${f.page})` : ''} | RepoBul`;
  if (home) {
    state = null;
    paintStart();
    paintTrends();
    if (matchMedia('(pointer: fine)').matches) $('q').focus({ preventScroll: true });
  } else if (favs) showFavs();
  else if (f.detail) {
    state = null;
    resetResults('Detaylı arama');
    $('status').textContent = 'Filtreleri seçip “Filtreleri uygula” düğmesine bas. İstersen yukarıya bir konu da yazabilirsin.';
  } else {
    if (f.q && f.page === '1') {
      store.set('repobul-son', [f.q, ...store.get('repobul-son', []).filter(x => x !== f.q)].slice(0, 8));
      paintStart();
    }
    state = { params: f };
    resetResults(f.q ? '' : f.type === 'konular' ? 'Öne çıkan konular' : f.tab ? 'Trend repolar' : '');
    paintActive(f);
    loadPage();
  }
}
$('form').addEventListener('submit', e => {
  e.preventDefault();
  const f = readUrl(), q = $('q').value.trim();
  const home = document.body.dataset.view === 'home';
  if (!q && (home || f.detail || f.type)) return $('q').focus();
  if (matchMedia('(pointer: coarse)').matches) $('q').blur();
  go({ ...f, q, page: '1', tab: f.q && f.tab === 'yukselen' ? f.tab : '' });
});
for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => $(b.dataset.open).showModal();
for (const d of document.querySelectorAll('.sheet')) d.addEventListener('click', e => { if (e.target === d) d.close(); });

$('sort').addEventListener('change', () => {
  const sort = $('sort').value;
  go({ ...readUrl(), page: '1', ...(sort === 'trend' ? { tab: 'yukselen' } : { tab: '', sort }) });
});
$('advForm').addEventListener('submit', e => {
  e.preventDefault();
  go({ ...readUrl(), ...readAdv(), q: $('q').value, page: '1' });
});
$('clearAdv').onclick = () => { const { q, tab } = readUrl(); if (q || tab) go({ q, tab }); else fillAdv(DEFAULTS); };
$('toggleAdv').onclick = () => {
  setAdv($('adv').hidden);
  if (!$('adv').hidden && narrow.matches) $('adv').scrollIntoView({ block: 'start' });
};
$('navFavs').onclick = () => go({ tab: 'favoriler' });
$('clearRecent').onclick = () => { store.set('repobul-son', []); paintStart(); };
$('retry').onclick = () => { prepareTranslator(); loadPage(); };
// Site içi bağlantılar sayfayı yeniden yüklemeden açılır.
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="?"], a[href="./"], #pages a');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault();
  visit(a.getAttribute('href') === '?' ? location.pathname : a.getAttribute('href'));
});
addEventListener('popstate', route);
addEventListener('storage', paintFavs);

$('year').textContent = new Date().getFullYear();
for (const li of document.querySelectorAll('.contact')) {
  const a = li.firstElementChild;
  li.hidden = !CONTACT_EMAIL;
  if (CONTACT_EMAIL) a.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(a.dataset.subject)}`;
}
$('wipe').onclick = () => {
  if (!confirm('Kaydettiğin repolar, notların, son aramaların ve ayarların silinecek. Bu geri alınamaz. Silinsin mi?')) return;
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('repobul-')) localStorage.removeItem(k); } catch { /* kayıt kapalı */ }
  delete document.documentElement.dataset.theme;
  $('wipeInfo').textContent = 'Kayıtların silindi.';
  paintTheme(); paintStart(); paintFavs();
};
paintTheme();
paintStart();
paintFavs();
prepareTranslator(); // paket zaten inmişse tıklama beklemeden hazır olur
route();
