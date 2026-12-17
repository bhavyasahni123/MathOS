"use client";
import { useEffect, useRef } from "react";
export function OrbitCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let active = true;
    let stop: (() => void) | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        void import("@/lib/orbit-scene").then(({ startOrbit }) => {
          if (active) stop = startOrbit(canvas, true);
        });
      },
      { rootMargin: "150px" },
    );
    observer.observe(canvas);
    return () => {
      active = false;
      observer.disconnect();
      stop?.();
    };
  }, []);
  return (
    <div className="orbital-hero">
      <canvas
        ref={ref}
        aria-label="Rotating orbital manifold. Drag or use arrow keys to rotate."
        tabIndex={0}
        role="img"
      />
      <span>GEOMETRY / MOTION / SYSTEMS</span>

      <small className="hero-orbit-hint">Drag to orbit</small>
    </div>
  );
}
