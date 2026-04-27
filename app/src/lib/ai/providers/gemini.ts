import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

// Priority: newest/best first, fallback to older on quota/overload
const MODEL_FALLBACKS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
];

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function generateWithGemini(prompt: string): Promise<{ text: string }> {
  let lastError: Error | null = null;

  for (const modelName of MODEL_FALLBACKS) {
    // Retry same model up to 2 times on 503 (Service Unavailable / overloaded)
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: {
            temperature: 0.9,
            maxOutputTokens: 8192,
          },
        });

        const result = await model.generateContent(prompt);
        const response = await result.response;
        console.log(`[AI] ✓ Model: ${modelName} (attempt ${attempt + 1})`);
        return { text: response.text() };

      } catch (err: unknown) {
        const e = err as { status?: number; message?: string };
        const msg = e?.message ?? "";

        // 429 → quota exceeded: skip to next model immediately
        if (e?.status === 429 || msg.includes("429")) {
          console.warn(`[AI] ${modelName} quota exhausted → trying next model`);
          lastError = err as Error;
          break; // exit retry loop, go to next model
        }

        // 503 → temporary overload: wait then retry same model once
        if (e?.status === 503 || msg.includes("503")) {
          console.warn(`[AI] ${modelName} overloaded (attempt ${attempt + 1}), waiting 3s...`);
          lastError = err as Error;
          if (attempt === 0) await sleep(3000); // wait 3s before retry
          continue; // retry same model
        }

        // Any other error → throw immediately
        throw err;
      }
    }
  }

  // All models failed
  const isQuota = lastError?.message?.includes("429");
  throw new Error(
    isQuota
      ? "Daily AI quota reached. The free tier resets at midnight (Pacific Time). To remove limits, add billing at console.cloud.google.com"
      : `AI service temporarily unavailable. Please try again in a moment. (${lastError?.message?.slice(0, 80)})`
  );
}
