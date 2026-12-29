/**
 * Sets `data-inview` on `el`: "false" once mounted, "true" the first time it scrolls into view.
 * Server markup carries no attribute, so content is visible before (or without) JS.
 */
export function markInView(el: HTMLElement, threshold = 0.35): () => void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.dataset.inview = "true";
    return () => {};
  }
  el.dataset.inview = "false";
  const io = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;
      el.dataset.inview = "true";
      io.disconnect();
    },
    { threshold }
  );
  io.observe(el);
  return () => io.disconnect();
}
