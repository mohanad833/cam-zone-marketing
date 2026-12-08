import assert from 'node:assert/strict';
import worker from '../worker.mjs';
const alg = {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
const key = await crypto.subtle.generateKey({...alg,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['sign','verify']);
const pub = {...await crypto.subtle.exportKey('jwk',key.publicKey),kid:'test'};
globalThis.fetch = async () => Response.json({keys:[pub]});
const url='https://preview.example';
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const claim=enc({alg:'RS256',kid:'test'})+'.'+enc({iss:'https://localtest.cloudflareaccess.com',aud:['test'],exp:Date.now()/1000+360,email:'team@example.com'});
const jwt=claim+'.'+Buffer.from(await crypto.subtle.sign(alg,key.privateKey,Buffer.from(claim))).toString('base64url');
const entries = new Map();
const env={ACCESS_TEAM:'localtest',ACCESS_AUD:'test',MEDIA:{
 async put(key,bytes,options){ const body=typeof bytes==='string'?bytes:Buffer.from(bytes); const meta={body,size:body.length,etag:'v'+(entries.size+1),httpEtag:'"test"',json:async()=>JSON.parse(body)}; entries.set(key,meta); return meta; },
 async get(key){return entries.get(key)},async head(key){return entries.get(key)}
}};
const request=(path,options={})=>worker.fetch(new Request(url+path,options),env);
const headers={Origin:url,'Cf-Access-Jwt-Assertion':jwt};
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=','base64');
const upload=(body,type)=>request('/admin/api/upload',{method:'POST',body,headers:{...headers,'Content-Type':type,'Content-Length':String(body.length)}});
assert.equal((await request('/admin/api/upload',{method:'POST',body:png})).status,403);
assert.equal((await upload(Buffer.from('<svg/>'),'image/png')).status,415);
assert.equal((await upload(png,'image/svg+xml')).status,415);
const a=await upload(png,'image/png'); assert.equal(a.status,201);
const {url:photo}=await a.json();
const post=body=>request('/admin/api/reels',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(body)});
assert.equal((await post({category:'restaurants',ar:'   ',url:photo})).status,201);
assert.equal((await post({category:'restaurants',ar:'فيديو',en:'Video',url:'/media/12345678-1234-1234-1234-123456789abc.mp4'})).status,201);
const gallery=await (await request('/reels.json')).json(); assert.equal(gallery.length,2); assert.equal(gallery[0].ar,''); assert.equal(gallery[0].en,''); assert.equal(gallery[1].en,'Video');
const get=await request(photo); assert.equal(get.headers.get('content-type'),'image/png'); assert.deepEqual(Buffer.from(await get.arrayBuffer()),png);
assert.equal((await request(photo,{method:'HEAD'})).headers.get('content-length'),String(png.length));
console.log('PASS: authenticated photo upload, invalid images rejected, restaurant photo+video manifest, public PNG and HEAD');

const baseUrl = '/media/12345678-1234-1234-1234-';
const batch = Array.from({length:20},(_,i)=>({category:'restaurants',url:baseUrl+String(i).padStart(12,'0')+'.jpg'}));
assert.equal((await post([...batch,batch[0]])).status,400);
assert.equal((await post([batch[0],{...batch[1],url:baseUrl+'123456789abc.mp4'}])).status,400);
assert.equal((await post([batch[0],{...batch[1],category:'events'}])).status,400);
assert.equal((await post(batch)).status,201);
assert.equal((await post(batch)).status,200);
const updated=await (await request('/reels.json')).json();
assert.equal(updated.length,22);
assert.equal(updated.slice(2).every(item=>item.category==='restaurants'&&item.ar===''&&item.en===''),true);
console.log('PASS: twenty photos publish together, invalid mixed batches and over-limit rejected, retries do not duplicate');

const posterVideo={category:'events',url:baseUrl+'123456789abc.mp4',poster:photo};
assert.equal((await post(posterVideo)).status,201);
assert.equal((await (await request('/reels.json')).json()).at(-1).poster,photo);
assert.equal((await post({...posterVideo,poster:'https://example.org/remote.jpg'})).status,400);
assert.equal((await post({...posterVideo,url:photo})).status,400);
console.log('PASS: optional video cover is stored; remote or photo-as-video cover data rejected');

const company = '  مختبر   كام زون  ';
const photo1={category:'medical',url:baseUrl+'555555555555.jpg',album:company};
const photo2={...photo1,url:baseUrl+'666666666666.jpg'};
assert.equal((await post([photo1,{...photo2,album:'غيره'}])).status,400);
assert.equal((await post({...posterVideo,album:'Company'})).status,400);
assert.equal((await post({...photo1,album:'a'.repeat(101)})).status,400);
assert.equal((await post([photo1,photo2])).status,201);
assert.equal((await post([photo1,photo2])).status,200);
const withAlbums=await (await request('/reels.json')).json();
assert.deepEqual(withAlbums.slice(-2).map(item=>item.album),['مختبر كام زون','مختبر كام زون']);
assert.ok(!('album' in withAlbums[0]));
const put=body=>request('/admin/api/reels',{method:'PUT',headers:{...headers,'Content-Type':'application/json','X-Content-Revision':'v'+entries.size},body:JSON.stringify(body)});
assert.equal((await put(withAlbums.map(item=>item.url===photo2.url?{...item,album:'ألبوم شركة ثانية'}:item))).status,200);
assert.equal((await (await request('/reels.json')).json()).at(-1).album,'ألبوم شركة ثانية');
console.log('PASS: create albums atomically, retry without duplicates, edit album, preserve old media, reject album on video');

const originalSarla = {category:'fashion',url:"/media/eaaba712-2627-4bc2-a65a-579e43713a12.jpg",ar:'Sarla wear',en:'Sarla wear'};
const unrelatedCaption = {...originalSarla,url:baseUrl+'991111111111.jpg'};
const alreadySaved = { ...originalSarla, url:"/media/f5c12950-1239-413a-8d27-d8a430edfde4.jpg",album:'اسم آخر' };
await env.MEDIA.put('cam-zone-content/reels.json',JSON.stringify([...withAlbums,originalSarla,unrelatedCaption,alreadySaved]));
for(const route of ['/reels.json','/admin/api/reels']) {
  const rows = await (await request(route,{headers})).json();
  assert.deepEqual(rows.at(-3),{...originalSarla,ar:'',en:'',album:'سارلا'});
  assert.deepEqual(rows.at(-2),unrelatedCaption);
  assert.deepEqual(rows.at(-1),alreadySaved);
}
assert.equal((await post({...photo1,url:baseUrl+'882222222222.jpg'})).status,201);
assert.equal((await env.MEDIA.get('cam-zone-content/reels.json')).json instanceof Function,true);
assert.equal((await (await env.MEDIA.get('cam-zone-content/reels.json')).json()).find(item=>item.url===originalSarla.url).album,'سارلا');
console.log('PASS: existing Sarla batch receives one album, independent images and user album overrides remain untouched');
