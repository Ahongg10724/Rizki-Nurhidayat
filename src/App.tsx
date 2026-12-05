import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  Film,
  Loader2,
  Pause,
  Truck,
  Volume2,
  Wrench,
} from "lucide-react";
import { ControlDeck } from "./components/ControlDeck";
import { EvidenceRegisterPanel } from "./components/EvidenceRegisterPanel";
import { LayerInspector } from "./components/LayerInspector";
import { ThreeLayerSchematic } from "./components/ThreeLayerSchematic";
import { VideoStoryboardStudio } from "./components/VideoStoryboardStudio";
import {
  buildLiveStateNarration,
  computeSystemTelemetry,
  HQ_SIMULATION_DISCLAIMER,
  LAYER_DETAILS,
  LayerId,
  SimulationInput,
  VOICE_PERSONAS,
} from "./data/hd785SystemData";
import { VIDEO_STORYBOARD_SCENES } from "./data/videoStoryboardData";
import { useGeminiTts } from "./hooks/useGeminiTts";

const DEFAULT_INPUT: SimulationInput = {
  lever: "RAISE",
  leverOpeningPct: 85,
  engineRpm: 1900,
  payloadTons: 70,
  bodyAngleDeg: 18,
  fault: "NONE",
};

const TROUBLESHOOTING_MATRIX = [
  {
    id: "fault-open-row",
    symptom: "Tuas digerakkan, namun jalur kontrol HEPC ke Hoist EPC Valve terputus (Simulasi)",
    suspectedLayer: "Layer 01 · Electrical Control",
    rootCause:
      "Urutan OEM: (1) Pastikan unit rata, parking brake & chock terpasang; (2) Periksa potentiometer tuas (2 sinyal berlawanan — jangan campur dengan Body Positioner Sensor), Monitor Code 45600 (0–1000 mA display ref.), dan failure code menuju HEPC/HSOL (SEN05917-03 & SEN05943-01).",
    applyPatch: {
      lever: "RAISE" as const,
      leverOpeningPct: 100,
      engineRpm: 1900,
      fault: "EPC_OPEN_CIRCUIT" as const,
    },
  },
  {
    id: "fault-pilot-row",
    symptom: "Sinyal kontrol aktif, namun tekanan acuan EPC turun di bawah standar 2,6–3,4 MPa (Simulasi)",
    suspectedLayer: "Layer 02 · EPC Valve (Audit P2 · PARTIAL)",
    rootCause:
      "Referensi SEN05927-01 p. 14: 2,6±0,49 MPa (@650 rpm low idle) & 3,4±0,49 MPa (@2,250 rpm high idle) pada suhu oli 50–80 °C. Port P2 = pick-up port (bukan output pilot); pencocokan P2 terhadap oil pressure testing plug (2) SEN05929-06 berstatus PARTIAL / REQUIRES VERIFICATION — jangan nyatakan identik tanpa bukti diagram OEM.",
    applyPatch: {
      lever: "RAISE" as const,
      leverOpeningPct: 100,
      engineRpm: 1900,
      fault: "PILOT_PRESSURE_DROP" as const,
    },
  },
  {
    id: "raise-lower-ab-row",
    symptom: "Pemisahan Port Eksternal A/B (V0.6) vs Chamber Internal A/B pada mode LOWER (p. 35)",
    suspectedLayer: "Layer 03 · Main Hydraulic (PARTIAL / VERIFY p. 35)",
    rootCause:
      "Mode RAISE: suplai Port P → Port Eksternal B (Bottom End) & return Port Eksternal A (Head End) → T. Pada mode LOWER, Port Eksternal A/B dipisahkan tegas dari Chamber Internal A/B (SEN05913-00 p. 35) — pencocokan jalur supply/return LOWER berstatus PARTIAL / REQUIRES VERIFICATION sampai gambar OEM p. 35 diverifikasi.",
    applyPatch: {
      lever: "LOWER" as const,
      leverOpeningPct: 100,
      engineRpm: 1200,
      bodyAngleDeg: 35,
      payloadTons: 0,
      fault: "NONE" as const,
    },
  },
  {
    id: "float-std-row",
    symptom: "Evaluasi fungsi FLOAT (SEN05913-00 p. 34) & standar waktu turun bak",
    suspectedLayer: "Layer 02 + 03 · FLOAT Chamber C/D/B/H",
    rootCause:
      "OEM FACT (SEN05913-00 p. 34): Chamber C terhubung ke D, B & H terhubung ke D, oli steering mengalir melalui C/B menuju hoist cylinder, sebagian aliran C/D ke steering oil cooler, serta sisi head & bottom saling terhubung (cylinder bebas bergerak). Panah eksternal A/B tidak digambar. Standar turun OEM: 14±1,5s @ 650 rpm, FLOAT, oli 50–80 °C.",
    applyPatch: {
      lever: "FLOAT" as const,
      leverOpeningPct: 100,
      engineRpm: 650,
      bodyAngleDeg: 35,
      payloadTons: 0,
      fault: "NONE" as const,
    },
  },
];

export default function App() {
  const [input, setInput] = useState<SimulationInput>(DEFAULT_INPUT);
  const [autoAnimateBody, setAutoAnimateBody] = useState<boolean>(true);
  const [selectedLayer, setSelectedLayer] = useState<LayerId>("overview");
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>(
    VOICE_PERSONAS[0].id
  );
  const [heroImgError, setHeroImgError] = useState(false);
  const [activeSceneIndex, setActiveSceneIndex] = useState<number>(0);

  const activePersona = useMemo(
    () =>
      VOICE_PERSONAS.find((p) => p.id === selectedPersonaId) ??
      VOICE_PERSONAS[0],
    [selectedPersonaId]
  );

  const tts = useGeminiTts();
  const telemetry = useMemo(() => computeSystemTelemetry(input), [input]);

  // Smooth real-time dump body kinematic loop (interactive simulator mode)
  useEffect(() => {
    if (!autoAnimateBody || telemetry.cylinderTargetVelocityDegPerSec === 0) {
      return;
    }

    let frameId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      setInput((prev) => {
        const nextAngle = Math.max(
          0,
          Math.min(
            49,
            prev.bodyAngleDeg + telemetry.cylinderTargetVelocityDegPerSec * dt
          )
        );
        if (Math.abs(nextAngle - prev.bodyAngleDeg) < 0.001) {
          return prev;
        }
        return { ...prev, bodyAngleDeg: Number(nextAngle.toFixed(2)) };
      });

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [autoAnimateBody, telemetry.cylinderTargetVelocityDegPerSec]);

  const handleChangeInput = (patch: Partial<SimulationInput>) => {
    setInput((prev) => ({ ...prev, ...patch }));
  };

  const handleReset = () => {
    setInput(DEFAULT_INPUT);
    setAutoAnimateBody(true);
  };

  const handleSelectSceneIndex = (index: number) => {
    const scene = VIDEO_STORYBOARD_SCENES[index];
    if (!scene) return;
    setActiveSceneIndex(index);
    setSelectedLayer(scene.layerFocus);
    setInput(scene.simulationState);
  };

  const handlePlayLayerAudio = (layerId: LayerId, forceRefresh = false) => {
    const detail = LAYER_DETAILS[layerId];
    tts.playTrack({
      trackId: `layer-${layerId}`,
      text: detail.narrationScript,
      voiceName: activePersona.voiceName,
      style: activePersona.style,
      forceRefresh,
    });
  };

  const handlePlayLiveStateNarration = () => {
    const script = buildLiveStateNarration(input, telemetry);
    tts.playTrack({
      trackId: "live-state",
      text: script,
      voiceName: activePersona.voiceName,
      style: activePersona.style,
      forceRefresh: true,
    });
  };

  const isOverviewAudioPlaying =
    tts.activeTrackId === "layer-overview" && tts.isPlaying;
  const isOverviewAudioLoading =
    tts.activeTrackId === "layer-overview" && tts.isLoading;

  return (
    <div className="min-h-screen bg-[#0B1117] text-slate-100 flex flex-col">
      {/* TOP BAR CONTRACT: 1-line wordmark — 5 concise nav links — 1 primary CTA */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0B1117]/95 backdrop-blur-sm">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#ringkasan"
            className="text-base sm:text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
          >
            HD785-7 Hoist &amp; EPC
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            <a
              href="#simulasi"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Simulasi
            </a>
            <a
              href="#video-edukasi"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Studio MP4
            </a>
            <a
              href="#evidence-register"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Evidence
            </a>
            <a
              href="#lapisan"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Analisis Layer
            </a>
            <a
              href="#gangguan"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Studi Kasus
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              disabled={isOverviewAudioLoading}
              onClick={() => handlePlayLayerAudio("overview")}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {isOverviewAudioLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Memuat Audio...</span>
                </>
              ) : isOverviewAudioPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Jeda Narasi</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Putar Narasi Penuh</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        {/* HERO SECTION */}
        <section id="ringkasan" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="text-xs font-medium text-slate-400">
                  Komatsu HD785-7 (SEN05900-10 SN 30001+) <span aria-hidden="true">·</span> Integrated AI Video Studio <span aria-hidden="true">·</span> C02 V1.3
                </div>

                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-50 leading-tight [text-wrap:balance]">
                  Hubungan Sistem EPC Valve dengan Hoist pada Komatsu HD785-7
                </h1>

                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                  Sistem kerja terpadu yang menggabungkan simulator 3-layer terkalibrasi referensi{" "}
                  <strong className="text-amber-300 font-semibold">Shop Manual SEN05900-10</strong>,
                  generator animasi 6 adegan (90 detik), integrasi voice-over &amp; takarir, serta ekspor{" "}
                  <strong className="text-slate-100 font-semibold">MP4 1080×1920 @ 30 fps</strong> dengan kendali mutu bukti teknis.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#video-edukasi"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-100 hover:bg-white text-slate-950 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap min-h-[42px]"
                >
                  <Film className="w-4 h-4" />
                  <span>Buka Studio Video MP4 (9:16)</span>
                </a>
                <a
                  href="#simulasi"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-amber-500/50 bg-amber-950/20 hover:bg-amber-950/40 text-amber-200 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap min-h-[42px]"
                >
                  <span>Eksplorasi Simulasi 3 Layer</span>
                  <ArrowDownRight className="w-4 h-4" />
                </a>
                <a
                  href="#evidence-register"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 bg-[#111923] hover:bg-slate-800 text-slate-200 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap min-h-[42px]"
                >
                  <span>Lihat Evidence Register</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="h-full min-h-[240px] rounded-xl overflow-hidden border border-slate-800 bg-[#111923] relative">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/mining_haul_truck_hoist_1796426398197.jpg"
                    alt="Komatsu HD785-7 dengan dump body dan hoist cylinder"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-slate-900 text-slate-400">
                    <Truck className="w-10 h-10 mb-2 text-amber-400" />
                    <span className="text-sm font-medium text-slate-200">
                      Komatsu HD785-7 Hoist System
                    </span>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-4">
                  <div className="text-xs font-medium text-slate-200">
                    Komatsu HD785-7 · Baseline SEN05900-10 (SN 30001 and up)
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column OEM & Controlled Output Specification Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pt-2">
            <div className="rounded-lg border border-slate-800 bg-[#111923] p-4">
              <div className="text-xs text-slate-400">Layer 1 · Monitor 45600 (OEM FACT)</div>
              <div className="text-base sm:text-lg font-semibold font-mono tabular-nums text-amber-300 mt-1">
                0–1000 mA Display Ref.
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#111923] p-4">
              <div className="text-xs text-slate-400">Layer 2 · EPC Root Pressure (OEM FACT)</div>
              <div className="text-base sm:text-lg font-semibold font-mono tabular-nums text-sky-300 mt-1">
                2.6 / 3.4 ± 0.49 MPa
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#111923] p-4">
              <div className="text-xs text-slate-400">Layer 3 · Siklus OEM (SEN05927-01)</div>
              <div className="text-base sm:text-lg font-semibold font-mono tabular-nums text-emerald-300 mt-1">
                13±1.5s Lift / 14±1.5s Float
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#111923] p-4">
              <div className="text-xs text-slate-400">Target Video C02 V1.3 (MP4)</div>
              <div className="text-base sm:text-lg font-semibold font-mono tabular-nums text-slate-100 mt-1">
                1080×1920 · 30 fps · 90s
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-400">{HQ_SIMULATION_DISCLAIMER}</p>
        </section>

        {/* INTERACTIVE 3-LAYER SIMULATOR */}
        <section id="simulasi" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8">
            <ThreeLayerSchematic
              input={input}
              telemetry={telemetry}
              selectedLayer={selectedLayer}
              onSelectLayer={(layer) => setSelectedLayer(layer)}
            />
          </div>

          <div className="lg:col-span-4">
            <ControlDeck
              input={input}
              telemetry={telemetry}
              autoAnimateBody={autoAnimateBody}
              onToggleAutoAnimate={() => setAutoAnimateBody((prev) => !prev)}
              onChangeInput={handleChangeInput}
              onReset={handleReset}
              onPlayLiveNarration={handlePlayLiveStateNarration}
              isLiveNarrationLoading={
                tts.activeTrackId === "live-state" && tts.isLoading
              }
              isLiveNarrationPlaying={
                tts.activeTrackId === "live-state" && tts.isPlaying
              }
            />
          </div>
        </section>

        {/* INTEGRATED C02 V1.3 SIX-SCENE 9:16 STUDIO & MP4 EXPORTER */}
        <VideoStoryboardStudio
          activeSceneIndex={activeSceneIndex}
          onSelectSceneIndex={handleSelectSceneIndex}
          voicePersona={activePersona}
        />

        {/* TECHNICAL EVIDENCE & VALIDATION CONTROL REGISTER */}
        <EvidenceRegisterPanel />

        {/* 3-LAYER DEEP-DIVE & AUDIO NARRATION STUDIO */}
        <LayerInspector
          selectedLayer={selectedLayer}
          onSelectLayer={setSelectedLayer}
          selectedPersonaId={selectedPersonaId}
          onSelectPersonaId={setSelectedPersonaId}
          tts={tts}
          onPlayLayerAudio={handlePlayLayerAudio}
          onTogglePlayPause={tts.togglePlayPause}
          onStopAudio={tts.stop}
        />

        {/* DIAGNOSTIC STUDY CASES */}
        <section
          id="gangguan"
          className="rounded-xl border border-slate-800 bg-[#111923] p-5 sm:p-7 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-400 shrink-0" />
              <h2 className="text-lg sm:text-xl font-semibold text-slate-100">
                Studi Kasus &amp; Uji Skenario Antar-Layer
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              Klik skenario untuk menguji langsung pada simulator di atas
            </span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0B1117] text-xs font-semibold text-slate-400">
                  <th className="py-3 px-4">Skenario / Kondisi</th>
                  <th className="py-3 px-4 whitespace-nowrap">Layer Terkait</th>
                  <th className="py-3 px-4">Catatan Teknis &amp; Referensi OEM</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Aksi Simulasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs sm:text-sm">
                {TROUBLESHOOTING_MATRIX.map((row) => (
                  <tr key={row.id} className="bg-[#0E151E] hover:bg-[#141E2B] transition-colors">
                    <td className="py-3.5 px-4 font-medium text-slate-100">
                      {row.symptom}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-sky-300 whitespace-nowrap">
                      {row.suspectedLayer}
                    </td>
                    <td className="py-3.5 px-4 text-slate-300 leading-snug">
                      {row.rootCause}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <a
                        href="#simulasi"
                        onClick={() => handleChangeInput(row.applyPatch)}
                        className="inline-flex items-center px-3 py-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-amber-500 hover:text-slate-950 hover:border-amber-500 text-xs font-semibold text-slate-200 transition-colors"
                      >
                        Uji Kasus
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-6 mt-6">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            MECHANIC FIELD ACADEMY · HD785-7 Hoist &amp; EPC Studio (Baseline SEN05900-10)
          </span>
          <span>
            Understand the Machine. Master the System.
          </span>
        </div>
      </footer>
    </div>
  );
}
