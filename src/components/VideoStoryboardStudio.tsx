import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Film,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
  Volume2,
  XCircle,
} from "lucide-react";
import {
  C02_TOTAL_DURATION_SEC,
  formatStoryboardAsText,
  getDefaultSubtitlesForScene,
  SubtitleCue,
  VIDEO_STORYBOARD_SCENES,
  VideoScene,
} from "../data/videoStoryboardData";
import { drawVerticalSceneFrame } from "../utils/videoCanvas9x16";
import {
  exportVerticalMp4Video,
  VideoExportProgress,
} from "../utils/videoExporter";
import {
  runQualityControlChecks,
  SceneAudioInfo,
  VideoFileValidation,
} from "../utils/qcValidator";

interface VideoStoryboardStudioProps {
  activeSceneIndex: number;
  onSelectSceneIndex: (index: number) => void;
  voicePersona: {
    voiceName: string;
    style: string;
    label: string;
  };
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const VideoStoryboardStudio: React.FC<VideoStoryboardStudioProps> = ({
  activeSceneIndex,
  onSelectSceneIndex,
  voicePersona,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioElemRef = useRef<HTMLAudioElement | null>(null);
  const animTimerRef = useRef<number>(0);

  const activeScene: VideoScene =
    VIDEO_STORYBOARD_SCENES[activeSceneIndex] ?? VIDEO_STORYBOARD_SCENES[0];

  // Subtitle cues per scene (editable)
  const [subtitlesByScene, setSubtitlesByScene] = useState<
    Record<string, SubtitleCue[]>
  >(() => {
    const initial: Record<string, SubtitleCue[]> = {};
    for (const s of VIDEO_STORYBOARD_SCENES) {
      initial[s.id] = s.defaultSubtitles;
    }
    return initial;
  });

  // Audio assets per scene (either uploaded VO or generated Gemini TTS)
  const [audioUrlsByScene, setAudioUrlsByScene] = useState<Record<string, string>>(
    {}
  );
  const [audioBuffersByScene, setAudioBuffersByScene] = useState<
    Record<string, AudioBuffer>
  >({});
  const [audioMetaByScene, setAudioMetaByScene] = useState<
    Record<string, SceneAudioInfo>
  >({});
  const [isLoadingSceneAudio, setIsLoadingSceneAudio] = useState<string | null>(
    null
  );
  const [isPreparingAllTts, setIsPreparingAllTts] = useState(false);

  // Playback state for the integrated 9:16 6-scene preview
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [isSequenceMode, setIsSequenceMode] = useState(true);
  const [timeInSceneSec, setTimeInSceneSec] = useState(0);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);

  // MP4 Export & FFprobe validation state
  const [exportProgress, setExportProgress] =
    useState<VideoExportProgress | null>(null);
  const [exportedMp4, setExportedMp4] = useState<{
    downloadUrl: string;
    expiresAtIso?: string;
    ttlMinutes?: number;
    validation: VideoFileValidation;
  } | null>(null);
  const [remainingExpirySec, setRemainingExpirySec] = useState<number | null>(null);
  const [isSavingMp4, setIsSavingMp4] = useState(false);

  // Right-hand inspector tab inside studio: scenes | subtitles | qc
  const [editorTab, setEditorTab] = useState<"scenes" | "subtitles" | "qc">(
    "scenes"
  );

  // Cleanup audio element & object URLs on unmount
  const audioUrlsRef = useRef(audioUrlsByScene);
  useEffect(() => {
    audioUrlsRef.current = audioUrlsByScene;
  }, [audioUrlsByScene]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(animTimerRef.current);
      if (audioElemRef.current) {
        audioElemRef.current.pause();
        audioElemRef.current = null;
      }
      for (const url of Object.values(audioUrlsRef.current)) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  // Preload verified C02 V1.3 final VO audio tracks for all 6 scenes on mount
  useEffect(() => {
    let cancelled = false;
    const loadFinalVoTracks = async () => {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      try {
        for (const scene of VIDEO_STORYBOARD_SCENES) {
          if (cancelled || !scene.finalVoUrl) continue;
          try {
            const resp = await fetch(scene.finalVoUrl);
            if (!resp.ok) continue;
            const buf = await resp.arrayBuffer();
            const decoded = await ctx.decodeAudioData(buf.slice(0));
            if (cancelled) return;
            const blob = new Blob([buf], { type: "audio/wav" });
            const objUrl = URL.createObjectURL(blob);

            setAudioUrlsByScene((prev) =>
              prev[scene.id] ? prev : { ...prev, [scene.id]: objUrl }
            );
            setAudioBuffersByScene((prev) =>
              prev[scene.id] ? prev : { ...prev, [scene.id]: decoded }
            );
            setAudioMetaByScene((prev) =>
              prev[scene.id]
                ? prev
                : {
                    ...prev,
                    [scene.id]: {
                      sourceType: "tts",
                      fileName: `C02-V1.3-Scene-${scene.sceneNumber}.wav`,
                      durationSec: Number(decoded.duration.toFixed(2)),
                    },
                  }
            );
          } catch {
            // Allow manual upload or live TTS fallback if asset fetch fails
          }
        }
      } finally {
        await ctx.close().catch(() => {});
      }
    };

    loadFinalVoTracks();
    return () => {
      cancelled = true;
    };
  }, []);

  // Redraw 1080x1920 preview canvas whenever scene, time, or subtitles change
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    drawVerticalSceneFrame({
      ctx,
      scene: activeScene,
      sceneIndex: activeSceneIndex,
      totalScenes: VIDEO_STORYBOARD_SCENES.length,
      timeInSceneSec,
      subtitles: subtitlesByScene[activeScene.id] ?? activeScene.defaultSubtitles,
    });
  }, [activeScene, activeSceneIndex, timeInSceneSec, subtitlesByScene]);

  const stopPlayback = useCallback(() => {
    cancelAnimationFrame(animTimerRef.current);
    if (audioElemRef.current) {
      audioElemRef.current.pause();
      audioElemRef.current.onended = null;
      audioElemRef.current = null;
    }
    setIsPlayingPreview(false);
    setTimeInSceneSec(0);
  }, []);

  const decodeAudioBytes = useCallback(
    async (bytes: ArrayBuffer): Promise<AudioBuffer> => {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      try {
        return await ctx.decodeAudioData(bytes.slice(0));
      } finally {
        await ctx.close().catch(() => {});
      }
    },
    []
  );

  const generateTtsForScene = useCallback(
    async (scene: VideoScene): Promise<string | null> => {
      setStudioError(null);
      setIsLoadingSceneAudio(scene.id);
      try {
        const resp = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: scene.narrationScript,
            voiceName: voicePersona.voiceName,
            style: voicePersona.style,
            model: "gemini-3.8-flash-lite-tts",
          }),
        });
        const data = await resp.json();
        if (!resp.ok || !data?.audioBase64) {
          throw new Error(data?.error || `Gagal mengambil audio TTS Adegan ${scene.sceneNumber}.`);
        }

        const bin = atob(data.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) {
          bytes[i] = bin.charCodeAt(i);
        }
        const wavBlob = new Blob([bytes], { type: "audio/wav" });
        const decoded = await decodeAudioBytes(bytes.buffer);
        const objUrl = URL.createObjectURL(wavBlob);

        setAudioUrlsByScene((prev) => {
          if (prev[scene.id]) URL.revokeObjectURL(prev[scene.id]);
          return { ...prev, [scene.id]: objUrl };
        });
        setAudioBuffersByScene((prev) => ({ ...prev, [scene.id]: decoded }));
        setAudioMetaByScene((prev) => ({
          ...prev,
          [scene.id]: {
            sourceType: "tts",
            durationSec: Number(decoded.duration.toFixed(2)),
          },
        }));
        return objUrl;
      } catch (err: unknown) {
        setStudioError(
          err instanceof Error ? err.message : "Gagal membuat suara TTS."
        );
        return null;
      } finally {
        setIsLoadingSceneAudio(null);
      }
    },
    [decodeAudioBytes, voicePersona.style, voicePersona.voiceName]
  );

  const handleUploadVoFile = async (scene: VideoScene, file: File) => {
    setStudioError(null);
    setIsLoadingSceneAudio(scene.id);
    try {
      const arrayBuf = await file.arrayBuffer();
      const decoded = await decodeAudioBytes(arrayBuf);
      const objUrl = URL.createObjectURL(file);

      setAudioUrlsByScene((prev) => {
        if (prev[scene.id]) URL.revokeObjectURL(prev[scene.id]);
        return { ...prev, [scene.id]: objUrl };
      });
      setAudioBuffersByScene((prev) => ({ ...prev, [scene.id]: decoded }));
      setAudioMetaByScene((prev) => ({
        ...prev,
        [scene.id]: {
          sourceType: "uploaded",
          fileName: file.name,
          durationSec: Number(decoded.duration.toFixed(2)),
        },
      }));
    } catch {
      setStudioError(
        `Gagal membaca file audio "${file.name}". Gunakan format WAV, MP3, M4A, atau OGG yang valid.`
      );
    } finally {
      setIsLoadingSceneAudio(null);
    }
  };

  const handlePrepareAllTts = async () => {
    setStudioError(null);
    setIsPreparingAllTts(true);
    try {
      for (let i = 0; i < VIDEO_STORYBOARD_SCENES.length; i += 1) {
        const scene = VIDEO_STORYBOARD_SCENES[i];
        const existing = audioMetaByScene[scene.id];
        if (existing?.sourceType === "uploaded" && audioBuffersByScene[scene.id]) {
          continue; // Preserve uploaded human voice-over!
        }
        await generateTtsForScene(scene);
        if (i < VIDEO_STORYBOARD_SCENES.length - 1) {
          await new Promise((r) => setTimeout(r, 1200));
        }
      }
    } finally {
      setIsPreparingAllTts(false);
    }
  };

  const startScenePlayback = useCallback(
    async (sceneIndex: number, autoContinue: boolean) => {
      stopPlayback();
      onSelectSceneIndex(sceneIndex);
      setIsSequenceMode(autoContinue);

      const scene = VIDEO_STORYBOARD_SCENES[sceneIndex];
      if (!scene) return;

      let url = audioUrlsByScene[scene.id];
      if (!url) {
        const fetched = await generateTtsForScene(scene);
        if (fetched) url = fetched;
      }

      setIsPlayingPreview(true);
      const startWall = performance.now();

      if (url) {
        const audio = new Audio(url);
        audioElemRef.current = audio;
        audio.play().catch(() => {
          // If browser blocks audio autoplay, visual preview timeline still runs cleanly
        });
      }

      const tick = (now: number) => {
        const elapsed = (now - startWall) / 1000;
        if (elapsed >= scene.durationSec) {
          if (audioElemRef.current) {
            audioElemRef.current.pause();
            audioElemRef.current = null;
          }
          if (autoContinue && sceneIndex + 1 < VIDEO_STORYBOARD_SCENES.length) {
            startScenePlayback(sceneIndex + 1, true);
          } else {
            setTimeInSceneSec(scene.durationSec);
            setIsPlayingPreview(false);
          }
          return;
        }
        setTimeInSceneSec(elapsed);
        animTimerRef.current = requestAnimationFrame(tick);
      };

      animTimerRef.current = requestAnimationFrame(tick);
    },
    [audioUrlsByScene, generateTtsForScene, onSelectSceneIndex, stopPlayback]
  );

  // Subtitle editing helpers
  const activeCues =
    subtitlesByScene[activeScene.id] ?? activeScene.defaultSubtitles;

  const updateCue = (cueId: string, patch: Partial<SubtitleCue>) => {
    setSubtitlesByScene((prev) => {
      const current = prev[activeScene.id] ?? activeScene.defaultSubtitles;
      return {
        ...prev,
        [activeScene.id]: current.map((c) =>
          c.id === cueId ? { ...c, ...patch } : c
        ),
      };
    });
  };

  const addCue = () => {
    setSubtitlesByScene((prev) => {
      const current = prev[activeScene.id] ?? activeScene.defaultSubtitles;
      const lastEnd = current[current.length - 1]?.endOffsetSec ?? 0;
      const start = Math.min(activeScene.durationSec - 0.5, lastEnd);
      return {
        ...prev,
        [activeScene.id]: [
          ...current,
          {
            id: `${activeScene.id}-cue-${Date.now()}`,
            startOffsetSec: Number(Math.max(0, start).toFixed(1)),
            endOffsetSec: activeScene.durationSec,
            text: "Tambahkan baris takarir...",
          },
        ],
      };
    });
  };

  const deleteCue = (cueId: string) => {
    setSubtitlesByScene((prev) => {
      const current = prev[activeScene.id] ?? activeScene.defaultSubtitles;
      return {
        ...prev,
        [activeScene.id]: current.filter((c) => c.id !== cueId),
      };
    });
  };

  const resetCues = () => {
    setSubtitlesByScene((prev) => ({
      ...prev,
      [activeScene.id]: getDefaultSubtitlesForScene(activeScene.id),
    }));
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(
        formatStoryboardAsText(VIDEO_STORYBOARD_SCENES, subtitlesByScene)
      );
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      setStudioError("Gagal menyalin naskah & takarir ke clipboard.");
    }
  };

  const handleExportMp4 = async () => {
    stopPlayback();
    setStudioError(null);
    setExportedMp4(null);
    try {
      const result = await exportVerticalMp4Video({
        scenes: VIDEO_STORYBOARD_SCENES,
        subtitlesByScene,
        existingAudioBuffers: audioBuffersByScene,
        voiceName: voicePersona.voiceName,
        style: voicePersona.style,
        onProgress: (prog) => setExportProgress(prog),
      });
      setExportedMp4(result);
    } catch (err: unknown) {
      setStudioError(
        err instanceof Error ? err.message : "Gagal mengekspor video MP4 1080×1920."
      );
    } finally {
      setExportProgress(null);
    }
  };

  useEffect(() => {
    const expIso = exportedMp4?.expiresAtIso ?? exportedMp4?.validation.expiresAtIso;
    if (!expIso) {
      setRemainingExpirySec(null);
      return;
    }
    const updateRemaining = () => {
      const diffSec = Math.max(
        0,
        Math.floor((new Date(expIso).getTime() - Date.now()) / 1000)
      );
      setRemainingExpirySec(diffSec);
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [exportedMp4]);

  const handleSaveMp4ToDevice = async () => {
    if (!exportedMp4) return;
    setStudioError(null);
    setIsSavingMp4(true);
    const fileName = "Komatsu-HD785-7-EPC-Hoist-C02-V1.3-MF-C02-AudioQC-Rev3-1080x1920.mp4";
    try {
      const resp = await fetch(`${exportedMp4.downloadUrl}?download=1`);
      if (resp.status === 410 || resp.status === 404) {
        throw new Error(
          "Link unduh MP4 telah kedaluwarsa dan dibersihkan dari server. Silakan jalankan Ekspor MP4 ulang."
        );
      }
      if (!resp.ok) {
        throw new Error("Gagal mengunduh file MP4 dari server.");
      }
      const blob = await resp.blob();
      const savePicker = (
        window as unknown as {
          showSaveFilePicker?: (opts: unknown) => Promise<{
            createWritable: () => Promise<{
              write: (data: Blob) => Promise<void>;
              close: () => Promise<void>;
            }>;
          }>;
        }
      ).showSaveFilePicker;

      if (typeof savePicker === "function") {
        try {
          const handle = await savePicker({
            suggestedName: fileName,
            types: [
              {
                description: "MPEG-4 Video",
                accept: { "video/mp4": [".mp4"] },
              },
            ],
          });
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
          return;
        } catch (pickerErr) {
          if (
            pickerErr instanceof Error &&
            pickerErr.name === "AbortError"
          ) {
            return;
          }
        }
      }

      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch (err: unknown) {
      setStudioError(
        err instanceof Error ? err.message : "Gagal menyimpan file MP4."
      );
    } finally {
      setIsSavingMp4(false);
    }
  };

  const qcChecks = useMemo(
    () =>
      runQualityControlChecks({
        subtitlesByScene,
        audioByScene: audioMetaByScene,
        exportedValidation: exportedMp4?.validation ?? null,
      }),
    [audioMetaByScene, exportedMp4, subtitlesByScene]
  );

  const globalTimeSec = activeScene.startTimeSec + timeInSceneSec;
  const activeAudioMeta = audioMetaByScene[activeScene.id];
  const isAudioOverflow =
    activeAudioMeta &&
    activeAudioMeta.durationSec > activeScene.durationSec;

  return (
    <section
      id="video-edukasi"
      className="rounded-xl border border-slate-800 bg-[#111923] p-5 sm:p-7 space-y-6"
    >
      {/* Studio Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="text-xs font-medium text-amber-400">
            C02 V1.3 Six-Scene Animation Generator · 1080×1920 (9:16) · 30 fps · {C02_TOTAL_DURATION_SEC} Detik
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-100 mt-1">
            Studio Video Edukasi &amp; Ekspor MP4 Terintegrasi
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Pratinjau animasi deterministik 9:16, unggah voice-over atau buat narasi TTS, edit waktu takarir, dan ekspor MP4 H.264/AAC tervalidasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyScript}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-700 bg-[#0B1117] hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap min-h-[42px]"
          >
            {copiedScript ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Naskah Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-300" />
                <span>Salin Naskah &amp; Takarir</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isPreparingAllTts || exportProgress !== null}
            onClick={handlePrepareAllTts}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-amber-500/40 bg-amber-950/20 hover:bg-amber-950/40 disabled:opacity-60 text-amber-200 text-xs font-medium transition-colors whitespace-nowrap min-h-[42px]"
          >
            {isPreparingAllTts ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menyiapkan 6 Audio TTS...</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-amber-400" />
                <span>Siapkan Suara TTS (6 Adegan)</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={exportProgress !== null}
            onClick={handleExportMp4}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap min-h-[42px]"
          >
            {exportProgress !== null ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Ekspor MP4 ({exportProgress.percent}%)</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Ekspor MP4 (1080×1920)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Export Progress Bar */}
      {exportProgress && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-950/20 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-amber-200">
              {exportProgress.statusText}
            </span>
            <span className="font-mono tabular-nums text-amber-300">
              {exportProgress.percent}%
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-[width] duration-200"
              style={{ width: `${exportProgress.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* Exported MP4 Preview & Real FFprobe Validation Card */}
      {exportedMp4 && !exportProgress && (
        <div className="rounded-xl border border-emerald-500/40 bg-[#0B1117] p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-4 flex justify-center">
            <video
              controls
              playsInline
              src={exportedMp4.downloadUrl}
              className="w-full max-w-[230px] aspect-[9/16] rounded-lg border border-slate-700 bg-black"
            />
          </div>
          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {exportedMp4.validation.passed
                    ? "File MP4 Lolos Validasi FFprobe Ketat (1080×1920 · 30 fps · 2.700 frame · H.264/AAC)"
                    : "File MP4 Gagal Validasi Parameter Wajib"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isSavingMp4 || remainingExpirySec === 0}
                  onClick={handleSaveMp4ToDevice}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 text-xs font-semibold whitespace-nowrap"
                >
                  {isSavingMp4 ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>Simpan MP4 ke Perangkat</span>
                </button>
                <a
                  href={`${exportedMp4.downloadUrl}?download=1`}
                  download="Komatsu-HD785-7-EPC-Hoist-C02-V1.3-MF-C02-AudioQC-Rev3-1080x1920.mp4"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-950/30 hover:bg-emerald-950/50 text-emerald-200 text-xs font-medium whitespace-nowrap"
                >
                  <span>Unduh Link Langsung</span>
                </a>
              </div>
            </div>

            <div className="rounded border border-sky-500/40 bg-sky-950/20 px-3 py-2 text-[11px] font-mono text-sky-200 flex flex-wrap items-center justify-between gap-2">
              <span>
                MASA BERLAKU LINK UNDUH ({exportedMp4.ttlMinutes ?? exportedMp4.validation.ttlMinutes ?? 30} MENIT):{" "}
                {remainingExpirySec === null
                  ? "Segera simpan file MP4 sebelum sesi dibersihkan otomatis."
                  : remainingExpirySec > 0
                    ? `Tersisa ${formatClock(remainingExpirySec)} sebelum pembersihan otomatis sesi server.`
                    : "Link unduh telah kedaluwarsa dan dibersihkan. Silakan ekspor ulang jika belum tersimpan."}
              </span>
              {(exportedMp4.expiresAtIso ?? exportedMp4.validation.expiresAtIso) && (
                <span className="text-sky-300">
                  Kedaluwarsa: {new Date(exportedMp4.expiresAtIso ?? exportedMp4.validation.expiresAtIso ?? "").toLocaleTimeString("id-ID")}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
              <div className="rounded border border-slate-800 bg-[#111923] p-2.5">
                <div className="text-slate-400">Resolusi &amp; Frame</div>
                <div className="text-slate-100 font-semibold mt-0.5">
                  {exportedMp4.validation.width}×{exportedMp4.validation.height} ·{" "}
                  {exportedMp4.validation.videoFrameCount ?? 0}/2700
                </div>
                <div className="text-[10px] text-emerald-300 mt-0.5">
                  Hilang: {exportedMp4.validation.missingFrames ?? 0} · Dup: {exportedMp4.validation.duplicateFrames ?? 0}
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#111923] p-2.5">
                <div className="text-slate-400">Frame Rate</div>
                <div className="text-slate-100 font-semibold mt-0.5">
                  {exportedMp4.validation.fps} / {exportedMp4.validation.avgFps ?? exportedMp4.validation.fps} fps (CFR)
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#111923] p-2.5">
                <div className="text-slate-400">Durasi V / A &amp; Ukuran</div>
                <div className="text-slate-100 font-semibold mt-0.5">
                  {exportedMp4.validation.durationSec.toFixed(2)}s / {(exportedMp4.validation.audioDurationSec ?? 0).toFixed(2)}s
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {(exportedMp4.validation.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#111923] p-2.5">
                <div className="text-slate-400">Codec Video &amp; Audio</div>
                <div className="text-slate-100 font-semibold mt-0.5">
                  {exportedMp4.validation.videoCodec.toUpperCase()} /{" "}
                  {exportedMp4.validation.hasAudio
                    ? exportedMp4.validation.audioCodec.toUpperCase()
                    : "TIDAK ADA"}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {exportedMp4.validation.audioSampleRate ?? 0} Hz · {exportedMp4.validation.audioChannels ?? 0} ch
                </div>
              </div>
            </div>

            {exportedMp4.validation.sha256 && (
              <div className="rounded border border-slate-800 bg-[#111923] px-3 py-2 text-[11px] font-mono text-slate-300 break-all">
                <span className="text-slate-400">SHA-256 MP4: </span>
                <span className="text-emerald-300">{exportedMp4.validation.sha256}</span>
              </div>
            )}

            <div className="rounded border border-amber-500/40 bg-amber-950/20 px-3 py-2 text-[11px] font-mono text-amber-200">
              HQ GOVERNANCE: File diserahkan untuk audit HQ · FINAL APPROVAL: ON HOLD · AGENT 06 HANDOVER &amp; PUBLICATION: HOLD
            </div>
          </div>
        </div>
      )}

      {studioError && (
        <div className="rounded-lg border border-red-500/40 bg-red-950/30 p-3.5 flex items-start gap-2.5 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{studioError}</span>
        </div>
      )}

      {/* 6-Scene 90-Second Timeline Bar */}
      <div className="rounded-lg border border-slate-800 bg-[#0B1117] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
          <span className="text-amber-400 font-semibold">
            TIMELINE C02 V1.3 (90 DETIK) · POSISI {formatClock(globalTimeSec)} / 01:30
          </span>
          <span className="text-slate-400">
            Audio Terpasang:{" "}
            {
              VIDEO_STORYBOARD_SCENES.filter(
                (s) => (audioMetaByScene[s.id]?.sourceType ?? "none") !== "none"
              ).length
            }
            /6 Adegan
          </span>
        </div>
        <div className="flex w-full gap-1">
          {VIDEO_STORYBOARD_SCENES.map((s, idx) => {
            const widthPct = (s.durationSec / C02_TOTAL_DURATION_SEC) * 100;
            const isActive = idx === activeSceneIndex;
            const hasAudio =
              (audioMetaByScene[s.id]?.sourceType ?? "none") !== "none";
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  stopPlayback();
                  onSelectSceneIndex(idx);
                }}
                style={{ width: `${widthPct}%` }}
                className={`text-left px-2 py-2 rounded border transition-colors min-h-[42px] overflow-hidden ${
                  isActive
                    ? "border-amber-500 bg-amber-500/15 text-amber-200"
                    : "border-slate-800 bg-[#111923] text-slate-300 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                  <span>S{s.sceneNumber}</span>
                  <span>{s.durationSec}s</span>
                </div>
                <div className="text-[10px] truncate text-slate-400 mt-0.5">
                  {hasAudio
                    ? audioMetaByScene[s.id].sourceType === "uploaded"
                      ? "VO Upload"
                      : "TTS Siap"
                    : "Belum Ada Audio"}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Left 9:16 Live Preview (5 cols) + Right Editor / QC Tabs (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: 9:16 Portrait Canvas Preview + Transport */}
        <div className="lg:col-span-5 space-y-3">
          <div className="rounded-xl border border-slate-800 bg-[#0B1117] p-4 flex flex-col items-center gap-3">
            <div className="w-full flex items-center justify-between text-xs font-mono text-slate-400">
              <span className="flex items-center gap-1.5 text-amber-400">
                <Film className="w-3.5 h-3.5" />
                <span>PRATINJAU 9:16 (1080×1920)</span>
              </span>
              <span>
                Adegan {activeScene.sceneNumber} · {timeInSceneSec.toFixed(1)}s /{" "}
                {activeScene.durationSec}s
              </span>
            </div>

            <canvas
              ref={previewCanvasRef}
              width={1080}
              height={1920}
              className="w-full max-w-[320px] aspect-[9/16] rounded-lg border border-slate-800 bg-[#090E14]"
              aria-label={`Pratinjau vertikal 9:16 Adegan ${activeScene.sceneNumber}`}
            />

            {/* Scene Scrub Slider */}
            <input
              type="range"
              aria-label="Geser posisi waktu dalam adegan"
              min={0}
              max={activeScene.durationSec}
              step={0.1}
              value={timeInSceneSec}
              onChange={(e) => {
                if (isPlayingPreview) stopPlayback();
                setTimeInSceneSec(Number(e.target.value));
              }}
              className="w-full max-w-[320px] precision-slider"
            />

            {/* Transport Buttons */}
            <div className="w-full max-w-[320px] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isLoadingSceneAudio === activeScene.id}
                  onClick={() => {
                    if (isPlayingPreview) {
                      stopPlayback();
                    } else {
                      startScenePlayback(activeSceneIndex, isSequenceMode);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-semibold min-h-[40px] whitespace-nowrap"
                >
                  {isLoadingSceneAudio === activeScene.id ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Memuat...</span>
                    </>
                  ) : isPlayingPreview ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Hentikan</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Putar Pratinjau</span>
                    </>
                  )}
                </button>

                {isPlayingPreview && (
                  <button
                    type="button"
                    aria-label="Stop"
                    onClick={stopPlayback}
                    className="p-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 min-h-[40px] min-w-[40px] flex items-center justify-center"
                  >
                    <Square className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Adegan sebelumnya"
                  disabled={activeSceneIndex === 0}
                  onClick={() => {
                    stopPlayback();
                    onSelectSceneIndex(Math.max(0, activeSceneIndex - 1));
                  }}
                  className="p-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 min-h-[40px] min-w-[40px] flex items-center justify-center"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Adegan berikutnya"
                  disabled={activeSceneIndex === VIDEO_STORYBOARD_SCENES.length - 1}
                  onClick={() => {
                    stopPlayback();
                    onSelectSceneIndex(
                      Math.min(
                        VIDEO_STORYBOARD_SCENES.length - 1,
                        activeSceneIndex + 1
                      )
                    );
                  }}
                  className="p-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 min-h-[40px] min-w-[40px] flex items-center justify-center"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <label className="w-full max-w-[320px] inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isSequenceMode}
                onChange={() => setIsSequenceMode((prev) => !prev)}
                className="w-4 h-4 rounded border-slate-600 bg-slate-800 accent-amber-500"
              />
              <span>Lanjut otomatis ke adegan berikutnya</span>
            </label>
          </div>
        </div>

        {/* RIGHT: Tabbed Controls (6-Scene + VO Manager | Subtitle Timing Editor | QC Validation) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Segmented Tab Switcher */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 p-1 rounded-lg bg-[#0B1117] border border-slate-800">
            <button
              type="button"
              onClick={() => setEditorTab("scenes")}
              className={`py-2.5 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] ${
                editorTab === "scenes"
                  ? "bg-amber-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              6 Adegan &amp; Voice-Over
            </button>
            <button
              type="button"
              onClick={() => setEditorTab("subtitles")}
              className={`py-2.5 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] ${
                editorTab === "subtitles"
                  ? "bg-amber-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Takarir Adegan {activeScene.sceneNumber}
            </button>
            <button
              type="button"
              onClick={() => setEditorTab("qc")}
              className={`py-2.5 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] ${
                editorTab === "qc"
                  ? "bg-amber-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Validasi QC ({qcChecks.filter((c) => c.passed).length}/{qcChecks.length})
            </button>
          </div>

          {/* TAB 1: 6 SCENES + VO UPLOAD & TTS */}
          {editorTab === "scenes" && (
            <div className="space-y-3">
              {VIDEO_STORYBOARD_SCENES.map((scene, idx) => {
                const isSelected = idx === activeSceneIndex;
                const meta = audioMetaByScene[scene.id];
                const overflow =
                  meta && meta.durationSec > scene.durationSec;

                return (
                  <div
                    key={scene.id}
                    onClick={() => {
                      stopPlayback();
                      onSelectSceneIndex(idx);
                    }}
                    className={`rounded-lg border p-3.5 cursor-pointer transition-colors space-y-2.5 ${
                      isSelected
                        ? "border-amber-500/70 bg-[#15202D]"
                        : "border-slate-800 bg-[#0B1117] hover:border-slate-700"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-mono text-slate-400">
                          Adegan {scene.sceneNumber} · {scene.durationSec} dtk ({scene.startTimeSec}–
                          {scene.startTimeSec + scene.durationSec}s) · {scene.evidenceTag}
                        </div>
                        <h3 className="text-sm font-semibold text-slate-100 mt-0.5">
                          {scene.title}
                        </h3>
                      </div>

                      <div
                        className="flex flex-wrap items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-200 cursor-pointer whitespace-nowrap">
                          <Upload className="w-3.5 h-3.5 text-sky-400" />
                          <span>Unggah VO</span>
                          <input
                            type="file"
                            accept="audio/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleUploadVoFile(scene, file);
                              e.target.value = "";
                            }}
                          />
                        </label>

                        <button
                          type="button"
                          disabled={isLoadingSceneAudio === scene.id}
                          onClick={() => generateTtsForScene(scene)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-[11px] font-medium text-amber-300 whitespace-nowrap"
                        >
                          {isLoadingSceneAudio === scene.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          <span>TTS</span>
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      “{scene.narrationScript}”
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono pt-1 border-t border-slate-800/60">
                      <span
                        className={
                          overflow
                            ? "text-amber-300"
                            : meta
                              ? "text-emerald-300"
                              : "text-slate-500"
                        }
                      >
                        {meta
                          ? meta.sourceType === "uploaded"
                            ? `VO: ${meta.fileName} (${meta.durationSec}s / ${scene.durationSec}s)`
                            : `Gemini TTS (${voicePersona.voiceName}): ${meta.durationSec}s / ${scene.durationSec}s`
                          : "Audio belum disiapkan (Klik Unggah VO atau TTS)"}
                      </span>
                      {overflow && (
                        <span className="text-amber-400">
                          Melebihi {scene.durationSec}s (tidak dipercepat otomatis)
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: SUBTITLE & TIMING EDITOR */}
          {editorTab === "subtitles" && (
            <div className="rounded-lg border border-slate-800 bg-[#0B1117] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    Editor Takarir Ringkas (Maks. 2 Baris) — Adegan {activeScene.sceneNumber} ({activeScene.durationSec} detik)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Gunakan takarir inti narasi (≤ 85 karakter / maks. 2 baris) yang sinkron dengan audio; hindari menyalin naskah dubbing utuh.
                  </p>
                  {activeAudioMeta && (
                    <div
                      className={`text-[11px] font-mono mt-1 ${
                        isAudioOverflow ? "text-amber-300" : "text-emerald-300"
                      }`}
                    >
                      Durasi audio aktif: {activeAudioMeta.durationSec}s / Target adegan{" "}
                      {activeScene.durationSec}s
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={resetCues}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Takarir</span>
                  </button>
                  <button
                    type="button"
                    onClick={addCue}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Baris</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
                {activeCues.map((cue, idx) => (
                  <div
                    key={cue.id}
                    className="rounded-lg border border-slate-800 bg-[#111923] p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-mono text-amber-400">
                        Baris #{idx + 1} ·{" "}
                        <span
                          className={
                            cue.text.trim().length > 85
                              ? "text-red-400"
                              : "text-slate-400"
                          }
                        >
                          {cue.text.trim().length}/85 kar
                        </span>
                      </span>
                      <div className="flex items-center gap-2 text-xs font-mono">
                        <label className="flex items-center gap-1 text-slate-400">
                          <span>Mulai(s):</span>
                          <input
                            type="number"
                            min={0}
                            max={activeScene.durationSec}
                            step={0.1}
                            value={cue.startOffsetSec}
                            onChange={(e) =>
                              updateCue(cue.id, {
                                startOffsetSec: Math.max(
                                  0,
                                  Math.min(activeScene.durationSec, Number(e.target.value))
                                ),
                              })
                            }
                            className="w-16 px-2 py-1 rounded border border-slate-700 bg-[#0B1117] text-slate-100 text-xs"
                          />
                        </label>
                        <label className="flex items-center gap-1 text-slate-400">
                          <span>Selesai(s):</span>
                          <input
                            type="number"
                            min={0}
                            max={activeScene.durationSec}
                            step={0.1}
                            value={cue.endOffsetSec}
                            onChange={(e) =>
                              updateCue(cue.id, {
                                endOffsetSec: Math.max(
                                  0,
                                  Math.min(activeScene.durationSec, Number(e.target.value))
                                ),
                              })
                            }
                            className="w-16 px-2 py-1 rounded border border-slate-700 bg-[#0B1117] text-slate-100 text-xs"
                          />
                        </label>
                        <button
                          type="button"
                          aria-label="Hapus baris takarir"
                          onClick={() => deleteCue(cue.id)}
                          className="p-1.5 rounded border border-slate-700 hover:border-red-500/60 text-slate-400 hover:text-red-300"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={cue.text}
                      onChange={(e) => updateCue(cue.id, { text: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0B1117] px-3 py-2 text-xs sm:text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: TECHNICAL, VISUAL, EVIDENCE & VIDEO QC CHECKLIST */}
          {editorTab === "qc" && (
            <div className="rounded-lg border border-slate-800 bg-[#0B1117] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <h3 className="text-sm font-semibold text-slate-100">
                    Quality Control &amp; Validation Gate (MF-AI-STUDIO-FTQ-001)
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-amber-300">
                  FINAL HQ APPROVAL: ON HOLD · NO PUBLICATION
                </span>
              </div>

              <div className="space-y-2">
                {qcChecks.map((check) => (
                  <div
                    key={check.id}
                    className="rounded-lg border border-slate-800 bg-[#111923] p-3 flex items-start gap-3"
                  >
                    {check.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100">
                          {check.label}
                        </span>
                        <span
                          className={`text-[11px] font-mono font-semibold ${
                            check.passed ? "text-emerald-300" : "text-amber-300"
                          }`}
                        >
                          {check.category} · {check.passed ? "PASS" : "PENDING"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{check.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
