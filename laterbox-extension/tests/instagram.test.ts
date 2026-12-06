import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {findInstagramPosts} from '../src/content/social';
import {createInstagramControls} from '../src/content/instagram-controls';
const post=(id:string)=>`<article><header><a>Writer ${id}</a></header><p>Caption ${id}</p><img src="/${id}.jpg"><a href="/p/${id}/"><time datetime="2026-10-06">Today</time></a><section><button aria-label="Like">Like</button><span><button><svg aria-label="Share"></svg></button></span><button>Bookmark</button></section></article>`;
const fixture=(html:string,url='https://www.instagram.com/')=>new JSDOM(html,{url});
test('feed posts return their own source and Share action slot',()=>{const {window:w}=fixture(post('one')+post('two'));const posts=findInstagramPosts(w.document,w.location.href);assert.equal(posts.length,2);assert.equal(posts[0].url,'https://www.instagram.com/p/one/');assert.equal(posts[1].author,'Writer two');assert.equal(posts[0].insertionPoint.tagName,'SPAN');assert.equal(posts[0].publishedAt,'2026-10-06');});
test('post dialogs and standalone Reels use their own content root',()=>{for(const [path,html] of [['/p/one/','<div role="dialog"><article><p>Caption</p><img src="/preview.jpg"><button aria-label="Share post"></button></article></div>'],['/reel/two/','<main><div><video poster="/reel.jpg"></video><p>Reel caption</p><section><button aria-label="Share reel"></button></section></div></main>']]){const {window:w}=fixture(html,'https://www.instagram.com'+path);const posts=findInstagramPosts(w.document,w.location.href);assert.equal(posts.length,1);assert.equal(new URL(posts[0].url).pathname,path);assert.ok(!posts[0].root.matches('body'));}});
test('unsupported, ambiguous, missing Share and Stories get no injected controls',()=>{for(const html of ['<article><a href="/p/a/">Post</a></article>','<article><button aria-label="Share"></button></article>','<article><a href="/p/a/">A</a><a href="/p/b/">B</a><button aria-label="Share"></button></article>']){const {window:w}=fixture(html);assert.equal(findInstagramPosts(w.document,w.location.href).length,0);}const {window:w}=fixture(post('one'),'https://www.instagram.com/stories/author/1/');assert.equal(findInstagramPosts(w.document,w.location.href).length,0);assert.equal(findInstagramPosts(w.document,'https://x.com/home').length,0);});
test('reconciliation places one button beside Share, replaces recycled posts and disables cleanly',()=>{const {window:w}=fixture(post('one')+post('two'));const resolvers:(()=>any)[]=[];const sync=createInstagramControls(w.document,(_post,resolve)=>{resolvers.push(resolve);const el=w.document.createElement('span');el.setAttribute('data-laterbox-control','');el.textContent='Save to LaterBox';return el;});sync(true,w.location.href);sync(true,w.location.href);assert.equal(w.document.querySelectorAll('[data-laterbox-control]').length,2);const posts=findInstagramPosts(w.document,w.location.href);assert.equal(posts[0].insertionPoint.nextElementSibling?.textContent,'Save to LaterBox');w.document.querySelector('a[href]')!.setAttribute('href','/p/recycled/');assert.equal(resolvers[0](),undefined);sync(true,w.location.href);assert.equal(w.document.querySelectorAll('[data-laterbox-control]').length,2);assert.equal(resolvers.at(-1)!().url,'https://www.instagram.com/p/recycled/');w.document.querySelector('article')!.remove();sync(true,w.location.href);assert.equal(w.document.querySelectorAll('[data-laterbox-control]').length,1);sync(false,w.location.href);assert.equal(w.document.querySelectorAll('[data-laterbox-control]').length,0);sync(true,w.location.href);assert.equal(w.document.querySelectorAll('[data-laterbox-control]').length,1);w.history.pushState({},'','/stories/author/1/');sync(true,w.location.href);assert.equal(w.document.querySelectorAll('[data-laterbox-control]').length,0);});

test('compiled controls isolate clicks, preserve keyboard focus, and show save feedback',async()=>{
 const {build}=await import('vite');const w=new JSDOM(post('one')+post('two'),{url:'https://www.instagram.com/',runScripts:'outside-only'}).window;
 const shadows:ShadowRoot[]=[];const attach=w.Element.prototype.attachShadow;
 w.Element.prototype.attachShadow=function(options){const shadow=attach.call(this,options);shadows.push(shadow);return shadow;};
 let saves=0,shares=0;let captured:any;w.document.querySelector('section')!.addEventListener('click',()=>shares++);
 (w as any).chrome={storage:{local:{get:async()=>({injectedControls:true})},onChanged:{addListener:()=>{}}},runtime:{id:'fixture-extension',onMessage:{addListener:()=>{}},sendMessage:async(message:any)=>{
   if(message.type==='capture-options')return {status:'ready',collections:[{id:'00000000-0000-4000-8000-000000000022',name:'Ideas'}],accountId:'fixture-account'};
   if(message.type==='capture'){saves++;captured=message.capture;assert.equal(message.accountId,'fixture-account');return {status:'saved'};}
   throw Error('Unexpected message');
 }}};
 // Native trusted clicks are a browser check; fixture-only instrumentation lets
 // this compiled UI exercise its save states without contacting an account.
 const result=await build({configFile:false,publicDir:false,logLevel:'silent',build:{write:false,lib:{entry:new URL('../src/content/index.ts',import.meta.url).pathname,name:'FixtureControls',formats:['iife']}}});
 const bundle=Array.isArray(result) ? result[0] : result;
 const chunk=(bundle as any).output.find((entry:any)=>entry.type==='chunk');const script=chunk.code.replace(/([a-zA-Z_$][\w$]*)\.isTrusted/g,'true');
 w.eval(script);await new Promise(resolve=>setTimeout(resolve,10));
 const controls=Array.from(w.document.querySelectorAll('[data-laterbox-control]')).filter(el=>el.tagName==='SPAN');assert.equal(controls.length,2);
 const button=shadows.find(shadow=>shadow.host===controls[0])!.querySelector('button')!;assert.equal(button.getAttribute('type'),'button');assert.match(button.getAttribute('aria-label')!,/Writer one/);button.focus();assert.equal(w.document.activeElement,controls[0]);button.click();assert.equal(shares,0);assert.equal(button.getAttribute('aria-busy'),'true');await new Promise(resolve=>setTimeout(resolve,10));assert.equal(saves,0);
 const sheet=shadows.find(shadow=>shadow.querySelector('dialog'))!;
 assert.ok(sheet.querySelector('#lb-save-title')?.textContent?.includes('Save for later'));
 const select=sheet.querySelector<HTMLSelectElement>('#collection')!;
 select.value='00000000-0000-4000-8000-000000000022';select.dispatchEvent(new w.Event('change'));
 sheet.querySelector<HTMLButtonElement>('[data-preset="someday"]')!.click();
 sheet.querySelector<HTMLButtonElement>('#save')!.click();
 await new Promise(resolve=>setTimeout(resolve,10));assert.equal(saves,1);
 assert.equal(captured.collectionId,'00000000-0000-4000-8000-000000000022');assert.equal(captured.returnAt,null);assert.equal(captured.detailed,true);
 assert.equal(captured.url,'https://www.instagram.com/p/one/');assert.ok(captured.markdown.includes('Caption one'));assert.ok(!captured.markdown.includes('Caption two'));assert.equal(captured.author,'Writer one');assert.equal(captured.previewImageUrl,'https://www.instagram.com/one.jpg');assert.equal(button.dataset.state,'saved');assert.match(button.textContent!,/Saved/);w.close();
});


test('plural Reels viewer route resolves to canonical Reel permalink',()=>{const {window:w}=fixture('<main><div><video></video><p>Reel caption</p><section><button aria-label="Share"></button></section></div></main>','https://www.instagram.com/reels/abc/');const posts=findInstagramPosts(w.document,w.location.href);assert.equal(posts.length,1);assert.equal(posts[0].url,'https://www.instagram.com/reel/abc/');});

test('feed without article recognizes Send SVG with decorative aria-hidden',()=>{const {window:w}=fixture('<div><header><a>Writer</a></header><img src="/post.jpg"><a href="/p/feed/">Today</a><section><div role="button"><svg aria-label="Send" aria-hidden="true"></svg></div><button aria-label="Save"></button></section></div>');const posts=findInstagramPosts(w.document,w.location.href);assert.equal(posts.length,1);assert.equal(posts[0].url,'https://www.instagram.com/p/feed/');});
test('scrolling Reels cards preserve their own plural permalinks and icon-only mode',()=>{const card=(id:string)=>`<div><video></video><a href="/reels/${id}/">Post</a><section><button aria-label="Share"></button><button aria-label="Save"></button></section></div>`;const {window:w}=fixture(card('one')+card('two'),'https://www.instagram.com/reels/');const posts=findInstagramPosts(w.document,w.location.href);assert.deepEqual(posts.map(post=>post.url),['https://www.instagram.com/reel/one/','https://www.instagram.com/reel/two/']);assert.ok(posts.every(post=>post.compact));});
test('responsive action rows collapse labels while wide rows retain them',()=>{const {window:w}=fixture(post('one'));const section=w.document.querySelector('section')!;let width=130;section.getBoundingClientRect=()=>({width}) as DOMRect;let callback!:()=>void;const original=(globalThis as any).ResizeObserver;(globalThis as any).ResizeObserver=class {constructor(cb:()=>void){callback=cb}observe(){}disconnect(){}};try{const sync=createInstagramControls(w.document,()=>{const el=w.document.createElement('span');el.setAttribute('data-laterbox-control','');return el;});sync(true,w.location.href);const control=w.document.querySelector<HTMLElement>('[data-laterbox-control]')!;assert.equal(control.dataset.compact,'true');width=500;callback();assert.equal(control.dataset.compact,'false');sync(false,w.location.href);}finally{(globalThis as any).ResizeObserver=original;}});

test('Reels action-rail audio thumbnails cannot become the capture root',()=>{
 const card=(name:string)=>`<div data-fixture="${name}"><div aria-label="Video player"><video></video></div><p>${name} caption</p><div class="actions"><div><div role="button" tabindex="0"><svg aria-label="Share"><title>Share</title></svg></div></div><button aria-label="Save"></button><img src="/audio-cover.jpg"></div></div>`;
 const {window:w}=fixture(card('active')+card('next'),'https://www.instagram.com/reels/Ddfw40BqrqG/');
 const media=w.document.querySelectorAll('[aria-label="Video player"]');media[0].getBoundingClientRect=()=>({width:400,height:600,top:50,bottom:650}) as DOMRect;media[1].getBoundingClientRect=()=>({width:400,height:600,top:900,bottom:1500}) as DOMRect;
 const posts=findInstagramPosts(w.document,w.location.href);assert.equal(posts.length,1);assert.equal(posts[0].root.getAttribute('data-fixture'),'active');assert.equal(posts[0].url,'https://www.instagram.com/reel/Ddfw40BqrqG/');assert.ok(posts[0].root.querySelector('video'));assert.ok(posts[0].compact);
 w.history.pushState({},'','/reels/nextCode/');media[0].getBoundingClientRect=()=>({width:400,height:600,top:-700,bottom:-100}) as DOMRect;media[1].getBoundingClientRect=()=>({width:400,height:600,top:50,bottom:650}) as DOMRect;
 const next=findInstagramPosts(w.document,w.location.href);assert.equal(next.length,1);assert.equal(next[0].root.getAttribute('data-fixture'),'next');assert.equal(next[0].url,'https://www.instagram.com/reel/nextCode/');
});

test('Reel box gets its own rail slot between complete Share and Save wrappers',()=>{
 const {window:w}=fixture('<div><video></video><a href="/reel/one/">Reel</a><aside><div><button><svg aria-label="Like"></svg></button><span>Likes</span></div><div><button><svg aria-label="Comment"></svg></button></div><div id="share-slot"><div><button><svg aria-label="Share"></svg></button></div></div><div id="bookmark-slot"><button><svg aria-label="Save"></svg></button></div></aside></div>','https://www.instagram.com/reels/one/');
 const posts=findInstagramPosts(w.document,w.location.href);assert.equal(posts.length,1);assert.equal(posts[0].insertionPoint.id,'share-slot');const sync=createInstagramControls(w.document,()=>{const el=w.document.createElement('span');el.setAttribute('data-laterbox-control','');return el;});sync(true,w.location.href);const box=w.document.querySelector('[data-laterbox-control]')!;assert.equal(box.parentElement?.tagName,'ASIDE');assert.equal(box.previousElementSibling?.id,'share-slot');assert.equal(box.nextElementSibling?.id,'bookmark-slot');
});

test('LaterBox icons follow native Share colors when Instagram changes theme',()=>{
 const {window:w}=fixture(post('theme'));const native=w.document.querySelector<SVGElement>('svg[aria-label="Share"]')!;native.style.fill='currentColor';native.style.color='rgb(20, 20, 20)';native.style.width='24px';
 const sync=createInstagramControls(w.document,()=>{const el=w.document.createElement('span');el.setAttribute('data-laterbox-control','');return el;});sync(true,w.location.href);const control=w.document.querySelector<HTMLElement>('[data-laterbox-control]')!;assert.equal(control.style.getPropertyValue('--lb-instagram-color'),'rgb(20, 20, 20)');assert.equal(control.style.getPropertyValue('--lb-instagram-size'),'24px');
 native.style.color='rgb(245, 245, 245)';sync(true,w.location.href);assert.equal(control.style.getPropertyValue('--lb-instagram-color'),'rgb(245, 245, 245)');assert.equal(w.document.querySelectorAll('[data-laterbox-control]').length,1);
});

test('Instagram post modal dialog brightens icon to match native action buttons',()=>{
 const {window:w}=fixture('<div role="dialog"><article><p>Caption</p><img src="/preview.jpg"><section><div><button><svg aria-label="Like" color="rgb(245, 245, 245)"></svg></button></div><div id="share-slot"><button><svg aria-label="Share post" color="rgb(245, 245, 245)"></svg></button></div></section></article></div>','https://www.instagram.com/p/modal/');
 const sync=createInstagramControls(w.document,()=>{const el=w.document.createElement('span');el.setAttribute('data-laterbox-control','');return el;});sync(true,w.location.href);
 const control=w.document.querySelector<HTMLElement>('[data-laterbox-control]')!;
 assert.equal(control.style.getPropertyValue('--lb-instagram-color'),'rgb(245, 245, 245)');
});

test('Instagram post modal elevates secondary text color to bright white',()=>{
 const {window:w}=fixture('<div role="dialog"><article><section><div><button><svg aria-label="Like"></svg></button></div><div id="share-slot"><button><svg aria-label="Share post"></svg></button></div></section></article></div>','https://www.instagram.com/p/modal2/');
 const share=w.document.querySelector<HTMLElement>('svg[aria-label="Share post"]')!;share.style.color='rgb(168, 179, 191)';
 const sync=createInstagramControls(w.document,()=>{const el=w.document.createElement('span');el.setAttribute('data-laterbox-control','');return el;});sync(true,w.location.href);
 const control=w.document.querySelector<HTMLElement>('[data-laterbox-control]')!;
 assert.equal(control.style.getPropertyValue('--lb-instagram-color'),'rgb(245, 245, 245)');
});

