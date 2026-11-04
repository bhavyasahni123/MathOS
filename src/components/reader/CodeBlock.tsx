"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import hljs from "highlight.js/lib/common";
export function CodeBlock({
  code,
  language = "python",
}: {
  code: string;
  language?: string;
}) {
  const [state, setState] = useState("Copy");
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setState("Copied");
    } catch {
      setState("Copy unavailable");
    }
  }
  return (
    <figure className="code-block">
      <div className="code-header type-label">
        <span>{language.toUpperCase()}</span>
        <button onClick={copy} aria-label="Copy code">
          {state === "Copied" ? <Check size={14} /> : <Copy size={14} />}{" "}
          <span aria-live="polite">{state}</span>
        </button>
      </div>
      <pre className="type-code">
        <code>
          <span
            dangerouslySetInnerHTML={{
              __html: hljs.getLanguage(language)
                ? hljs.highlight(code, { language, ignoreIllegals: true }).value
                : hljs.highlight(code, { language: "plaintext" }).value,
            }}
          />
        </code>
      </pre>
    </figure>
  );
}
