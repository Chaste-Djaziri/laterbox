import { browser } from '../platform/api';
import { installDashboardBridge } from './dashboard-bridge';
import { sendRuntimeMessage } from '../platform/messaging';
import { openSaveSheet } from '../lib/save-sheet';
import { captureFromPage, extractRenderedPage } from '../lib/page';
import { createInstagramControls } from './instagram-controls';
import { createInstagramProfileControls } from './instagram-profile';
import { createLinkedInControls } from './linkedin-controls';
import { createXControls } from './x-controls';
import { createXProfileControls } from './x-profile';
import { createLinkedInProfileControls } from './linkedin-profile';
import { createGoogleSearchControls, type GoogleSearchResult } from './google-search-controls';
import {
  createYouTubeVideoControls,
  createYouTubeProfileControls,
  type YouTubeVideo,
  type YouTubeProfile,
} from './youtube-controls';
import type { InstagramPost } from './social';
import type { PageContext } from '../lib/page';
import type { Capture, CaptureResult } from '../types/capture';

installDashboardBridge();

const host = document.createElement('div');
host.setAttribute('data-laterbox-control','');
const shadow = host.attachShadow({ mode:'closed' });
const style = document.createElement('style');
style.textContent = `
:host{all:initial;font-family:system-ui,sans-serif;color:#171711;color-scheme:light}
*{box-sizing:border-box}[hidden]{display:none!important}
button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:34px;font:650 12px/1.2 system-ui;padding:8px 12px;background:#171711;color:#fff;border:1px solid #171711;border-radius:9px;cursor:pointer;transition:background .15s,box-shadow .15s}
button:hover{background:#34342b}button:focus-visible{outline:3px solid #9cb550;outline-offset:3px}button:disabled{cursor:wait;opacity:.75}
button svg{width:15px;height:15px;flex-shrink:0}
.quote-toolbar{position:fixed;z-index:2147483647;display:flex;align-items:center;gap:6px;padding:5px;background:#fff;border:1px solid #deded4;border-radius:13px;box-shadow:0 6px 24px #0002;max-width:calc(100vw - 16px)}
.dismiss{min-width:28px;min-height:28px;padding:6px;border:0;background:transparent;color:#77766b;border-radius:7px}.dismiss:hover{background:#f1f0e8;color:#171711}
.instagram-action{display:inline-flex;color:var(--lb-instagram-color,#171711)}
.instagram-action.dark{color:var(--lb-instagram-color,#f5f5f5)}
.instagram-action.light{color:var(--lb-instagram-color,#171711)}
.instagram-action button{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;min-height:40px;padding:8px;border:0;border-radius:8px;background:transparent;box-shadow:none;color:inherit}
.instagram-action button span{display:none}.instagram-action button svg{width:var(--lb-instagram-size,24px);height:var(--lb-instagram-size,24px);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.instagram-action button:hover{background:transparent;opacity:.65}.instagram-action button:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.save-tooltip{position:fixed;inset:auto;margin:0;padding:7px 10px;max-width:170px;border:0;border-radius:6px;background:#171711;color:#fff;font:500 12px/1.4 system-ui;box-shadow:0 2px 8px #0003;pointer-events:none;white-space:nowrap}
.instagram-action button[data-state=saved]{background:transparent;color:#3b9b62}.instagram-action button[data-state=queued]{background:transparent;color:#b88930}
button[data-state=saved]{background:#edf5ee;color:#25653c;border-color:#c3ddc6}button[data-state=queued]{background:#fff6de;color:#805b12;border-color:#ebd6a3}
.notice{position:fixed;bottom:24px;right:24px;display:flex;align-items:flex-start;gap:12px;max-width:min(360px,calc(100vw - 32px));font:13px/1.5 system-ui;background:#fff;color:#171711;padding:14px 14px 14px 17px;border:1px solid #deded4;border-left:4px solid #26734d;border-radius:12px;box-shadow:0 6px 28px #0002;z-index:2147483647}
.notice[data-state=queued]{border-left-color:#b7791f}.notice[data-state=error]{border-left-color:#a33a32}.notice strong{display:block;font-size:13px}.notice p{margin:3px 0 0;color:#6c6b63;font-size:12px}.notice .dismiss{flex-shrink:0}
@media(prefers-reduced-motion:reduce){button{transition:none}}
`;
shadow.append(style);document.documentElement.append(host);
function decorate(button:HTMLButtonElement,label:string) {
  button.replaceChildren();
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','2');icon.setAttribute('stroke-linecap','round');icon.setAttribute('stroke-linejoin','round');icon.setAttribute('aria-hidden','true');
  const path=document.createElementNS(icon.namespaceURI,'path');path.setAttribute('d','M3 7l9-4 9 4v11l-9 4-9-4V7Zm0 0 9 4 9-4M12 11v11M7.5 5l9 4');icon.append(path);
  const text=document.createElement('span');text.textContent=label;button.append(icon,text);
}
const quoteToolbar=document.createElement('div');quoteToolbar.className='quote-toolbar';quoteToolbar.setAttribute('role','group');quoteToolbar.setAttribute('aria-label','Save selected text');quoteToolbar.hidden=true;shadow.append(quoteToolbar);
const quoteButton=document.createElement('button');quoteButton.type='button';decorate(quoteButton,'Save quote');quoteButton.title='Save this selection with its source to LaterBox';quoteToolbar.append(quoteButton);
const dismissQuote=document.createElement('button');dismissQuote.type='button';dismissQuote.className='dismiss';dismissQuote.textContent='×';dismissQuote.setAttribute('aria-label','Dismiss selection controls');quoteToolbar.append(dismissQuote);
dismissQuote.addEventListener('pointerdown',event=>event.preventDefault());dismissQuote.addEventListener('click',()=>{quoteToolbar.hidden=true;});
const notice=document.createElement('div');notice.className='notice';notice.hidden=true;shadow.append(notice);
const noticeCopy=document.createElement('div');noticeCopy.setAttribute('role','status');noticeCopy.setAttribute('aria-live','polite');noticeCopy.setAttribute('aria-atomic','true');notice.append(noticeCopy);
const dismissNotice=document.createElement('button');dismissNotice.type='button';dismissNotice.className='dismiss';dismissNotice.textContent='×';dismissNotice.setAttribute('aria-label','Dismiss save message');notice.append(dismissNotice);dismissNotice.addEventListener('click',()=>{notice.hidden=true;});
let enabled = true; let quote = ''; let context = extractRenderedPage(); let timer: ReturnType<typeof setTimeout> | undefined;
let scheduled = false;
let activeTooltip:HTMLElement|undefined;
function hideTooltip(){try{activeTooltip?.hidePopover();}catch{}activeTooltip=undefined;}
window.addEventListener('scroll',hideTooltip,{passive:true,capture:true});
window.addEventListener('resize',hideTooltip);
document.addEventListener('keydown',event=>{if(event.key==='Escape')hideTooltip();});
function show(message:string,state='error',title='Could not save') {
  const heading=document.createElement('strong');heading.textContent=title;const detail=document.createElement('p');detail.textContent=message;
  noticeCopy.replaceChildren(heading,detail);notice.dataset.state=state;notice.hidden=false;clearTimeout(timer);timer=setTimeout(()=>{notice.hidden=true;},8000);
}
async function submit(capture:Capture,button:HTMLButtonElement) {
  const label=button.dataset.saveLabel || (button===quoteButton ? 'Save quote' : 'Save to LaterBox');button.disabled=true;button.setAttribute('aria-busy','true');decorate(button,'Save details…');
  try {
    const result=await openSaveSheet(capture);
    if(!result)return;
    button.dataset.state=result.status;
    if(result.status==='saved'){decorate(button,result.local ? 'Saved locally' : 'Saved');show(result.local ? 'Saved locally on this device. Open LaterBox to view.' : 'Available in your LaterBox account.','saved',result.local ? 'Saved locally' : 'Saved to LaterBox');}
    else if(result.status==='queued'){decorate(button,'Pending');show('Your capture is queued and will sync when the connection returns.','queued','Pending save');}
    else if(result.status==='proRequired'){decorate(button,label);show('Update the capture backend and reconnect.','error','Capture rejected');}
    else if(result.status==='needsAuth'){decorate(button,label);show('Open the LaterBox extension to connect your account.','error','Connect to LaterBox');}
    else {decorate(button,label);show('Try again, or save using the extension popup.');}
  } catch {decorate(button,label);show('Reload this page and try again.','error','Extension unavailable');}
  finally {button.removeAttribute('aria-busy');setTimeout(()=>{button.disabled=false;delete button.dataset.state;decorate(button,label);},2000);}
}
// Toolbar, keyboard and context-menu capture requests arrive from the extension,
 // never from untrusted page messages.
browser.runtime.onMessage.addListener((message,sender,sendResponse)=>{
  if(sender.id!==browser.runtime.id || message?.type!=='open-save-sheet')return false;
  const capture=message.capture as Capture;
  if(!capture || typeof capture!=='object' || typeof capture.captureId!=='string')return false;
  sendResponse({opened:true});
  void openSaveSheet(capture).then(result=>{
    if(result?.status==='saved')show('Available in LaterBox.','saved','Saved to LaterBox');
    else if(result?.status==='queued')show('Your capture is queued and will sync when online.','queued','Pending save');
  }).catch(()=>show('Could not open save details.'));
  return false;
});
quoteButton.addEventListener('pointerdown',event=>event.preventDefault());
quoteButton.addEventListener('click',event=>{ if (event.isTrusted && quote) void submit(captureFromPage(context,'highlight',quote),quoteButton); });
document.addEventListener('selectionchange',()=>{
  if (!enabled) return;
  const selection=window.getSelection(); const parent=selection?.anchorNode?.parentElement;
  quote=selection?.toString().trim() || '';
  if (!quote || !selection?.rangeCount || parent?.closest('input,textarea,select,form,[contenteditable="true"]') || shadow.activeElement) { quoteToolbar.hidden=true;return; }
  const rect=selection.getRangeAt(0).getBoundingClientRect();
  // Preserve the quote before clicking the isolated button changes focus.
  context=extractRenderedPage();quote=context.selection;
  quoteToolbar.style.left=Math.max(8,Math.min(rect.left,innerWidth-190))+'px';
  quoteToolbar.style.top=Math.max(8,Math.min(rect.bottom+8,innerHeight-58))+'px';quoteToolbar.hidden=!quote;
});
document.addEventListener('keydown',event=>{if(event.key==='Escape')quoteToolbar.hidden=true;});
window.addEventListener('scroll',()=>{quoteToolbar.hidden=true;},{passive:true});
const createPostControl=(post:InstagramPost,resolve:()=>InstagramPost|undefined)=>{
  const container=document.createElement('span');container.setAttribute('data-laterbox-control','');container.style.cssText='display:inline-flex;align-items:center;flex-shrink:0;margin:0 4px;vertical-align:middle;max-width:100%';
  if(post.compact){container.setAttribute('data-reel-action','');container.style.cssText='display:flex;align-items:center;justify-content:center;align-self:center;flex:0 0 auto;width:100%;min-height:44px;margin:8px 0;box-sizing:border-box';}
  const local=container.attachShadow({mode:'closed'});local.append(style.cloneNode(true));
  const row=document.createElement('span');row.className='instagram-action';
  const color=getComputedStyle(post.share).color.match(/\d+/g)?.slice(0,3).map(Number);
  const isDarkModal=Boolean(post.root.closest('[role="dialog"]') || post.share.closest('[role="dialog"]'));
  if(isDarkModal || (color?.length===3 && color.reduce((sum,value)=>sum+value,0)>384)){row.classList.add('dark');}else{row.classList.add('light');}
  local.append(row);
  const button=document.createElement('button');button.type='button';decorate(button,'Save to LaterBox');button.title='Save to LaterBox';button.setAttribute('aria-label',`Save ${post.author ? post.author+'’s ' : ''}${post.site} post to LaterBox`);row.append(button);
  const tooltip=document.createElement('div');tooltip.className='save-tooltip';tooltip.id='laterbox-save-tip';tooltip.setAttribute('role','tooltip');tooltip.textContent='Save to LaterBox';
  if(typeof tooltip.showPopover==='function'){
    tooltip.setAttribute('popover','manual');local.append(tooltip);button.removeAttribute('title');button.setAttribute('aria-describedby',tooltip.id);
    const reveal=()=>{
      hideTooltip();if(!container.isConnected)return;
      const rect=button.getBoundingClientRect();tooltip.style.left=Math.max(8,Math.min(rect.left+rect.width/2-65,innerWidth-150))+'px';tooltip.style.top=(rect.top>=44 ? rect.top-38 : rect.bottom+8)+'px';
      tooltip.textContent=button.dataset.state==='saved' ? 'Saved to LaterBox' : button.dataset.state==='queued' ? 'Pending · will sync when online' : button.disabled ? 'Saving to LaterBox…' : 'Save to LaterBox';
      tooltip.style.whiteSpace='normal';tooltip.showPopover();activeTooltip=tooltip;
    };
    button.addEventListener('mouseenter',reveal);button.addEventListener('focus',reveal);
    button.addEventListener('mouseleave',hideTooltip);button.addEventListener('blur',hideTooltip);button.addEventListener('click',hideTooltip);
  }
  container.addEventListener('click',event=>event.stopPropagation());
  button.addEventListener('click',event=>{
    event.stopPropagation();if(!event.isTrusted)return;
    const current=resolve();
    if(!current){show('This post changed. Try its updated save button.');return;}
    const marker='lb-'+crypto.randomUUID();current.root.setAttribute('data-laterbox-post',marker);
    const page=extractRenderedPage(`[data-laterbox-post="${marker}"]`);current.root.removeAttribute('data-laterbox-post');
    page.url=current.url;page.canonicalUrl=current.url;page.siteName=current.site;page.author=current.author;page.publishedAt=current.publishedAt;
    page.title=(current.author ? current.author+' on ' : 'Post on ')+current.site;
    page.description=(current.root as HTMLElement).innerText?.trim().slice(0,500);
    const images=Array.from(current.root.querySelectorAll<HTMLImageElement>('img')).filter(image=>!image.closest('header') && !/profile picture/i.test(image.alt));
    const image=images.sort((a,b)=>(b.naturalWidth || b.width)-(a.naturalWidth || a.width))[0];const video=current.root.querySelector<HTMLVideoElement>('video');
    page.previewImageUrl=video?.poster || image?.currentSrc || image?.src || '';
    void submit(captureFromPage(page,'social'),button);
  });
  return container;
};
const syncInstagramControls=createInstagramControls(document,createPostControl);
const syncLinkedInControls=createLinkedInControls(document,createPostControl);
const syncXControls=createXControls(document,createPostControl);
const createProfileControl=(profile:{root:Element;insertionPoint:HTMLElement;url:string;name:string;company?:boolean},resolve:()=>typeof profile|undefined,site='LinkedIn')=>{
  const container=document.createElement('span');container.setAttribute('data-laterbox-control','');container.style.cssText='display:inline-flex;margin:4px;vertical-align:middle;max-width:100%';
  const local=container.attachShadow({mode:'closed'});local.append(style.cloneNode(true));
  const appearance=document.createElement('style');appearance.textContent='button{color:inherit;background:transparent;border:1px solid currentColor;border-radius:24px;min-height:36px;padding:6px 14px}button:hover{background:rgba(128,128,128,.12)}';local.append(appearance);
  if(site==='Instagram'){container.style.margin='0 0 0 10px';container.style.alignSelf='center';appearance.textContent+='button{color:var(--lb-profile-color,currentColor);border-color:var(--lb-profile-color,currentColor);border-radius:6px;min-height:32px;padding:5px 10px;white-space:nowrap}';}
  if(site==='X')appearance.textContent+=':host{box-sizing:border-box}button{box-sizing:border-box;height:100%;min-height:0;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap}';
  if(site==='YouTube'){container.style.margin='0 8px';container.style.alignSelf='center';appearance.textContent+='button{background:rgba(0,0,0,0.05);color:#0f0f0f;border:0;border-radius:9999px;min-height:36px;padding:0 16px;font:500 14px/1.2 Roboto,system-ui,sans-serif}.dark button{background:rgba(255,255,255,0.1);color:#f1f1f1}.dark button:hover{background:rgba(255,255,255,0.2)}';}
  const button=document.createElement('button');button.type='button';button.dataset.saveLabel=site==='YouTube' ? 'Save channel' : (profile.company ? 'Save company' : 'Save profile');button.title='Save this '+site+' '+(site==='YouTube' ? 'channel' : (profile.company ? 'company' : 'profile'))+' to LaterBox';button.setAttribute('aria-label','Save '+profile.name+' to LaterBox');decorate(button,button.dataset.saveLabel);local.append(button);
  button.addEventListener('click',event=>{
    event.stopPropagation();if(!event.isTrusted || button.disabled)return;
    const current=resolve();if(!current){show('This profile changed. Try its updated save button.');return;}
    const marker='lb-'+crypto.randomUUID();current.root.setAttribute('data-laterbox-post',marker);
    const page=extractRenderedPage(`[data-laterbox-post="${marker}"]`);current.root.removeAttribute('data-laterbox-post');
    page.url=current.url;page.canonicalUrl=current.url;page.title=current.name+' on '+site;page.author=current.name;page.siteName=site;page.selection='';page.selector=null;
    void submit(captureFromPage(page,'page'),button);
  });
  return container;
};
const syncLinkedInProfileControls=createLinkedInProfileControls(document,createProfileControl);
const syncXProfileControls=createXProfileControls(document,(profile,resolve)=>createProfileControl(profile,resolve,'X'));
const syncInstagramProfileControls=createInstagramProfileControls(document,(profile,resolve)=>createProfileControl(profile,resolve,'Instagram'));
const createGoogleControl=(result:GoogleSearchResult,resolve:()=>GoogleSearchResult|undefined)=>{
  const container=document.createElement('span');container.setAttribute('data-laterbox-control','');container.style.cssText='display:block;margin:4px 0 6px;max-width:100%;clear:both;direction:ltr;text-align:left;transform:none!important';
  const local=container.attachShadow({mode:'closed'});local.append(style.cloneNode(true));
  const appearance=document.createElement('style');appearance.textContent=`
    :host{all:initial;display:block;direction:ltr;text-align:left;transform:none!important}
    button{display:inline-flex;align-items:center;gap:6px;height:26px;min-height:26px;padding:0 11px;border-radius:9999px;border:1px solid #dadce0;background:#ffffff;color:#3c4043;font:500 11px/1.2 system-ui,-apple-system,sans-serif;cursor:pointer;box-shadow:none;direction:ltr;transform:none!important;transition:background .15s,border-color .15s,color .15s}
    button:hover{background:#f1f3f4;border-color:#c6c9ce;color:#202124}
    button:focus-visible{outline:2px solid #26734d;outline-offset:2px}
    button svg{width:12px;height:12px;color:#26734d;flex-shrink:0}
    .dark button{background:#303134;border-color:#5f6368;color:#bdc1c6}
    .dark button:hover{background:#3c4043;border-color:#70757a;color:#e8eaed}
    button[data-state=saved]{background:#edf5ee!important;color:#25653c!important;border-color:#c3ddc6!important}
    .dark button[data-state=saved]{background:#173823!important;color:#7ee7a5!important;border-color:#25653c!important}
  `;
  local.append(appearance);
  const wrapper=document.createElement('span');
  const isDark=Boolean(document.documentElement.getAttribute('data-darkmode')==='true' || document.body.classList.contains('tEndDb') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches));
  if(isDark)wrapper.classList.add('dark');
  local.append(wrapper);
  const button=document.createElement('button');button.type='button';button.dataset.saveLabel='Save to LaterBox';button.title='Save this search result to LaterBox';button.setAttribute('aria-label',`Save ${result.title} to LaterBox`);decorate(button,'Save to LaterBox');wrapper.append(button);
  container.addEventListener('click',event=>event.stopPropagation());
  button.addEventListener('click',event=>{
    event.stopPropagation();event.preventDefault();if(!event.isTrusted || button.disabled)return;
    const current=resolve();if(!current){show('This search result changed. Try its updated save button.');return;}
    let siteName='';try{siteName=new URL(current.url).hostname.replace(/^www\./,'');}catch{}
    const pageContext:PageContext={url:current.url,canonicalUrl:current.url,title:current.title,description:current.snippet || '',selection:'',siteName};
    void submit(captureFromPage(pageContext,'page'),button);
  });
  return container;
};
const syncGoogleSearchControls=createGoogleSearchControls(document,createGoogleControl);
const createYouTubeVideoControl=(video:YouTubeVideo,resolve:()=>YouTubeVideo|undefined)=>{
  const container=document.createElement('span');container.setAttribute('data-laterbox-control','');container.style.cssText='display:inline-flex;align-items:center;margin:0 4px;vertical-align:middle;flex-shrink:0';
  const local=container.attachShadow({mode:'closed'});local.append(style.cloneNode(true));
  const appearance=document.createElement('style');appearance.textContent=`
    :host{all:initial;display:inline-flex;align-items:center;vertical-align:middle;direction:ltr;text-align:left}
    button{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:36px;min-height:36px;padding:0 16px;border-radius:9999px;border:0;background:rgba(0,0,0,0.05);color:#0f0f0f;font:500 14px/1.2 Roboto,'YouTube Noto',system-ui,sans-serif;cursor:pointer;box-shadow:none;white-space:nowrap;transition:background .15s,opacity .15s}
    button:hover{background:rgba(0,0,0,0.1)}
    button:focus-visible{outline:2px solid #26734d;outline-offset:2px}
    button svg{width:16px;height:16px;color:#26734d;flex-shrink:0}
    .dark button{background:rgba(255,255,255,0.1);color:#f1f1f1}
    .dark button:hover{background:rgba(255,255,255,0.2)}
    .dark button svg{color:#7ee7a5}
    button[data-state=saved]{background:#edf5ee!important;color:#25653c!important}
    .dark button[data-state=saved]{background:#173823!important;color:#7ee7a5!important}
    button.compact{height:28px;min-height:28px;padding:0 10px;font-size:12px}
    button.compact svg{width:13px;height:13px}
  `;
  local.append(appearance);
  const wrapper=document.createElement('span');
  const isDark=Boolean(document.documentElement.hasAttribute('dark') || document.documentElement.getAttribute('dark')==='true' || document.body.classList.contains('dark-theme') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches));
  if(isDark)wrapper.classList.add('dark');
  local.append(wrapper);
  const button=document.createElement('button');button.type='button';button.dataset.saveLabel=video.compact ? 'Save' : 'Save to LaterBox';
  if(video.compact)button.classList.add('compact');
  button.title='Save this video to LaterBox';button.setAttribute('aria-label',`Save ${video.title} to LaterBox`);decorate(button,button.dataset.saveLabel);wrapper.append(button);
  container.addEventListener('click',event=>event.stopPropagation());
  button.addEventListener('click',event=>{
    event.stopPropagation();event.preventDefault();if(!event.isTrusted || button.disabled)return;
    const current=resolve();if(!current){show('This video changed. Try its updated save button.');return;}
    const pageContext:PageContext={url:current.url,canonicalUrl:current.url,title:current.title,author:current.author,siteName:'YouTube',previewImageUrl:current.thumbnailUrl,selection:''};
    void submit(captureFromPage(pageContext,'page'),button);
  });
  return container;
};
const syncYouTubeVideoControls=createYouTubeVideoControls(document,createYouTubeVideoControl);
const syncYouTubeProfileControls=createYouTubeProfileControls(document,(profile,resolve)=>createProfileControl(profile,resolve,'YouTube'));
function addSocialControls(){syncInstagramControls(enabled,location.href);syncLinkedInControls(enabled,location.href);syncLinkedInProfileControls(enabled,location.href);syncXControls(enabled,location.href);syncXProfileControls(enabled,location.href);syncInstagramProfileControls(enabled,location.href);syncGoogleSearchControls(enabled,location.href);syncYouTubeVideoControls(enabled,location.href);syncYouTubeProfileControls(enabled,location.href);}
const observer=new MutationObserver(()=>{
  if(scheduled || !enabled)return;scheduled=true;setTimeout(()=>{scheduled=false;addSocialControls();},500);
});
observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['href','aria-label','aria-hidden','hidden','data-permalink','data-shortcode','data-urn','class','style']});
window.addEventListener('scroll',()=>{
  if(scheduled || !enabled)return;scheduled=true;setTimeout(()=>{scheduled=false;addSocialControls();},200);
},{passive:true,capture:true});
window.addEventListener('popstate',addSocialControls);
window.addEventListener('hashchange',addSocialControls);
let lastPageUrl=location.href;setInterval(()=>{if(location.href!==lastPageUrl){lastPageUrl=location.href;addSocialControls();}},1000);
async function refreshSettings() {
  const values=await browser.storage.local.get('injectedControls');enabled=values.injectedControls!==false;
  host.hidden=!enabled;if(!enabled)quoteToolbar.hidden=true;
  addSocialControls();
}
browser.storage.onChanged.addListener((changes,area)=>{if(area==='local' && changes.injectedControls)void refreshSettings();});
window.addEventListener('online',()=>{void sendRuntimeMessage({type:'flush-captures'}).catch(()=>{});});
void refreshSettings();

// Browsers without native text directives still reopen saved highlight links.
async function reopenFragment() {
  if (Reflect.has(document,'fragmentDirective')) return;
  const raw=location.hash.split(':~:text=')[1]?.split('&')[0];if(!raw)return;
  try {
    const parts=raw.split(',');let prefix='',suffix='';
    if(parts[0]?.endsWith('-'))prefix=decodeURIComponent(parts.shift()!.slice(0,-1));
    if(parts.at(-1)?.startsWith('-'))suffix=decodeURIComponent(parts.pop()!.slice(1));
    let exact=decodeURIComponent(parts[0] || '');
    if(parts.length>1){
      const end=decodeURIComponent(parts[1]);const text=document.body.textContent || '';const start=text.indexOf(exact);const finish=text.indexOf(end,start+exact.length);
      if(start<0 || finish<0)return;exact=text.slice(start,finish+end.length);
    }
    const {locateAndSelect}=await import('../lib/highlight');
    locateAndSelect({exact,prefix,suffix});
  } catch { /* malformed or changed source: retain the normal page */ }
}
void reopenFragment();
