"use client";
import { useMemo } from "react";
import katex from "katex";
export function MathSource({
  source,
  inline = false,
}: {
  source: string;
  inline?: boolean;
}) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(source, {
        displayMode: !inline,
        throwOnError: false,
        trust: false,
        strict: "warn",
        maxExpand: 1000,
        maxSize: 20,
      });
    } catch {
      return "";
    }
  }, [source, inline]);
  return inline ? (
    <span
      className="inline-math"
      aria-label={source}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  ) : (
    <div
      className="equation"
      aria-label={source}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
export { MermaidSource } from "./MermaidBlock";
