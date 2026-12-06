import type { Capture, CaptureCollection, CaptureSuggestion } from '../types/capture';

export type ReturnPreset = 'today' | 'tomorrow' | 'weekend' | 'someday' | 'custom';
export const normalizeCollection = (name: string) => name.trim().toLowerCase();
export function matchingCollection(name: string, collections: CaptureCollection[]) {
  return collections.find(c => normalizeCollection(c.name) === normalizeCollection(name));
}
export function localDateTime(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset()*60000);
  return local.toISOString().slice(0,16);
}
export function resolveReturn(preset: ReturnPreset, custom = '', now = new Date()): string | null {
  if (preset === 'someday') return null;
  if (preset === 'custom') {
    const date = new Date(custom);
    if (!custom || !Number.isFinite(date.getTime())) throw new Error('Choose a valid date and time.');
    if (date.getTime() < now.getTime() - 60000) throw new Error('Choose a future return time.');
    return date.toISOString();
  }
  const date = new Date(now);
  if (preset === 'today') return date.toISOString();
  const day = date.getDay();
  date.setDate(date.getDate() + (preset === 'tomorrow' ? 1 : (6-day+7)%7 || 7));
  date.setHours(9,0,0,0);
  return date.toISOString();
}
const topics: {pattern: RegExp; name: string; schedule: CaptureSuggestion['schedule']}[] = [
  {pattern:/\b(piano|guitar|music|chords|sheet music|song|playlist)\b/i,name:'Music',schedule:'weekend'},
  {pattern:/\b(programming|coding|developer|javascript|typescript|swift|react|software|database|python|github|api)\b/i,name:'Development',schedule:'tomorrow'},
  {pattern:/\b(design|ui|ux|illustration|drawing|sketch|artwork|figma|inspiration)\b/i,name:'Design & Inspiration',schedule:'someday'},
  {pattern:/\b(course|lecture|exam|study|university|lesson|tutorial|learning)\b/i,name:'Learning',schedule:'tomorrow'},
  {pattern:/\b(recipe|cooking|meal|food|ingredients)\b/i,name:'Recipes',schedule:'weekend'},
  {pattern:/\b(job|hiring|career|internship|vacancy|recruitment)\b/i,name:'Career',schedule:'today'},
];
const words = (value:string) => new Set(value.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>2 && !['the','and','for','with','from','this'].includes(w)));
export function smartSuggestion(capture:Capture, collections:CaptureCollection[]): CaptureSuggestion {
  const content = [capture.title,capture.description,capture.text,capture.siteName,capture.author].filter(Boolean).join(' ').slice(0,3000);
  const tokens=words(content);
  const ranked=collections.map(c=>({name:c.name,score:[...words(c.name)].filter(w=>tokens.has(w)).length})).sort((a,b)=>b.score-a.score);
  const topic=topics.find(t=>t.pattern.test(content));
  let domain='';try{domain=new URL(capture.url||'').hostname;}catch{}
  const video=/(^|\.)youtube\.com$|^youtu\.be$/.test(domain);
  const name=ranked[0]?.score>0 ? ranked[0].name : topic?.name || (video?'Watch Later':capture.kind==='highlight'?'Quotes':'Reading List');
  return {collection:matchingCollection(name,collections)?.name||name,schedule:topic?.schedule||(video?'weekend':'tomorrow'),reasoning:ranked[0]?.score>0?'Matches an existing collection.':topic?'Suggested from the content topic.':video?'Set aside time to watch.':'Review this item when you have time.',remote:false};
}
export function finalizeDraft(capture:Capture, title:string, preset:ReturnPreset, custom:string, collectionId?:string, newCollection?:string, now=new Date()):Capture {
  const name=newCollection?.trim();
  if(collectionId && name)throw Error('Choose one collection.');
  if(newCollection!==undefined && (!name || name.length>80))throw Error('Enter a collection name (1–80 characters).');
  return {...capture,title:title.trim().slice(0,500)||capture.title||'Saved item',returnAt:resolveReturn(preset,custom,now),detailed:true,collectionId:collectionId||undefined,newCollection:name||undefined};
}
