export type Inline =
  | { type: "text"; text: string; styles: Record<string, boolean | string> }
  | {
      type: "link";
      href: string;
      content: {
        type: "text";
        text: string;
        styles: Record<string, boolean | string>;
      }[];
    }
  | { type: "inlineMath"; props: { source: string } };
export interface EditorBlock {
  id: string;
  type:
    | "paragraph"
    | "heading"
    | "quote"
    | "bulletListItem"
    | "numberedListItem"
    | "table"
    | "codeBlock"
    | "math"
    | "mermaid"
    | "animation"
    | "interactive"
    | "callout"
    | "asset"
    | "noteLink";
  props: Record<string, string | number | boolean>;
  content?:
    | string
    | Inline[]
    | {
        type: "tableContent";
        columnWidths?: (number | undefined)[];
        headerRows?: number;
        headerCols?: number;
        rows: {
          cells: (
            | Inline[]
            | {
                type: "tableCell";
                props: Record<string, string | number | boolean>;
                content: Inline[];
              }
          )[];
        }[];
      };
  children: EditorBlock[];
}
export interface EditorDocument {
  version: 2;
  blocks: EditorBlock[];
}
