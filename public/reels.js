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
        label.append(element('span','',gate.textContent.trim() || categoryName(id)));
        card.append(coverFrame,label);
        gate.replaceWith(card);
      });
      group.classList.add('film-grid');
      for (const panel of matching) panel.closest('.portfolio-list')?.classList.add('film-list-hidden');
    }
  }
  // Keep the artwork as a cover or in storage, but do not list these gallery entries.
  const hiddenLegacyArt = new Set(['graphic-campaign','film-5']);
  const hiddenMedicalUpload = '/media/e84e1e2d-c752-425d-a767-c7e42bd0a507.jpg';
  function olderMedia(panel) {
    if (!panel) return [];
    return [...panel.querySelectorAll('.project-stills img, .section-reels video, .project-stills video')]
      .filter(media => !hiddenLegacyArt.has(media.id) && !hiddenLegacyArt.has(media.dataset.portfolioImage))
      .map(media => ({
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
  const tabs = element('div','portfolio-filters');
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label',tr('نوع العمل','Filter portfolio'));
  const tiles = element('div','portfolio-thumbnails');
  const status = element('p','portfolio-status',tr('جاري تحميل الأعمال…','Loading the portfolio…'));
  status.setAttribute('role','status');
  const player = element('dialog','portfolio-player');
  player.setAttribute('aria-label',tr('عارض أعمال كام زون','Cam Zone portfolio viewer'));
  const chrome = element('div','portfolio-player-bar');
  const playerStatus = element('p','portfolio-status');
  playerStatus.setAttribute('role','status');
  const close = element('button','portfolio-player-close',tr('إغلاق','Close')+' ×');
  close.type = 'button';
  close.addEventListener('click',() => player.close());
  chrome.append(playerStatus,close);
  const figure = element('figure','portfolio-stage');
  const caption = element('figcaption','portfolio-caption');
  const content = element('div','portfolio-slide');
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
  player.append(chrome,figure);
  view.append(header,heading,status,tabs,tiles,player);
  document.body.setAttribute('data-portfolio-page','');
  document.body.append(view);
  document.title = title + ' | Cam Zone';
  let allItems = [], playing = [], index = 0, current, opener, filter = 'all';
  const labels = {all:tr('الكل','All'),photo:tr('الصور','Photos'),video:tr('الفيديوهات','Videos')};
  const filters = new Map();
  for (const [key,label] of Object.entries(labels)) {
    const button = element('button','portfolio-filter',label);
    button.type = 'button';
    button.addEventListener('click',() => { filter = key; renderTiles(); });
    tabs.append(button);
    filters.set(key,button);
  }
  function stopMedia() {
    if (current?.tagName === 'VIDEO') current.pause();
    content.replaceChildren();
    current = null;
  }
  player.addEventListener('close',() => {
    stopMedia();
    if (opener?.isConnected) opener.focus({preventScroll:true});
  });
  player.addEventListener('click',event => { if (event.target === player) player.close(); });
  function openItem(item, button) {
    opener = button;
    playing = allItems.filter(candidate => candidate.image === item.image);
    index = playing.indexOf(item);
    player.showModal();
    show();
    close.focus({preventScroll:true});
  }
  const step = delta => {
    if (!player.open || playing.length < 2) return;
    index = (index + delta + playing.length) % playing.length;
    show();
  };
  function show() {
    stopMedia();
    const item = playing[index];
    current = element(item.image ? 'img' : 'video','portfolio-media');
    if (item.image) {
      current.alt = item.alt || item.title;
      current.draggable = false;
      current.decoding = 'async';
    } else {
      current.controls = true;
      current.playsInline = true;
      current.preload = 'metadata';
      current.setAttribute('aria-label',item.title || tr('فيديو من أعمال كام زون','Cam Zone portfolio video'));
    }
    current.addEventListener('error',event => {
      if (event.currentTarget !== current || !current.isConnected) return;
      playerStatus.textContent = tr('تعذّر تحميل هالملف. جرّب العمل التالي.','This file could not be loaded. Try the next work.');
    },{once:true});
    current.src = item.url;
    content.append(current);
    caption.textContent = item.title;
    caption.hidden = !item.title;
    playerStatus.textContent = new Intl.NumberFormat(view.lang).format(index+1) + ' / ' + new Intl.NumberFormat(view.lang).format(playing.length);
    left.hidden = right.hidden = playing.length < 2;
  }
  left.addEventListener('click',() => step(-1));
  right.addEventListener('click',() => step(1));
  document.addEventListener('keydown',event => {
    if (!player.open || playing.length < 2 || event.altKey || event.ctrlKey || event.metaKey || event.target?.closest?.('video, input, textarea')) return;
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1);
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
  window.addEventListener('pagehide',() => { if (current?.tagName === 'VIDEO') current.pause(); });
  const videos = new WeakMap();
  const queue = [];
  let inFlight = 0;
  function touchThumbs() {
    while (inFlight < 2 && queue.length) {
      const thumb = queue.shift();
      if (!thumb.isConnected) continue;
      const url = videos.get(thumb);
      if (!url) continue;
      inFlight++;
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (ok && thumb.isConnected) {
          // Copy the frame, then release the media request. No tile autoplays.
          try {
            if (!thumb.videoWidth || !thumb.videoHeight) throw Error('No preview frame');
            const canvas = element('canvas','portfolio-thumb-media');
            const ratio = Math.min(1,420/Math.max(thumb.videoWidth,thumb.videoHeight));
            canvas.width = Math.max(1,Math.round(thumb.videoWidth*ratio));
            canvas.height = Math.max(1,Math.round(thumb.videoHeight*ratio));
            canvas.setAttribute('aria-hidden','true');
            canvas.getContext('2d').drawImage(thumb,0,0,canvas.width,canvas.height);
            thumb.replaceWith(canvas);
          } catch { thumb.remove(); }
        } else {
          thumb.remove();
        }
        thumb.removeAttribute('src');
        thumb.load();
        inFlight--;
        touchThumbs();
      };
      const timer = setTimeout(() => finish(false),5500);
      thumb.addEventListener('loadeddata',() => finish(true),{once:true});
      thumb.addEventListener('error',() => finish(false),{once:true});
      thumb.src = url.split('#')[0] + '#t=0.1';
    }
  }
  const observe = typeof IntersectionObserver !== 'undefined' && !navigator.connection?.saveData
    ? new IntersectionObserver(entries => {
        for (const entry of entries) if (entry.isIntersecting) {
          observe.unobserve(entry.target);
          queue.push(entry.target);
        }
        touchThumbs();
      },{rootMargin:'0px'}) : null;
  const matches = item => filter === 'all' || item.image === (filter === 'photo');
  function renderTiles() {
    observe?.disconnect();
    queue.length = 0;
    const shown = allItems.filter(matches);
    tiles.replaceChildren();
    for (const [key,button] of filters) button.setAttribute('aria-pressed',String(key === filter));
    status.hidden = shown.length > 0;
    if (!shown.length) status.textContent = tr('ما في أعمال بهالفلتر حالياً.','No work matches this filter.');
    shown.forEach((item,i) => {
      const tile = element('button','portfolio-tile');
      tile.type = 'button';
      tile.setAttribute('aria-label',item.title || (item.image ? tr('صورة','Photo') : tr('فيديو','Video'))+' '+(i+1));
      const frame = element('span','portfolio-tile-frame');
      if (item.image) {
        const image = element('img','portfolio-thumb-media');
        image.src = item.url;
        image.alt = '';
        image.loading = 'lazy';
        image.decoding = 'async';
        frame.append(image);
      } else {
        frame.classList.add('is-video');
        if (observe) {
          const peek = element('video','portfolio-thumb-media portfolio-preview-source');
          peek.muted = true;
          peek.playsInline = true;
          peek.preload = 'metadata';
          if (new URL(item.url,location.href).origin !== location.origin) peek.crossOrigin = 'anonymous';
          peek.setAttribute('aria-hidden','true');
          videos.set(peek,item.url);
          frame.append(peek);
          observe.observe(peek);
        }
        const play = element('span','portfolio-tile-play','▶');
        play.setAttribute('aria-hidden','true');
        frame.append(play);
      }
      tile.append(frame);
      if (item.title) tile.append(element('span','portfolio-tile-title',item.title));
      tile.addEventListener('click',() => openItem(item,tile));
      tiles.append(tile);
    });
  }
  const previous = olderMedia(panel);
  function display(entries, failed) {
    const media = Array.isArray(entries) ? entries.filter(item => item && item.category === id && typeof item.url === 'string' &&
      !(id === 'medical' && item.url === hiddenMedicalUpload)).map(item => ({
      url:item.url, image:/\.(jpe?g|png|webp)(?:[?#]|$)/i.test(item.url),
      title:(arabic ? item.ar || item.en : item.en || item.ar) || '', alt:''
    })) : [];
    const urls = new Set();
    allItems = [...media, ...previous].filter(item => !urls.has(item.url) && urls.add(item.url));
    if (allItems.length) { renderTiles(); return; }
    tabs.hidden = true;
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
