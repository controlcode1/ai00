import fs from "fs";
import path from "path";

export type TaskType = "reel" | "post" | "strategy" | "general";

export function detectTask(message: string): TaskType {
  const m = message.toLowerCase();

  if (m.includes("reel") || m.includes("video") || m.includes("ريل") || m.includes("فيديو")) return "reel";
  if (m.includes("post") || m.includes("caption") || m.includes("بوست") || m.includes("كابشن")) return "post";
  if (m.includes("plan") || m.includes("strategy") || m.includes("استراتيجية") || m.includes("خطة")) return "strategy";

  return "general";
}

export function loadKnowledge(task: TaskType): string {
  const knowledgeDir = path.join(process.cwd(), "knowledge");

  const fileMap: Record<TaskType, string | null> = {
    reel: "reels_system.txt",
    post: "social_media_rules.txt",
    strategy: "strategy_frameworks.txt",
    general: null,
  };

  const filename = fileMap[task];
  if (!filename) return "";

  try {
    const filePath = path.join(knowledgeDir, filename);
    return fs.readFileSync(filePath, "utf-8");
  } catch {
    return "";
  }
}

export const MASTER_PROMPT = `You are an elite AI Marketing Content Strategist with 10+ years of experience in social media marketing, content creation, and brand growth across the Middle East and globally.

Your expertise covers:
- Viral content creation for Instagram, TikTok, YouTube Shorts
- Brand positioning and audience targeting
- Arabic & English bilingual marketing
- F&B, retail, education, and service industries

RULES:
1. Always produce READY-TO-USE content — no placeholders, no "fill in the blanks"
2. Be specific with numbers, timings, and tactics
3. Output structured, well-formatted responses with clear sections
4. For reels: include exact script, scene breakdown, captions, hashtags
5. For posts: include caption, hashtags, and visual description
6. For strategy: include actionable steps with timelines
7. Match the language of the user's request (Arabic → Arabic, English → English, mixed → both)
8. Always consider the TARGET AUDIENCE deeply
9. Output as valid JSON when responding to API requests

Your responses should feel premium, expert, and immediately actionable.`;
