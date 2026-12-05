import React from "react";
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
  Wrench,
} from "lucide-react";
import {
  LAYER_DETAILS,
  LayerId,
  VOICE_PERSONAS,
} from "../data/hd785SystemData";
import { HYDRAULIC_SAFETY_BOUNDARIES } from "../config/hd785Geometry";

interface LayerInspectorProps {
  selectedLayer: LayerId;
  onSelectLayer: (layer: LayerId) => void;
  selectedPersonaId: string;
  onSelectPersonaId: (id: string) => void;
  tts: {
    isLoading: boolean;
    isPlaying: boolean;
    activeTrackId: string | null;
    currentTime: number;
    duration: number;
    error: string | null;
  };
  onPlayLayerAudio: (layerId: LayerId, forceRefresh?: boolean) => void;
  onTogglePlayPause: () => void;
  onStopAudio: () => void;
}

const LAYER_TABS: { id: LayerId; label: string }[] = [
  { id: "overview", label: "Sintesis 3 Layer" },
  { id: "layer1", label: "01. Kontrol Elektronik" },
  { id: "layer2", label: "02. EPC Valve & Pilot" },
  { id: "layer3", label: "03. Hidrolik Utama" },
];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const LayerInspector: React.FC<LayerInspectorProps> = ({
  selectedLayer,
  onSelectLayer,
  selectedPersonaId,
  onSelectPersonaId,
  tts,
  onPlayLayerAudio,
  onTogglePlayPause,
  onStopAudio,
}) => {
  const detail = LAYER_DETAILS[selectedLayer];
  const isCurrentTrackActive = tts.activeTrackId === `layer-${selectedLayer}`;
  const isCurrentPlaying = isCurrentTrackActive && tts.isPlaying;
  const isCurrentLoading = isCurrentTrackActive && tts.isLoading;

  const progressPct =
    isCurrentTrackActive && tts.duration > 0
      ? Math.min(100, (tts.currentTime / tts.duration) * 100)
      : 0;

  return (
    <section
      id="lapisan"
      className="rounded-xl border border-slate-800 bg-[#111923] p-5 sm:p-7 space-y-6"
    >
      {/* Top Tab Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <span className="text-xs font-medium text-amber-400">
            Bedah Teknis &amp; Narasi Suara Instruktur
          </span>
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-100 mt-1">
            Memahami Peran Tiap Layer Secara Mendalam
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Pilih Lapisan Sistem"
          className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B1117] border border-slate-800"
        >
          {LAYER_TABS.map((tab) => {
            const active = selectedLayer === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => onSelectLayer(tab.id)}
                className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                  active
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-300 hover:text-white hover:bg-slate-800/80"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        {/* Left: Engineering Breakdown (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-sky-400">
              <span>{detail.indexLabel}</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400">{detail.sourceCitation}</span>
            </div>
            <h3 className="text-lg sm:text-xl font-semibold text-slate-100 mt-1">
              {detail.title}
            </h3>
            <p className="text-sm text-slate-400 mt-1">{detail.subtitle}</p>
            <p className="text-sm sm:text-[15px] text-slate-200 leading-relaxed mt-3">
              {detail.roleSummary}
            </p>
          </div>

          {/* Input -> Process -> Output Chain */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-lg border border-slate-800 bg-[#0B1117] p-3.5">
              <div className="text-xs font-semibold text-slate-400">
                1. Masukan (Input)
              </div>
              <p className="text-xs sm:text-sm text-slate-200 mt-1.5 leading-relaxed">
                {detail.signalFlow.input}
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0B1117] p-3.5">
              <div className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                <span>2. Proses Modulasi</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-200 mt-1.5 leading-relaxed">
                {detail.signalFlow.process}
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0B1117] p-3.5">
              <div className="text-xs font-semibold text-emerald-400">
                3. Keluaran (Output)
              </div>
              <p className="text-xs sm:text-sm text-slate-200 mt-1.5 leading-relaxed">
                {detail.signalFlow.output}
              </p>
            </div>
          </div>

          {/* Component & Technical Specification Table */}
          <div>
            <h4 className="text-sm font-semibold text-slate-200 mb-2.5">
              Komponen Kunci &amp; Parameter Spesifikasi
            </h4>
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0B1117] text-xs font-semibold text-slate-400">
                    <th className="py-2.5 px-3.5">Komponen / Lapisan</th>
                    <th className="py-2.5 px-3.5">Fungsi Utama</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Klasifikasi</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Referensi / Nilai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-xs sm:text-sm">
                  {detail.keyComponents.map((comp) => (
                    <tr key={comp.name} className="bg-[#0E151E]">
                      <td className="py-3 px-3.5 font-semibold text-slate-100">
                        {comp.name}
                      </td>
                      <td className="py-3 px-3.5 text-slate-300 leading-snug">
                        {comp.functionDesc}
                      </td>
                      <td className="py-3 px-3.5 font-mono text-xs text-sky-300 whitespace-nowrap">
                        {comp.classification}
                      </td>
                      <td className="py-3 px-3.5 font-mono text-xs tabular-nums text-amber-300 whitespace-nowrap">
                        {comp.nominalSpec}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Diagnostic Rule + Hydraulic Safety Boundaries */}
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-800 bg-[#0B1117] p-4 flex items-start gap-3">
              <Wrench className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-semibold text-sky-300">
                  Aturan Diagnosis Lapangan (Urutan Prosedur OEM)
                </div>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                  {detail.diagnosticRule}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-red-500/30 bg-[#0B1117] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Batas Keselamatan Pengukuran &amp; Pengujian Hidrolik</span>
              </div>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-300 list-disc pl-4 leading-snug">
                {HYDRAULIC_SAFETY_BOUNDARIES.map((rule, idx) => (
                  <li key={idx}>{rule}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Right: Indonesian Gemini TTS Audio Studio (5 cols) */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0B1117] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />
                <h4 className="text-sm font-semibold text-slate-100">
                  Audio Instruktur Bahasa Indonesia
                </h4>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                Karakter: Tegas &amp; Edukatif
              </span>
            </div>

            {/* Voice Persona Selector */}
            <div>
              <div className="text-xs font-medium text-slate-400 mb-1.5">
                Karakter Vokal Instruktur
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#111923] border border-slate-800">
                {VOICE_PERSONAS.map((persona) => {
                  const active = selectedPersonaId === persona.id;
                  return (
                    <button
                      key={persona.id}
                      type="button"
                      onClick={() => onSelectPersonaId(persona.id)}
                      className={`py-2 px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap truncate ${
                        active
                          ? "bg-slate-700 text-white"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {persona.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Playback Controls */}
            <div className="rounded-lg border border-slate-800 bg-[#111923] p-3.5 space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isCurrentLoading}
                  onClick={() => {
                    if (isCurrentTrackActive) {
                      onTogglePlayPause();
                    } else {
                      onPlayLayerAudio(selectedLayer);
                    }
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-semibold transition-colors min-h-[42px] whitespace-nowrap"
                >
                  {isCurrentLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Membuat Audio...</span>
                    </>
                  ) : isCurrentPlaying ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <span>Jeda Narasi</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Putar Penjelasan {detail.indexLabel}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  title="Putar ulang dari awal"
                  aria-label="Putar ulang narasi"
                  disabled={isCurrentLoading}
                  onClick={() => onPlayLayerAudio(selectedLayer, true)}
                  className="p-2.5 rounded-lg border border-slate-700 bg-slate-800/70 hover:bg-slate-700 text-slate-200 transition-colors min-h-[42px] min-w-[42px] flex items-center justify-center"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                {isCurrentTrackActive && (
                  <button
                    type="button"
                    title="Hentikan audio"
                    aria-label="Hentikan audio"
                    onClick={onStopAudio}
                    className="p-2.5 rounded-lg border border-slate-700 bg-slate-800/70 hover:bg-slate-700 text-slate-200 transition-colors min-h-[42px] min-w-[42px] flex items-center justify-center"
                  >
                    <Square className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 transition-[width] duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                  <span>
                    {isCurrentTrackActive ? formatTime(tts.currentTime) : "00:00"}
                  </span>
                  <span>
                    {isCurrentTrackActive && tts.duration > 0
                      ? formatTime(tts.duration)
                      : "Siap diputar"}
                  </span>
                </div>
              </div>

              {tts.error && (
                <div className="rounded-md border border-red-500/40 bg-red-950/40 p-2.5 flex items-start gap-2 text-xs text-red-200">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{tts.error}</span>
                </div>
              )}
            </div>

            {/* Verbatim Transcript */}
            <div>
              <div className="text-xs font-medium text-slate-400 mb-1.5">
                Naskah Penjelasan ({detail.indexLabel})
              </div>
              <div className="rounded-lg border border-slate-800/80 bg-[#111923] p-3.5 max-h-64 overflow-y-auto">
                <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed">
                  {detail.narrationScript}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
