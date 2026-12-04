import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { createHash } from "crypto";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

// Dedicated Gemini TTS client with v1beta (required for speechMetadata & speechConfig in SDK >= 3.0)
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ALLOWED_VOICES = new Set(["Charon", "Fenrir", "Kore", "Puck", "Zephyr"]);
const ALLOWED_TTS_MODELS = new Set([
  "gemini-3.8-flash-tts",
  "gemini-3.8-flash-lite-tts",
]);

// Bounded in-memory cache so replaying identical narration segments is instantaneous
const ttsCache = new Map<string, string>();
const MAX_CACHE_ENTRIES = 32;

function getCacheKey(model: string, voiceName: string, style: string, text: string): string {
  return createHash("sha256")
    .update(`${model}|${voiceName}|${style}|${text}`)
    .digest("hex");
}

function setCachedAudio(key: string, base64Audio: string): void {
  if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) {
      ttsCache.delete(oldestKey);
    }
  }
  ttsCache.set(key, base64Audio);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/tts", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            "Kunci API Gemini (GEMINI_API_KEY) belum tersedia di server. Silakan periksa panel Secrets.",
        });
      }

      const rawText = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      if (!rawText) {
        return res.status(400).json({ error: "Teks narasi tidak boleh kosong." });
      }
      if (rawText.length > 3500) {
        return res.status(400).json({
          error: "Teks narasi terlalu panjang (maksimal 3.500 karakter per segmen).",
        });
      }

      const requestedVoice =
        typeof req.body?.voiceName === "string" && ALLOWED_VOICES.has(req.body.voiceName)
          ? req.body.voiceName
          : "Charon";

      const requestedModel =
        typeof req.body?.model === "string" && ALLOWED_TTS_MODELS.has(req.body.model)
          ? req.body.model
          : "gemini-3.8-flash-tts";

      const style =
        typeof req.body?.style === "string" && req.body.style.trim().length > 0
          ? req.body.style.trim().slice(0, 300)
          : "Instruktur teknis alat berat senior berbahasa Indonesia: edukatif, profesional, tegas, komunikatif, artikulasi jelas dengan intonasi terstruktur.";

      const cacheKey = getCacheKey(requestedModel, requestedVoice, style, rawText);
      const cached = ttsCache.get(cacheKey);
      if (cached) {
        return res.json({
          audioBase64: cached,
          mimeType: "audio/wav",
          cached: true,
        });
      }

      const response = await ttsAi.models.generateContent({
        model: requestedModel,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: rawText,
                speechMetadata: {
                  style,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: requestedVoice,
              },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        return res.status(502).json({
          error: "Layanan suara Gemini tidak mengembalikan data audio.",
        });
      }

      setCachedAudio(cacheKey, base64Audio);

      return res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
        cached: false,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Terjadi kesalahan saat membuat audio.";
      console.error("TTS API error:", err);

      const lower = message.toLowerCase();
      if (lower.includes("403") || lower.includes("permission_denied")) {
        return res.status(403).json({
          error:
            "Akses ke Gemini TTS ditolak. Periksa API key Anda pada panel Settings > Secrets.",
        });
      }
      if (lower.includes("429") || lower.includes("resource_exhausted")) {
        return res.status(429).json({
          error:
            "Batas kuota permintaan audio tercapai sementara. Silakan coba beberapa saat lagi.",
        });
      }
      return res.status(500).json({
        error: `Gagal menghasilkan narasi suara: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`HD785-7 Training Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
