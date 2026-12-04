import React from "react";
import {
  AlertTriangle,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  Loader2,
} from "lucide-react";
import {
  FaultMode,
  HoistLeverPosition,
  PRESET_SCENARIOS,
  SimulationInput,
  SystemTelemetry,
} from "../data/hd785SystemData";

interface ControlDeckProps {
  input: SimulationInput;
  telemetry: SystemTelemetry;
  autoAnimateBody: boolean;
  onToggleAutoAnimate: () => void;
  onChangeInput: (patch: Partial<SimulationInput>) => void;
  onReset: () => void;
  onPlayLiveNarration: () => void;
  isLiveNarrationLoading: boolean;
  isLiveNarrationPlaying: boolean;
}

const LEVER_OPTIONS: { value: HoistLeverPosition; label: string }[] = [
  { value: "RAISE", label: "Raise" },
  { value: "HOLD", label: "Hold" },
  { value: "FLOAT", label: "Float" },
  { value: "LOWER", label: "Lower" },
];

export const ControlDeck: React.FC<ControlDeckProps> = ({
  input,
  telemetry,
  autoAnimateBody,
  onToggleAutoAnimate,
  onChangeInput,
  onReset,
  onPlayLiveNarration,
  isLiveNarrationLoading,
  isLiveNarrationPlaying,
}) => {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#111923] p-4 sm:p-5 flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-100">
            Panel Kontrol &amp; Simulasi
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Ubah input operator untuk melihat reaksi berantai 3 layer
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800/70 hover:bg-slate-700/80 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* 1. Hoist Lever Selector */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-300">
            Posisi Tuas Hoist (Layer 1)
          </span>
          <span className="font-mono text-xs tabular-nums text-amber-300">
            {telemetry.potentiometerVolts.toFixed(2)} V
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5 p-1 rounded-lg bg-[#0B1117] border border-slate-800">
          {LEVER_OPTIONS.map((opt) => {
            const active = input.lever === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeInput({ lever: opt.value })}
                className={`py-2.5 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] ${
                  active
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-300 hover:text-white hover:bg-slate-800/80"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Labeled Sliders with Exact Engineering Units */}
      <div className="space-y-4">
        {/* Lever Feathering Opening */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="slider-opening" className="font-medium text-slate-300">
              Bukaan Tuas (Proporsional)
            </label>
            <span className="font-mono tabular-nums text-amber-300">
              {input.leverOpeningPct}%
            </span>
          </div>
          <input
            id="slider-opening"
            type="range"
            min={15}
            max={100}
            step={5}
            value={input.leverOpeningPct}
            disabled={input.lever === "HOLD" || input.lever === "FLOAT"}
            onChange={(e) =>
              onChangeInput({ leverOpeningPct: Number(e.target.value) })
            }
            className="w-full precision-slider disabled:opacity-40"
          />
        </div>

        {/* Engine RPM */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="slider-rpm" className="font-medium text-slate-300">
              Putaran Mesin (Engine RPM)
            </label>
            <span className="font-mono tabular-nums text-slate-200">
              {input.engineRpm} RPM
            </span>
          </div>
          <input
            id="slider-rpm"
            type="range"
            min={700}
            max={2100}
            step={50}
            value={input.engineRpm}
            onChange={(e) => onChangeInput({ engineRpm: Number(e.target.value) })}
            className="w-full precision-slider"
          />
        </div>

        {/* Payload */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="slider-payload" className="font-medium text-slate-300">
              Muatan Dump Body (Payload)
            </label>
            <span className="font-mono tabular-nums text-slate-200">
              {input.payloadTons} Ton
            </span>
          </div>
          <input
            id="slider-payload"
            type="range"
            min={0}
            max={91}
            step={1}
            value={input.payloadTons}
            onChange={(e) =>
              onChangeInput({ payloadTons: Number(e.target.value) })
            }
            className="w-full precision-slider"
          />
        </div>

        {/* Body Angle Manual + Auto Motion Toggle */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="slider-angle" className="font-medium text-slate-300">
              Sudut Dump Body (Uji Cushion/Snubbing)
            </label>
            <div className="flex items-center gap-2">
              <span className="font-mono tabular-nums text-emerald-300">
                {input.bodyAngleDeg.toFixed(1)}°
              </span>
              <button
                type="button"
                onClick={onToggleAutoAnimate}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-700 bg-slate-800 text-[11px] font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
              >
                {autoAnimateBody ? (
                  <>
                    <Pause className="w-3 h-3 text-amber-400" />
                    <span>Jeda Gerak</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 text-emerald-400" />
                    <span>Gerak Auto</span>
                  </>
                )}
              </button>
            </div>
          </div>
          <input
            id="slider-angle"
            type="range"
            min={0}
            max={49}
            step={0.5}
            value={input.bodyAngleDeg}
            onChange={(e) =>
              onChangeInput({ bodyAngleDeg: Number(e.target.value) })
            }
            className="w-full precision-slider"
          />
        </div>
      </div>

      {/* 3. Preset & Fault Injection Scenarios */}
      <div className="pt-3 border-t border-slate-800/80">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-300">
            Skenario Operasi &amp; Uji Gangguan
          </span>
          {input.fault !== "NONE" && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-red-400">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Simulasi Fault</span>
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {PRESET_SCENARIOS.map((preset) => {
            const isFaultPreset = preset.id.startsWith("fault-");
            const active =
              (preset.id === "fault-open" && input.fault === "EPC_OPEN_CIRCUIT") ||
              (preset.id === "fault-pilot" && input.fault === "PILOT_PRESSURE_DROP") ||
              (preset.id === "full-raise" &&
                input.fault === "NONE" &&
                input.lever === "RAISE" &&
                input.leverOpeningPct === 100) ||
              (preset.id === "feathering" &&
                input.fault === "NONE" &&
                input.lever === "RAISE" &&
                input.leverOpeningPct === 40) ||
              (preset.id === "snubbing" &&
                input.fault === "NONE" &&
                input.lever === "FLOAT" &&
                input.bodyAngleDeg <= 7);

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChangeInput(preset.apply())}
                className={`text-left px-3 py-2 rounded-lg border transition-colors ${
                  active
                    ? isFaultPreset
                      ? "border-red-500/60 bg-red-950/30 text-red-100"
                      : "border-amber-500/60 bg-amber-950/20 text-amber-100"
                    : "border-slate-800 bg-[#0B1117] text-slate-300 hover:border-slate-700 hover:bg-slate-900"
                }`}
              >
                <div className="text-xs font-semibold">{preset.label}</div>
                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  {preset.description}
                </div>
              </button>
            );
          })}
        </div>

        {input.fault !== "NONE" && (
          <button
            type="button"
            onClick={() => onChangeInput({ fault: "NONE" as FaultMode })}
            className="mt-2 w-full py-2 px-3 rounded-lg border border-emerald-500/40 bg-emerald-950/20 hover:bg-emerald-950/40 text-xs font-medium text-emerald-300 transition-colors"
          >
            Pulihkan Sistem ke Kondisi Normal
          </button>
        )}
      </div>

      {/* 4. Live Causal Chain Explanation + Gemini TTS Trigger */}
      <div className="pt-3 border-t border-slate-800/80 space-y-3">
        <div>
          <div className="text-xs font-semibold text-slate-200 mb-1">
            Analisis Hubungan Saat Ini
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {telemetry.causalSummary}
          </p>
        </div>

        <button
          type="button"
          onClick={onPlayLiveNarration}
          disabled={isLiveNarrationLoading}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-semibold transition-colors min-h-[42px] whitespace-nowrap"
        >
          {isLiveNarrationLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Menyiapkan Suara Instruktur...</span>
            </>
          ) : isLiveNarrationPlaying ? (
            <>
              <Pause className="w-4 h-4" />
              <span>Jeda Penjelasan Kondisi Aktif</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4" />
              <span>Dengarkan Analisis Kondisi Ini</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
