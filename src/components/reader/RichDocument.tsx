import "server-only";
import { InteractiveCodeBlock } from "./InteractiveCodeBlock";
import { imageLayout } from "@/lib/image-layout";
import { AnimationBlock } from "./AnimationBlock";
/* eslint-disable @next/next/no-img-element -- Session-protected media must bypass the public image optimizer. */
import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import type { BlockDocument } from "@/server/validation";
import type { EditorBlock, Inline } from "@/types/editor";
import { editableDocument } from "@/lib/editor-adapter";
import { safeHref } from "@/lib/editor-validation";
import { ServerMath as MathSource } from "./ServerMath";
import { MermaidSource } from "./MermaidBlock";
import { CodeBlock } from "./ServerCodeBlock";
function inlineContent(items: Inline[]): ReactNode {
  return items.map((item, i) => {
    if (item.type === "inlineMath")
      return <MathSource key={i} source={item.props.source} inline />;
    if (item.type === "link")
      return safeHref(item.href) ? (
        <a key={i} href={item.href} rel="noopener noreferrer">
          {inlineContent(item.content)}
        </a>
      ) : (
        <Fragment key={i}>{inlineContent(item.content)}</Fragment>
      );
    let value: ReactNode = item.text;
    if (item.styles.code) value = <code>{value}</code>;
    if (item.styles.bold) value = <strong>{value}</strong>;
    if (item.styles.italic) value = <em>{value}</em>;
    if (item.styles.underline) value = <u>{value}</u>;
    if (item.styles.strike) value = <s>{value}</s>;
    return <Fragment key={i}>{value}</Fragment>;
  });
}
function Block({ block }: { block: EditorBlock }) {
  const content = Array.isArray(block.content)
    ? inlineContent(block.content)
    : null;
  let body: ReactNode;
  switch (block.type) {
    case "heading": {
      const level = Number(block.props.level ?? 1);
      body =
        level === 1 ? (
          <h2 id={`section-${block.id}`} className="type-subheading">
            {content}
          </h2>
        ) : level === 2 ? (
          <h3 id={`section-${block.id}`} className="type-list-title">
            {content}
          </h3>
        ) : (
          <h4 id={`section-${block.id}`} className="type-list-title">
            {content}
          </h4>
        );
      break;
    }
    case "callout":
      body = (
        <aside className="technical-callout">
          <strong>
            {block.props.kind === "theorem"
              ? "Theorem"
              : block.props.kind === "note"
                ? "Note"
                : "Definition"}
          </strong>
          <div>{content}</div>
        </aside>
      );
      break;
    case "quote":
      body = <blockquote>{content}</blockquote>;
      break;
    case "bulletListItem":
      body = (
        <ul>
          <li>{content}</li>
        </ul>
      );
      break;
    case "numberedListItem":
      body = (
        <ol start={Number(block.props.start ?? 1)}>
          <li>{content}</li>
        </ol>
      );
      break;
    case "codeBlock":
      body = (
        <CodeBlock
          language={String(block.props.language ?? "text")}
          filename={
            typeof block.props.filename === "string"
              ? block.props.filename
              : undefined
          }
          code={
            typeof block.content === "string"
              ? block.content
              : Array.isArray(block.content)
                ? block.content
                    .map((i) => (i.type === "text" ? i.text : ""))
                    .join("")
                : ""
          }
        />
      );
      break;
    case "math":
      body = <MathSource source={String(block.props.source ?? "")} />;
      break;
    case "animation":
      body = (
        <AnimationBlock
          preset={String(block.props.preset)}
          duration={Number(block.props.duration)}
          caption={String(block.props.caption ?? "")}
        />
      );
      break;
    case "interactive":
      body = (
        <InteractiveCodeBlock
          mode={block.props.mode === "orbit3d" ? "orbit3d" : "animation"}
          html={String(block.props.html ?? "")}
          css={String(block.props.css ?? "")}
          javascript={String(block.props.javascript ?? "")}
          height={Number(block.props.height ?? 320)}
          caption={String(block.props.caption ?? "")}
        />
      );
      break;
    case "mermaid":
      body = <MermaidSource source={String(block.props.source ?? "")} />;
      break;
    case "asset":
      body = (
        <figure style={imageLayout(block.props.width, block.props.alignment)}>
          <img
            src={`/api/media/${block.props.assetId}`}
            alt={String(block.props.alt ?? "")}
            loading="lazy"
          />
          {block.props.caption && (
            <figcaption className="type-small">
              {String(block.props.caption)}
            </figcaption>
          )}
        </figure>
      );
      break;
    case "noteLink":
      body = (
        <p>
          <Link href={`/notes/${block.props.pageId}`}>
            {String(block.props.label || "Related note")} ↗
          </Link>
        </p>
      );
      break;
    case "table": {
      const table = block.content;
      body =
        typeof table === "object" && !Array.isArray(table) ? (
          <div className="table-scroll">
            <table>
              <tbody>
                {table.rows.map((row, i) => (
                  <tr key={i}>
                    {row.cells.map((cell, j) =>
                      i < (table.headerRows ?? 0) ? (
                        <th key={j} scope="col">
                          {inlineContent(
                            Array.isArray(cell) ? cell : cell.content,
                          )}
                        </th>
                      ) : (
                        <td key={j}>
                          {inlineContent(
                            Array.isArray(cell) ? cell : cell.content,
                          )}
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null;
      break;
    }
    default:
      body = <p className="type-body">{content || <br />}</p>;
  }
  return (
    <div className="rich-block">
      {body}
      {block.children.length > 0 && (
        <div className="rich-children">
          <Blocks blocks={block.children} />
        </div>
      )}
    </div>
  );
}
function Blocks({ blocks }: { blocks: EditorBlock[] }) {
  const result: ReactNode[] = [];
  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index];
    if (block.type === "bulletListItem" || block.type === "numberedListItem") {
      const items: EditorBlock[] = [block];
      while (blocks[index + 1]?.type === block.type)
        items.push(blocks[++index]);
      const content = items.map((item) => (
        <li key={item.id}>
          {Array.isArray(item.content) && inlineContent(item.content)}
          {item.children.length > 0 && <Blocks blocks={item.children} />}
        </li>
      ));
      result.push(
        block.type === "bulletListItem" ? (
          <ul key={block.id}>{content}</ul>
        ) : (
          <ol key={block.id} start={Number(block.props.start ?? 1)}>
            {content}
          </ol>
        ),
      );
    } else result.push(<Block key={block.id} block={block} />);
  }
  return result;
}
export function RichDocument({ document }: { document: BlockDocument }) {
  return (
    <div className="rich-document">
      <Blocks blocks={editableDocument(document).blocks} />
    </div>
  );
}
