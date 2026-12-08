(() => {
  const panels = new Map([...document.querySelectorAll('[data-reel-category]')].map(panel => [panel.dataset.reelCategory, panel]));
  const home = location.pathname === '/ar' || location.pathname.startsWith('/ar/') ? '/ar' : '/';
  const arabic = home === '/ar';
  const tr = (ar, en) => arabic ? ar : en;
  const route = /^\/(?:ar\/)?portfolio\/([a-z-]+)\/?$/.exec(location.pathname);
  const names = {
    medical:['القسم الطبي','Healthcare Portfolio'], products:['المنتجات','Products'],
    fashion:['الملابس','Fashion'], restaurants:['المطاعم','Restaurants'],
    'graphic-design':['التصميم الجرافيكي','Graphic Design'], events:['الفعاليات','Events']
  };
  const categoryName = id => tr(...(names[id] || ['', '']));
  const urlFor = (id, ar = arabic) => (ar ? '/ar' : '') + '/portfolio/' + id;
  function element(tag, cls, label) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (label) el.textContent = label;
    return el;
  }
  function link(href, cls, label) {
    const a = element('a', cls, label);
    a.href = href;
    return a;
  }
  function homeCards() {
    const groups = [...document.querySelectorAll('.portfolio-gates')];
    for (const group of groups) {
      const gates = [...group.querySelectorAll('button.gate')];
      const matching = [...(group.parentElement?.querySelectorAll('[data-reel-category]') || [])];
      if (!gates.length || gates.length !== matching.length) continue;
      gates.forEach((gate, index) => {
        const id = matching[index].dataset.reelCategory;
        const card = link(urlFor(id), 'film-card');
        const cover = gate.querySelector('img')?.getAttribute('src') || document.getElementById(gate.dataset.cover)?.getAttribute('src');
        const coverFrame = element('span','film-card-cover');
        if (cover) {
          const image = element('img');
          image.src = cover;
          image.alt = '';
          image.loading = 'lazy';
          coverFrame.append(image);
        }
        const label = element('span', 'film-card-label');
        const count = element('span', 'film-card-number', String(index + 1).padStart(2, '0'));
        count.setAttribute('aria-hidden','true');
        label.append(element('span','',gate.textContent.trim() || categoryName(id)),count);
        card.append(coverFrame,label);
        gate.replaceWith(card);
      });
      group.classList.add('film-grid');
      for (const panel of matching) panel.closest('.portfolio-list')?.classList.add('film-list-hidden');
    }
  }
  function olderMedia(panel) {
    if (!panel) return [];
    return [...panel.querySelectorAll('.project-stills img, .section-reels video, .project-stills video')].map(media => ({
      url:media.getAttribute('src') || media.querySelector('source')?.getAttribute('src'),
      image:media.tagName === 'IMG',
      title:media.closest('figure')?.querySelector('figcaption')?.textContent?.trim() || '',
      alt:media.getAttribute('alt') || ''
    })).filter(item => item.url);
  }
  if (!route) { homeCards(); return; }
  const id = route[1];
  const panel = panels.get(id);
  const title = panel?.querySelector('summary')?.textContent?.trim() || categoryName(id);
  const view = element('main', 'portfolio-view');
  view.lang = arabic ? 'ar' : 'en';
  view.dir = arabic ? 'rtl' : 'ltr';
  const header = element('header','portfolio-view-bar');
  const back = link(home + '#work','portfolio-view-link',tr('رجوع للأعمال','Back to work'));
  const locale = link(urlFor(id,!arabic),'portfolio-view-link',tr('English','العربية'));
  locale.lang = tr('en','ar');
  header.append(back,locale);
  const heading = element('h1','portfolio-view-title',title);
  const figure = element('figure','portfolio-stage');
  const caption = element('figcaption','portfolio-caption');
  const content = element('div','portfolio-slide');
  const status = element('p','portfolio-status',tr('جاري تحميل الأعمال…','Loading the portfolio…'));
  status.setAttribute('role','status');
  const control = (label, symbol) => {
    const button = element('button','portfolio-arrow',symbol);
    button.type = 'button';
    button.setAttribute('aria-label',label);
    button.hidden = true;
    return button;
  };
  const left = control(tr('العمل السابق','Previous work'),'←');
  const right = control(tr('العمل التالي','Next work'),'→');
  const grid = element('div','portfolio-media-grid');
  grid.dir = 'ltr';
  grid.append(left,content,right);
  figure.append(grid,caption);
  view.append(header,heading,status,figure);
  document.body.setAttribute('data-portfolio-page','');
  document.body.append(view);
  document.title = title + ' | Cam Zone';
  let items = [], index = 0, current, preloaded;
  function preloadNext() {
    if (navigator.connection?.saveData || items.length < 2) return;
    const next = items[(index+1)%items.length];
    if (!next?.image || preloaded?.getAttribute('src') === next.url) return;
    preloaded = new Image();
    preloaded.fetchPriority = 'low';
    preloaded.decoding = 'async';
    preloaded.src = next.url;
  }
  const step = delta => {
    if (items.length < 2) return;
    index = (index + delta + items.length) % items.length;
    show();
  };
  function show() {
    if (current?.tagName === 'VIDEO') current.pause();
    const item = items[index];
    current = element(item.image ? 'img' : 'video','portfolio-media');
    if (item.image) {
      current.alt = item.alt || item.title;
      current.draggable = false;
      current.decoding = 'async';
      current.addEventListener('load', event => {
        if (event.currentTarget === current) preloadNext();
      },{once:true});
    } else {
      current.addEventListener('loadeddata', event => {
        if (event.currentTarget === current) preloadNext();
      },{once:true});
      current.controls = true;
      current.playsInline = true;
      current.preload = 'metadata';
      current.setAttribute('aria-label',item.title || tr('فيديو من أعمال كام زون','Cam Zone portfolio video'));
    }
    current.addEventListener('error', event => {
      if (event.currentTarget !== current || !current.isConnected) return;
      status.hidden = false;
      status.textContent = tr('تعذّر تحميل هالملف. جرّب العمل التالي.','This file could not be loaded. Try the next work.');
    }, {once:true});
    current.src = item.url;
    content.replaceChildren(current);
    caption.textContent = item.title;
    caption.hidden = !item.title;
    status.hidden = false;
    status.textContent = new Intl.NumberFormat(view.lang).format(index+1) + ' / ' + new Intl.NumberFormat(view.lang).format(items.length);
    left.hidden = right.hidden = items.length < 2;
  }
  left.addEventListener('click',() => step(-1));
  right.addEventListener('click',() => step(1));
  document.addEventListener('keydown', event => {
    if (items.length < 2 || event.altKey || event.ctrlKey || event.metaKey || event.target?.closest?.('video, input, textarea')) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  });
  let touch;
  grid.addEventListener('touchstart',event => {
    touch = null;
    if (event.target.closest('button') || event.touches.length !== 1) return;
    const point = event.touches[0];
    const video = event.target.closest('video');
    if (video && point.clientY >= video.getBoundingClientRect().bottom - 52) return;
    touch = [point.clientX,point.clientY];
  },{passive:true});
  grid.addEventListener('touchcancel',() => {touch = null;},{passive:true});
  grid.addEventListener('touchend',event => {
    if (!touch || !event.changedTouches.length) return;
    const dx = event.changedTouches[0].clientX - touch[0];
    const dy = event.changedTouches[0].clientY - touch[1];
    touch = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
  },{passive:true});
  window.addEventListener('pagehide', () => { if (current?.tagName === 'VIDEO') current.pause(); });
  const previous = olderMedia(panel);
  function display(entries, failed) {
    const media = Array.isArray(entries) ? entries.filter(item => item && item.category === id && typeof item.url === 'string').map(item => ({
      url:item.url, image:/\.(jpe?g|png|webp)(?:[?#]|$)/i.test(item.url),
      title:(arabic ? item.ar || item.en : item.en || item.ar) || '', alt:''
    })) : [];
    const urls = new Set();
    items = [...media, ...previous].filter(item => !urls.has(item.url) && urls.add(item.url));
    if (items.length) { show(); return; }
    figure.hidden = true;
    status.textContent = failed ? tr('تعذّر تحميل أعمال هالقسم. جرّب تحديث الصفحة.','Could not load this gallery. Try refreshing the page.') :
      tr('ما في أعمال منشورة بهالقسم حالياً.','No work has been published in this category yet.');
    const fallback = panel?.querySelector('.section-reels a[href]');
    if (fallback) view.append(link(fallback.href,'portfolio-view-link',tr('شوف أعمال كام زون على إنستغرام','See Cam Zone work on Instagram')));
  }
  const embedded = document.getElementById('portfolio-items');
  if (embedded) {
    try { display(JSON.parse(embedded.textContent),false); return; }
    catch { /* Network fallback if page data could not be read. */ }
  }
  const request = new AbortController();
  const timer = setTimeout(() => request.abort(), 12000);
  fetch('/reels.json',{cache:'no-store',signal:request.signal})
    .then(response => { if (!response.ok) throw Error('Gallery unavailable'); return response.json(); })
    .then(items => display(items,false))
    .catch(() => display([],true))
    .finally(() => clearTimeout(timer));
})();
