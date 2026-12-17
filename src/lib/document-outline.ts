import type { BlockDocument } from "@/server/validation";
import { editableDocument } from "./editor-adapter";
import { walkEditorBlocks } from "./editor-validation";
export function documentOutline(document: BlockDocument) {
  return walkEditorBlocks(editableDocument(document).blocks)
    .filter((block) => block.type === "heading")
    .map((block) => ({
      id: `section-${block.id}`,
      title: Array.isArray(block.content)
        ? block.content
            .map((item) =>
              item.type === "text"
                ? item.text
                : item.type === "inlineMath"
                  ? item.props.source
                  : item.content.map((part) => part.text).join(""),
            )
            .join("")
        : "",
      level: Number(block.props.level ?? 1),
    }))
    .filter((heading) => heading.title);
}
