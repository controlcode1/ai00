import { NextRequest, NextResponse } from "next/server";
import { getAllConversations, searchConversations, getStats } from "@/lib/db/sqlite";

/** GET /api/conversations — list all or search */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q");
    const statsOnly = searchParams.get("stats") === "1";

    if (statsOnly) {
      const stats = getStats();
      return NextResponse.json({ success: true, stats });
    }

    const conversations = q ? searchConversations(q) : getAllConversations(50);
    return NextResponse.json({ success: true, conversations });
  } catch (err) {
    console.error("[/api/conversations GET]", err);
    return NextResponse.json({ success: false, error: "Failed to load conversations" }, { status: 500 });
  }
}
