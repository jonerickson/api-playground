"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useReducedMotion } from "@/lib/motion";
import { createPrism, type Beam, type PrismRenderer } from "@/lib/prism";

type Props = { stage: RefObject<HTMLElement | null>; beams: Beam[]; sending: boolean };

/**
 * Draws the light. It runs from [data-beam-source], through [data-prism], to each [data-beam-target]
 * inside the stage, so the layout decides where everything goes. It is decoration: whatever a beam
 * says is also written on its detector.
 */
export default function Prism({ stage, beams, sending }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<PrismRenderer | null>(null);
  const still = useReducedMotion();

  useEffect(() => {
    if (!canvas.current || !stage.current) return;
    renderer.current = createPrism(canvas.current, stage.current, still);
    return () => {
      renderer.current?.destroy();
      renderer.current = null;
    };
  }, [stage, still]);

  useEffect(() => {
    renderer.current?.update(beams, sending);
  }, [beams, sending, still]);

  return <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}
