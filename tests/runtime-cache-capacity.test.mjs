import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTypeScript } from './helpers/load-typescript.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mod = await loadTypeScript('src/lib/cache/inMemoryCache.ts', { root, aliasRoot: path.join(root, 'src'), globals: { Date: class extends Date { static now() { return 1000; } } } });

test('zero-capacity cache never stores a value', () => {
  const cache = new mod.InMemoryCache(0);
  cache.set('disabled', { value: 1 }, 1000);
  assert.equal(cache.get('disabled'), null);
});

test('positive-capacity cache stores and evicts at capacity', () => {
  const cache = new mod.InMemoryCache(1);
  cache.set('first', 'a', 1000);
  assert.equal(cache.get('first'), 'a');
  cache.set('second', 'b', 1000);
  assert.equal(cache.get('first'), null);
  assert.equal(cache.get('second'), 'b');
});

test('invalidate removes matching keys from a usable cache', () => {
  const cache = new mod.InMemoryCache(2);
  cache.set('flag:a', true, 1000);
  cache.set('other', false, 1000);
  cache.invalidate('flag:');
  assert.equal(cache.get('flag:a'), null);
  assert.equal(cache.get('other'), false);
});

test('replacement at capacity retains unrelated key and insertion order',()=>{
 const cache=new mod.InMemoryCache(2);cache.set('',1,1000);cache.set('b',2,1000);cache.set('',3,1000);
 assert.equal(cache.get('b'),2);assert.equal(cache.get(''),3);
 cache.set('c',4,1000);assert.equal(cache.get(''),null);assert.equal(cache.get('b'),2);assert.equal(cache.get('c'),4);
});
test('invalid capacities refuse construction and negative integer disables storage',()=>{
 for(const value of [NaN,Infinity,-Infinity,1.5,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>new mod.InMemoryCache(value),e=>e.name==='RangeError');
 const cache=new mod.InMemoryCache(-1);cache.set('x',1,1000);assert.equal(cache.get('x'),null);
});
test('default capacity is100 and full invalidation clears retained keys',()=>{
 const cache=new mod.InMemoryCache();for(let i=0;i<101;i++)cache.set(String(i),i,1000);
 assert.equal(cache.get('0'),null);assert.equal(cache.get('1'),1);assert.equal(cache.get('100'),100);
 cache.invalidate();assert.equal(cache.get('1'),null);assert.equal(cache.get('100'),null);
});
