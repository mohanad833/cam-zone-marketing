const reelPanels = new Map([...document.querySelectorAll('[data-reel-category]')].map(panel => [panel.dataset.reelCategory, panel]));
function renderReels(items) {
  for (const [category, panel] of reelPanels) {
    const reels = items.filter(item => item.category === category);
    if (!reels.length) continue;
    const gallery = document.createElement('div');
    gallery.className = 'reel-gallery';
    for (const item of reels) {
      const figure = document.createElement('figure');
      const isImage = /\.(jpe?g|png|webp)(?:[?#]|$)/i.test(item.url);
      const media = document.createElement(isImage ? 'img' : 'video');
      if (isImage) {
        media.loading = 'lazy';
        media.decoding = 'async';
      } else {
        media.controls = true;
        media.playsInline = true;
        media.preload = 'none';
      }
      media.src = item.url;
      const label = document.createElement('figcaption');
      const update = () => {
        const arabic = document.documentElement.lang === 'ar';
        label.textContent = (arabic ? item.ar || item.en : item.en || item.ar) || '';
        label.hidden = !label.textContent;
        if (isImage) media.alt = label.textContent;
        else media.setAttribute('aria-label', label.textContent || (arabic ? 'فيديو من أعمال كام زون' : 'Cam Zone portfolio video'));
      };
      update();
      document.getElementById('language-toggle')?.addEventListener('click', update);
      figure.append(media, label);
      gallery.append(figure);
    }
    panel.querySelector('.section-reels')?.remove();
    panel.querySelector('summary').after(gallery);
    panel.addEventListener('toggle', () => {
      if (panel.open) return;
      for (const video of gallery.querySelectorAll('video')) video.pause();
    });
  }
}
if (reelPanels.size) {
  fetch('/reels.json', {cache:'no-store'})
    .then(response => response.ok ? response.json() : [])
    .then(renderReels)
    .catch(error => console.warn('Could not load portfolio reels.', error));
}
