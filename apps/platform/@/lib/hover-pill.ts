const ITEMS =
  '[data-slot="navigation-menu-trigger"], [data-slot="navigation-menu-link"]';
const OPEN =
  '[data-slot="navigation-menu-trigger"]:is([data-popup-open], [data-state="open"])';

/**
 * Glides `pill` under whichever list item the pointer or focus is on, and back to the open
 * trigger (or away) when they leave. The first show jumps into place instead of sliding from
 * the last spot, so the pill never sweeps in from a corner.
 */
export function hoverPill(list: HTMLElement, pill: HTMLElement): () => void {
  let shown = false;
  let inside = false;

  const moveTo = (item: HTMLElement) => {
    // Relative to the list: items sit in positioned `li`s, so their offsets would read 0.
    const bounds = list.getBoundingClientRect();
    const box = item.getBoundingClientRect();
    if (!shown) pill.style.transitionProperty = "opacity";
    pill.style.translate = `${box.left - bounds.left}px ${box.top - bounds.top}px`;
    pill.style.width = `${box.width}px`;
    pill.style.height = `${box.height}px`;
    pill.style.borderRadius = getComputedStyle(item).borderRadius;
    pill.style.opacity = "1";
    if (!shown) {
      pill.getBoundingClientRect();
      pill.style.transitionProperty = "";
    }
    shown = true;
  };
  const settle = () => {
    const open = list.querySelector<HTMLElement>(OPEN);
    if (open) return moveTo(open);
    shown = false;
    pill.style.opacity = "0";
  };
  // Panel links render inside the list in some ports; only the bar's own items count.
  const itemUnder = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return null;
    const item = target.closest<HTMLElement>(ITEMS);
    return item &&
      list.contains(item) &&
      !item.closest('[data-slot="navigation-menu-content"]')
      ? item
      : null;
  };

  const onOver = (event: PointerEvent) => {
    inside = true;
    const item = itemUnder(event.target);
    if (item) moveTo(item);
  };
  const onLeave = () => {
    inside = false;
    settle();
  };
  const onFocus = (event: FocusEvent) => {
    const item = itemUnder(event.target);
    if (item) moveTo(item);
  };
  const onBlur = (event: FocusEvent) => {
    const next = event.relatedTarget;
    if (!inside && !(next instanceof Node && list.contains(next))) settle();
  };

  list.addEventListener("pointerover", onOver);
  list.addEventListener("pointerleave", onLeave);
  list.addEventListener("focusin", onFocus);
  list.addEventListener("focusout", onBlur);
  const observer = new MutationObserver(() => {
    if (!inside) settle();
  });
  observer.observe(list, {
    subtree: true,
    attributes: true,
    attributeFilter: ["data-popup-open", "data-state"],
  });
  return () => {
    list.removeEventListener("pointerover", onOver);
    list.removeEventListener("pointerleave", onLeave);
    list.removeEventListener("focusin", onFocus);
    list.removeEventListener("focusout", onBlur);
    observer.disconnect();
  };
}
