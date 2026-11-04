import { createMediaStore, MAX_UPLOAD_BYTES } from "@/server/media";
import { getDb } from "@/server/db";
import { json, requireAdmin, withErrors } from "@/server/http";
import { invariant } from "@/server/errors";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const GET = withErrors(async (request) =>
  json(await createMediaStore(getDb(), await requireAdmin(request)).list()),
);
export const POST = withErrors(async (request) => {
  const principal = await requireAdmin(request, true);
  invariant(request.body, 400, "Image file required.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_UPLOAD_BYTES + 65536) {
        await reader.cancel();
        invariant(false, 413, "Image must be at most 3 MiB.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const form = await new Response(Buffer.concat(chunks), {
    headers: { "Content-Type": request.headers.get("content-type")! },
  }).formData();
  const file = form.get("file");
  invariant(file instanceof File, 400, "A local image file is required.");
  return json(
    await createMediaStore(getDb(), principal).upload(
      Buffer.from(await file.arrayBuffer()),
      file.type,
      file.name,
    ),
    201,
  );
});
