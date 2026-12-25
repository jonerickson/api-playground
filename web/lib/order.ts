import { useLayoutEffect, useRef, type RefObject } from "react";
import type { LanguageId } from "./languages";

/**
 * Puts the APIs that have answered first, quickest at the top. The rest keep their places behind
 * them, so that each answer moves one row instead of shuffling them all.
 */
export function rank(order: LanguageId[], results: Partial<Record<LanguageId, number>>) {
  const time = (id: LanguageId) => results[id] ?? Infinity;
  return order.toSorted((a, b) => (time(a) === time(b) ? 0 : time(a) - time(b)));
}

/** Slides the children of a list to their new places when their order changes, even in mid-slide. */
export function useSlide(list: RefObject<HTMLElement | null>, order: string, still: boolean) {
  const places = useRef(new Map<Element, number>());

  useLayoutEffect(() => {
    const parent = list.current;
    if (!parent) return;

    function measure(slide: boolean) {
      for (const row of parent!.children as HTMLCollectionOf<HTMLElement>) {
        const before = places.current.get(row);
        const now = row.offsetTop;
        places.current.set(row, now);
        if (!slide || before === undefined || before === now) continue;
        const shown = getComputedStyle(row).transform;
        const from = before - now + (shown === "none" ? 0 : new DOMMatrix(shown).m42);
        row.getAnimations().forEach((animation) => animation.id === "slide" && animation.cancel());
        row.animate([{ transform: `translateY(${from}px)` }, { transform: "none" }], {
          id: "slide",
          duration: 480,
          easing: "cubic-bezier(0.2, 0.9, 0.25, 1)",
        });
      }
    }

    measure(!still);
    // A resize moves rows too, and that should not count as a change of order.
    const resize = new ResizeObserver(() => measure(false));
    resize.observe(parent);
    return () => resize.disconnect();
  }, [list, order, still]);
}
