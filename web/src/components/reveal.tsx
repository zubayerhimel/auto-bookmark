"use client";

import { useEffect, useRef, useState, type HTMLAttributes } from "react";

/**
 * Sets data-reveal="out" while the element is below the fold and "in" once it scrolls into view, so CSS can
 * transition it in. Anything already on screen at load never hides, and without JS everything stays visible.
 */
export function Reveal({ as: Tag = "div", ...props }: { as?: "div" | "li" } & HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<"pending" | "out" | "in">("pending");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let hidden = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          io.disconnect();
          if (hidden) setState("in");
        } else if (!hidden) {
          hidden = true;
          setState("out");
        }
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return <Tag ref={ref as never} data-reveal={state} {...props} />;
}
