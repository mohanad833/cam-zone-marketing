const reelPanels = new Map([...document.querySelectorAll('[data-reel-category]')].map(panel => [panel.dataset.reelCategory, panel]));
function renderReels(items) {
  for (const [category, panel] of reelPanels) {
    const reels = items.filter(item => item.category === category);
    if (!reels.length) continue;
    const gallery = document.createElement('div');
    gallery.className = 'reel-gallery';
    for (const item of reels) {
      const figure = document.createElement('figure');
      const video = document.createElement('video');
      video.controls = true;
      video.playsInline = true;
      video.preload = 'none';
      video.src = item.url;
      const label = document.createElement('figcaption');
      const update = () => {
        label.textContent = document.documentElement.lang === 'ar' ? item.ar : item.en;
        video.setAttribute('aria-label', label.textContent);
      };
      update();
      document.getElementById('language-toggle')?.addEventListener('click', update);
      figure.append(video, label);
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
