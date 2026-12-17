import type { BlockDocument } from "@/server/validation";
import type { EditorDocument, EditorBlock, Inline } from "@/types/editor";
const text = (value: string): Inline[] => [
  { type: "text", text: value, styles: {} },
];
export function editableDocument(document: BlockDocument): EditorDocument {
  if (document.version === 2) {
    function normalize(block: EditorBlock): EditorBlock {
      return {
        ...block,
        props:
          block.type === "interactive"
            ? { mode: "animation", ...block.props }
            : block.props,
        children: block.children.map(normalize),
      };
    }
    return { ...document, blocks: document.blocks.map(normalize) };
  }
  const usedIds = new Set(document.blocks.map((b) => b.id));
  function childId(id: string, index: number) {
    if (index === 0) return id;
    let tail = parseInt(id.slice(-12), 16) + index;
    let candidate: string;
    do {
      candidate = `${id.slice(0, -12)}${(tail++).toString(16).slice(-12).padStart(12, "0")}`;
    } while (usedIds.has(candidate));
    usedIds.add(candidate);
    return candidate;
  }
  return {
    version: 2,
    blocks: document.blocks.flatMap((b): EditorBlock | EditorBlock[] => {
      const base = { id: b.id, children: [] };
      switch (b.type) {
        case "paragraph":
          return {
            ...base,
            type: "paragraph",
            props: {},
            content: text(b.text),
          };
        case "heading":
          return {
            ...base,
            type: "heading",
            props: { level: Math.min(3, b.level - 1) },
            content: text(b.text),
          };
        case "code":
          return {
            ...base,
            type: "codeBlock",
            props: { language: b.language },
            content: b.code,
          };
        case "equation":
          return { ...base, type: "math", props: { source: b.latex } };
        case "diagram":
          return { ...base, type: "mermaid", props: { source: b.source } };
        case "image":
          return {
            ...base,
            type: "asset",
            props: { assetId: b.assetId, alt: b.alt, caption: b.caption ?? "" },
          };
        case "page-link":
          return {
            ...base,
            type: "noteLink",
            props: { pageId: b.pageId, label: b.label },
          };
        case "list":
          return b.items.map((item, index) => ({
            ...base,
            id: childId(b.id, index),
            type: b.ordered ? "numberedListItem" : "bulletListItem",
            props: {},
            content: text(item),
          }));
        case "table":
          return {
            ...base,
            type: "table",
            props: {},
            content: {
              type: "tableContent",
              headerRows: 1,
              rows: [b.headings, ...b.rows].map((row) => ({
                cells: row.map(text),
              })),
            },
          };
      }
    }),
  };
}
