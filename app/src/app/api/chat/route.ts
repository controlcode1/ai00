import { NextRequest, NextResponse } from "next/server";
import { generateWithGemini } from "@/lib/ai/providers/gemini";
import { detectTask, loadKnowledge, MASTER_PROMPT } from "@/lib/ai/rag";
import { saveConversation } from "@/lib/db/sqlite";
import { randomUUID } from "crypto";

// ── Normalize any AI JSON output into our standard schema ──────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeOutput(raw: any, task: string, fallbackText: string) {
  if (!raw) {
    return {
      title: `${task.charAt(0).toUpperCase() + task.slice(1)} Content`,
      task,
      content: { mainContent: fallbackText },
      metadata: {},
    };
  }

  // The content object — could be nested under "content" or at root level
  const c = raw?.content ?? raw;

  // ── Extract main content ───────────────────────────────────────────────
  // Build a combined mainContent string from all relevant fields
  const parts: string[] = [];

  const addPart = (label: string, val: unknown) => {
    if (!val) return;
    if (typeof val === "string" && val.trim()) parts.push(`### ${label}\n${val.trim()}`);
    else if (typeof val === "object") parts.push(`### ${label}\n${JSON.stringify(val, null, 2)}`);
  };

  // If mainContent already exists and is a string, use it directly
  if (typeof c.mainContent === "string" && c.mainContent.trim()) {
    parts.push(c.mainContent.trim());
  } else {
    // Build from individual keys
    addPart("Script", c.script);
    addPart("Voiceover", c.voiceoverScript ?? c.voiceover_script);
    addPart("Caption", c.caption);
    addPart("Scene Breakdown", c.sceneBreakdown ?? c.scene_breakdown);
    addPart("Body", c.body);
    addPart("Strategy", c.strategy);
    addPart("Plan", c.plan);
    addPart("Content", c.text ?? c.content_text);
  }

  // Extra info to append at end
  const extra: string[] = [];
  if (c.trendingAudioSuggestion ?? c.trending_audio_suggestion) {
    extra.push(`🎵 **Trending Audio:** ${c.trendingAudioSuggestion ?? c.trending_audio_suggestion}`);
  }
  if (c.estimatedDuration ?? c.estimated_duration) {
    extra.push(`⏱ **Duration:** ${c.estimatedDuration ?? c.estimated_duration}`);
  }
  if (extra.length) parts.push(extra.join("\n"));

  const mainContent = parts.length ? parts.join("\n\n") : fallbackText;

  // ── Extract other fields ───────────────────────────────────────────────
  const hook =
    typeof c.hook === "string" ? c.hook :
    typeof c.headline === "string" ? c.headline :
    typeof c.opening === "string" ? c.opening :
    typeof c.intro === "string" ? c.intro :
    undefined;

  const cta =
    typeof c.cta === "string" ? c.cta :
    typeof c.callToAction === "string" ? c.callToAction :
    typeof c.call_to_action === "string" ? c.call_to_action :
    undefined;

  const notes =
    typeof c.notes === "string" ? c.notes :
    typeof c.tips === "string" ? c.tips :
    typeof c.advice === "string" ? c.advice :
    undefined;

  const visualDescription =
    typeof c.visualDescription === "string" ? c.visualDescription :
    typeof c.visual === "string" ? c.visual :
    typeof c.visuals === "string" ? c.visuals :
    typeof c.scene === "string" ? c.scene :
    undefined;

  const rawHashtags =
    Array.isArray(c.hashtags) ? c.hashtags :
    Array.isArray(raw.hashtags) ? raw.hashtags :
    [];
  const hashtags = rawHashtags
    .filter((h: unknown) => typeof h === "string")
    .map((h: string) => h.startsWith("#") ? h : `#${h}`);

  // ── Metadata ───────────────────────────────────────────────────────────
  const m = raw?.metadata ?? {};
  const metadata = {
    targetAudience: typeof m.targetAudience === "string" ? m.targetAudience :
      typeof m.audience === "string" ? m.audience : undefined,
    bestPostingTime: typeof m.bestPostingTime === "string" ? m.bestPostingTime :
      typeof m.postingTime === "string" ? m.postingTime : undefined,
    estimatedReach: typeof m.estimatedReach === "string" ? m.estimatedReach :
      typeof m.reach === "string" ? m.reach : undefined,
    platform: typeof m.platform === "string" ? m.platform : undefined,
  };

  return {
    title: typeof raw.title === "string" ? raw.title :
      `${task.charAt(0).toUpperCase() + task.slice(1)} Content`,
    task,
    content: { hook, mainContent, cta, hashtags, notes, visualDescription },
    metadata,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { message } = body;

    if (!message || typeof message !== "string" || message.trim() === "") {
      return NextResponse.json(
        { error: "message is required" },
        { status: 400 }
      );
    }

    // 1. Detect intent
    const task = detectTask(message);

    // 2. Load RAG knowledge
    const knowledge = loadKnowledge(task);

    // 3. Build the full prompt
    const knowledgeSection = knowledge
      ? `\n\n---\n## Relevant Expert Knowledge:\n${knowledge}\n---\n`
      : "";

    const prompt = `${MASTER_PROMPT}${knowledgeSection}

## User Request:
${message}

## Output Instructions:
Respond with a JSON object in this exact structure (no markdown, pure JSON):
{
  "title": "Short descriptive title of what you created",
  "task": "${task}",
  "content": {
    "hook": "The opening hook (for reels) or headline (for posts)",
    "mainContent": "The main content body — full script / caption / strategy",
    "cta": "Call to action",
    "hashtags": ["tag1", "tag2", "tag3"],
    "notes": "Additional tips or important notes",
    "visualDescription": "What to film/show/design (for reels and posts)"
  },
  "metadata": {
    "targetAudience": "Who this is for",
    "bestPostingTime": "When to post",
    "estimatedReach": "Expected performance range",
    "platform": "Primary platform recommendation"
  }
}`;

    // 4. Call Gemini
    const result = await generateWithGemini(prompt);

    // 5. Parse JSON from AI response
    let parsedOutput;
    try {
      const jsonMatch = result.text.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : result.text;
      const raw = JSON.parse(jsonStr);
      parsedOutput = normalizeOutput(raw, task, result.text);
    } catch {
      parsedOutput = normalizeOutput(null, task, result.text);
    }

    // 6. Save to local SQLite DB
    let savedId: string | null = null;
    try {
      const saved = saveConversation({
        id: randomUUID(),
        title: parsedOutput.title ?? message.slice(0, 80),
        task,
        message,
        result: parsedOutput,
        rawText: result.text,
      });
      savedId = saved.id;
      console.log(`[DB] Saved conversation: ${savedId}`);
    } catch (dbErr) {
      console.warn("[DB] Failed to save conversation:", dbErr);
    }

    return NextResponse.json({
      success: true,
      task,
      output: parsedOutput,
      rawText: result.text,
      conversationId: savedId,
    });
  } catch (err: unknown) {
    console.error("[/api/chat] Error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    status: "ok",
    message: "Marketing AI API is running",
    endpoints: {
      "POST /api/chat": {
        description: "Generate marketing content using AI + RAG",
        body: { message: "string" },
        taskTypes: ["reel", "post", "strategy", "general"],
      },
    },
  });
}
