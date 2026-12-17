"use client";
/* eslint-disable @next/next/no-img-element -- Images are delivered through the authenticated media endpoint. */
import { useRef, useState } from "react";
import { InteractiveCodeBlock } from "@/components/reader/InteractiveCodeBlock";
import { interactiveExample } from "@/lib/interactive-document";
import { imageLayout } from "@/lib/image-layout";
import { AnimationBlock } from "@/components/reader/AnimationBlock";
import {
  BlockNoteSchema,
  createBlockSpec,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
  type BlockNoteEditor,
  type BlockImplementation,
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
const animation = createReactBlockSpec(
  {
    type: "animation",
    propSchema: {
      preset: { default: "orbit", values: ["orbit", "wave"] as const },
      duration: { default: 4 },
      caption: { default: "" },
    },
    content: "none",
  },
  {
    render: ({ block, editor }) => (
      <section contentEditable={false} className="cms-source-block">
        <label>
          Animation
          <select
            value={block.props.preset}
            disabled={!editor.isEditable}
            onChange={(e) =>
              editor.updateBlock(block, {
                props: { preset: e.target.value as "orbit" | "wave" },
              })
            }
          >
            <option value="orbit">Circular motion</option>
            <option value="wave">Wave motion</option>
          </select>
        </label>
        <label>
          Cycle duration (seconds)
          <input
            type="number"
            min={1}
            max={20}
            value={block.props.duration}
            disabled={!editor.isEditable}
            onChange={(e) => {
              const duration = Number(e.target.value);
              if (Number.isFinite(duration) && duration >= 1 && duration <= 20)
                editor.updateBlock(block, { props: { duration } });
            }}
          />
        </label>
        <label>
          Caption
          <input
            maxLength={2000}
            value={block.props.caption}
            disabled={!editor.isEditable}
            onChange={(e) =>
              editor.updateBlock(block, { props: { caption: e.target.value } })
            }
          />
        </label>
        <AnimationBlock {...block.props} />
      </section>
    ),
  },
);
const callout = createReactBlockSpec(
  {
    type: "callout",
    propSchema: {
      kind: {
        default: "definition",
        values: ["definition", "theorem", "note"] as const,
      },
    },
    content: "inline",
  },
  {
    render: ({ block, editor, contentRef }) => (
      <aside className="technical-callout">
        <select
          contentEditable={false}
          aria-label="Callout type"
          value={block.props.kind}
          disabled={!editor.isEditable}
          onChange={(event) =>
            editor.updateBlock(block, {
              props: {
                kind: event.target.value as "definition" | "theorem" | "note",
              },
            })
          }
        >
          <option value="definition">Definition</option>
          <option value="theorem">Theorem</option>
          <option value="note">Note</option>
        </select>
        <div ref={contentRef} />
      </aside>
    ),
  },
);
const interactive = createReactBlockSpec(
  {
    type: "interactive",
    propSchema: {
      mode: { default: "animation", values: ["animation", "orbit3d"] as const },
      html: { default: "" },
      css: { default: "" },
      javascript: { default: "" },
      height: { default: 320 },
      caption: { default: "" },
    },
    content: "none",
  },
  {
    render: ({ block, editor }) => (
      <section
        contentEditable={false}
        className="cms-source-block"
        onKeyDown={(event) => event.stopPropagation()}
      >
        <div
          className="visualization-mode"
          role="group"
          aria-label="Visualization mode"
        >
          {(["animation", "orbit3d"] as const).map((mode) => (
            <button
              type="button"
              key={mode}
              aria-pressed={block.props.mode === mode}
              disabled={!editor.isEditable}
              onClick={() => editor.updateBlock(block, { props: { mode } })}
            >
              {mode === "animation"
                ? "Animation (Replay)"
                : "3D Object (Orbit)"}
            </button>
          ))}
        </div>
        <p className="cms-muted">
          Self-contained HTML, CSS, and JavaScript. External libraries and
          network requests are blocked. Run restarts the preview with your
          latest edits.
        </p>
        {(["html", "css", "javascript"] as const).map((language) => (
          <label key={language}>
            {language === "javascript" ? "JavaScript" : language.toUpperCase()}
            <textarea
              spellCheck={false}
              maxLength={50000}
              value={block.props[language]}
              disabled={!editor.isEditable}
              onChange={(event) =>
                editor.updateBlock(block, {
                  props: { [language]: event.target.value },
                })
              }
            />
          </label>
        ))}
        <label>
          Preview height: {block.props.height}px
          <input
            type="range"
            min={160}
            max={800}
            step={20}
            value={block.props.height}
            disabled={!editor.isEditable}
            onChange={(event) =>
              editor.updateBlock(block, {
                props: { height: Number(event.target.value) },
              })
            }
          />
        </label>
        <label>
          Caption
          <input
            maxLength={2000}
            value={block.props.caption}
            disabled={!editor.isEditable}
            onChange={(event) =>
              editor.updateBlock(block, {
                props: { caption: event.target.value },
              })
            }
          />
        </label>
        <InteractiveCodeBlock key={block.props.mode} {...block.props} />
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
      width: { default: 100 },
      alignment: {
        default: "center",
        values: ["left", "center", "right"] as const,
      },
    },
    content: "none",
  },
  {
    render: ({ block, editor }) => (
      <figure contentEditable={false} className="cms-image-block">
        <img
          src={`/api/media/${block.props.assetId}`}
          alt={block.props.alt}
          style={{
            ...imageLayout(block.props.width, block.props.alignment),
            display: "block",
          }}
        />
        <div
          className="cms-image-layout"
          onKeyDown={(event) => event.stopPropagation()}
        >
          <label>
            Image width: {block.props.width}%
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={block.props.width}
              disabled={!editor.isEditable}
              onChange={(event) =>
                editor.updateBlock(block, {
                  props: { width: Number(event.target.value) },
                })
              }
            />
          </label>
          <label>
            Alignment
            <select
              value={block.props.alignment}
              disabled={!editor.isEditable}
              onChange={(event) =>
                editor.updateBlock(block, {
                  props: {
                    alignment: event.target.value as
                      "left" | "center" | "right",
                  },
                })
              }
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </label>
        </div>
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
    codeBlock: createBlockSpec<
      "codeBlock",
      { language: { default: string }; filename: { default: string } },
      "plain"
    >(
      {
        ...defaultBlockSpecs.codeBlock.config,
        propSchema: {
          ...defaultBlockSpecs.codeBlock.config.propSchema,
          filename: { default: "" },
        },
      },
      // BlockNote's editor type is invariant in its schema. The stock code
      // renderer still handles language/plain content; filename is passive metadata.
      defaultBlockSpecs.codeBlock
        .implementation as unknown as BlockImplementation<
        "codeBlock",
        { language: { default: string }; filename: { default: string } },
        "plain"
      >,
      defaultBlockSpecs.codeBlock.extensions,
    )(),
    math: math(),
    mermaid: diagram(),
    animation: animation(),
    interactive: interactive(),
    callout: callout(),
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
    filename: string;
    id: string;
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
                  filename: block.props.filename,
                  id: block.id,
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
              filename: block.props.filename,
              id: block.id,
            });
        }}
      >
        <details className="cms-writing-help">
          <summary>Writing tools and examples</summary>
          <dl>
            <dt>LaTeX</dt>
            <dd>
              Use LaTeX for display equations or Inline math within a sentence.
              Example: <code>{"E = mc^2"}</code>.
            </dd>
            <dt>Flowcharts</dt>
            <dd>
              Choose Flowchart / diagram, then edit its Mermaid source. Example:{" "}
              <code>
                {"flowchart LR\n  A[Input] --> B[Process] --> C[Output]"}
              </code>
              . Sequence diagrams are supported too.
            </dd>
            <dt>Tables</dt>
            <dd>
              Choose Table to insert an editable table. Use its row and column
              controls to expand it.
            </dd>
            <dt>Animations</dt>
            <dd>
              Choose Visualization and select Animation (Replay) or 3D Object
              (Orbit). Edit self-contained HTML, CSS, and JavaScript, then
              Replay or Reset. Animation starts once when visible; reduced
              motion disables automatic playback. External libraries, GIF and
              video uploads are not supported.
            </dd>
            <dt>Pictures &amp; code</dt>
            <dd>
              Upload picture accepts PNG, JPEG, and WebP up to 3 MiB. Use Code
              block, then select its language for highlighting. Uploaded images
              have width and alignment controls that are saved with the
              document.
            </dd>
          </dl>
        </details>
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
            Code block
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
            Flowchart / diagram
          </button>

          <button
            type="button"
            disabled={!editable}
            onClick={() =>
              add({
                type: "interactive",
                props: { ...interactiveExample, height: 320, caption: "" },
              })
            }
          >
            Visualization
          </button>
          <button
            type="button"
            disabled={!editable}
            onClick={() =>
              add({
                type: "callout",
                props: { kind: "definition" },
                content: "",
              })
            }
          >
            Callout
          </button>
          <button
            type="button"
            disabled={!editable || uploading}
            onClick={() => fileInput.current?.click()}
          >
            Upload picture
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
            <label>
              File path (optional)
              <input
                aria-label="Code file path"
                maxLength={200}
                placeholder="kernel/sched.c"
                key={selection.id}
                value={selection.filename}
                onChange={(event) => {
                  const block = editor.getTextCursorPosition().block;
                  if (block.type === "codeBlock") {
                    editor.updateBlock(block, {
                      props: { filename: event.target.value },
                    });
                    setSelection({
                      ...selection,
                      filename: event.target.value,
                    });
                  }
                }}
              />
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
