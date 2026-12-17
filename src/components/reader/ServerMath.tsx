import "server-only";
import katex from "katex";
import { CopyCodeButton } from "./CopyCodeButton";
export function ServerMath({
  source,
  inline = false,
}: {
  source: string;
  inline?: boolean;
}) {
  const html = katex.renderToString(source, {
    displayMode: !inline,
    throwOnError: false,
    trust: false,
    strict: "warn",
    maxExpand: 1000,
    maxSize: 20,
  });
  return inline ? (
    <span
      className="inline-math"
      aria-label={source}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  ) : (
    <div className="math-block">
      <CopyCodeButton code={source} label="Copy LaTeX" />
      <div
        className="equation"
        aria-label={source}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
