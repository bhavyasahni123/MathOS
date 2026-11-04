import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { mediaDelivery } from "@/server/media";
import { privateHeaders, requireAdmin, withErrors } from "@/server/http";
import { CmsError, invariant } from "@/server/errors";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = withErrors(async (request) => {
  let admin = false;
  try {
    await requireAdmin(request);
    admin = true;
  } catch (error) {
    if (!(error instanceof CmsError && error.status === 401)) throw error;
  }
  const url = await mediaDelivery(
    getDb(),
    request.nextUrl.pathname.split("/").at(-1)!,
    admin,
  );
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  invariant(
    response.ok &&
      /^image\/(png|jpeg|webp)/.test(
        response.headers.get("content-type") ?? "",
      ),
    502,
    "Image delivery failed.",
  );
  return new NextResponse(response.body, {
    headers: {
      ...privateHeaders,
      "Content-Type": response.headers.get("content-type")!,
      "Content-Disposition": "inline",
    },
  });
});
