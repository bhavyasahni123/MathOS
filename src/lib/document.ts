import type { BlockDocument } from "@/server/validation";
import { walkEditorBlocks } from "./editor-validation";
export function documentReferences(document: BlockDocument) {
  if (document.version === 1)
    return {
      pages: document.blocks.flatMap((b) =>
        b.type === "page-link" ? [b.pageId] : [],
      ),
      assets: document.blocks.flatMap((b) =>
        b.type === "image" ? [b.assetId] : [],
      ),
    };
  const blocks = walkEditorBlocks(document.blocks);
  return {
    pages: blocks.flatMap((b) =>
      b.type === "noteLink" && typeof b.props.pageId === "string"
        ? [b.props.pageId]
        : [],
    ),
    assets: blocks.flatMap((b) =>
      b.type === "asset" && typeof b.props.assetId === "string"
        ? [b.props.assetId]
        : [],
    ),
  };
}
