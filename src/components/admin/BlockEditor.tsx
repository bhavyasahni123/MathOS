"use client";
/* eslint-disable @next/next/no-img-element -- Images are delivered through the authenticated media endpoint. */
import { useRef, useState } from "react";
import {
  BlockNoteSchema,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
  type BlockNoteEditor,
} from "@blocknote/core";
import {
  createReactBlockSpec,
  createReactInlineContentSpec,
  useCreateBlockNote,
  BlockNoteViewEditor,
} from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/core/fonts/inter.css";
import "@blocknote/mantine/style.css";
import { MathSource, MermaidSource } from "@/components/reader/TechnicalBlocks";
import { CodeBlock } from "@/components/reader/CodeBlock";
import { editableDocument } from "@/lib/editor-adapter";
import { safeHref } from "@/lib/editor-validation";
import type { BlockDocument } from "@/server/validation";
import type { EditorDocument } from "@/types/editor";
import { uploadImage } from "./api";
import { useAdminData } from "./AdminFrame";

const math = createReactBlockSpec(
  { type: "math", propSchema: { source: { default: "" } }, content: "none" },
  {
    render: ({ block, editor }) => (
      <section contentEditable={false} className="cms-source-block">
        <label>
          Display LaTeX
          <textarea
            value={block.props.source}
            onKeyDown={(e) => e.stopPropagation()}
            disabled={!editor.isEditable}
            onChange={(e) =>
              editor.updateBlock(block, { props: { source: e.target.value } })
            }
          />
        </label>
        <MathSource source={block.props.source} />
      </section>
    ),
  },
);
const diagram = createReactBlockSpec(
  { type: "mermaid", propSchema: { source: { default: "" } }, content: "none" },
  {
    render: ({ block, editor }) => (
      <section contentEditable={false} className="cms-source-block">
        <label>
          Mermaid source
          <textarea
            value={block.props.source}
            onKeyDown={(e) => e.stopPropagation()}
            disabled={!editor.isEditable}
            onChange={(e) =>
              editor.updateBlock(block, { props: { source: e.target.value } })
            }
          />
        </label>
        <MermaidSource source={block.props.source} />
      </section>
    ),
  },
);
const asset = createReactBlockSpec(
  {
    type: "asset",
    propSchema: {
      assetId: { default: "" },
      alt: { default: "" },
      caption: { default: "" },
    },
    content: "none",
  },
  {
    render: ({ block, editor }) => (
      <figure contentEditable={false} className="cms-image-block">
        <img src={`/api/media/${block.props.assetId}`} alt={block.props.alt} />
        <label>
          Image description
          <input
            value={block.props.alt}
            maxLength={1000}
            disabled={!editor.isEditable}
            onChange={(e) =>
              editor.updateBlock(block, { props: { alt: e.target.value } })
            }
          />
        </label>
        <label>
          Caption
          <input
            value={block.props.caption}
            maxLength={2000}
            disabled={!editor.isEditable}
            onChange={(e) =>
              editor.updateBlock(block, { props: { caption: e.target.value } })
            }
          />
        </label>
      </figure>
    ),
  },
);
const noteLink = createReactBlockSpec(
  {
    type: "noteLink",
    propSchema: { pageId: { default: "" }, label: { default: "" } },
    content: "none",
  },
  {
    render: ({ block }) => (
      <p contentEditable={false} className="cms-notelink">
        ↗ {block.props.label || "Related note"}{" "}
        <small>Stable internal link</small>
      </p>
    ),
  },
);
const inlineMath = createReactInlineContentSpec(
  {
    type: "inlineMath",
    propSchema: { source: { default: "" } },
    content: "none",
  },
  {
    render: ({ inlineContent, updateInlineContent, editor }) => (
      <span
        contentEditable={false}
        tabIndex={0}
        role="button"
        aria-label="Edit inline equation"
        onKeyDown={(e) => {
          if (e.key === "Enter" && editor.isEditable) {
            const source = window.prompt(
              "Inline LaTeX source",
              inlineContent.props.source,
            );
            if (source !== null)
              updateInlineContent({ type: "inlineMath", props: { source } });
          }
        }}
        onDoubleClick={() => {
          if (!editor.isEditable) return;
          const source = window.prompt(
            "Inline LaTeX source",
            inlineContent.props.source,
          );
          if (source !== null)
            updateInlineContent({ type: "inlineMath", props: { source } });
        }}
      >
        <MathSource inline source={inlineContent.props.source} />
      </span>
    ),
  },
);
const schema = BlockNoteSchema.create({
  blockSpecs: {
    paragraph: defaultBlockSpecs.paragraph,
    heading: defaultBlockSpecs.heading,
    quote: defaultBlockSpecs.quote,
    bulletListItem: defaultBlockSpecs.bulletListItem,
    numberedListItem: defaultBlockSpecs.numberedListItem,
    table: defaultBlockSpecs.table,
    codeBlock: defaultBlockSpecs.codeBlock,
    math: math(),
    mermaid: diagram(),
    asset: asset(),
    noteLink: noteLink(),
  },
  inlineContentSpecs: { ...defaultInlineContentSpecs, inlineMath },
});
type CmsEditor = BlockNoteEditor<
  typeof schema.blockSchema,
  typeof schema.inlineContentSchema,
  typeof schema.styleSchema
>;
type PartialCmsBlock = Parameters<CmsEditor["insertBlocks"]>[0][number];
const languages = [
  "text",
  "python",
  "javascript",
  "typescript",
  "c",
  "cpp",
  "rust",
  "bash",
  "sql",
  "json",
  "css",
  "html",
  "java",
  "go",
];
export default function BlockEditor({
  initial,
  onChange,
  editable = true,
}: {
  initial: BlockDocument;
  onChange: (document: EditorDocument) => void;
  editable?: boolean;
}) {
  const [initialDocument] = useState(() => editableDocument(initial));
  const editor = useCreateBlockNote({
    schema,
    initialContent: initialDocument.blocks.length
      ? (initialDocument.blocks as unknown as PartialCmsBlock[])
      : undefined,
  });
  const { data } = useAdminData();
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [picker, setPicker] = useState(false);
  const [selectedNote, setSelectedNote] = useState("");
  const [selection, setSelection] = useState<{
    code: string;
    language: string;
  } | null>(null);
  function add(block: PartialCmsBlock) {
    const [inserted] = editor.insertBlocks(
      [block],
      editor.getTextCursorPosition().block,
      "after",
    );
    if (inserted.type === "codeBlock" || inserted.type === "paragraph")
      editor.setTextCursorPosition(inserted, "end");
    editor.focus();
  }
  function blockType(
    type:
      "paragraph" | "heading" | "quote" | "bulletListItem" | "numberedListItem",
    level?: number,
  ) {
    if (type === "heading")
      editor.updateBlock(editor.getTextCursorPosition().block, {
        type: "heading",
        props: { level: level ?? 1 },
      });
    else editor.updateBlock(editor.getTextCursorPosition().block, { type });
    editor.focus();
  }
  async function upload(files: FileList | File[]) {
    if (uploading) return;
    setUploading(true);
    setMessage("");
    try {
      for (const file of Array.from(files)) {
        const result = await uploadImage(file, (progress) =>
          setMessage(
            progress < 100 ? `Uploading ${progress}%` : "Processing image…",
          ),
        );
        add({ type: "asset", props: { assetId: result.id, alt: result.alt } });
      }
      setMessage("Image inserted.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }
  return (
    <div
      className="cms-block-editor"
      onPasteCapture={(e) => {
        if (e.clipboardData.files.length) {
          e.preventDefault();
          e.stopPropagation();
          if (editable) void upload(e.clipboardData.files);
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDropCapture={(e) => {
        if (e.dataTransfer.files.length) {
          e.preventDefault();
          e.stopPropagation();
          if (editable) void upload(e.dataTransfer.files);
        }
      }}
    >
      <BlockNoteView
        editor={editor}
        editable={editable}
        theme="dark"
        formattingToolbar={false}
        renderEditor={false}
        onSelectionChange={() => {
          const block = editor.getTextCursorPosition().block;
          setSelection(
            block.type === "codeBlock"
              ? {
                  code: block.content.map((t) => t.text).join(""),
                  language: block.props.language,
                }
              : null,
          );
        }}
        onChange={() => {
          const blocks = JSON.parse(
            JSON.stringify(editor.document, (key, value) =>
              key === "columnWidths" && Array.isArray(value)
                ? value.map((v) => v ?? 120)
                : value,
            ),
          );
          onChange({ version: 2, blocks });
          const block = editor.getTextCursorPosition().block;
          if (block.type === "codeBlock")
            setSelection({
              code: block.content.map((t) => t.text).join(""),
              language: block.props.language,
            });
        }}
      >
        <div
          className="cms-editor-toolbar"
          role="toolbar"
          aria-label="Fixed formatting toolbar"
        >
          <button
            type="button"
            disabled={!editable}
            title="Bold (Ctrl+B)"
            onClick={() => {
              editor.toggleStyles({ bold: true });
              editor.focus();
            }}
          >
            <strong>B</strong>
          </button>
          <button
            type="button"
            disabled={!editable}
            title="Italic (Ctrl+I)"
            onClick={() => {
              editor.toggleStyles({ italic: true });
              editor.focus();
            }}
          >
            <em>I</em>
          </button>
          <button
            type="button"
            disabled={!editable}
            title="Underline (Ctrl+U)"
            onClick={() => {
              editor.toggleStyles({ underline: true });
              editor.focus();
            }}
          >
            <u>U</u>
          </button>
          <select
            aria-label="Block formatting"
            defaultValue="paragraph"
            disabled={!editable}
            onChange={(e) => {
              const type = e.target.value;
              if (type.startsWith("h"))
                blockType("heading", Number(type.slice(1)));
              else
                blockType(
                  type as
                    | "paragraph"
                    | "quote"
                    | "bulletListItem"
                    | "numberedListItem",
                );
            }}
          >
            <option value="paragraph">Paragraph</option>
            <option value="h1">Heading 2</option>
            <option value="h2">Heading 3</option>
            <option value="h3">Heading 4</option>
            <option value="quote">Quote</option>
            <option value="bulletListItem">Bullet list</option>
            <option value="numberedListItem">Numbered list</option>
          </select>
          <button
            type="button"
            disabled={!editable}
            onClick={() => {
              const href = window.prompt(
                "Hyperlink (https://, mailto:, or a local path)",
              );
              if (href && safeHref(href)) {
                editor.createLink(href);
                editor.focus();
              } else if (href)
                setMessage("Use a safe https://, mailto:, or local hyperlink.");
            }}
          >
            Link
          </button>
          <button
            type="button"
            disabled={!editable}
            onClick={() =>
              add({
                type: "table",
                content: {
                  type: "tableContent",
                  rows: [
                    { cells: [["Column 1"], ["Column 2"]] },
                    { cells: [[""], [""]] },
                  ],
                  headerRows: 1,
                },
              })
            }
          >
            Table
          </button>
          <button
            type="button"
            disabled={!editable}
            onClick={() =>
              add({
                type: "codeBlock",
                props: { language: "text" },
                content: "",
              })
            }
          >
            Code
          </button>
          <button
            type="button"
            disabled={!editable}
            onClick={() => add({ type: "math", props: { source: "" } })}
          >
            LaTeX
          </button>
          <button
            type="button"
            disabled={!editable}
            onClick={() => {
              const source = window.prompt("Inline LaTeX source");
              if (source)
                editor.insertInlineContent([
                  { type: "inlineMath", props: { source } },
                ]);
            }}
          >
            Inline math
          </button>
          <button
            type="button"
            disabled={!editable}
            onClick={() =>
              add({
                type: "mermaid",
                props: { source: "flowchart LR\n  A[Start] --> B[Understand]" },
              })
            }
          >
            Diagram
          </button>
          <button
            type="button"
            disabled={!editable || uploading}
            onClick={() => fileInput.current?.click()}
          >
            Image
          </button>
          <button
            type="button"
            disabled={!editable}
            onClick={() => setPicker(!picker)}
          >
            Internal note
          </button>
        </div>
        {selection && (
          <div className="cms-code-tools">
            <label>
              Code language
              <select
                aria-label="Code language"
                value={selection.language}
                onChange={(e) => {
                  const block = editor.getTextCursorPosition().block;
                  if (block.type === "codeBlock") {
                    editor.updateBlock(block, {
                      props: { language: e.target.value },
                    });
                    setSelection({ ...selection, language: e.target.value });
                  }
                }}
              >
                {languages.map((language) => (
                  <option key={language}>{language}</option>
                ))}
              </select>
            </label>
            <details>
              <summary>Highlighted preview</summary>
              <CodeBlock code={selection.code} language={selection.language} />
            </details>
          </div>
        )}
        {picker && (
          <div className="cms-note-picker">
            <label>
              Choose a note
              <select
                value={selectedNote}
                onChange={(e) => setSelectedNote(e.target.value)}
              >
                <option value="">Select page</option>
                {data?.entries.map((entry) => (
                  <option key={entry.pageId} value={entry.pageId}>
                    {entry.title}
                    {entry.published ? "" : " (draft)"}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={!selectedNote}
              onClick={() => {
                const note = data?.entries.find(
                  (e) => e.pageId === selectedNote,
                );
                if (note) {
                  add({
                    type: "noteLink",
                    props: { pageId: note.pageId, label: note.title },
                  });
                  setPicker(false);
                }
              }}
            >
              Insert stable link
            </button>
          </div>
        )}
        <input
          ref={fileInput}
          type="file"
          className="sr-only"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            if (e.target.files) void upload(e.target.files);
            e.target.value = "";
          }}
        />
        {message && (
          <p role="status" className="cms-notice">
            {message}
          </p>
        )}
        <BlockNoteViewEditor />
      </BlockNoteView>
      <p className="cms-muted type-small">
        Type / for blocks. Drag the block handle to reorder. Ctrl+B / Ctrl+I /
        Ctrl+U format text. Code is never executed.
      </p>
    </div>
  );
}
