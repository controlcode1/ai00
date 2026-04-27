import { NextRequest, NextResponse } from "next/server";
import { getConversationById, deleteConversation } from "@/lib/db/sqlite";

/** GET /api/conversations/[id] */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const conversation = getConversationById(id);
    if (!conversation) {
      return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, conversation });
  } catch (err) {
    console.error("[/api/conversations/[id] GET]", err);
    return NextResponse.json({ success: false, error: "Failed to load" }, { status: 500 });
  }
}

/** DELETE /api/conversations/[id] */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const deleted = deleteConversation(id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[/api/conversations/[id] DELETE]", err);
    return NextResponse.json({ success: false, error: "Failed to delete" }, { status: 500 });
  }
}
