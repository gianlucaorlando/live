export const ARTICLE_GAP_MS = 2000;

// Keep the inter-article silence separate from the speech engine's text chunks.
export function createArticleGap<T>(playNext: (value: T) => void) {
 let pending: T | null = null;
 let timer: ReturnType<typeof setTimeout> | undefined;
 let remaining = ARTICLE_GAP_MS;
 let started = 0;
 let generation = 0;

 function cancel() {
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
  pending = null;
  remaining = ARTICLE_GAP_MS;
  generation++;
 }
 function resume() {
  if (pending === null || timer !== undefined) return;
  started = Date.now();
  const expected = ++generation;
  timer = setTimeout(() => {
   if (expected !== generation) return;
   const next = pending;
   timer = undefined;
   pending = null;
   remaining = ARTICLE_GAP_MS;
   if (next !== null) playNext(next);
  }, remaining);
 }
 function pause() {
  if (timer === undefined) return;
  clearTimeout(timer);
  timer = undefined;
  remaining = Math.max(0, remaining - (Date.now() - started));
  generation++;
 }
 return {
  schedule(value: T) { cancel(); pending = value; resume(); },
  pause,
  resume,
  cancel,
  get waiting() { return pending !== null; },
 };
}
