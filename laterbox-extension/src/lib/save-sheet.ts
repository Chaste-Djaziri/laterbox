import { sendRuntimeMessage } from '../platform/messaging';
import type { Capture, CaptureCollection, CaptureOptions, CaptureResult, CaptureSuggestion } from '../types/capture';
import { finalizeDraft, localDateTime, matchingCollection, smartSuggestion, type ReturnPreset } from './save-draft';

const css = `
:host{all:initial;color-scheme:light;--surface:#fff;--paper:#f7f5ee;--fg:#171711;--muted:#77766c;--line:#e4e0d5;--accent:#e6edb0;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
*{box-sizing:border-box}[hidden]{display:none!important}
dialog{position:fixed;inset:auto;margin:auto;left:50%;top:50%;transform:translate(-50%,-50%);padding:0;border:1px solid var(--line);border-radius:24px;width:min(460px,calc(100vw - 24px));max-width:none;max-height:calc(100vh - 24px);overflow:auto;background:var(--paper);color:var(--fg);box-shadow:0 24px 80px #0005;font:14px/1.45 system-ui,-apple-system,sans-serif;overscroll-behavior:contain}
dialog::backdrop{background:#12141088;backdrop-filter:blur(4px)}
header{display:flex;align-items:center;justify-content:space-between;padding:18px 22px 13px;border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:9px;font-weight:800;font-size:15px;letter-spacing:-.3px}.mark{width:29px;height:29px;background:var(--accent);border-radius:9px;display:grid;place-items:center;color:#171711}
button,input,select{font:inherit;color:inherit}button{cursor:pointer;border:0;background:transparent}button:disabled{opacity:.5;cursor:default}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #87994c;outline-offset:2px}
.close{width:32px;height:32px;border:1px solid var(--line);border-radius:50%;font-size:21px;line-height:1;background:var(--surface)}
main{padding:18px 22px;display:grid;gap:18px}
h1,h2,p{margin:0}h1{font-size:23px;letter-spacing:-.7px;line-height:1.15}h2,label{font-size:13px;font-weight:700}
.subtitle,.muted{color:var(--muted);font-size:12px}.preview{border:1px solid var(--line);background:var(--surface);padding:12px;border-radius:14px;display:grid;gap:5px}.source{font-size:10px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:var(--muted)}
.url{font-size:11px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.preview-title{width:100%;border:0;background:transparent;padding:2px 0;font-weight:750;font-size:15px;outline-offset:1px}.description{font-size:12px;line-height:1.45;color:var(--muted);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.section{display:grid;gap:8px}.presets{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.preset{border:1px solid var(--line);border-radius:12px;padding:11px;text-align:left;background:var(--surface);font-size:12px;font-weight:700;min-height:43px}.preset[aria-pressed=true]{background:var(--accent);border-color:#b3c374;color:#171711}.preset small{display:block;font-weight:400;font-size:10px;opacity:.72;margin-top:1px}
select,input[type=datetime-local],input.new-name{width:100%;min-height:42px;border:1px solid var(--line);border-radius:10px;background:var(--surface);padding:9px 10px}
.ai{background:var(--surface);border:1px solid var(--line);border-radius:15px;padding:12px;display:grid;gap:8px}.ai-top{display:flex;align-items:center;justify-content:space-between;gap:8px}.ai-label{font-size:12px;font-weight:800}.ai-label span{color:#7d8f46;font-size:16px;margin-right:5px}.ai-action{font-size:11px;font-weight:750;border:1px solid var(--line);border-radius:20px;padding:6px 10px;white-space:nowrap}.suggestion{font-size:12px;color:var(--muted);overflow-wrap:anywhere}.apply{align-self:start;justify-self:start;background:var(--accent);color:#171711;padding:7px 12px;border-radius:8px;font-size:11px;font-weight:750}
footer{padding:13px 22px 18px;position:sticky;bottom:0;background:var(--paper);border-top:1px solid var(--line);display:grid;gap:8px}.primary{background:#171711;color:#fff;border-radius:13px;width:100%;padding:13px;font-weight:750}.secondary{font-size:12px;font-weight:650;padding:7px;color:var(--muted)}.error{color:#b43b35;font-size:12px;overflow-wrap:anywhere}
@media(max-width:380px){header,main,footer{padding-left:14px;padding-right:14px}dialog{border-radius:17px}}
@media(prefers-color-scheme:dark){:host{color-scheme:dark;--surface:#292c2e;--paper:#202224;--fg:#f6f6f2;--muted:#aaa9a1;--line:#414448}.primary{background:var(--accent);color:#171711}.error{color:#ffaaa1}}
`;
const boxIcon = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7l9-4 9 4v11l-9 4-9-4V7Zm0 0 9 4 9-4M12 11v11M7.5 5l9 4"/></svg>';
let active: {close:()=>void;busy:()=>boolean}|undefined;
function el<T extends HTMLElement>(root:ParentNode,selector:string):T {const node=root.querySelector<T>(selector);if(!node)throw Error('Missing capture control');return node;}
function option(value:string,label:string) {const item=document.createElement('option');item.value=value;item.textContent=label;return item;}
const labels:Record<string,string>={today:'Today',tomorrow:'Tomorrow',weekend:'Weekend',someday:'Someday',custom:'Custom'};

/** The same isolated save sheet is used by injected controls, popup and side panel. */
export function openSaveSheet(capture:Capture):Promise<CaptureResult|null>{
  if(active?.busy())return Promise.resolve(null);
  active?.close();
  const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const host=document.createElement('div');host.setAttribute('data-laterbox-control','');host.style.cssText='all:initial!important;position:fixed!important;z-index:2147483647!important';
  const shadow=host.attachShadow({mode:'closed'});
  const style=document.createElement('style');style.textContent=css;shadow.append(style);
  const dialog=document.createElement('dialog');dialog.setAttribute('aria-labelledby','lb-save-title');
  // Static template only. All page and collection data are assigned as text or values below.
  dialog.innerHTML=`
    <header><div class="brand"><span class="mark">${boxIcon}</span>LaterBox</div><button type="button" class="close" aria-label="Close save sheet">×</button></header>
    <main>
      <div class="section"><h1 id="lb-save-title">Save for later</h1><p class="subtitle">Keep it now. Come back when you're ready.</p></div>
      <div class="preview"><span class="source" id="source"></span><input aria-label="Item title" maxlength="500" class="preview-title" id="item-title"><p class="url" id="source-url"></p><p class="description" id="description"></p></div>
      <section class="section" aria-label="Return schedule"><h2>When do you want to return?</h2><div class="presets">
        <button type="button" class="preset" data-preset="today" aria-pressed="false">Today<small>Available now</small></button>
        <button type="button" class="preset" data-preset="tomorrow" aria-pressed="true">Tomorrow<small>9:00 AM</small></button>
        <button type="button" class="preset" data-preset="weekend" aria-pressed="false">Weekend<small>Saturday, 9 AM</small></button>
        <button type="button" class="preset" data-preset="someday" aria-pressed="false">Someday<small>No return date</small></button>
        <button type="button" class="preset" data-preset="custom" aria-pressed="false">Custom date &amp; time</button></div>
        <input id="custom-date" type="datetime-local" aria-label="Custom return date and time" hidden></section>
      <section class="section"><label for="collection">Collection</label><select id="collection" disabled><option value="">Loading collections…</option></select><input id="new-name" class="new-name" aria-label="New collection name" maxlength="80" placeholder="Name your collection" hidden><p class="muted" id="collection-status" role="status"></p></section>
      <section class="ai"><div class="ai-top"><span class="ai-label"><span>✦</span>Later AI</span><button type="button" class="ai-action" id="ask-ai" disabled>Ask Later AI</button></div><p class="suggestion" id="suggestion" role="status">Finding a suggestion…</p><button type="button" class="apply" id="apply" hidden>Use suggestion</button></section>
      <p class="error" id="error" role="alert" hidden></p>
    </main>
    <footer><button type="button" class="primary" id="save" disabled>Save to LaterBox</button><button type="button" class="secondary" id="quick" disabled>Quick save · Tomorrow</button></footer>`;
  shadow.append(dialog);document.documentElement.append(host);
  const title=el<HTMLInputElement>(dialog,'#item-title'), source=el<HTMLElement>(dialog,'#source'), url=el<HTMLElement>(dialog,'#source-url'), desc=el<HTMLElement>(dialog,'#description');
  const select=el<HTMLSelectElement>(dialog,'#collection'), name=el<HTMLInputElement>(dialog,'#new-name'), status=el<HTMLElement>(dialog,'#collection-status');
  const custom=el<HTMLInputElement>(dialog,'#custom-date'), save=el<HTMLButtonElement>(dialog,'#save'), quick=el<HTMLButtonElement>(dialog,'#quick'), close=el<HTMLButtonElement>(dialog,'.close');
  const ask=el<HTMLButtonElement>(dialog,'#ask-ai'), apply=el<HTMLButtonElement>(dialog,'#apply'), suggestionText=el<HTMLElement>(dialog,'#suggestion'), error=el<HTMLElement>(dialog,'#error');
  const presets=Array.from(dialog.querySelectorAll<HTMLButtonElement>('[data-preset]'));
  let options:CaptureOptions|undefined, collections:CaptureCollection[]=[], preset:ReturnPreset='tomorrow', suggestion:CaptureSuggestion|undefined;
  let saving=false,closed=false,asking=false,finish:(result:CaptureResult|null)=>void=()=>{};
  const resultPromise=new Promise<CaptureResult|null>(resolve=>{finish=resolve;});
  function dismiss(result:CaptureResult|null=null){if(closed)return;closed=true;try{dialog.close();}catch{}host.remove();if(active?.close===cancel)active=undefined;previous?.focus();finish(result);}
  function cancel(){if(!saving)dismiss();}
  active={close:cancel,busy:()=>saving};
  function showError(text:string){error.textContent=text;error.hidden=!text;}
  function setPreset(value:ReturnPreset){preset=value;for(const b of presets)b.setAttribute('aria-pressed',String(b.dataset.preset===value));custom.hidden=value!=='custom';if(!custom.hidden && !custom.value){const d=new Date();d.setHours(d.getHours()+1,0,0,0);custom.value=localDateTime(d);}}
  function changeCollection(){name.hidden=select.value!=='__new__';}
  function renderSuggestion(value:CaptureSuggestion){suggestion=value;const match=matchingCollection(value.collection,collections);const folder=options?.status==='local'?'No collection (local save)':(match?match.name:value.collection+' (new collection)');suggestionText.textContent=`${value.remote?'AI suggestion':'Smart suggestion'} · ${folder} · ${labels[value.schedule]}. ${value.reasoning}${value.nextStep?' '+value.nextStep:''}`;apply.hidden=false;}
  function setBusy(busy:boolean){saving=busy;title.disabled=busy;custom.disabled=busy;select.disabled=busy||options?.status==='local';name.disabled=busy;for(const b of presets)b.disabled=busy;close.disabled=busy;save.disabled=busy;quick.disabled=busy;ask.disabled=busy||asking||options?.status!=='ready';apply.disabled=busy;save.textContent=busy?'Saving…':'Save to LaterBox';dialog.setAttribute('aria-busy',String(busy));}
  title.value=capture.title||capture.siteName||'Saved item';source.textContent=(capture.siteName||capture.kind||'Web capture').slice(0,150);url.textContent=capture.url||'';desc.textContent=capture.text||capture.description||'';desc.hidden=!desc.textContent;
  presets.forEach(b=>b.addEventListener('click',()=>setPreset(b.dataset.preset as ReturnPreset)));
  select.addEventListener('change',changeCollection);close.addEventListener('click',cancel);
  dialog.addEventListener('cancel',e=>{e.preventDefault();cancel();});dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)cancel();}});
  // Don't leak interaction keystrokes to the host website.
  dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();cancel();}});
  dialog.addEventListener('click',e=>e.stopPropagation());
  apply.addEventListener('click',()=>{if(!suggestion||saving)return;setPreset(suggestion.schedule);if(options?.status!=='local'){const match=matchingCollection(suggestion.collection,collections);select.value=match?.id||'__new__';name.value=match?'':suggestion.collection;changeCollection();}});
  ask.addEventListener('click',async()=>{if(asking||saving||!options?.accountId)return;asking=true;ask.disabled=true;ask.textContent='Thinking…';showError('');
    try{const response=await sendRuntimeMessage<CaptureSuggestion|null>({type:'capture-suggestion',capture:{...capture,title:title.value},accountId:options.accountId});if(closed)return;if(response)renderSuggestion(response);else showError('Remote AI is unavailable or requires an eligible plan. Smart suggestions still work.');}
    catch{if(!closed)showError('Could not reach Later AI. You can still save manually.');}finally{asking=false;if(!closed){ask.disabled=saving||options.status!=='ready';ask.textContent='Ask Later AI';}}
  });
  async function submit(quickSave:boolean){if(saving||!options?.accountId)return;showError('');
    try{
      const selected=quickSave?'':select.value;
      const newName=selected==='__new__'?name.value:undefined;
      const match=newName?matchingCollection(newName,collections):undefined;
      const draft=finalizeDraft(capture,title.value,quickSave?'tomorrow':preset,custom.value,match?.id||(selected&&selected!=='__new__'?selected:undefined),match?undefined:newName);
      setBusy(true);
      const result=await sendRuntimeMessage<CaptureResult>({type:'capture',capture:draft,accountId:options.accountId});
      if(result?.status==='saved'||result?.status==='queued'){dismiss(result);return;}
      showError(result?.status==='needsAuth'?'Your LaterBox connection changed. Close this sheet and reconnect.':'Could not save your details. Check the connection and try again.');
    }catch(e){showError(e instanceof Error?e.message:'Could not save. Try again.');}
    finally{if(!closed)setBusy(false);}
  }
  save.addEventListener('click',()=>void submit(false));quick.addEventListener('click',()=>void submit(true));
  try{dialog.showModal();}catch{dialog.setAttribute('open','');}
  close.focus();
  void sendRuntimeMessage<CaptureOptions>({type:'capture-options'}).then(data=>{
    if(closed)return;options=data;collections=data.collections||[];
    select.replaceChildren(option('','No collection · Inbox'));
    for(const c of collections)select.append(option(c.id,c.name));
    select.append(option('__new__','+ Create new collection'));
    if(data.status==='needsAuth'||!data.accountId){status.textContent='Connect your LaterBox account from the extension to save.';suggestionText.textContent='Connect to use your collections and Later AI.';return;}
    status.textContent=data.status==='offline'?'Offline · saved choices will sync when available.':data.status==='local'?'Local capture · cloud collections are unavailable.':'Optional — choose an existing collection or create one.';
    select.disabled=data.status==='local';save.disabled=false;quick.disabled=false;ask.disabled=data.status!=='ready';renderSuggestion(smartSuggestion(capture,collections));
  }).catch(()=>{if(!closed){status.textContent='Extension unavailable. Reload the page and try again.';suggestionText.textContent='Suggestions unavailable.';}});
  return resultPromise;
}
