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
  const prebuiltVideoCovers = new Set([
  "96b934ab-f071-433c-bcd5-cc93e82e62e3",
  "ffc21ed9-686d-489c-b02d-098cc82ff52c",
  "cc9a9c06-28e5-4f0a-bdad-87dc3106125d",
  "aa5be733-72e8-43e8-9576-5d962de82cea",
  "dbde9882-e5eb-40c2-b8fc-e145e3456629",
  "8be78f6d-7225-4149-926f-ced992f6bce3",
  "d5d5a09f-28bf-4d19-a1cf-c3f8fcc9287b",
  "60ffdb0a-a75c-4450-9940-06b369e1acb3",
  "1501c8f9-03ee-4433-a4ed-bf97d0a06cd1",
  "60e808b3-19d7-4c6d-8783-e6ffd95d8db3",
  "47f771f5-154f-4955-b65c-f9f69b02433a",
  "24beac26-f726-41b5-9d99-7158b85e4221",
  "2b8d2199-7e8d-440f-85f6-dfe22e94f8dd",
  "ec315ff5-5ba0-4dab-8745-7a9edfd05f08",
  "0c73283f-cacc-4da7-a387-ce64a8923fc3",
  "3dbcf3cb-5cff-46c9-a0a5-6aac07e56489"
]);
  function prebuiltCover(url) {
    const key = /^\/media\/([0-9a-f-]{36})\.(?:mp4|webm)$/i.exec(url)?.[1];
    return key && prebuiltVideoCovers.has(key) ? '/assets/video-posters/' + key + '.webp' : '';
  }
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
  const albumBar = element('div','portfolio-album-bar');
  albumBar.hidden = true;
  const albumBack = element('button','portfolio-filter',tr('رجوع للألبومات','Back to albums'));
  albumBack.type = 'button';
  const albumHeading = element('h2','portfolio-album-heading');
  albumHeading.dir = 'auto';
  albumHeading.tabIndex = -1;
  albumBar.append(albumBack,albumHeading);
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
  const thumbnailsButton = element('button','portfolio-player-close portfolio-player-thumbs',tr('كل الصور','All photos'));
  thumbnailsButton.type = 'button';
  thumbnailsButton.hidden = true;
  const playerActions = element('div','portfolio-player-actions');
  playerActions.append(thumbnailsButton,close);
  chrome.append(playerStatus,playerActions);
  const photoDots = element('div','portfolio-photo-dots');
  photoDots.setAttribute('aria-hidden','true');
  photoDots.dir = 'ltr';
  photoDots.hidden = true;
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
  player.append(chrome,figure,photoDots);
  view.append(header,heading,status,tabs,albumBar,tiles,player);
  document.body.setAttribute('data-portfolio-page','');
  document.body.append(view);
  document.title = title + ' | Cam Zone';
  let allItems = [], playing = [], index = 0, current, opener, filter = 'all', activeAlbum = '', photoAlbum = false, skipPhotoTapUntil = 0;
  const albumKey = item => !item.image ? '' : item.album ? 'company:' + item.album.toLowerCase() : 'category-photos';
  const albumTitle = item => item?.album || tr('صور القسم','Category photos');
  let albumButtons = new Map();
  albumBack.addEventListener('click', () => {
    const key = activeAlbum;
    activeAlbum = '';
    renderTiles();
    (albumButtons.get(key) || filters.get(filter))?.focus({preventScroll:true});
  });
  const labels = {all:tr('الكل','All'),photo:tr('الصور','Photos'),video:tr('الفيديوهات','Videos')};
  const filters = new Map();
  for (const [key,label] of Object.entries(labels)) {
    const button = element('button','portfolio-filter',label);
    button.type = 'button';
    button.addEventListener('click',() => { filter = key; activeAlbum = ''; renderTiles(); });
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
  function openItem(item, button, slideshow = false) {
    opener = button;
    photoAlbum = slideshow && item.image;
    skipPhotoTapUntil = 0;
    if (photoAlbum) player.setAttribute('data-photo-album','');
    else player.removeAttribute('data-photo-album');
    thumbnailsButton.hidden = !photoAlbum;
    playing = allItems.filter(candidate => candidate.image === item.image &&
      (!item.image || albumKey(candidate) === albumKey(item)));
    index = playing.indexOf(item);
    player.showModal();
    show();
    close.focus({preventScroll:true});
  }
  thumbnailsButton.addEventListener('click', () => {
    if (!photoAlbum || !playing[index]) return;
    activeAlbum = albumKey(playing[index]);
    player.close();
    renderTiles();
    albumHeading.focus();
  });
  content.addEventListener('click', () => {
    if (photoAlbum && Date.now() > skipPhotoTapUntil) step(1);
  });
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
      current.preload = 'none';
      if (item.poster) current.poster = item.poster;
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
    const position = new Intl.NumberFormat(view.lang).format(index+1) + ' / ' + new Intl.NumberFormat(view.lang).format(playing.length);
    playerStatus.textContent = (photoAlbum ? albumTitle(item) + ' · ' : '') + position;
    photoDots.hidden = !photoAlbum || playing.length < 2;
    photoDots.replaceChildren();
    if (!photoDots.hidden) {
      const count = Math.min(playing.length,7);
      const start = Math.min(Math.max(index - 3,0),playing.length - count);
      for (let i = start; i < start + count; i++) {
        const dot = element('span','portfolio-photo-dot');
        if (i === index) dot.setAttribute('data-current','');
        else if ((i === start && start > 0) || (i === start + count - 1 && i < playing.length - 1)) dot.setAttribute('data-edge','');
        photoDots.append(dot);
      }
    }
    left.hidden = right.hidden = photoAlbum || playing.length < 2;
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
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      skipPhotoTapUntil = Date.now() + 420;
      step(dx < 0 ? 1 : -1);
    }
  },{passive:true});
  window.addEventListener('pagehide',() => { if (current?.tagName === 'VIDEO') current.pause(); });
  const matches = item => filter === 'all' || item.image === (filter === 'photo');
  function renderTiles() {
    const visible = allItems.filter(matches);
    const albums = new Map();
    for (const item of visible) {
      const key = albumKey(item);
      if (!key) continue;
      if (!albums.has(key)) albums.set(key,[]);
      if (albums.get(key).length < 3) albums.get(key).push(item);
    }
    const shown = activeAlbum ? visible.filter(item => albumKey(item) === activeAlbum) : visible;
    albumBar.hidden = !activeAlbum;
    albumHeading.textContent = activeAlbum ? albumTitle(albums.get(activeAlbum)?.[0]) : '';
    albumButtons = new Map();
    tiles.replaceChildren();
    for (const [key,button] of filters) button.setAttribute('aria-pressed',String(key === filter));
    status.hidden = shown.length > 0;
    if (!shown.length) status.textContent = tr('ما في أعمال بهالفلتر حالياً.','No work matches this filter.');
    shown.forEach((item,i) => {
      const key = albumKey(item);
      if (!activeAlbum && key) {
        if (albumButtons.has(key)) return;
        const card = element('button','portfolio-tile portfolio-album-card');
        card.type = 'button';
        const frame = element('span','portfolio-tile-frame');
        const cover = element('img','portfolio-thumb-media');
        cover.alt = '';
        cover.loading = 'lazy';
        cover.decoding = 'async';
        cover.src = item.url;
        frame.append(cover);
        const name = element('span','portfolio-tile-title',albumTitle(item));
        name.dir = 'auto';
        const stack = element('span','portfolio-album-stack');
        // Use the album's own next photos behind the cover; load them after the visible cover.
        for (const [i,photo] of (albums.get(key) || []).slice(1,3).entries()) {
          const back = element('img','portfolio-album-peek portfolio-album-peek-' + (i+1));
          back.alt = '';
          back.setAttribute('aria-hidden','true');
          back.loading = 'lazy';
          back.decoding = 'async';
          back.fetchPriority = 'low';
          back.addEventListener('error',() => back.remove(),{once:true});
          back.src = photo.url;
          stack.prepend(back);
        }
        stack.append(frame);
        const label = element('span','portfolio-album-card-open',tr('افتح الألبوم','Open album'));
        card.append(stack,name,label);
        card.addEventListener('click',() => openItem(item,card,true));
        albumButtons.set(key,card);
        tiles.append(card);
        return;
      }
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
        if (item.poster) {
          const image = element('img','portfolio-thumb-media');
          image.alt = '';
          image.loading = 'lazy';
          image.decoding = 'async';
          image.addEventListener('error',() => image.remove(),{once:true});
          image.src = item.poster;
          frame.append(image);
        }
        const play = element('span','portfolio-tile-play','▶');
        play.setAttribute('aria-hidden','true');
        frame.append(play);
      }
      tile.append(frame);
      if (item.title) tile.append(element('span','portfolio-tile-title',item.title));
      tile.addEventListener('click',() => openItem(item,tile,!!item.image));
      tiles.append(tile);
    });
  }
  const previous = olderMedia(panel);
  function display(entries, failed) {
    const media = Array.isArray(entries) ? entries.filter(item => item && item.category === id && typeof item.url === 'string' &&
      !(id === 'medical' && item.url === hiddenMedicalUpload)).map(item => ({
      url:item.url, image:/\.(jpe?g|png|webp)(?:[?#]|$)/i.test(item.url),
      title:(arabic ? item.ar || item.en : item.en || item.ar) || '', alt:'',
      album: typeof item.album === 'string' ? item.album.normalize('NFC').trim().replace(/ +/g, ' ') : '',
      poster: typeof item.poster === 'string' && /^\/media\/[0-9a-f-]{36}\.(?:jpe?g|png|webp)$/i.test(item.poster)
        ? item.poster : prebuiltCover(item.url)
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
