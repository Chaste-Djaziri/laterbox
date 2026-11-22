// laterbox-web/src/lib/earn/whop-connect.test.ts
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newOAuthState,signOAuthState,verifyOAuthState} from './whop-connect';

const secret='test-signing-secret-at-least-32-chars-12345678';
const user='b9cb335c-047e-4c40-a2e8-fd8140e38ed5';

test('Whop connection state is bound to a specific LaterBox account',()=>{
  const payload=newOAuthState(user);
  const signed=signOAuthState(payload,secret);
  assert.deepEqual(verifyOAuthState(signed,secret),payload);
  assert.equal(verifyOAuthState(signed,secret+'tampered'),null);
  const corrupted=signed.replace(/.$/,'a');
  if(corrupted!==signed)assert.equal(verifyOAuthState(corrupted,secret),null);
});
test('expired Whop connection challenge never authorizes payout identity',()=>{
  const payload={...newOAuthState(user),created:Date.now()-720000};
  assert.equal(verifyOAuthState(signOAuthState(payload,secret),secret),null);
  assert.equal(verifyOAuthState('invalid',secret),null);
});

test('rejects non-canonical Base64URL signature encodings of the same HMAC',()=>{
  const payload=newOAuthState(user);
  const signed=signOAuthState(payload,secret);
  const dot=signed.lastIndexOf('.');
  const signature=signed.slice(dot+1);
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const last=signature.at(-1)!;
  const index=alphabet.indexOf(last);
  assert.notEqual(index,-1);
  // SHA-256 has 32 bytes, leaving two unused low bits in its last
  // Base64URL character. Flip one of those bits: decoded bytes are unchanged.
  const alias=alphabet[index ^ 1];
  const mutated=signed.slice(0,-1)+alias;
  assert.notEqual(mutated,signed);
  assert.equal(Buffer.from(signature,'base64url').equals(Buffer.from(signature.slice(0,-1)+alias,'base64url')),true);
  assert.equal(verifyOAuthState(mutated,secret),null);
});
