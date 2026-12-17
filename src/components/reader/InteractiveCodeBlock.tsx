"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { buildInteractiveDocument } from "@/lib/interactive-document";
import styles from "./InteractiveCodeBlock.module.css";

export function InteractiveCodeBlock({
  html,
  css,
  mode = "animation",
  javascript,
  height = 320,
  caption = "",
}: {
  mode?: "animation" | "orbit3d";
  html: string;
  css: string;
  javascript: string;
  height?: number;
  caption?: string;
}) {
  const [preview, setPreview] = useState<{
    source: string;
    key: number;
  } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const container = useRef<HTMLElement>(null);
  const hasPlayed = useRef(false);
  const run = useCallback(async () => {
    hasPlayed.current = true;
    const current = ++generation.current;
    setPreparing(true);
    setError("");
    try {
      const { default: DOMPurify } = await import("dompurify");
      const clean = DOMPurify.sanitize(html, {
        FORBID_TAGS: [
          "script",
          "style",
          "iframe",
          "object",
          "embed",
          "link",
          "meta",
          "base",
          "form",
        ],
        FORBID_ATTR: [
          "href",
          "src",
          "srcset",
          "action",
          "formaction",
          "xlink:href",
          "target",
        ],
      });
      if (generation.current === current)
        setPreview({
          source: buildInteractiveDocument(clean, css, javascript, mode),
          key: current,
        });
    } catch {
      if (generation.current === current)
        setError("Unable to prepare the preview. Please try again.");
    } finally {
      if (generation.current === current) setPreparing(false);
    }
  }, [html, css, javascript, mode]);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.intersectionRatio >= 0.4 &&
          !hasPlayed.current &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          hasPlayed.current = true;
          void run();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [run]);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  function stop() {
    generation.current++;
    setPreparing(false);
    setPreview(null);
  }
  return (
    <figure ref={container} className={styles.figure} data-mode={mode}>
      <div className={styles.controls}>
        <button type="button" disabled={preparing} onClick={() => void run()}>
          {preparing
            ? "Preparing..."
            : mode === "orbit3d"
              ? "Reset object"
              : "Replay"}
        </button>
        {(preview || preparing) && (
          <button type="button" onClick={stop}>
            Stop animation
          </button>
        )}
        <span>
          {mode === "orbit3d"
            ? "3D OBJECT / ORBIT"
            : "INTERACTIVE VISUALIZATION"}{" "}
          · isolated preview
        </span>
      </div>
      {error && <p role="alert">{error}</p>}
      {preview ? (
        <iframe
          key={preview.key}
          title={caption || "Interactive animation"}
          srcDoc={preview.source}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          allow="camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; fullscreen 'none'"
          className={styles.frame}
          style={{ height }}
        />
      ) : (
        <div className={styles.placeholder} style={{ height }}>
          {mode === "orbit3d"
            ? "Drag to rotate. Use arrow keys when focused."
            : "Plays once when visible. Press Replay to start again."}{" "}
          Reduced motion disables automatic playback.
        </div>
      )}
      {mode === "orbit3d" && preview && (
        <small className={styles.hint}>
          Drag to rotate / arrow keys to orbit
        </small>
      )}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
