import { NextRequest, NextResponse } from "next/server";

type Context = { params: Promise<{ path: string[] }> };
async function proxy(request: NextRequest, context: Context) {
  const base = process.env.COMMERCE_API_URL?.replace(/\/$/, "");
  if (!base) return NextResponse.json({ error: "Store API is not configured." }, { status: 503 });
  const { path } = await context.params;
  const target = new URL(`/v1/${path.map(encodeURIComponent).join("/")}`, base);
  target.search = request.nextUrl.search;
  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer();
  try {
    const upstream = await fetch(target, { method: request.method, headers, body, cache: "no-store" });
    const responseHeaders = new Headers({ "content-type": upstream.headers.get("content-type") || "application/json", "cache-control": "no-store" });
    const setCookie = upstream.headers.get("set-cookie");
    if (setCookie) responseHeaders.set("set-cookie", setCookie);
    return new NextResponse(await upstream.arrayBuffer(), { status: upstream.status, headers: responseHeaders });
  } catch {
    return NextResponse.json({ error: "Store service is temporarily unavailable." }, { status: 502 });
  }
}
export const GET = proxy;
export const POST = proxy;
