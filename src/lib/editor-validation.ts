import { z } from "zod";
import type { EditorBlock } from "@/types/editor";
export function safeHref(href: string) {
  return (
    /^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(href) &&
    !/[\u0000-\u0020\\]/.test(href)
  );
}
const styles = z
  .object({
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
    underline: z.boolean().optional(),
    strike: z.boolean().optional(),
    code: z.boolean().optional(),
    textColor: z.string().max(40).optional(),
    backgroundColor: z.string().max(40).optional(),
  })
  .strict();
const text = z
  .object({ type: z.literal("text"), text: z.string().max(50000), styles })
  .strict();
const inline = z
  .array(
    z.union([
      text,
      z
        .object({
          type: z.literal("link"),
          href: z.string().max(2000).refine(safeHref, "Unsafe hyperlink"),
          content: z.array(text).max(1000),
        })
        .strict(),
      z
        .object({
          type: z.literal("inlineMath"),
          props: z.object({ source: z.string().max(5000) }).strict(),
        })
        .strict(),
    ]),
  )
  .max(2000);
const props = z
  .object({
    textAlignment: z.enum(["left", "center", "right", "justify"]).optional(),
    textColor: z.string().max(40).optional(),
    backgroundColor: z.string().max(40).optional(),
    level: z.number().int().min(1).max(6).optional(),
    start: z.number().int().min(1).optional(),
    isToggleable: z.boolean().optional(),
    language: z.string().max(40).optional(),
    source: z.string().max(50000).optional(),
    mode: z.enum(["animation", "orbit3d"]).optional(),
    kind: z.enum(["definition", "theorem", "note"]).optional(),
    filename: z.string().max(200).optional(),
    html: z.string().max(50000).optional(),
    css: z.string().max(50000).optional(),
    javascript: z.string().max(50000).optional(),
    height: z.number().int().min(160).max(800).optional(),
    width: z.number().min(20).max(100).optional(),
    alignment: z.enum(["left", "center", "right"]).optional(),
    preset: z.enum(["orbit", "wave"]).optional(),
    duration: z.number().min(1).max(20).optional(),
    assetId: z.union([z.uuid(), z.literal("")]).optional(),
    alt: z.string().max(1000).optional(),
    caption: z.string().max(2000).optional(),
    pageId: z.union([z.uuid(), z.literal("")]).optional(),
    label: z.string().max(300).optional(),
  })
  .strict();
const cell = z
  .object({
    type: z.literal("tableCell"),
    props: z
      .object({
        colspan: z.number().int().min(1).max(20).optional(),
        rowspan: z.number().int().min(1).max(200).optional(),
        backgroundColor: z.string().max(40).optional(),
        textColor: z.string().max(40).optional(),
        textAlignment: z
          .enum(["left", "center", "right", "justify"])
          .optional(),
      })
      .strict(),
    content: inline,
  })
  .strict();
const table = z
  .object({
    type: z.literal("tableContent"),
    columnWidths: z
      .array(z.number().positive().max(4000).optional())
      .max(20)
      .optional(),
    headerRows: z.number().int().min(0).max(1).optional(),
    headerCols: z.number().int().min(0).max(1).optional(),
    rows: z
      .array(
        z
          .object({
            cells: z
              .array(z.union([inline, cell]))
              .min(1)
              .max(20),
          })
          .strict(),
      )
      .max(200),
  })
  .strict();
const block: z.ZodType<EditorBlock> = z.lazy(() =>
  z
    .object({
      id: z.uuid(),
      type: z.enum([
        "paragraph",
        "heading",
        "quote",
        "bulletListItem",
        "numberedListItem",
        "table",
        "codeBlock",
        "math",
        "mermaid",
        "animation",
        "interactive",
        "callout",
        "asset",
        "noteLink",
      ]),
      props,
      content: z.union([inline, table, z.string().max(50000)]).optional(),
      children: z.array(block).max(500),
    })
    .strict()
    .superRefine((value, ctx) => {
      if (value.type === "interactive" && value.props.mode === undefined)
        value.props.mode = "animation";
      if (
        value.type === "table" &&
        (!value.content || Array.isArray(value.content))
      )
        ctx.addIssue({ code: "custom", message: "Table content required" });
      if (
        !["table", "codeBlock"].includes(value.type) &&
        value.content &&
        !Array.isArray(value.content)
      )
        ctx.addIssue({ code: "custom", message: "Inline content required" });
      if (
        value.type === "animation" &&
        (!value.props.preset || value.props.duration === undefined)
      )
        ctx.addIssue({
          code: "custom",
          message: "Animation preset and duration required",
        });
      if (
        value.type === "interactive" &&
        ((["html", "css", "javascript"] as const).some(
          (key) => typeof value.props[key] !== "string",
        ) ||
          value.props.height === undefined)
      )
        ctx.addIssue({
          code: "custom",
          message: "Interactive source and height required",
        });
      if (value.type === "asset" && !value.props.assetId)
        ctx.addIssue({ code: "custom", message: "Choose an uploaded asset" });
      if (value.type === "noteLink" && !value.props.pageId)
        ctx.addIssue({ code: "custom", message: "Choose an internal page" });
    }),
);
export const editorDocumentSchema = z
  .object({ version: z.literal(2), blocks: z.array(block).max(500) })
  .strict()
  .superRefine((document, ctx) => {
    const ids = new Set<string>();
    let count = 0;
    function walk(blocks: EditorBlock[], depth: number) {
      for (const block of blocks) {
        count++;
        if (ids.has(block.id) || depth > 8 || count > 1000) {
          ctx.addIssue({
            code: "custom",
            message: "Duplicate block IDs or document complexity exceeded",
          });
          return;
        }
        ids.add(block.id);
        walk(block.children, depth + 1);
      }
    }
    walk(document.blocks, 0);
  })
  .refine(
    (doc) => new TextEncoder().encode(JSON.stringify(doc)).length <= 500000,
    "Document is too large",
  );
export function walkEditorBlocks(blocks: EditorBlock[]): EditorBlock[] {
  return blocks.flatMap((b) => [b, ...walkEditorBlocks(b.children)]);
}
