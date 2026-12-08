const siteKey = 'cam-zone-content/site.html';
const reelsKey = 'cam-zone-content/reels.json';
const categories = new Set(['medical', 'products', 'fashion', 'restaurants', 'graphic-design', 'events']);
const mediaPath = /^\/media\/[0-9a-f-]{36}\.(mp4|webm|jpg|jpeg|png|webp)$/;
const imageExtensions = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp']]);
const maxPhoto = 15 * 1024 * 1024;
const maxVideo = 90 * 1024 * 1024;
const maxMultipartVideo = 1000000000;
const partSize = 16 * 1024 * 1024;
const uploadSessionPath = /^\/admin\/api\/uploads\/([0-9a-f-]{36})(?:\/parts\/(\d{1,3}))?$/;
const noStore = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
let keyCache;

function json(value, status = 200, extra = {}) {
  return Response.json(value, { status, headers: { ...noStore, ...extra } });
}

function decode64(part) {
  return Uint8Array.from(atob(part.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
}

async function authorized(request, env) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token || !env.ACCESS_AUD || !/^[a-z0-9-]+$/.test(env.ACCESS_TEAM || '')) return false;
  try {
    const issuer = 'https://' + env.ACCESS_TEAM + '.cloudflareaccess.com';
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const read = part => JSON.parse(new TextDecoder().decode(decode64(part)));
    const header = read(parts[0]);
    const claims = read(parts[1]);
    const now = Date.now() / 1000;
    if (header.alg !== 'RS256' || claims.iss !== issuer || !claims.aud?.includes(env.ACCESS_AUD) ||
        !Array.isArray(claims.aud) || !Number.isFinite(claims.exp) || claims.exp <= now ||
        (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now)) ||
        typeof claims.email !== 'string') return false;
    if (keyCache?.issuer !== issuer || keyCache.expires <= now || !keyCache.keys.some(key => key.kid === header.kid)) {
      const response = await fetch(issuer + '/cdn-cgi/access/certs');
      if (!response.ok) return false;
      keyCache = { issuer, expires: now + 300, keys: (await response.json()).keys };
    }
    const jwk = keyCache.keys.find(key => key.kid === header.kid);
    if (!jwk) return false;
    const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
    return await crypto.subtle.verify(algorithm, key, decode64(parts[2]), new TextEncoder().encode(parts.slice(0, 2).join('.')));
  } catch {
    return false;
  }
}

function asset(request, env, path) {
  return env.ASSETS.fetch(new Request(new URL(path, request.url)));
}

async function siteResponse(request, env) {
  const object = await env.MEDIA.get(siteKey);
  const source = object ? object.body : (await asset(request, env, '/index.html')).body;
  return new Response(request.method === 'HEAD' ? null : source, {
    headers: { ...noStore, 'Content-Type': 'text/html; charset=utf-8', ETag: object?.httpEtag || '"initial"', 'X-Content-Revision': object?.etag || 'initial' }
  });
}

const officialSite = 'https://camzoneagency.com';
const languageLinks = '<link rel="alternate" hreflang="en" href="' + officialSite + '/">' +
  '<link rel="alternate" hreflang="ar-SY" href="' + officialSite + '/ar">' +
  '<link rel="alternate" hreflang="x-default" href="' + officialSite + '/">';

const portfolioPath = /^\/(ar\/)?portfolio\/([a-z-]+)\/?$/;

async function publicSite(request, env, arabic, gallery = null) {
  const [response, firstItems] = await Promise.all([
    siteResponse(request, env),
    gallery && request.method !== 'HEAD'
      ? (async () => {
          const object = await env.MEDIA.get(reelsKey);
          const items = object ? await object.json() : [];
          return Array.isArray(items) ? items.filter(item => item?.category === gallery).map(withExistingAlbums) : null;
        })().catch(() => null)
      : null
  ]);
  response.headers.set('Content-Language', arabic ? 'ar-SY' : 'en');
  response.headers.delete('ETag');
  const pathFor = ar => gallery ? (ar ? '/ar' : '') + '/portfolio/' + gallery : ar ? '/ar' : '/';
  if (request.method === 'HEAD') return response;

  let hasContactLink = false;
  const rewriter = new HTMLRewriter()
    .on('header .navlinks a[href="#contact"]', { element() { hasContactLink = true; } })
    .on('header .navlinks', { element(nav) {
      nav.onEndTag(end => {
        if (!hasContactLink) {
          const label = arabic ? 'تواصل معنا' : 'Contact Us';
          end.before('<a href="#contact">' + label + '</a>', { html: true });
        }
      });
    } })
    .on('link[rel="canonical"]', { element: link => link.remove() })
    .on('script[src="/reels.js"]', { element: node => node.setAttribute('src','/reels.js?v=albums-stack-3') })
    .on('link[href="/reels.css"]', { element: node => node.setAttribute('href','/reels.css?v=albums-stack-3') })
    .on('head', { element: head => head.append(
      '<link rel="canonical" href="' + officialSite + pathFor(arabic) + '">' + (gallery ? '' : languageLinks +
        '<link rel="stylesheet" href="/contact.css"><script defer src="/contact.js"></script>') +
        (arabic ? '' : '<link rel="stylesheet" href="/assets/cairo-english.css">') +
        (firstItems === null ? '' : '<script type="application/json" id="portfolio-items">' +
          JSON.stringify(firstItems).replaceAll('<', '\\u003c') + '</script>') +
        '<style>header .nav-quote{flex:none;font-weight:800;font-size:.9rem;padding:6px 13px;border-radius:100px;border:1px solid #a5afb5;white-space:nowrap}header .nav-quote:hover{background:#f4cb38;border-color:#f4cb38;text-decoration:none}</style>',
      { html: true }
    ) })
    .on('#language-toggle', { element(link) {
      link.tagName = 'a';
      link.removeAttribute('type');
      link.setAttribute('href', pathFor(!arabic));
      link.setAttribute('hreflang', arabic ? 'en' : 'ar-SY');
      link.setAttribute('lang', arabic ? 'en' : 'ar');
      link.setAttribute('dir', arabic ? 'ltr' : 'rtl');
      link.setAttribute('aria-label', arabic ? 'View the site in English' : 'عرض الموقع بالعربية');
      link.setInnerContent(arabic ? 'English' : 'العربية');
    } })
    .on('body', { element: body => {
      if (gallery) body.setAttribute('data-portfolio-page','');
      body.append(`
      <script>
      (() => {
        const link = document.getElementById('language-toggle');
        if (!link) return;
        if (${arabic} && document.documentElement.lang !== 'ar') {
          const preventNavigation = event => event.preventDefault();
          link.addEventListener('click', preventNavigation, { once: true, capture: true });
          link.click();
        }
        link.textContent = ${arabic ? "'English'" : "'العربية'"};
        link.setAttribute('aria-label', ${arabic ? "'View the site in English'" : "'عرض الموقع بالعربية'"});
        link.addEventListener('click', event => event.stopImmediatePropagation(), true);
      })();
      </script>`, { html: true });
    } });
  if (arabic) {
    rewriter
      .on('title', { element: title => title.setInnerContent('كام زون | التسويق والتصوير في سوريا') })
      .on('meta[name="description"]', { element: description => description.setAttribute(
        'content', 'كام زون للتسويق الإلكتروني والتصوير وإنتاج الفيديو والتصميم في سوريا.'
      ) });
  }
  return rewriter.transform(response);
}

function revisionCondition(revision) {
  return revision === 'initial' ? { etagDoesNotMatch: '*' } : { etagMatches: revision };
}

async function storeRevision(request, env, key, value, contentType) {
  const revision = request.headers.get('X-Content-Revision') ||
    request.headers.get('If-Match')?.replace(/^"|"$/g, '');
  if (!revision) return json({ error: 'Revision required.' }, 428);
  const object = await env.MEDIA.put(key, value, {
    onlyIf: revisionCondition(revision), httpMetadata: { contentType }
  });
  return object ? json({ ok: true, revision: object.etag }, 200, { ETag: object.httpEtag })
    : json({ error: 'Content was updated by another editor.' }, 409);
}

function normalizeAlbum(value) {
  return (value || '').normalize('NFC').trim().replace(/ +/g, ' ');
}

// The first Sarla upload used the caption fields before the album field was set.
const originalSarlaPhotos = new Set([
  "/media/eaaba712-2627-4bc2-a65a-579e43713a12.jpg",
  "/media/f5c12950-1239-413a-8d27-d8a430edfde4.jpg",
  "/media/9486fec9-86a1-47d4-8fd5-807e6bdc0219.jpg",
  "/media/ec3a1be7-6369-49d5-9bcb-f035202174e1.jpg",
  "/media/ef8488ce-7843-400c-89f1-0ea700854e50.jpg",
  "/media/806c7de5-8bb6-487c-a283-e5dafa0e9d77.jpg",
  "/media/3f84dfe2-72aa-45b6-9e33-cae64c12193b.jpg",
  "/media/10555992-8160-4d19-958e-82aa90b6e725.jpg",
  "/media/5c1e32d4-df5e-45bc-b2b8-c5ad30de4c4f.jpg",
  "/media/20d7badb-0bd4-45fb-98c2-4877714e8a9e.jpg",
  "/media/630bdb2a-0629-4554-ad22-802477c98eba.jpg",
  "/media/fc8c37f6-dc56-4aa4-bb5d-ef84d9661e41.jpg",
  "/media/494c2506-2d06-4759-a9cf-541cf17e9ea6.jpg",
  "/media/ac730aa6-38ea-4f8b-aa53-266225f78db9.jpg",
  "/media/4ff2f6c2-54b9-41c4-bb9b-aefb8f28aa64.jpg",
  "/media/8a8be370-98ca-45f0-91fd-12132485746b.jpg",
  "/media/8a2fd8c9-5230-4c0a-b1de-5e54c7650e12.jpg",
  "/media/73c95704-d07f-4561-b732-ab1d7e04d6c3.jpg"
]);
function withExistingAlbums(item) {
  if (item?.category !== 'fashion' || item.album || !originalSarlaPhotos.has(item.url) ||
      item.ar?.trim().toLowerCase() !== 'sarla wear' || item.en?.trim().toLowerCase() !== 'sarla wear') return item;
  return { ...item, album:'سارلا', ar:'', en:'' };
}

async function appendWorks(env, incoming) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await env.MEDIA.get(reelsKey);
    const reels = current ? (await current.json()).map(withExistingAlbums) : [];
    incoming = incoming.map(withExistingAlbums);
    const key = item => JSON.stringify([item.url,item.category,item.ar,item.en]);
    const known = new Set(reels.map(key));
    const fresh = incoming.filter(item => {
      const id = key(item);
      if (known.has(id)) return false;
      known.add(id);
      return true;
    });
    if (!fresh.length) return json({ reels, revision: current?.etag || 'initial' });
    if (reels.length + fresh.length > 500) return json({ error: 'الحد الأقصى 500 عمل.' }, 400);
    reels.push(...fresh);
    const saved = await env.MEDIA.put(reelsKey, JSON.stringify(reels), {
      onlyIf: revisionCondition(current?.etag || 'initial'),
      httpMetadata: { contentType: 'application/json' }
    });
    if (saved) return json({ reels, revision: saved.etag }, 201);
  }
  return json({ error: 'Content was updated by another editor.' }, 409);
}

function validMedia(url, env) {
  if (typeof url !== 'string' || url.length > 1000) return false;
  if (mediaPath.test(url)) return true;
  try {
    const value = new URL(url);
    return !!env.R2_PUBLIC_URL && value.origin === new URL(env.R2_PUBLIC_URL).origin &&
      !value.username && !value.password && /\.(mp4|webm|jpg|jpeg|png|webp)$/i.test(value.pathname);
  } catch {
    return false;
  }
}

async function reelsResponse(request, env) {
  const object = await env.MEDIA.get(reelsKey);
  const payload = request.method === 'HEAD' ? null : JSON.stringify(object ? (await object.json()).map(withExistingAlbums) : []);
  return new Response(payload, {
    headers: { ...noStore, 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', ETag: object?.httpEtag || '"initial"', 'X-Content-Revision': object?.etag || 'initial' }
  });
}

async function upload(request, env) {
  const length = Number(request.headers.get('Content-Length'));
  const type = request.headers.get('Content-Type');
  const imageExt = imageExtensions.get(type);
  const videoExt = type === 'video/mp4' ? 'mp4' : type === 'video/webm' ? 'webm' : null;
  if (!imageExt && !videoExt) return json({ error: 'ارفع JPG أو PNG أو WebP أو MP4 أو WebM.' }, 415);
  if (!request.body || !Number.isSafeInteger(length) || length < 1 || length > (imageExt ? maxPhoto : maxVideo)) {
    return json({ error: imageExt ? 'اختر صورة بحجم لا يتجاوز 15 ميجابايت.' : 'اختر فيديو بحجم لا يتجاوز 90 ميجابايت.' }, 413);
  }
  const path = '/media/' + crypto.randomUUID() + '.' + (imageExt || videoExt);
  if (imageExt) {
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length !== length || bytes.length > maxPhoto) return json({ error: 'حجم الصورة غير صالح.' }, 400);
    const at = (offset, signature) => signature.every((byte, i) => bytes[offset + i] === byte);
    const valid = imageExt === 'jpg' ? at(0, [255,216,255]) :
      imageExt === 'png' ? at(0, [137,80,78,71,13,10,26,10]) :
      at(0, [82,73,70,70]) && at(8, [87,69,66,80]);
    if (!valid) return json({ error: 'محتوى الصورة لا يطابق نوع الملف.' }, 415);
    await env.MEDIA.put(path.slice(1), bytes, { httpMetadata: { contentType: type } });
    return json({ url: path }, 201);
  }
  const sized = new FixedLengthStream(length);
  const streaming = request.body.pipeTo(sized.writable);
  await Promise.all([streaming, env.MEDIA.put(path.slice(1), sized.readable, { httpMetadata: { contentType: type } })]);
  return json({ url: path }, 201);
}

async function startMultipart(request, env) {
  const { size, type } = await request.json();
  if (!Number.isSafeInteger(size) || size < 1 || size > maxMultipartVideo) {
    return json({ error: 'اختر فيديو بحجم لا يتجاوز 1 جيجابايت.' }, 413);
  }
  if (type !== 'video/mp4' && type !== 'video/webm') return json({ error: 'ارفع ملف MP4 أو WebM.' }, 415);
  const id = crypto.randomUUID();
  const key = 'media/' + crypto.randomUUID() + '.' + type.split('/')[1];
  const upload = await env.MEDIA.createMultipartUpload(key, { httpMetadata: { contentType: type } });
  try {
    await env.MEDIA.put('cam-zone-uploads/' + id, JSON.stringify({ key, uploadId: upload.uploadId, size }));
  } catch (error) {
    await upload.abort().catch(() => {});
    throw error;
  }
  return json({ id, partSize }, 201);
}

async function handleMultipart(request, env, id, number) {
  const sessionKey = 'cam-zone-uploads/' + id;
  const object = await env.MEDIA.get(sessionKey);
  if (!object) return json({ error: 'جلسة الرفع غير موجودة. اختر الفيديو مرة أخرى.' }, 404);
  const { key, uploadId, size } = await object.json();
  const count = Math.ceil(size / partSize);
  const upload = env.MEDIA.resumeMultipartUpload(key, uploadId);
  if (request.method === 'PUT' && number !== undefined) {
    const part = Number(number);
    const length = Math.min(partSize, size - (part - 1) * partSize);
    if (part < 1 || part > count || !request.body || Number(request.headers.get('Content-Length')) !== length) {
      return json({ error: 'الجزء المرفوع ناقص أو غير صالح.' }, 400);
    }
    const sized = new FixedLengthStream(length);
    const [, result] = await Promise.all([
      request.body.pipeTo(sized.writable),
      upload.uploadPart(part, sized.readable)
    ]);
    return json(result);
  }
  if (request.method === 'POST' && number === undefined) {
    const existing = await env.MEDIA.head(key);
    if (existing?.size === size) return json({ url: '/' + key });
    const parts = await request.json();
    if (!Array.isArray(parts) || parts.length !== count || !parts.every((part, i) =>
        part?.partNumber === i + 1 && typeof part.etag === 'string' && part.etag.length > 0 && part.etag.length <= 120)) {
      return json({ error: 'الرفع لم يكتمل. أعد المحاولة.' }, 400);
    }
    const completed = await upload.complete(parts.map(({ partNumber, etag }) => ({ partNumber, etag })));
    if (completed.size !== size) throw Error('Completed video size mismatch.');
    return json({ url: '/' + key });
  }
  return json({ error: 'Not found.' }, 404);
}

async function serveMedia(request, env, path) {
  const found = await env.MEDIA.head(path.slice(1));
  if (!found) return new Response(null, { status: 404 });
  const headers = new Headers({
    'Content-Type': ({mp4:'video/mp4',webm:'video/webm',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'})[path.split('.').pop()],
    'Content-Length': found.size,
    'Cache-Control': 'public, max-age=86400',
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
    ETag: found.httpEtag
  });
  if (request.method === 'HEAD') return new Response(null, { headers });
  const range = request.headers.get('Range');
  const match = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!range) {
    const object = await env.MEDIA.get(path.slice(1));
    return object ? new Response(object.body, { headers }) : new Response(null, { status: 404 });
  }
  const offset = match?.[1] ? Number(match[1]) : Math.max(found.size - Number(match?.[2]), 0);
  const end = match?.[1] && match[2] ? Math.min(Number(match[2]), found.size - 1) : found.size - 1;
  if (!match || !Number.isSafeInteger(offset) || offset > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + found.size } });
  }
  const length = end - offset + 1;
  const object = await env.MEDIA.get(path.slice(1), { range: { offset, length } });
  if (!object) return new Response(null, { status: 404 });
  headers.set('Content-Range', 'bytes ' + offset + '-' + end + '/' + found.size);
  headers.set('Content-Length', length);
  return new Response(object.body, { status: 206, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    const reading = method === 'GET' || method === 'HEAD';
    try {
      if (reading && (path === '/' || path === '/index.html' || path === '/ar' || path === '/ar/')) {
        return await publicSite(request, env, path === '/ar' || path === '/ar/');
      }
      const gallery = portfolioPath.exec(path);
      if (reading && gallery && categories.has(gallery[2])) {
        return await publicSite(request, env, !!gallery[1], gallery[2]);
      }
      if (path === '/reels.json' && reading) return await reelsResponse(request, env);
      if (mediaPath.test(path) && reading) return await serveMedia(request, env, path);

      if (path === '/admin' || path.startsWith('/admin/')) {
        if (!await authorized(request, env)) return json({ error: 'سجّل الدخول بحساب الفريق.' }, 403);
        if (!reading && request.headers.get('Origin') !== url.origin) return json({ error: 'Invalid origin.' }, 403);
        if (method === 'GET' && ['/admin', '/admin/', '/admin/editor'].includes(path)) {
          const response = await asset(request, env, path === '/admin/editor' ? '/editor.html' : '/admin.html');
          return new Response(response.body, { status: response.status, headers: {
            ...noStore, 'Content-Type': 'text/html; charset=utf-8', 'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'same-origin'
          } });
        }
        if (path === '/admin/api/site') {
          if (method === 'GET') return await siteResponse(request, env);
          if (method === 'PUT' && Number(request.headers.get('Content-Length')) <= 12 * 1024 * 1024) {
            const html = await request.text();
            if (html.length > 12 * 1024 * 1024 || !html.startsWith('<!doctype html>') ||
                !html.includes('data-reel-category=') || !html.includes('src="/reels.js"')) return json({ error: 'Invalid site.' }, 400);
            return await storeRevision(request, env, siteKey, html, 'text/html; charset=utf-8');
          }
        }
        if (path === '/admin/api/reels') {
          if (method === 'GET') return await reelsResponse(request, env);
          if (method === 'PUT' || method === 'POST') {
            if (Number(request.headers.get('Content-Length')) > 512 * 1024) return json({ error: 'Payload too large.' }, 413);
            const input = await request.text();
            if (input.length > 512 * 1024) return json({ error: 'Payload too large.' }, 413);
            const parsed = JSON.parse(input);
            const batch = method === 'POST' && Array.isArray(parsed);
            if (batch && (parsed.length < 1 || parsed.length > 20)) return json({ error: 'اختر من صورة إلى 20 صورة.' }, 400);
            const items = method === 'POST' && !batch ? [parsed] : parsed;
            if (!Array.isArray(items) || items.length > 500 || !items.every(item => item &&
                categories.has(item.category) && validMedia(item.url, env) &&
                [item.ar, item.en].every(title => title === undefined || (typeof title === 'string' && title.length <= 100)) &&
                (item.album === undefined || (typeof item.album === 'string' && item.album.length <= 100 &&
                  !/[\u0000-\u001f\u007f]/.test(item.album) &&
                  /\.(jpe?g|png|webp)$/i.test(new URL(item.url, url.origin).pathname))) &&
                (item.poster === undefined || (typeof item.poster === 'string' &&
                  /^\/media\/[0-9a-f-]{36}\.(jpe?g|png|webp)$/i.test(item.poster) &&
                  /\.(mp4|webm)$/i.test(new URL(item.url, url.origin).pathname))))) {
              return json({ error: 'راجع القسم والعنوان ورابط الصورة أو الفيديو.' }, 400);
            }
            if (batch && items.some(item => item.category !== items[0].category ||
                normalizeAlbum(item.album) !== normalizeAlbum(items[0].album) ||
                !/\.(jpe?g|png|webp)$/i.test(new URL(item.url, url.origin).pathname))) {
              return json({ error: 'الرفع الجماعي للصور فقط وإلى قسم واحد وألبوم واحد.' }, 400);
            }
            const reels = items.map(({ category, ar = '', en = '', url, poster, album }) => {
              const cleanAlbum = normalizeAlbum(album);
              return { category, ar: ar.trim(), en: en.trim(), url, ...(poster ? {poster} : {}), ...(cleanAlbum ? {album:cleanAlbum} : {}) };
            });
            if (method === 'POST') return await appendWorks(env, reels);
            return await storeRevision(request, env, reelsKey, JSON.stringify(reels.map(withExistingAlbums)), 'application/json');
          }
        }
        if (path === '/admin/api/upload' && method === 'POST') return await upload(request, env);
        if (path === '/admin/api/uploads' && method === 'POST') return await startMultipart(request, env);
        const uploadSession = uploadSessionPath.exec(path);
        if (uploadSession) return await handleMultipart(request, env, uploadSession[1], uploadSession[2]);
        return json({ error: 'Not found.' }, 404);
      }
      if (reading && /^\/(assets\/|(reels|contact)\.(js|css)$)/.test(path)) return await env.ASSETS.fetch(request);
      return new Response(null, { status: 404 });
    } catch (error) {
      if (error instanceof SyntaxError) return json({ error: 'صيغة البيانات غير صحيحة.' }, 400);
      console.error(error);
      return json({ error: 'حدث خطأ أثناء تنفيذ العملية.' }, 500);
    }
  }
};
