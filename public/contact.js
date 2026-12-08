(() => {
  const section = document.getElementById('contact');
  const original = section?.querySelector('.contact');
  const form = document.getElementById('brief');
  const dialog = document.getElementById('quote-dialog');
  if (!original || !form || !dialog?.contains(form) || section.classList.contains('cz-contact')) return;
  const ar = document.documentElement.lang === 'ar';
  const tr = (a, e) => ar ? a : e;
  function el(tag, cls, message) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (message) n.textContent = message;
    return n;
  }
  const svg = {
    whatsapp: '<path d="M20 11.6a8 8 0 0 1-11.8 7l-4.2 1.1L5.1 16A8 8 0 1 1 20 11.6Z"/><path d="M9 8c-1 2 1 5 3.5 6.4.8.4 2 .5 2.7-.2l.4-.9-2.1-1-1.1 1c-1.5-.6-2.3-1.5-2.7-2.7l.7-.8L9.6 8Z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
    phone: '<path d="M7 4H4c0 8 8 16 16 16v-3l-4-2-2 2a16 16 0 0 1-7-7l2-2Z"/>'
  };
  const layout = el('div','wrap cz-contact-layout');
  const info = el('div','cz-contact-intro');
  const tag = el('p','cz-contact-tag',original.querySelector('h2')?.textContent || tr('تواصل معنا','Contact Us'));
  const heading = el('h2','cz-contact-headline',tr('خلّينا نحكي عن','Let’s talk about'));
  heading.append(' ',el('em','',tr('مشروعك','your project')));
  info.append(tag,heading,el('p','cz-contact-summary',tr('عندك فكرة لمشروع؟ احكيلنا عنها، ومنختار معك الخدمة اللي بتناسبك.','Tell us what you have in mind. We’ll help you find the right service for your project.')));
  const direct = el('div','cz-contact-direct');
  function contactCard(href, icon, title, copy, external = false) {
    const link = el('a','cz-contact-card');
    link.setAttribute('href',href);
    if (external) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
    const mark = el('span','cz-contact-icon');
    mark.innerHTML = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + svg[icon] + '</svg>';
    const label = el('span','cz-contact-label');
    const detail = el('small','');
    detail.append(el('bdi','',copy));
    label.append(el('strong','',title),detail);
    const arrow = el('span','cz-contact-arrow','↗');
    arrow.setAttribute('aria-hidden','true');
    link.append(mark,label,arrow);
    direct.append(link);
  }
  const actualWhatsApp = original.querySelector('a[href^="https://wa.me/"],a[href^="https://api.whatsapp.com/"]');
  const phones = [...original.querySelectorAll('a[href^="tel:"]')];
  const mainPhone = (phones[0]?.getAttribute('href') || '').slice(4).replace(/[^0-9]/g,'').replace(/^00/,'');
  if (actualWhatsApp || /^\d{7,15}$/.test(mainPhone)) {
    contactCard(actualWhatsApp?.getAttribute('href') || 'https://wa.me/' + mainPhone,'whatsapp',tr('واتساب','WhatsApp'),tr('راسلنا مباشرة','Message us directly'),true);
  }
  const phone = phones.find(link => link.getAttribute('href').slice(4).replace(/[^0-9]/g,'').replace(/^00/,'') !== mainPhone);
  if (phone) contactCard(phone.getAttribute('href'),'phone',tr('اتصال هاتفي','Call us'),phone.textContent.trim());
  const email = original.querySelector('a[href^="mailto:"]');
  if (email) contactCard(email.getAttribute('href'),'mail',tr('البريد الإلكتروني','Email'),email.textContent.trim());
  info.append(direct);
  const socials = [...original.querySelectorAll('.social-icon')];
  if (socials.length) {
    const strip = el('div','cz-contact-social');
    strip.append(el('span','',tr('تابعنا','Follow us')),...socials);
    info.append(strip);
  }
  const panel = el('div','cz-contact-panel');
  panel.id = 'project-quote';
  const title = el('h3','',tr('اطلب عرض سعر','Request a quote'));
  const hint = el('p','',tr('عبّي التفاصيل ومنرجع نتواصل معك.','Share a few details and we’ll get back to you.'));
  hint.id = 'cz-quote-hint';
  form.setAttribute('aria-describedby',hint.id);
  const company = form.elements.namedItem('business');
  if (company && !company.placeholder) company.placeholder = tr('اسم نشاطك','Your business name');
  const send = form.querySelector('[type="submit"]');
  if (send) send.textContent = tr('أرسل طلبك','Send your request');
  panel.append(title,hint,form);
  layout.append(info,panel);
  original.replaceWith(layout);
  section.classList.add('cz-contact');

  // Keep the established header action, but take users to the now-inline form.
  document.addEventListener('click', event => {
    if (!event.target.closest?.('[data-open-quote]')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    panel.scrollIntoView?.({block:'start', behavior: reduce ? 'instant' : 'smooth'});
    form.elements.namedItem('name')?.focus({preventScroll:true});
  }, true);
})();
