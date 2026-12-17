"use client";

import { useState, type CSSProperties } from "react";
import styles from "./AnimationBlock.module.css";

export function AnimationBlock({
  preset = "orbit",
  duration = 4,
  caption = "",
}: {
  preset?: string;
  duration?: number;
  caption?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const wave = preset === "wave";
  return (
    <figure className={styles.figure}>
      <div
        className={styles.stage}
        data-playing={playing}
        style={{ "--duration": `${duration}s` } as CSSProperties}
      >
        <svg
          viewBox="0 0 400 180"
          role="img"
          aria-label={
            wave
              ? "Oscillating particles demonstrating a wave"
              : "A point rotating around a circular orbit"
          }
        >
          <path d="M20 90H380" className={styles.axis} />
          {wave ? (
            Array.from({ length: 17 }, (_, i) => (
              <circle
                key={i}
                cx={40 + i * 20}
                cy="90"
                r="5"
                className={styles.particle}
                style={{ animationDelay: `${(-i * duration) / 16}s` }}
              />
            ))
          ) : (
            <>
              <circle cx="200" cy="90" r="65" className={styles.axis} />
              <circle cx="200" cy="90" r="5" fill="currentColor" />
              <g className={styles.orbit}>
                <path d="M200 90H265" className={styles.axis} />
                <circle cx="265" cy="90" r="8" fill="currentColor" />
              </g>
            </>
          )}
        </svg>
      </div>
      <button
        type="button"
        aria-pressed={playing}
        onClick={() => setPlaying(!playing)}
      >
        {playing ? "Pause animation" : "Play animation"}
      </button>
      {caption && <figcaption>{caption}</figcaption>}
      <small className={styles.motionHint}>
        Reduced-motion preferences keep this illustration still.
      </small>
    </figure>
  );
}
