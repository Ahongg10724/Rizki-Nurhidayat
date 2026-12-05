import React from "react";
import {
  AlertTriangle,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
} from "lucide-react";
import {
  FaultMode,
  HoistLeverPosition,
  HQ_SIMULATION_DISCLAIMER,
  PRESET_SCENARIOS,
  SimulationInput,
  SystemTelemetry,
} from "../data/hd785SystemData";
import { SIMULATION_LIMITS } from "../config/hd785Geometry";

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
            Panel Kontrol &amp; Parameter
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Setiap parameter dilengkapi klasifikasi sumber &amp; status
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
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-medium text-slate-300">
            Dump Control Lever (OEM FACT)
          </span>
          <span className="font-mono text-[11px] tabular-nums text-amber-300">
            Ch A {telemetry.leverChannelAPct}% / Ch B {telemetry.leverChannelBPct}%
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
        <div className="text-[11px] text-slate-400 mt-1.5">
          SEN05917-03 pp. 42–47 · Pemetaan Volt: PARTIAL / REQUIRES VERIFICATION
        </div>
      </div>

      {/* 2. Labeled Sliders with Evidence Classification */}
      <div className="space-y-4">
        {/* EPC Opening */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <label htmlFor="slider-opening" className="font-medium text-slate-300">
              Bukaan Tuas Simulasi (EPC Opening)
            </label>
            <span className="font-mono tabular-nums text-amber-300">
              {input.lever === "HOLD"
                ? "0% (Hold)"
                : input.lever === "FLOAT"
                  ? "55% (Detent Float)"
                  : `${telemetry.effectiveOpeningPct}%`}
            </span>
          </div>
          <input
            id="slider-opening"
            type="range"
            min={SIMULATION_LIMITS.MIN_OPENING_PCT}
            max={SIMULATION_LIMITS.MAX_OPENING_PCT}
            step={SIMULATION_LIMITS.OPENING_STEP_PCT}
            value={input.leverOpeningPct}
            disabled={input.lever === "HOLD" || input.lever === "FLOAT"}
            onChange={(e) =>
              onChangeInput({ leverOpeningPct: Number(e.target.value) })
            }
            className="w-full precision-slider disabled:opacity-40"
          />
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            SIMULATED / ILLUSTRATIVE · Kurva mA-MPa: NOT VERIFIED
          </div>
        </div>

        {/* Engine RPM */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <label htmlFor="slider-rpm" className="font-medium text-slate-300">
              Putaran Mesin (Engine Speed)
            </label>
            <span className="font-mono tabular-nums text-slate-200">
              {input.engineRpm} RPM
            </span>
          </div>
          <input
            id="slider-rpm"
            type="range"
            min={SIMULATION_LIMITS.MIN_RPM}
            max={SIMULATION_LIMITS.MAX_RPM}
            step={SIMULATION_LIMITS.RPM_STEP}
            value={input.engineRpm}
            onChange={(e) => onChangeInput({ engineRpm: Number(e.target.value) })}
            className="w-full precision-slider"
          />
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            OEM Ref: 650 rpm (Low/Float), 1,900 rpm (Lift), 2,250 rpm (High)
          </div>
        </div>

        {/* Payload */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <label htmlFor="slider-payload" className="font-medium text-slate-300">
              Muatan Simulasi (Payload)
            </label>
            <span className="font-mono tabular-nums text-slate-200">
              {input.payloadTons} Ton
            </span>
          </div>
          <input
            id="slider-payload"
            type="range"
            min={SIMULATION_LIMITS.MIN_PAYLOAD_TONS}
            max={SIMULATION_LIMITS.MAX_PAYLOAD_TONS}
            step={1}
            value={input.payloadTons}
            onChange={(e) =>
              onChangeInput({ payloadTons: Number(e.target.value) })
            }
            className="w-full precision-slider"
          />
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            SIMULATED / ILLUSTRATIVE · Kurva kecepatan vs payload: NOT VERIFIED
          </div>
        </div>

        {/* Body Angle Manual + Auto Motion Toggle */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <label htmlFor="slider-angle" className="font-medium text-slate-300">
              Sudut Visual Dump Body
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
                    <span>Jeda</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 text-emerald-400" />
                    <span>Auto</span>
                  </>
                )}
              </button>
            </div>
          </div>
          <input
            id="slider-angle"
            type="range"
            min={SIMULATION_LIMITS.MIN_BODY_ANGLE_DEG}
            max={SIMULATION_LIMITS.MAX_BODY_ANGLE_DEG}
            step={0.5}
            value={input.bodyAngleDeg}
            onChange={(e) =>
              onChangeInput({ bodyAngleDeg: Number(e.target.value) })
            }
            className="w-full precision-slider"
          />
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            SIMULATED / ILLUSTRATIVE · Est. Siklus: {telemetry.estimatedCycleTimeSec !== null ? `${telemetry.estimatedCycleTimeSec} dtk` : "Tertahan"}
          </div>
        </div>
      </div>

      {/* 3. Preset & Fault Injection Scenarios */}
      <div className="pt-3 border-t border-slate-800/80">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-300">
            Skenario Standar &amp; Simulasi Gangguan
          </span>
          {input.fault !== "NONE" && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-red-400">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Fault Simulasi</span>
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {PRESET_SCENARIOS.map((preset) => {
            const isFaultPreset = preset.id.startsWith("fault-");
            const active =
              (preset.id === "fault-open" && input.fault === "EPC_OPEN_CIRCUIT") ||
              (preset.id === "fault-pilot" && input.fault === "PILOT_PRESSURE_DROP") ||
              (preset.id === "lift-std" &&
                input.fault === "NONE" &&
                input.lever === "RAISE" &&
                input.engineRpm === 1900 &&
                input.leverOpeningPct === 100) ||
              (preset.id === "feathering" &&
                input.fault === "NONE" &&
                input.lever === "RAISE" &&
                input.leverOpeningPct === 40) ||
              (preset.id === "float-std" &&
                input.fault === "NONE" &&
                input.lever === "FLOAT" &&
                input.engineRpm === 650);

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
            Pulihkan Simulasi ke Kondisi Normal
          </button>
        )}
      </div>

      {/* 4. Live Causal Chain Explanation + Disclaimer */}
      <div className="pt-3 border-t border-slate-800/80 space-y-3">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-semibold text-slate-200">
              Analisis Kondisi Simulasi
            </span>
            <span className="text-[11px] font-mono text-amber-300">
              Pilot Sim: {telemetry.epcPilotPressureMpa.toFixed(2)} MPa · {telemetry.dataClassification}
            </span>
          </div>
          {telemetry.pilotZeroNotice && (
            <div className="mb-2 rounded border border-amber-500/40 bg-amber-950/20 px-2.5 py-1.5 text-[11px] font-mono text-amber-200 leading-snug">
              {telemetry.pilotZeroNotice}
            </div>
          )}
          <p className="text-xs text-slate-300 leading-relaxed">
            {telemetry.causalSummary}
          </p>
          <p className="text-[11px] text-slate-500 mt-2 leading-snug">
            {HQ_SIMULATION_DISCLAIMER}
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
