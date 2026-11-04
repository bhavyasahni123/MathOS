import { z } from "zod";
import { editorDocumentSchema } from "@/lib/editor-validation";
export const uuid = z.uuid();
const text = z.string().max(20000);
const blockBase = { id: uuid };
const legacyDocumentSchema = z
  .object({
    version: z.literal(1),
    blocks: z
      .array(
        z.discriminatedUnion("type", [
          z
            .object({ ...blockBase, type: z.literal("paragraph"), text })
            .strict(),
          z
            .object({
              ...blockBase,
              type: z.literal("heading"),
              level: z.union([z.literal(2), z.literal(3), z.literal(4)]),
              text,
            })
            .strict(),
          z
            .object({
              ...blockBase,
              type: z.literal("code"),
              language: z.enum([
                "text",
                "python",
                "javascript",
                "typescript",
                "c",
                "cpp",
                "rust",
                "bash",
                "sql",
              ]),
              code: text,
            })
            .strict(),
          z
            .object({
              ...blockBase,
              type: z.literal("equation"),
              latex: z.string().max(5000),
            })
            .strict(),
          z
            .object({ ...blockBase, type: z.literal("diagram"), source: text })
            .strict(),
          z
            .object({
              ...blockBase,
              type: z.literal("image"),
              assetId: uuid,
              alt: z.string().min(1).max(1000),
              caption: z.string().max(2000).optional(),
            })
            .strict(),
          z
            .object({
              ...blockBase,
              type: z.literal("page-link"),
              pageId: uuid,
              label: z.string().min(1).max(300),
            })
            .strict(),
          z
            .object({
              ...blockBase,
              type: z.literal("list"),
              ordered: z.boolean(),
              items: z.array(z.string().max(2000)).max(200),
            })
            .strict(),
          z
            .object({
              ...blockBase,
              type: z.literal("table"),
              headings: z.array(z.string().max(500)).min(1).max(20),
              rows: z.array(z.array(z.string().max(2000)).max(20)).max(200),
            })
            .strict()
            .refine(
              (v) => v.rows.every((row) => row.length === v.headings.length),
              "Table rows must match headings",
            ),
        ]),
      )
      .max(500),
  })
  .strict()
  .refine(
    (v) => new Set(v.blocks.map((b) => b.id)).size === v.blocks.length,
    "Block IDs must be unique",
  )
  .refine(
    (v) => new TextEncoder().encode(JSON.stringify(v)).length <= 500000,
    "Document is too large",
  );
export const documentSchema = z.union([
  legacyDocumentSchema,
  editorDocumentSchema,
]);
export type BlockDocument = z.infer<typeof documentSchema>;
export const kindSchema = z.enum(["subject", "chapter", "page"]);
export type EntityKind = z.infer<typeof kindSchema>;
const title = z.string().trim().min(1).max(200);
const description = z.string().max(2000);
const slug = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
export const createSchema = z
  .object({
    kind: kindSchema,
    parentId: uuid.optional(),
    title,
    slug,
    description: description.default(""),
    position: z.number().int().min(0).max(1000000).default(0),
  })
  .strict()
  .refine(
    (v) => (v.kind === "subject" ? !v.parentId : !!v.parentId),
    "Only subjects have no parent",
  );
export const renameSchema = z
  .object({
    title: title.optional(),
    slug: slug.optional(),
    description: description.optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, "No changes supplied");
export const reorderSchema = z
  .object({
    kind: kindSchema,
    parentId: uuid.optional(),
    ids: z.array(uuid).min(1).max(1000),
  })
  .strict()
  .refine((v) => new Set(v.ids).size === v.ids.length, "Duplicate IDs");
export const draftSchema = z
  .object({
    title,
    description: description.default(""),
    document: documentSchema,
    expectedVersion: z.number().int().min(1),
  })
  .strict();
export const publishSchema = z
  .object({ expectedVersion: z.number().int().min(1) })
  .strict();
export const pathSchema = z
  .string()
  .max(512)
  .regex(/^\/library(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){1,4}$/);
export const redirectSchema = z
  .object({ fromPath: pathSchema, toPath: pathSchema })
  .strict()
  .refine((v) => v.fromPath !== v.toPath, "Redirect cannot point to itself");
