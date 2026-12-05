import { NextResponse } from "next/server";
import { extractTokenFromRequest, hapusSesiServer } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = extractTokenFromRequest(req, body);
    await hapusSesiServer(token);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error logout";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
