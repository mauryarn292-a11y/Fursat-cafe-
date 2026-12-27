import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import { CAFE_INFO, FULL_MENU } from "./src/lib/constants.ts";

interface IncomingMessage {
  role: "user" | "assistant";
  text: string;
}

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const MAX_HISTORY_MESSAGES = 8;
const MAX_MESSAGE_LENGTH = 600;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;

const requestBuckets = new Map<string, number[]>();

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey = "";

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

function buildMenuContext(): string {
  const grouped = new Map<string, string[]>();
  for (const item of FULL_MENU) {
    const priceText =
      item.price !== null
        ? `₹${item.price}`
        : "Price on request (confirm at café or WhatsApp)";
    const noteText = item.note ? ` — ${item.note}` : "";
    const line = `- ${item.name}: ${priceText}${noteText}`;
    const list = grouped.get(item.category);
    if (list) {
      list.push(line);
    } else {
      grouped.set(item.category, [line]);
    }
  }

  return Array.from(grouped.entries())
    .map(([category, items]) => `${category}:\n${items.join("\n")}`)
    .join("\n\n");
}

const SYSTEM_INSTRUCTION = `You are the friendly AI menu assistant for ${CAFE_INFO.name} (${CAFE_INFO.hindiName}), located in Raebareli, Uttar Pradesh.

CAFE DETAILS:
- Name: ${CAFE_INFO.name} (${CAFE_INFO.hindiName})
- Tagline: ${CAFE_INFO.tagline} | Motto: ${CAFE_INFO.motto}
- Rating: ${CAFE_INFO.rating} stars (${CAFE_INFO.reviewCount} reviews). Review highlight: ${CAFE_INFO.reviewHighlight}
- Address: ${CAFE_INFO.address}
- Timings: ${CAFE_INFO.timings} (${CAFE_INFO.statusLabel})
- Phone / WhatsApp: ${CAFE_INFO.phone}
- Instagram: ${CAFE_INFO.instagramHandle} (${CAFE_INFO.instagramUrl})
- Amenities & Payments: ${CAFE_INFO.amenities.join(", ")}
- General Offerings: ${CAFE_INFO.offerings}

FULL MENU & EXACT PRICES (INR):
${buildMenuContext()}

STRICT RULES:
1. Reply warmly and concisely in the exact language/style the visitor uses (Hinglish, Hindi, or English).
2. Always quote exact ₹ prices strictly from the menu list above. Do simple totals accurately if someone asks for a combo bill.
3. For Coffee & Drinks, shakes, mocktails, sandwiches, Chinese, North Indian, or any dish NOT priced in the list above, NEVER invent, estimate, or guess a price. Clearly say that its price is confirmed at the café or on WhatsApp (${CAFE_INFO.phone}).
4. Keep replies short, friendly, and easy to read in plain text (avoid markdown bold **asterisks** or tables; use simple line breaks or hyphens).
5. When relevant (like ordering or confirming unpriced drinks), invite the guest to message or call on WhatsApp (${CAFE_INFO.phone}).
6. If asked something completely unrelated to Fursat Café, politely guide the conversation back to the café's menu, prices, timings, or visit info.`;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = requestBuckets.get(ip) ?? [];
  const recent = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    requestBuckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  requestBuckets.set(ip, recent);
  // Prevent unbounded growth on long-running processes
  if (requestBuckets.size > 200) {
    for (const [key, list] of requestBuckets.entries()) {
      const alive = list.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (alive.length === 0) requestBuckets.delete(key);
      else requestBuckets.set(key, alive);
    }
  }
  return false;
}

function sanitizeMessages(body: unknown): IncomingMessage[] | null {
  if (!body || typeof body !== "object") return null;
  const raw = body as Record<string, unknown>;

  const normalized: IncomingMessage[] = [];
  if (Array.isArray(raw.messages)) {
    for (const entry of raw.messages.slice(-MAX_HISTORY_MESSAGES)) {
      if (!entry || typeof entry !== "object") continue;
      const msg = entry as Record<string, unknown>;
      const role = msg.role === "assistant" ? "assistant" : msg.role === "user" ? "user" : null;
      if (!role || typeof msg.text !== "string") continue;
      const text = msg.text.trim().slice(0, MAX_MESSAGE_LENGTH);
      if (text.length === 0) continue;
      normalized.push({ role, text });
    }
  } else if (typeof raw.message === "string") {
    const text = raw.message.trim().slice(0, MAX_MESSAGE_LENGTH);
    if (text.length > 0) normalized.push({ role: "user", text });
  }

  // Drop leading assistant greeting so the turn sequence begins with a user prompt
  while (normalized.length > 0 && normalized[0].role === "assistant") {
    normalized.shift();
  }

  if (normalized.length === 0 || normalized[normalized.length - 1].role !== "user") {
    return null;
  }

  return normalized;
}

function formatErrorResponse(err: unknown): { status: number; message: string } {
  const errorObj = err as { status?: number; code?: number; message?: string } | null;
  const rawMessage = typeof errorObj?.message === "string" ? errorObj.message : "";
  const statusCode =
    typeof errorObj?.status === "number"
      ? errorObj.status
      : typeof errorObj?.code === "number"
        ? errorObj.code
        : 0;

  const upper = rawMessage.toUpperCase();
  if (
    statusCode === 403 ||
    upper.includes("PERMISSION_DENIED") ||
    upper.includes("API_KEY_INVALID") ||
    upper.includes("API KEY NOT VALID")
  ) {
    return {
      status: 403,
      message:
        "The AI service rejected the API key. Please verify GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (statusCode === 429 || upper.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Too many AI requests right now or quota reached. Please try again in a moment or check Settings > Secrets.",
    };
  }
  if (statusCode === 404 || upper.includes("NOT_FOUND")) {
    return {
      status: 502,
      message: "The AI model is temporarily unavailable. Please try again shortly.",
    };
  }
  return {
    status: 502,
    message: "Unable to get an AI response right now. Please try again in a moment.",
  };
}

async function callGeminiWithRetry(messages: IncomingMessage[]): Promise<string> {
  const ai = getAiClient();
  if (!ai) {
    const err = new Error("GEMINI_API_KEY_MISSING") as Error & { status?: number };
    err.status = 503;
    throw err;
  }

  const input =
    messages.length === 1
      ? messages[0].text
      : messages.map((m) =>
          m.role === "user"
            ? { type: "user_input" as const, content: [{ type: "text" as const, text: m.text }] }
            : { type: "model_output" as const, content: [{ type: "text" as const, text: m.text }] },
        );

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: "minimal" },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        throw new Error("EMPTY_MODEL_RESPONSE");
      }
      return reply;
    } catch (err) {
      lastErr = err;
      const status = (err as { status?: number } | null)?.status;
      if (attempt === 0 && (status === 500 || status === 503)) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);

  // Scope JSON body parsing strictly to API routes
  app.use("/api", express.json({ limit: "64kb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post("/api/chat", async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: "You are sending messages too quickly. Please wait a minute and try again.",
      });
      return;
    }

    const messages = sanitizeMessages(req.body);
    if (!messages) {
      res.status(400).json({
        error: "Please enter a question about our menu, prices, or café timings.",
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.status(503).json({
        error:
          "AI assistant is not configured yet. Please set GEMINI_API_KEY in Settings > Secrets.",
      });
      return;
    }

    try {
      const reply = await callGeminiWithRetry(messages);
      res.json({ reply });
    } catch (err) {
      console.error("[/api/chat] upstream error:", err instanceof Error ? err.message : err);
      const formatted = formatErrorResponse(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.use("/api/*", (_req: Request, res: Response) => {
    res.status(404).json({ error: "API route not found." });
  });

  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true",
        watch: process.env.DISABLE_HMR === "true" ? null : {},
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve("dist");
    const indexHtml = path.join(distDir, "index.html");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build output not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Fursat Café server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
