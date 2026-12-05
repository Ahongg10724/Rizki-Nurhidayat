import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import { createHash, randomUUID } from "crypto";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const EXPORT_BASE_DIR = path.resolve("/tmp/hd785-mp4-exports");
const SESSION_ID_REGEX = /^[a-f0-9-]{36}$/;

if (!fs.existsSync(EXPORT_BASE_DIR)) {
  fs.mkdirSync(EXPORT_BASE_DIR, { recursive: true });
}

function resolveSessionDir(sessionId: string): string | null {
  if (!SESSION_ID_REGEX.test(sessionId)) return null;
  const resolved = path.resolve(EXPORT_BASE_DIR, sessionId);
  if (!resolved.startsWith(EXPORT_BASE_DIR + path.sep)) return null;
  return resolved;
}

// Clean up stale export sessions older than 30 minutes
setInterval(() => {
  try {
    const entries = fs.readdirSync(EXPORT_BASE_DIR);
    const now = Date.now();
    for (const entry of entries) {
      const fullPath = path.resolve(EXPORT_BASE_DIR, entry);
      if (!fullPath.startsWith(EXPORT_BASE_DIR + path.sep)) continue;
      const stat = fs.statSync(fullPath);
      if (now - stat.mtimeMs > 30 * 60 * 1000) {
        fs.rmSync(fullPath, { recursive: true, force: true });
      }
    }
  } catch {
    // Ignore cleanup race errors
  }
}, 5 * 60 * 1000);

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
          : "gemini-3.8-flash-lite-tts";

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

      let response;
      const maxAttempts = 3;
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          response = await ttsAi.models.generateContent({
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
          break;
        } catch (retryErr: unknown) {
          const msg = retryErr instanceof Error ? retryErr.message.toLowerCase() : "";
          const isRateLimit = msg.includes("429") || msg.includes("resource_exhausted");
          if (isRateLimit && attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 1500 * attempt));
            continue;
          }
          throw retryErr;
        }
      }

      const base64Audio =
        response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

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

  // ============== VIDEO EXPORT PIPELINE (1080x1920 30fps MP4 + FFprobe) ==============
  app.post("/api/video-export/init", (_req, res) => {
    const sessionId = randomUUID();
    const sessionDir = resolveSessionDir(sessionId);
    if (!sessionDir) {
      return res.status(500).json({ error: "Gagal membuat ID sesi ekspor." });
    }
    fs.mkdirSync(sessionDir, { recursive: true });
    return res.json({ sessionId });
  });

  app.post(
    "/api/video-export/audio/:sessionId",
    express.raw({ type: "audio/wav", limit: "25mb" }),
    (req, res) => {
      const sessionDir = resolveSessionDir(req.params.sessionId);
      if (!sessionDir || !fs.existsSync(sessionDir)) {
        return res.status(404).json({ error: "Sesi ekspor tidak ditemukan." });
      }
      const buf = req.body;
      if (!Buffer.isBuffer(buf) || buf.length < 44 || buf.toString("ascii", 0, 4) !== "RIFF") {
        return res.status(400).json({ error: "Format audio WAV tidak valid." });
      }
      fs.writeFileSync(path.join(sessionDir, "audio.wav"), buf);
      return res.json({ ok: true, bytes: buf.length });
    }
  );

  app.post(
    "/api/video-export/frames/:sessionId",
    express.raw({ type: "application/octet-stream", limit: "32mb" }),
    (req, res) => {
      const sessionDir = resolveSessionDir(req.params.sessionId);
      if (!sessionDir || !fs.existsSync(sessionDir)) {
        return res.status(404).json({ error: "Sesi ekspor tidak ditemukan." });
      }
      const startFrame = Number(req.headers["x-start-frame"]);
      if (!Number.isInteger(startFrame) || startFrame < 1 || startFrame > 3000) {
        return res.status(400).json({ error: "Nomor frame awal tidak valid." });
      }
      const buf = req.body;
      if (!Buffer.isBuffer(buf) || buf.length < 8) {
        return res.status(400).json({ error: "Payload frame kosong." });
      }

      let offset = 0;
      let frameNumber = startFrame;
      let written = 0;

      while (offset + 4 <= buf.length) {
        const frameLen = buf.readUInt32BE(offset);
        offset += 4;
        if (frameLen <= 0 || offset + frameLen > buf.length) {
          return res.status(400).json({ error: "Struktur batch frame korup." });
        }
        if (frameNumber > 3000) {
          return res.status(400).json({ error: "Jumlah frame melebihi batas maksimal." });
        }
        const frameSlice = buf.subarray(offset, offset + frameLen);
        // Validate JPEG SOI header (0xFF 0xD8 0xFF)
        if (
          frameSlice.length < 3 ||
          frameSlice[0] !== 0xff ||
          frameSlice[1] !== 0xd8 ||
          frameSlice[2] !== 0xff
        ) {
          return res.status(400).json({ error: "Frame bukan JPEG yang valid." });
        }
        const fileName = `frame_${String(frameNumber).padStart(5, "0")}.jpg`;
        fs.writeFileSync(path.join(sessionDir, fileName), frameSlice);
        offset += frameLen;
        frameNumber += 1;
        written += 1;
      }

      return res.json({ ok: true, written });
    }
  );

  app.post("/api/video-export/finalize/:sessionId", async (req, res) => {
    const sessionId = req.params.sessionId;
    const sessionDir = resolveSessionDir(sessionId);
    if (!sessionDir || !fs.existsSync(sessionDir)) {
      return res.status(404).json({ error: "Sesi ekspor tidak ditemukan." });
    }

    const audioPath = path.join(sessionDir, "audio.wav");
    if (!fs.existsSync(audioPath)) {
      return res.status(400).json({ error: "File audio.wav belum diunggah." });
    }

    const frameFiles = fs
      .readdirSync(sessionDir)
      .filter((f) => f.startsWith("frame_") && f.endsWith(".jpg"));
    if (frameFiles.length < 2700) {
      return res.status(400).json({
        error: `Jumlah frame tidak lengkap (${frameFiles.length}/2700 frame untuk 90 detik @ 30fps).`,
      });
    }

    const outputPath = path.join(sessionDir, "output.mp4");
    const inputPattern = path.join(sessionDir, "frame_%05d.jpg");

    try {
      await execFileAsync("ffmpeg", [
        "-y",
        "-framerate",
        "30",
        "-start_number",
        "1",
        "-i",
        inputPattern,
        "-i",
        audioPath,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "21",
        "-pix_fmt",
        "yuv420p",
        "-r",
        "30",
        "-vsync",
        "cfr",
        "-c:a",
        "aac",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-b:a",
        "128k",
        "-t",
        "90",
        "-movflags",
        "+faststart",
        outputPath,
      ]);

      const { stdout } = await execFileAsync("ffprobe", [
        "-v",
        "error",
        "-show_format",
        "-show_streams",
        "-of",
        "json",
        outputPath,
      ]);

      const probe = JSON.parse(stdout) as {
        streams?: {
          codec_type?: string;
          codec_name?: string;
          width?: number;
          height?: number;
          r_frame_rate?: string;
        }[];
        format?: { duration?: string; size?: string };
      };

      const vStream = probe.streams?.find((s) => s.codec_type === "video");
      const aStream = probe.streams?.find((s) => s.codec_type === "audio");

      const width = vStream?.width ?? 0;
      const height = vStream?.height ?? 0;
      const fpsParts = (vStream?.r_frame_rate ?? "0/1").split("/");
      const fps =
        Number(fpsParts[1]) > 0
          ? Number((Number(fpsParts[0]) / Number(fpsParts[1])).toFixed(2))
          : 0;
      const durationSec = Number(probe.format?.duration ?? 0);
      const fileSizeBytes = Number(probe.format?.size ?? fs.statSync(outputPath).size);
      const videoCodec = vStream?.codec_name ?? "unknown";
      const audioCodec = aStream?.codec_name ?? "none";
      const hasAudio = Boolean(aStream);

      const passed =
        width === 1080 &&
        height === 1920 &&
        Math.abs(fps - 30) < 0.1 &&
        durationSec >= 89.8 &&
        durationSec <= 90.2 &&
        hasAudio &&
        videoCodec === "h264" &&
        fileSizeBytes > 0;

      const sha256 = createHash("sha256")
        .update(fs.readFileSync(outputPath))
        .digest("hex");

      // Clean intermediate JPEGs and WAV immediately to save disk space
      for (const f of frameFiles) {
        fs.unlinkSync(path.join(sessionDir, f));
      }
      fs.unlinkSync(audioPath);

      return res.json({
        downloadUrl: `/api/video-export/download/${sessionId}`,
        validation: {
          width,
          height,
          fps,
          durationSec,
          videoCodec,
          audioCodec,
          hasAudio,
          fileSizeBytes,
          sha256,
          passed,
        },
      });
    } catch (err: unknown) {
      console.error("MP4 export error:", err);
      return res.status(500).json({
        error:
          err instanceof Error
            ? `Gagal mengodekan MP4 dengan FFmpeg: ${err.message}`
            : "Gagal mengodekan MP4.",
      });
    }
  });

  app.get("/api/video-export/download/:sessionId", (req, res) => {
    const sessionDir = resolveSessionDir(req.params.sessionId);
    if (!sessionDir) {
      return res.status(400).send("Invalid session ID.");
    }
    const outputPath = path.join(sessionDir, "output.mp4");
    if (!fs.existsSync(outputPath)) {
      return res.status(404).send("Exported MP4 file not found or expired.");
    }
    res.setHeader("Content-Type", "video/mp4");
    res.setHeader(
      "Content-Disposition",
      'inline; filename="Komatsu-HD785-7-EPC-Hoist-C02-V1.3-1080x1920.mp4"'
    );
    return res.sendFile(outputPath);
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
