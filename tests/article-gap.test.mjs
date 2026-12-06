import test from 'node:test';
import assert from 'node:assert/strict';
import { createArticleGap, ARTICLE_GAP_MS } from '../app/lib/article-gap.ts';

test('the next article starts only after two seconds, once', t => {
 t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
 const played = [], gap = createArticleGap(value => played.push(value));
 gap.schedule('second');
 t.mock.timers.tick(ARTICLE_GAP_MS - 1);
 assert.deepEqual(played, []);
 t.mock.timers.tick(1);
 assert.deepEqual(played, ['second']);
 assert.equal(gap.waiting, false);
 t.mock.timers.tick(10000);
 assert.deepEqual(played, ['second']);
});
test('pause freezes the gap; resume waits only the remaining silence', t => {
 t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
 const played = [], gap = createArticleGap(value => played.push(value));
 gap.schedule('second');
 t.mock.timers.tick(700); gap.pause();
 t.mock.timers.tick(10000);
 assert.deepEqual(played, []);
 gap.resume(); gap.resume();
 t.mock.timers.tick(1299); assert.deepEqual(played, []);
 t.mock.timers.tick(1); assert.deepEqual(played, ['second']);
});
test('skipping, changing mode or unmounting cancels any queued autoplay', t => {
 t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
 const played = [], gap = createArticleGap(value => played.push(value));
 gap.schedule('old'); t.mock.timers.tick(900); gap.cancel();
 gap.resume(); t.mock.timers.tick(10000);
 assert.deepEqual(played, []);
 assert.equal(gap.waiting, false);
});
test('a replacement queue never starts the stale article', t => {
 t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
 const played = [], gap = createArticleGap(value => played.push(value));
 gap.schedule('old'); t.mock.timers.tick(1500); gap.schedule('new');
 t.mock.timers.tick(1999); assert.deepEqual(played, []);
 t.mock.timers.tick(1); assert.deepEqual(played, ['new']);
});
