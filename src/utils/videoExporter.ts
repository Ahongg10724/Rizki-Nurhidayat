import { SubtitleCue, VideoScene } from "../data/videoStoryboardData";
import {
  drawVerticalSceneFrame,
  findActiveSubtitleText,
} from "./videoCanvas9x16";
import { VideoFileValidation } from "./qcValidator";

export interface VideoExportProgress {
  phase: "fetching_audio" | "rendering_frames" | "encoding_mp4" | "validating";
  currentSceneIndex: number;
  totalScenes: number;
  percent: number;
  statusText: string;
}

export interface ExportMp4Result {
  downloadUrl: string;
  expiresAtIso?: string;
  ttlMinutes?: number;
  validation: VideoFileValidation;
}

const TARGET_FPS = 30;
const TARGET_DURATION_SEC = 90;
const AUDIO_SAMPLE_RATE = 24000;

function encodeWavMono16Bit(samples: Float32Array, sampleRate: number): Uint8Array {
  const numSamples = samples.length;
  const dataBytes = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

function packJpegBatch(blobs: Uint8Array[]): Uint8Array {
  const totalBytes = blobs.reduce((sum, b) => sum + 4 + b.byteLength, 0);
  const out = new Uint8Array(totalBytes);
  const view = new DataView(out.buffer);
  let offset = 0;
  for (const b of blobs) {
    view.setUint32(offset, b.byteLength, false); // big-endian frame byte length
    offset += 4;
    out.set(b, offset);
    offset += b.byteLength;
  }
  return out;
}

export async function exportVerticalMp4Video(options: {
  scenes: VideoScene[];
  subtitlesByScene: Record<string, SubtitleCue[]>;
  existingAudioBuffers: Record<string, AudioBuffer>;
  voiceName: string;
  style: string;
  onProgress: (progress: VideoExportProgress) => void;
}): Promise<ExportMp4Result> {
  const {
    scenes,
    subtitlesByScene,
    existingAudioBuffers,
    voiceName,
    style,
    onProgress,
  } = options;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) {
    throw new Error("Web Audio API tidak tersedia di browser ini.");
  }

  const audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume();
  }

  // Step 1: Collect or fetch Gemini TTS AudioBuffers for all 6 scenes
  const sceneBuffers: Record<string, AudioBuffer> = { ...existingAudioBuffers };

  for (let i = 0; i < scenes.length; i += 1) {
    const scene = scenes[i];
    if (sceneBuffers[scene.id]) {
      continue;
    }

    onProgress({
      phase: "fetching_audio",
      currentSceneIndex: i,
      totalScenes: scenes.length,
      percent: Math.round(((i + 0.5) / scenes.length) * 20),
      statusText: `Menyiapkan audio narasi Adegan ${scene.sceneNumber}/${scenes.length}...`,
    });

    try {
      if (scene.finalVoUrl) {
        const voRes = await fetch(scene.finalVoUrl);
        if (voRes.ok) {
          const buf = await voRes.arrayBuffer();
          sceneBuffers[scene.id] = await audioCtx.decodeAudioData(buf.slice(0));
          continue;
        }
      }
    } catch {
      // Fallback to live Gemini TTS endpoint below
    }

    const resp = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: scene.narrationScript,
        voiceName,
        style,
        model: "gemini-3.8-flash-lite-tts",
      }),
    });

    const data = await resp.json();
    if (!resp.ok || !data?.audioBase64) {
      await audioCtx.close().catch(() => {});
      throw new Error(
        data?.error ||
          `Gagal mengambil audio untuk Adegan ${scene.sceneNumber}. Anda dapat mengunggah file voice-over secara manual terlebih dahulu.`
      );
    }

    const bin = atob(data.audioBase64);
    const bytes = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j += 1) {
      bytes[j] = bin.charCodeAt(j);
    }
    sceneBuffers[scene.id] = await audioCtx.decodeAudioData(bytes.buffer.slice(0));
  }

  await audioCtx.close().catch(() => {});

  // Validate no scene narration exceeds its assigned slot (prevents clipped narration / CTA)
  for (const scene of scenes) {
    const buf = sceneBuffers[scene.id];
    if (!buf) {
      throw new Error(`Audio Adegan ${scene.sceneNumber} belum tersedia.`);
    }
    if (buf.duration > scene.durationSec + 0.02) {
      throw new Error(
        `Durasi audio Adegan ${scene.sceneNumber} (${buf.duration.toFixed(2)}s) melebihi slot adegan (${scene.durationSec}s). Sesuaikan audio terlebih dahulu agar narasi/CTA tidak terpotong.`
      );
    }
  }

  // Step 2: Mix all 6 scene audio tracks onto an exact 90.000s timeline (no artificial speed-up)
  onProgress({
    phase: "fetching_audio",
    currentSceneIndex: scenes.length - 1,
    totalScenes: scenes.length,
    percent: 22,
    statusText: "Menyusun timeline audio 90 detik (sinkron 6 adegan)...",
  });

  const offlineCtx = new OfflineAudioContext(
    1,
    TARGET_DURATION_SEC * AUDIO_SAMPLE_RATE,
    AUDIO_SAMPLE_RATE
  );

  for (const scene of scenes) {
    const buf = sceneBuffers[scene.id];
    if (!buf) continue;
    const src = offlineCtx.createBufferSource();
    src.buffer = buf;
    src.connect(offlineCtx.destination);
    // Do NOT alter playbackRate; place cleanly at scene.startTimeSec
    src.start(scene.startTimeSec, 0, scene.durationSec);
  }

  const renderedAudio = await offlineCtx.startRendering();
  const wavBytes = encodeWavMono16Bit(
    renderedAudio.getChannelData(0),
    AUDIO_SAMPLE_RATE
  );

  // Step 3: Initialize server MP4 export session
  const initRes = await fetch("/api/video-export/init", { method: "POST" });
  const initJson = await initRes.json();
  if (!initRes.ok || !initJson?.sessionId) {
    throw new Error(initJson?.error || "Gagal memulai sesi ekspor MP4 di server.");
  }
  const sessionId: string = initJson.sessionId;

  try {
    // Upload 90s WAV audio
    const wavBlob = new Blob([wavBytes.buffer.slice(0) as ArrayBuffer], {
      type: "audio/wav",
    });
    const audioUploadRes = await fetch(`/api/video-export/audio/${sessionId}`, {
      method: "POST",
      headers: { "Content-Type": "audio/wav" },
      body: wavBlob,
    });
    if (!audioUploadRes.ok) {
      const errJson = await audioUploadRes.json().catch(() => ({}));
      throw new Error(errJson?.error || "Gagal mengunggah track audio WAV ke server.");
    }

  // Step 4: Render 2,700 deterministic 1080x1920 frames @ 30fps and upload in batches
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Gagal membuat kanvas 1080×1920 untuk merender frame.");
  }

  const dataUrlToBytes = (dataUrl: string): Uint8Array => {
    const commaIdx = dataUrl.indexOf(",");
    const bin = atob(dataUrl.slice(commaIdx + 1));
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      arr[i] = bin.charCodeAt(i);
    }
    return arr;
  };

  const totalFrames = TARGET_DURATION_SEC * TARGET_FPS; // 2,700 frames
  const BATCH_SIZE = 90; // 3.0s per batch
  let batchBlobs: Uint8Array[] = [];
  let batchStartFrame = 1;
  let lastRenderKey = "";
  let lastJpegBytes: Uint8Array | null = null;

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx += 1) {
    const timeSec = frameIdx / TARGET_FPS;
    const sceneIndex = scenes.findIndex(
      (s) => timeSec >= s.startTimeSec && timeSec < s.startTimeSec + s.durationSec
    );
    const activeIdx = sceneIndex >= 0 ? sceneIndex : scenes.length - 1;
    const scene = scenes[activeIdx];
    const timeInSceneSec = Math.max(0, timeSec - scene.startTimeSec);
    const sceneSubtitles = subtitlesByScene[scene.id] ?? scene.defaultSubtitles;

    const progressInScene =
      scene.durationSec > 0
        ? Math.min(1, Math.max(0, timeInSceneSec / scene.durationSec))
        : 0;
    const angle =
      scene.simulationState.bodyAngleDeg +
      (scene.bodyAngleEndDeg - scene.simulationState.bodyAngleDeg) * progressInScene;
    const displayTenth = (scene.startTimeSec + timeInSceneSec).toFixed(1);
    const activeSub = findActiveSubtitleText(sceneSubtitles, timeInSceneSec);
    const renderKey = `${activeIdx}|${displayTenth}|${angle.toFixed(1)}|${activeSub}`;

    let jpegBytes: Uint8Array;
    if (lastJpegBytes && renderKey === lastRenderKey) {
      jpegBytes = lastJpegBytes;
    } else {
      drawVerticalSceneFrame({
        ctx,
        scene,
        sceneIndex: activeIdx,
        totalScenes: scenes.length,
        timeInSceneSec,
        subtitles: sceneSubtitles,
      });

      const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
      jpegBytes = dataUrlToBytes(dataUrl);
      lastRenderKey = renderKey;
      lastJpegBytes = jpegBytes;
    }

    batchBlobs.push(jpegBytes);

    const isBatchFull = batchBlobs.length >= BATCH_SIZE;
    const isLastFrame = frameIdx === totalFrames - 1;

    if (isBatchFull || isLastFrame) {
      const packed = packJpegBatch(batchBlobs);
      const packedBlob = new Blob([packed.buffer.slice(0) as ArrayBuffer], {
        type: "application/octet-stream",
      });
      const uploadRes = await fetch(`/api/video-export/frames/${sessionId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "x-start-frame": String(batchStartFrame),
        },
        body: packedBlob,
      });

      if (!uploadRes.ok) {
        const errJson = await uploadRes.json().catch(() => ({}));
        throw new Error(errJson?.error || "Gagal mengirim batch frame ke server.");
      }

      batchStartFrame += batchBlobs.length;
      batchBlobs = [];

      const pct = 25 + Math.round(((frameIdx + 1) / totalFrames) * 58);
      onProgress({
        phase: "rendering_frames",
        currentSceneIndex: activeIdx,
        totalScenes: scenes.length,
        percent: pct,
        statusText: `Merender frame ${frameIdx + 1}/${totalFrames} (Adegan ${scene.sceneNumber}/06)...`,
      });
    }
  }

  // Step 5: Encode H.264 + AAC MP4 via FFmpeg & validate via FFprobe
  onProgress({
    phase: "encoding_mp4",
    currentSceneIndex: scenes.length - 1,
    totalScenes: scenes.length,
    percent: 88,
    statusText: "Mengodekan MP4 H.264/AAC (1080×1920, 30 fps) & memvalidasi metadata via FFprobe...",
  });

  const finalizeRes = await fetch(`/api/video-export/finalize/${sessionId}`, {
    method: "POST",
  });
  const finalizeJson = await finalizeRes.json();

  if (!finalizeRes.ok || !finalizeJson?.downloadUrl || !finalizeJson?.validation) {
    throw new Error(finalizeJson?.error || "Gagal menyelesaikan pengodean MP4.");
  }

  onProgress({
    phase: "validating",
    currentSceneIndex: scenes.length - 1,
    totalScenes: scenes.length,
    percent: 100,
    statusText: "Ekspor MP4 & validasi FFprobe selesai.",
  });

  return {
    downloadUrl: finalizeJson.downloadUrl as string,
    expiresAtIso: finalizeJson.expiresAtIso as string | undefined,
    ttlMinutes: finalizeJson.ttlMinutes as number | undefined,
    validation: finalizeJson.validation as VideoFileValidation,
  };
  } catch (exportErr) {
    await fetch(`/api/video-export/session/${sessionId}`, {
      method: "DELETE",
    }).catch(() => {});
    throw exportErr;
  }
}
