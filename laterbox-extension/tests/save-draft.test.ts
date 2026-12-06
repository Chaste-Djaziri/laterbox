import test from 'node:test';
import assert from 'node:assert/strict';
import { finalizeDraft, resolveReturn, localDateTime, smartSuggestion, matchingCollection } from '../src/lib/save-draft';
import type { Capture } from '../src/types/capture';
const now=new Date(2026,11,6,16,30);
const capture:Capture={title:'Learn piano chords',url:'https://www.youtube.com/watch?v=example',kind:'page',source:'browserExtension',createdAt:now.toISOString(),captureId:'fixture'};
test('return presets use the local calendar and explicit someday',()=>{
 assert.equal(resolveReturn('today','',now),now.toISOString());
 assert.equal(resolveReturn('tomorrow','',now),new Date(2026,11,7,9).toISOString());
 assert.equal(resolveReturn('weekend','',now),new Date(2026,11,12,9).toISOString());
 assert.equal(resolveReturn('someday','',now),null);
 assert.equal(resolveReturn('custom',localDateTime(new Date(2026,11,8,14,30)),now),new Date(2026,11,8,14,30).toISOString());
 assert.throws(()=>resolveReturn('custom','invalid',now));
 assert.throws(()=>resolveReturn('custom',localDateTime(new Date(2026,11,5)),now));
});
test('existing collection suggestions reuse original spelling; new suggestions are opt-in',()=>{
 const collections=[{id:'piano',name:'Piano Practice'},{id:'study',name:'Study Notes'}];
 assert.equal(smartSuggestion(capture,collections).collection,'Piano Practice');
 assert.equal(matchingCollection(' piano practice ',collections)?.id,'piano');
 assert.equal(smartSuggestion(capture,[]).collection,'Music');
 assert.equal(smartSuggestion(capture,[]).remote,false);
});
test('draft keeps original capture id, URL and snapshot while retaining scheduling and collection choices',()=>{
 const result=finalizeDraft({...capture,markdown:'snapshot'},' Edited title ','someday','',undefined,'New folder',now);
 assert.equal(result.title,'Edited title');assert.equal(result.returnAt,null);assert.equal(result.newCollection,'New folder');assert.equal(result.detailed,true);
 assert.equal(result.captureId,capture.captureId);assert.equal(result.url,capture.url);assert.equal(result.markdown,'snapshot');
 assert.throws(()=>finalizeDraft(capture,'','tomorrow','','piano','New folder',now));
 assert.throws(()=>finalizeDraft(capture,'','tomorrow','',undefined,' ',now));
});
