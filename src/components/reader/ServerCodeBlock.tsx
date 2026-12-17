import "server-only";
import hljs from "highlight.js/lib/common";
import { CopyCodeButton } from "./CopyCodeButton";
export function CodeBlock({
  code,
  language = "python",
  filename,
}: {
  code: string;
  language?: string;
  filename?: string;
}) {
  const html = hljs.highlight(code, {
    language: hljs.getLanguage(language) ? language : "plaintext",
    ignoreIllegals: true,
  }).value;
  return (
    <figure className="code-block">
      <div className="code-header type-label">
        <span>{filename || language.toUpperCase()}</span>
        <CopyCodeButton code={code} />
      </div>
      <pre className="type-code">
        <code>
          <span dangerouslySetInnerHTML={{ __html: html }} />
        </code>
      </pre>
    </figure>
  );
}
