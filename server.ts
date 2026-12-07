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
const SESSION_ID_REGEX =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const TOTAL_EXPECTED_FRAMES = 2700;
const SESSION_TTL_MINUTES = 30;
const SESSION_TTL_MS = SESSION_TTL_MINUTES * 60 * 1000;
const MAX_ACTIVE_SESSIONS = 12;

interface ExportSessionMeta {
  createdAtMs: number;
  expiresAtMs: number;
}

const sessionMetaMap = new Map<string, ExportSessionMeta>();

if (!fs.existsSync(EXPORT_BASE_DIR)) {
  fs.mkdirSync(EXPORT_BASE_DIR, { recursive: true });
}

function resolveSessionDir(sessionId: string): string | null {
  if (typeof sessionId !== "string" || !SESSION_ID_REGEX.test(sessionId)) {
    return null;
  }
  const resolved = path.resolve(EXPORT_BASE_DIR, sessionId);
  if (!resolved.startsWith(EXPORT_BASE_DIR + path.sep)) {
    return null;
  }
  if (fs.existsSync(resolved)) {
    try {
      const stat = fs.lstatSync(resolved);
      if (stat.isSymbolicLink() || !stat.isDirectory()) {
        return null;
      }
    } catch {
      return null;
    }
  }
  return resolved;
}

function resolveSafeSessionFile(sessionDir: string, fileName: string): string | null {
  if (!sessionDir.startsWith(EXPORT_BASE_DIR + path.sep)) return null;
  const resolved = path.resolve(sessionDir, fileName);
  if (!resolved.startsWith(sessionDir + path.sep)) return null;
  return resolved;
}

function cleanupSessionDir(sessionId: string, sessionDir: string | null): void {
  sessionMetaMap.delete(sessionId);
  if (!sessionDir || !sessionDir.startsWith(EXPORT_BASE_DIR + path.sep)) {
    return;
  }
  try {
    fs.rmSync(sessionDir, { recursive: true, force: true });
  } catch {
    // Ignore cleanup race errors
  }
}

function pruneExpiredSessions(): void {
  try {
    const entries = fs.readdirSync(EXPORT_BASE_DIR);
    const now = Date.now();
    for (const entry of entries) {
      const fullPath = path.resolve(EXPORT_BASE_DIR, entry);
      if (!fullPath.startsWith(EXPORT_BASE_DIR + path.sep)) continue;
      const meta = sessionMetaMap.get(entry);
      const stat = fs.statSync(fullPath);
      const isExpired = meta
        ? now > meta.expiresAtMs
        : now - stat.mtimeMs > SESSION_TTL_MS;
      if (isExpired) {
        cleanupSessionDir(entry, fullPath);
      }
    }
  } catch {
    // Ignore cleanup race errors
  }
}

// Clean up stale export sessions older than 30 minutes
setInterval(pruneExpiredSessions, 5 * 60 * 1000);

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

  // ============== VIDEO EXPORT PIPELINE (1080x1920 30fps MP4 + Strict FFprobe) ==============
  app.post("/api/video-export/init", (_req, res) => {
    pruneExpiredSessions();
    const activeEntries = fs
      .readdirSync(EXPORT_BASE_DIR)
      .filter((entry) => SESSION_ID_REGEX.test(entry));
    if (activeEntries.length >= MAX_ACTIVE_SESSIONS) {
      return res.status(429).json({
        error: "Terlalu banyak sesi ekspor aktif. Silakan coba kembali sebentar lagi.",
      });
    }

    const sessionId = randomUUID();
    const sessionDir = resolveSessionDir(sessionId);
    if (!sessionDir) {
      return res.status(500).json({ error: "Gagal membuat ID sesi ekspor." });
    }

    fs.mkdirSync(sessionDir, { recursive: true });
    const createdAtMs = Date.now();
    const expiresAtMs = createdAtMs + SESSION_TTL_MS;
    sessionMetaMap.set(sessionId, { createdAtMs, expiresAtMs });

    return res.json({
      sessionId,
      ttlMinutes: SESSION_TTL_MINUTES,
      expiresAtIso: new Date(expiresAtMs).toISOString(),
    });
  });

  app.delete("/api/video-export/session/:sessionId", (req, res) => {
    const sessionId = req.params.sessionId;
    const sessionDir = resolveSessionDir(sessionId);
    if (!sessionDir) {
      return res.status(400).json({ error: "ID sesi ekspor tidak valid." });
    }
    cleanupSessionDir(sessionId, sessionDir);
    return res.json({ ok: true, cleaned: true });
  });

  app.post(
    "/api/video-export/audio/:sessionId",
    express.raw({ type: "audio/wav", limit: "25mb" }),
    (req, res) => {
      const sessionId = req.params.sessionId;
      const sessionDir = resolveSessionDir(sessionId);
      if (!sessionDir || !fs.existsSync(sessionDir)) {
        return res.status(404).json({ error: "Sesi ekspor tidak ditemukan." });
      }
      const audioTarget = resolveSafeSessionFile(sessionDir, "audio.wav");
      if (!audioTarget) {
        cleanupSessionDir(sessionId, sessionDir);
        return res.status(400).json({ error: "Path audio sesi tidak valid." });
      }

      const buf = req.body;
      if (!Buffer.isBuffer(buf) || buf.length < 44 || buf.toString("ascii", 0, 4) !== "RIFF") {
        cleanupSessionDir(sessionId, sessionDir);
        return res.status(400).json({ error: "Format audio WAV tidak valid." });
      }
      fs.writeFileSync(audioTarget, buf);
      return res.json({ ok: true, bytes: buf.length });
    }
  );

  app.post(
    "/api/video-export/frames/:sessionId",
    express.raw({ type: "application/octet-stream", limit: "32mb" }),
    (req, res) => {
      const sessionId = req.params.sessionId;
      const sessionDir = resolveSessionDir(sessionId);
      if (!sessionDir || !fs.existsSync(sessionDir)) {
        return res.status(404).json({ error: "Sesi ekspor tidak ditemukan." });
      }
      const startFrame = Number(req.headers["x-start-frame"]);
      if (!Number.isInteger(startFrame) || startFrame < 1 || startFrame > TOTAL_EXPECTED_FRAMES) {
        cleanupSessionDir(sessionId, sessionDir);
        return res.status(400).json({ error: "Nomor frame awal tidak valid (harus 1..2700)." });
      }
      const buf = req.body;
      if (!Buffer.isBuffer(buf) || buf.length < 8) {
        cleanupSessionDir(sessionId, sessionDir);
        return res.status(400).json({ error: "Payload frame kosong." });
      }

      let offset = 0;
      let frameNumber = startFrame;
      let written = 0;

      while (offset + 4 <= buf.length) {
        const frameLen = buf.readUInt32BE(offset);
        offset += 4;
        if (frameLen <= 0 || offset + frameLen > buf.length) {
          cleanupSessionDir(sessionId, sessionDir);
          return res.status(400).json({ error: "Struktur batch frame korup." });
        }
        if (frameNumber > TOTAL_EXPECTED_FRAMES) {
          cleanupSessionDir(sessionId, sessionDir);
          return res.status(400).json({
            error: `Jumlah frame melebihi batas wajib ${TOTAL_EXPECTED_FRAMES} frame.`,
          });
        }
        const frameSlice = buf.subarray(offset, offset + frameLen);
        // Validate JPEG SOI header (0xFF 0xD8 0xFF)
        if (
          frameSlice.length < 3 ||
          frameSlice[0] !== 0xff ||
          frameSlice[1] !== 0xd8 ||
          frameSlice[2] !== 0xff
        ) {
          cleanupSessionDir(sessionId, sessionDir);
          return res.status(400).json({ error: "Frame bukan JPEG yang valid." });
        }
        const fileName = `frame_${String(frameNumber).padStart(5, "0")}.jpg`;
        const targetPath = resolveSafeSessionFile(sessionDir, fileName);
        if (!targetPath) {
          cleanupSessionDir(sessionId, sessionDir);
          return res.status(400).json({ error: "Path frame di luar direktori sesi ditolak." });
        }
        // Duplicate frame index check
        if (fs.existsSync(targetPath)) {
          cleanupSessionDir(sessionId, sessionDir);
          return res.status(409).json({
            error: `Frame duplikat terdeteksi pada indeks ${String(frameNumber).padStart(5, "0")}.`,
          });
        }
        fs.writeFileSync(targetPath, frameSlice);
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

    const audioPath = resolveSafeSessionFile(sessionDir, "audio.wav");
    const outputPath = resolveSafeSessionFile(sessionDir, "output.mp4");
    if (!audioPath || !outputPath || !fs.existsSync(audioPath)) {
      cleanupSessionDir(sessionId, sessionDir);
      return res.status(400).json({ error: "File audio.wav belum diunggah." });
    }

    // Strict sequential frame audit: exact 2,700 frames indexed 00001..02700, 0 missing, 0 extra/duplicate
    const dirEntries = fs.readdirSync(sessionDir);
    const frameCandidates = dirEntries.filter((f) => f.startsWith("frame_"));
    const seenIndices = new Set<number>();
    const unexpectedFrameFiles: string[] = [];

    for (const file of frameCandidates) {
      const match = /^frame_(\d{5})\.jpg$/.exec(file);
      if (!match) {
        unexpectedFrameFiles.push(file);
        continue;
      }
      const idx = Number(match[1]);
      if (!Number.isInteger(idx) || idx < 1 || idx > TOTAL_EXPECTED_FRAMES || seenIndices.has(idx)) {
        unexpectedFrameFiles.push(file);
        continue;
      }
      seenIndices.add(idx);
    }

    const missingIndices: number[] = [];
    for (let i = 1; i <= TOTAL_EXPECTED_FRAMES; i += 1) {
      if (!seenIndices.has(i)) {
        missingIndices.push(i);
      }
    }

    if (
      missingIndices.length > 0 ||
      unexpectedFrameFiles.length > 0 ||
      seenIndices.size !== TOTAL_EXPECTED_FRAMES
    ) {
      cleanupSessionDir(sessionId, sessionDir);
      return res.status(400).json({
        error: `Validasi urutan frame gagal: diterima ${seenIndices.size}/${TOTAL_EXPECTED_FRAMES} frame (hilang: ${missingIndices.length}, ekstra/duplikat: ${unexpectedFrameFiles.length}). Direktori sementara dibersihkan.`,
      });
    }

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
        "-count_frames",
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
          avg_frame_rate?: string;
          nb_frames?: string;
          nb_read_frames?: string;
          duration?: string;
          sample_rate?: string;
          channels?: number;
        }[];
        format?: { duration?: string; size?: string };
      };

      const vStream = probe.streams?.find((s) => s.codec_type === "video");
      const aStream = probe.streams?.find((s) => s.codec_type === "audio");

      const parseRate = (rateStr?: string): number => {
        const parts = (rateStr ?? "0/1").split("/");
        const den = Number(parts[1]);
        if (den > 0) return Number((Number(parts[0]) / den).toFixed(2));
        return 0;
      };

      const width = vStream?.width ?? 0;
      const height = vStream?.height ?? 0;
      const fps = parseRate(vStream?.r_frame_rate);
      const avgFps = parseRate(vStream?.avg_frame_rate);
      const videoFrameCount = Number(
        vStream?.nb_read_frames || vStream?.nb_frames || 0
      );
      const durationSec = Number(probe.format?.duration ?? 0);
      const videoDurationSec = Number(vStream?.duration ?? durationSec);
      const audioDurationSec = Number(aStream?.duration ?? 0);
      const fileSizeBytes = Number(probe.format?.size ?? fs.statSync(outputPath).size);
      const videoCodec = vStream?.codec_name ?? "unknown";
      const audioCodec = aStream?.codec_name ?? "none";
      const hasAudio = Boolean(aStream);
      const audioSampleRate = Number(aStream?.sample_rate ?? 0);
      const audioChannels = Number(aStream?.channels ?? 0);

      const sha256 = await new Promise<string>((resolve, reject) => {
        const hash = createHash("sha256");
        const stream = fs.createReadStream(outputPath);
        stream.on("data", (chunk) => hash.update(chunk));
        stream.on("end", () => resolve(hash.digest("hex")));
        stream.on("error", reject);
      });

      const failedChecks: string[] = [];
      if (width !== 1080 || height !== 1920) failedChecks.push("resolusi!=1080x1920");
      if (Math.abs(fps - 30) >= 0.05 || Math.abs(avgFps - 30) >= 0.05) {
        failedChecks.push("fps!=30");
      }
      if (videoFrameCount !== TOTAL_EXPECTED_FRAMES) {
        failedChecks.push(`frame_count=${videoFrameCount}!=${TOTAL_EXPECTED_FRAMES}`);
      }
      if (videoCodec !== "h264") failedChecks.push(`video_codec=${videoCodec}!=h264`);
      if (!hasAudio || audioCodec !== "aac") {
        failedChecks.push(`audio_codec=${audioCodec}!=aac`);
      }
      if (audioSampleRate !== 48000) failedChecks.push(`sample_rate=${audioSampleRate}!=48000`);
      if (audioChannels !== 2) failedChecks.push(`channels=${audioChannels}!=2`);
      if (durationSec < 89.8 || durationSec > 90.2) {
        failedChecks.push(`format_duration=${durationSec}`);
      }
      if (videoDurationSec < 89.8 || videoDurationSec > 90.2) {
        failedChecks.push(`video_duration=${videoDurationSec}`);
      }
      if (audioDurationSec < 89.8 || audioDurationSec > 90.2) {
        failedChecks.push(`audio_duration=${audioDurationSec}`);
      }
      if (fileSizeBytes <= 0 || !/^[a-f0-9]{64}$/.test(sha256)) {
        failedChecks.push("invalid_file_or_sha256");
      }

      const passed = failedChecks.length === 0;

      // Clean intermediate JPEGs and WAV immediately to save disk space
      for (const f of frameCandidates) {
        const fp = resolveSafeSessionFile(sessionDir, f);
        if (fp && fs.existsSync(fp)) fs.unlinkSync(fp);
      }
      if (fs.existsSync(audioPath)) {
        fs.unlinkSync(audioPath);
      }

      if (!passed) {
        cleanupSessionDir(sessionId, sessionDir);
        return res.status(422).json({
          error: `Validasi FFprobe gagal (${failedChecks.join(", ")}). File sementara dibersihkan.`,
          failedChecks,
        });
      }

      const existingMeta = sessionMetaMap.get(sessionId);
      const nowMs = Date.now();
      const expiresAtMs = existingMeta?.expiresAtMs ?? nowMs + SESSION_TTL_MS;
      const expiresAtIso = new Date(expiresAtMs).toISOString();

      return res.json({
        downloadUrl: `/api/video-export/download/${sessionId}`,
        expiresAtIso,
        ttlMinutes: SESSION_TTL_MINUTES,
        validation: {
          width,
          height,
          fps,
          avgFps,
          videoFrameCount,
          inputFrameCount: TOTAL_EXPECTED_FRAMES,
          missingFrames: 0,
          duplicateFrames: 0,
          durationSec,
          videoDurationSec,
          audioDurationSec,
          videoCodec,
          audioCodec,
          hasAudio,
          audioSampleRate,
          audioChannels,
          fileSizeBytes,
          sha256,
          expiresAtIso,
          ttlMinutes: SESSION_TTL_MINUTES,
          passed: true,
        },
      });
    } catch (err: unknown) {
      console.error("MP4 export error:", err);
      cleanupSessionDir(sessionId, sessionDir);
      return res.status(500).json({
        error:
          err instanceof Error
            ? `Gagal mengodekan/memvalidasi MP4 dengan FFmpeg: ${err.message}. Direktori sementara dibersihkan.`
            : "Gagal mengodekan MP4. Direktori sementara dibersihkan.",
      });
    }
  });

  app.get("/api/video-export/download/:sessionId", (req, res) => {
    const sessionId = req.params.sessionId;
    const sessionDir = resolveSessionDir(sessionId);
    if (!sessionDir) {
      return res.status(400).send("Invalid session ID.");
    }
    const meta = sessionMetaMap.get(sessionId);
    if (meta && Date.now() > meta.expiresAtMs) {
      cleanupSessionDir(sessionId, sessionDir);
      return res.status(410).send("Exported MP4 link has expired and been cleaned up.");
    }
    const outputPath = resolveSafeSessionFile(sessionDir, "output.mp4");
    if (!outputPath || !fs.existsSync(outputPath)) {
      return res.status(404).send("Exported MP4 file not found or expired.");
    }
    const dispositionType = req.query.download === "1" ? "attachment" : "inline";
    if (meta) {
      res.setHeader("X-Export-Expires-At", new Date(meta.expiresAtMs).toISOString());
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "video/mp4");
    res.setHeader(
      "Content-Disposition",
      `${dispositionType}; filename="Komatsu-HD785-7-EPC-Hoist-C02-V1.3-MF-C02-AudioQC-Rev3-1080x1920.mp4"`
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
