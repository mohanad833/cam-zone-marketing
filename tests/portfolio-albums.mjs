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
  querySelector(sel){const n=sel.slice(1);return this.children.find(c=>c.className?.split(' ').includes(n))||this.children.map(c=>c.querySelector(sel)).find(Boolean);}
  prepend(...nodes){this.children.unshift(...nodes);}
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
  grid.children[0].click();assert.equal(grid.children.length,2);assert.equal(albumBar.hidden,false);
  grid.children[0].click();assert.equal(body.querySelector('.portfolio-slide').children[0].src,'/first.jpg');
  const arrows=body.querySelector('.portfolio-media-grid').children;
  arrows[2].click();assert.equal(body.querySelector('.portfolio-slide').children[0].src,'/second.webp');
  arrows[2].click();assert.equal(body.querySelector('.portfolio-slide').children[0].src,'/first.jpg');
  body.querySelector('.portfolio-player-close').click();
  albumBar.children.find(c=>c.textContent===back).click();assert.equal(grid.children.length,3);
  grid.children[2].click();assert.equal(grid.children.length,2);
  assert.equal(body.querySelector('.portfolio-album-heading').textContent,prefix ? 'صور القسم' : 'Category photos');
  grid.children[1].click();assert.equal(body.querySelector('.portfolio-slide').children[0].src,'/another-old.jpg');
  body.querySelector('.portfolio-player-close').click();
  filter(videos).click();assert.equal(grid.children.length,1);assert.equal(albumBar.hidden,true);
}
console.log('PASS: Arabic and English album grouping, returning to albums, navigation limited to one company, videos unaffected');
