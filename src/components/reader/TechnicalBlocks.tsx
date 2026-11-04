"use client";
import { useEffect, useId, useMemo, useState } from "react";
import katex from "katex";
import DOMPurify from "dompurify";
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
export function MermaidSource({ source }: { source: string }) {
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const [html, setHtml] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    async function render() {
      try {
        if (/%%\s*\{/.test(source))
          throw new Error("Diagram configuration directives are not allowed.");
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          suppressErrorRendering: true,
          maxTextSize: 50000,
          flowchart: { htmlLabels: false },
          theme: "neutral",
        });
        const { svg } = await mermaid.render(`diagram${id}`, source);
        if (active) {
          setError("");
          setHtml(
            DOMPurify.sanitize(svg, {
              USE_PROFILES: { svg: true, svgFilters: true },
              FORBID_TAGS: ["foreignObject", "script", "image", "a"],
            }),
          );
        }
      } catch {
        if (active) {
          setHtml("");
          setError("Diagram could not be rendered. Check the Mermaid source.");
        }
      }
    }
    if (source.trim()) void render();
    return () => {
      active = false;
    };
  }, [source, id]);
  if (!source.trim()) return null;
  return (
    <figure className="note-diagram">
      {error ? (
        <p role="status" className="type-small">
          {error}
        </p>
      ) : (
        <div
          className="mermaid-output"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )}
    </figure>
  );
}
