import { browser } from '../platform/api';
import { isLocalMode } from '../lib/local-library';
import type { Capture, CaptureCollection, CaptureOptions, CaptureSuggestion } from '../types/capture';

const endpoint = import.meta.env.VITE_CAPTURE_API_URL || '';
const web = (import.meta.env.VITE_LATERBOX_WEB_URL || 'https://app.laterbox.dev').replace(/\/$/,'');
async function connection() {
  const values = await browser.storage.local.get(['accessToken','connectedUserId','hasProPlan']);
  return {token:typeof values.accessToken==='string'?values.accessToken:'',accountId:typeof values.connectedUserId==='string'?values.connectedUserId:'',remoteAI:values.hasProPlan===true};
}
function validCollections(value: unknown): CaptureCollection[] {
  return Array.isArray(value)?value.filter((v):v is CaptureCollection=>!!v && typeof v.id==='string' && typeof v.name==='string' && v.name.length<=500).slice(0,10000):[];
}
export async function captureOptions(): Promise<CaptureOptions> {
  const account=await connection();
  if(!account.token || !account.accountId)return {status:'needsAuth',collections:[]};
  if(await isLocalMode())return {status:'local',collections:[],accountId:account.accountId};
  try {
    const response=await fetch(endpoint,{method:'POST',headers:{authorization:`Bearer ${account.token}`,'content-type':'application/json'},body:JSON.stringify({action:'options'}),signal:AbortSignal.timeout(6000)});
    if((await connection()).token!==account.token)return {status:'needsAuth',collections:[]};
    if(response.status===401)return {status:'needsAuth',collections:[]};
    if(!response.ok)throw Error('Options unavailable');
    const data=await response.json();
    if(data.detailsVersion!==1 || !Array.isArray(data.collections))throw Error('Capture service needs update');
    const collections=validCollections(data.collections);
    await browser.storage.local.set({captureCollectionCache:{accountId:account.accountId,collections}});
    return {status:'ready',collections,accountId:account.accountId,remoteAI:account.remoteAI};
  } catch {
    const current=await connection();
    if(current.token!==account.token || current.accountId!==account.accountId)return {status:'needsAuth',collections:[]};
    const {captureCollectionCache}=await browser.storage.local.get('captureCollectionCache');
    return {status:'offline',collections:captureCollectionCache?.accountId===account.accountId?validCollections(captureCollectionCache.collections):[],accountId:account.accountId,remoteAI:account.remoteAI};
  }
}
export async function captureSuggestion(capture: Capture, expectedAccount: unknown): Promise<CaptureSuggestion|null> {
  const account=await connection();
  if(!account.token || !account.accountId || expectedAccount!==account.accountId || await isLocalMode())return null;
  if(!capture || typeof capture!=='object')return null;
  const options=await captureOptions();
  if(options.accountId!==account.accountId || options.status!=='ready' || (await connection()).token!==account.token)return null;
  // Only an explicit user action sends the small visible descriptor. Never send
  // a complete page snapshot, cookies, fragments, query strings or credentials.
  let domain='';
  try{domain=new URL(capture.url||'').hostname;}catch{}
  const response=await fetch(web+'/api/ai/organize',{method:'POST',headers:{authorization:`Bearer ${account.token}`,'content-type':'application/json'},
    body:JSON.stringify({items:[{id:'capture-draft',title:String(capture.title||domain||'Saved item').slice(0,300),type:capture.kind==='highlight'?'quote':domain.includes('youtube')?'video':'link',metadata:{domain,description:String(capture.description||capture.text||'').slice(0,300)}}],existingCollections:options.collections.slice(0,100).map(c=>c.name)}),
    signal:AbortSignal.timeout(25000)});
  if(!response.ok || (await connection()).token!==account.token)return null;
  const data=await response.json();const item=data.suggestions?.[0];
  if(!data.success || item?.itemId!=='capture-draft' || typeof item.collection!=='string' || !['today','tomorrow','weekend','someday'].includes(item.recommendedSchedule))return null;
  return {collection:item.collection.trim().slice(0,80),schedule:item.recommendedSchedule,reasoning:typeof item.reasoning==='string'?item.reasoning.slice(0,300):'',nextStep:typeof item.nextStep==='string'?item.nextStep.slice(0,240):undefined,remote:data.model!=='heuristic-fallback'};
}
