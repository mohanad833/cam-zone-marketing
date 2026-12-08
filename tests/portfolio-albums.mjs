import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/reels.js',import.meta.url),'utf8');
class Node {
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.listeners={};this.attributes={};this.classList={add:(name)=>this.className=(this.className||'')+' '+name};this.isConnected=true;}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  addEventListener(type,cb){this.listeners[type]=cb;}
  setAttribute(name,value){this.attributes[name]=value;}
  removeAttribute(name){delete this.attributes[name];}
  querySelector(sel){const n=sel.slice(1);return this.children.find(c=>c.className?.split(' ').includes(n))||this.children.map(c=>c.querySelector(sel)).find(Boolean);}
  prepend(...nodes){this.children.unshift(...nodes);}
  pause(){}
  focus(){}
  showModal(){this.open=true;}
  close(){this.open=false;this.listeners.close?.();}
  click(){this.listeners.click?.({target:this});}
}
const category='restaurants';
const items=[
  {category,url:'/first.jpg',album:'Acme'},
  {category,url:'/second.webp',album:'ACME'},
  {category,url:'/other.jpg',album:'شركة مختلفة'},
  {category,url:'/old.png'},
  {category,url:'/another-old.jpg'},
  {category,url:'/photo.mp4'},
  {category:'events',url:'/different.jpg',album:'Acme'}
];
for (const [prefix,photos,videos,back] of [['/ar','الصور','الفيديوهات','رجوع للألبومات'],['','Photos','Videos','Back to albums']]) {
  const body=new Node('body');
  const document={body,querySelectorAll:()=>[],createElement:tag=>new Node(tag),addEventListener:()=>{},getElementById:()=>({textContent:JSON.stringify(items)})};
  vm.runInNewContext(source,{document,window:{addEventListener(){}},location:{pathname:prefix+'/portfolio/'+category}});
  const grid=body.querySelector('.portfolio-thumbnails'), albumBar=body.querySelector('.portfolio-album-bar');
  const filter=name=>body.querySelector('.portfolio-filters').children.find(c=>c.textContent===name);
  assert.equal(grid.children.length,4);
  filter(photos).click();assert.equal(grid.children.length,3);assert.equal(albumBar.hidden,true);
  assert.ok(grid.children[0].querySelector('.portfolio-album-stack').querySelector('.portfolio-tile-frame'));
  assert.equal(grid.children[0].querySelector('.portfolio-album-peek').src,'/second.webp');
  grid.children[0].click();assert.equal(albumBar.hidden,true);
  const stage=body.querySelector('.portfolio-slide'), controls=body.querySelector('.portfolio-media-grid').children;
  assert.equal(stage.children[0].src,'/first.jpg');
  assert.equal(controls[0].hidden,true);assert.equal(controls[2].hidden,true);
  stage.click();assert.equal(stage.children[0].src,'/second.webp');
  stage.click();assert.equal(stage.children[0].src,'/first.jpg');
  const mediaGrid=body.querySelector('.portfolio-media-grid');
  mediaGrid.listeners.touchstart({target:{closest:()=>null},touches:[{clientX:150,clientY:60}]});
  mediaGrid.listeners.touchend({changedTouches:[{clientX:25,clientY:59}]});
  assert.equal(stage.children[0].src,'/second.webp');
  stage.click();assert.equal(stage.children[0].src,'/second.webp');
  body.querySelector('.portfolio-player-thumbs').click();
  assert.equal(grid.children.length,2);assert.equal(albumBar.hidden,false);
  albumBar.children.find(c=>c.textContent===back).click();assert.equal(grid.children.length,3);
  grid.children[2].click();assert.equal(stage.children[0].src,'/old.png');
  stage.click();assert.equal(stage.children[0].src,'/another-old.jpg');
  body.querySelector('.portfolio-player-close').click();
  filter(videos).click();assert.equal(grid.children.length,1);assert.equal(albumBar.hidden,true);
  grid.children[0].click();assert.equal(stage.children[0].tagName,'VIDEO');
}
console.log('PASS: Arabic and English album grouping, returning to albums, navigation limited to one company, videos unaffected');
