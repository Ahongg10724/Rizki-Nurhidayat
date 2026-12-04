import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  Cpu,
  Eye,
  EyeOff,
  Gauge,
  Layers,
  Zap,
} from "lucide-react";
import {
  LayerId,
  SimulationInput,
  SystemTelemetry,
} from "../data/hd785SystemData";

interface ThreeLayerSchematicProps {
  input: SimulationInput;
  telemetry: SystemTelemetry;
  selectedLayer: LayerId;
  onSelectLayer: (layer: LayerId) => void;
}

export const ThreeLayerSchematic: React.FC<ThreeLayerSchematicProps> = ({
  input,
  telemetry,
  selectedLayer,
  onSelectLayer,
}) => {
  const [showEpcCutaway, setShowEpcCutaway] = useState(false);
  const [cutawayImgError, setCutawayImgError] = useState(false);

  const isPwmActive = telemetry.pwmCurrentMa > 0;
  const isPilotActive = telemetry.epcPilotPressureMpa > 0.1;
  const isMainFlowActive = Math.abs(telemetry.mainSpoolShiftPct) > 4;

  // Map main spool shift (-100..100) to SVG offset (-22..+22 px)
  const mainSpoolOffset = (telemetry.mainSpoolShiftPct / 100) * 22;
  // Map EPC pressure (0..3.0 MPa) to EPC plunger offset (0..18 px)
  const epcSpoolOffset = Math.min(18, (telemetry.epcPilotPressureMpa / 3.0) * 18);

  // Dump body rotation geometry (hinge at x=215, y=148 inside Layer 3 SVG)
  const pivotX = 205;
  const pivotY = 148;
  const angleRad = (input.bodyAngleDeg * Math.PI) / 180;
  // Cylinder lower mount on chassis (fixed)
  const cylBaseX = 132;
  const cylBaseY = 148;
  // Cylinder upper mount on dump body (rotates around pivot)
  const localPinX = -56;
  const localPinY = -26;
  const cylTopX =
    pivotX + localPinX * Math.cos(angleRad) + localPinY * Math.sin(angleRad);
  const cylTopY =
    pivotY - localPinX * Math.sin(angleRad) + localPinY * Math.cos(angleRad);

  const statusTone =
    input.fault !== "NONE" && input.lever !== "HOLD"
      ? "text-red-300 border-red-500/40 bg-red-950/30"
      : telemetry.reliefValveOpen
        ? "text-red-300 border-red-500/40 bg-red-950/30"
        : telemetry.snubbingActive
          ? "text-sky-300 border-sky-500/40 bg-sky-950/30"
          : input.lever === "HOLD"
            ? "text-slate-300 border-slate-700 bg-slate-900/60"
            : "text-amber-300 border-amber-500/40 bg-amber-950/20";

  return (
    <div className="rounded-xl border border-slate-800 bg-[#111923] p-4 sm:p-5">
      {/* Stage Top Status Bar & Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <Layers className="w-4 h-4 text-amber-400 shrink-0" />
          <h2 className="text-base sm:text-lg font-semibold text-slate-100">
            Arsitektur 3 Layer Interaktif
          </h2>
          <span className="text-xs text-slate-400 hidden sm:inline">
            · Klik tiap layer untuk analisis mendalam
          </span>
        </div>

        <div
          className={`flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap ${statusTone}`}
        >
          {input.fault !== "NONE" && input.lever !== "HOLD" ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Gauge className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{telemetry.systemStatusLabel}</span>
        </div>
      </div>

      {/* Explicit Flow Legend (Dual-coded: Color + Line Type + Text) */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3 text-xs text-slate-300 border-b border-slate-800/60">
        <div className="flex items-center gap-2">
          <span className="inline-block w-6 border-t-2 border-dashed border-amber-400" />
          <span>Sinyal Listrik &amp; PWM (mA)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-6 border-t-2 border-sky-400" />
          <span>Oli Pilot EPC (0–3,0 MPa)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-6 border-t-[3px] border-amber-500" />
          <span>Oli Hidrolik Utama (Hingga 20,6 MPa)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-6 border-t-2 border-slate-500" />
          <span>Saluran Balik / Cooling Drain</span>
        </div>
      </div>

      {/* 3 STACKED LAYERS */}
      <div className="mt-4 space-y-2">
        {/* ================= LAYER 1: ELECTRONIC CONTROL ================= */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelectLayer("layer1")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectLayer("layer1");
            }
          }}
          className={`rounded-lg border p-3.5 sm:p-4 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
            selectedLayer === "layer1"
              ? "border-amber-500/70 bg-[#15202D]"
              : "border-slate-800 bg-[#0E151E] hover:border-slate-700"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-100">
                01. Lapisan Kontrol Elektronik (Electronic Command)
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
              <span className="text-slate-300">
                Tuas: <strong className="text-amber-300">{telemetry.potentiometerVolts.toFixed(2)} V</strong>
              </span>
              <span className="text-slate-600" aria-hidden="true">|</span>
              <span className="text-slate-300">
                Output PWM:{" "}
                <strong
                  className={
                    input.fault === "EPC_OPEN_CIRCUIT" && input.lever !== "HOLD"
                      ? "text-red-400"
                      : "text-amber-300"
                  }
                >
                  {telemetry.pwmCurrentMa} mA
                </strong>
              </span>
            </div>
          </div>

          <svg
            viewBox="0 0 760 112"
            className="w-full h-auto block"
            aria-label="Diagram Layer 1 Kontrol Elektronik"
          >
            {/* Hoist Lever Node */}
            <rect
              x="10"
              y="18"
              width="160"
              height="68"
              rx="6"
              fill="#131C26"
              stroke={input.lever === "HOLD" ? "#334155" : "#F59E0B"}
              strokeWidth="1.5"
            />
            <text x="22" y="38" fill="#94A3B8" fontSize="10" fontWeight="600">
              HOIST LEVER SENSOR
            </text>
            <text x="22" y="57" fill="#F8FAFC" fontSize="13" fontWeight="700">
              Mode: {input.lever}
            </text>
            <text x="22" y="74" fill="#FBBF24" fontSize="11" className="font-mono">
              {telemetry.potentiometerVolts.toFixed(2)} V · Bukaan {input.leverOpeningPct}%
            </text>

            {/* Signal line Lever -> Controller */}
            <line
              x1="170"
              y1="52"
              x2="255"
              y2="52"
              stroke={input.lever === "HOLD" ? "#475569" : "#F59E0B"}
              strokeWidth="2.5"
              strokeDasharray="6 4"
              className={input.lever !== "HOLD" ? "flow-animate-forward" : ""}
            />
            <polygon
              points="255,47 265,52 255,57"
              fill={input.lever === "HOLD" ? "#475569" : "#F59E0B"}
            />

            {/* Retarder / Hoist Controller */}
            <rect
              x="266"
              y="12"
              width="230"
              height="80"
              rx="6"
              fill="#16212E"
              stroke="#38BDF8"
              strokeWidth="1.5"
            />
            <text x="280" y="33" fill="#7DD3FC" fontSize="10" fontWeight="600">
              RETARDER / HOIST CONTROLLER
            </text>
            <text x="280" y="53" fill="#F8FAFC" fontSize="12" fontWeight="600">
              Kalkulasi Arus PWM &amp; Cushion
            </text>
            <text x="280" y="72" fill="#CBD5E1" fontSize="10.5" className="font-mono">
              {telemetry.snubbingActive
                ? "Snubbing Aktif (Redam PWM)"
                : `Target Coil: ${telemetry.activeSolenoid === "NONE" ? "Netral" : telemetry.activeSolenoid}`}
            </text>

            {/* Body Position Sensor Feedback Box */}
            <rect
              x="548"
              y="18"
              width="202"
              height="68"
              rx="6"
              fill="#131C26"
              stroke={telemetry.snubbingActive ? "#38BDF8" : "#334155"}
              strokeWidth="1.5"
            />
            <text x="560" y="38" fill="#94A3B8" fontSize="10" fontWeight="600">
              BODY POSITION SENSOR
            </text>
            <text x="560" y="57" fill="#F8FAFC" fontSize="12.5" fontWeight="700" className="font-mono">
              Sudut Bak: {input.bodyAngleDeg.toFixed(1)}°
            </text>
            <text x="560" y="74" fill={input.bodyAngleDeg > 2 ? "#FBBF24" : "#34D399"} fontSize="10.5">
              {input.bodyAngleDeg > 2 ? "Interlock Gigi Mundur Aktif" : "Bak Duduk di Sasis (Aman)"}
            </text>

            {/* Feedback line Body Sensor -> Controller */}
            <line
              x1="548"
              y1="52"
              x2="504"
              y2="52"
              stroke="#38BDF8"
              strokeWidth="2"
              strokeDasharray="5 4"
              className="flow-animate-forward"
            />
            <polygon points="504,47 496,52 504,57" fill="#38BDF8" />

            {/* Output PWM Arrow downwards to Layer 2 */}
            <line
              x1="381"
              y1="92"
              x2="381"
              y2="112"
              stroke={
                input.fault === "EPC_OPEN_CIRCUIT" && input.lever !== "HOLD"
                  ? "#EF4444"
                  : isPwmActive
                    ? "#F59E0B"
                    : "#475569"
              }
              strokeWidth="3"
              strokeDasharray={input.fault === "EPC_OPEN_CIRCUIT" ? "3 3" : "6 4"}
              className={isPwmActive ? "flow-animate-forward" : ""}
            />
          </svg>
        </div>

        {/* Inter-Layer Bridge 1 -> 2 */}
        <div className="flex items-center justify-center gap-3 py-0.5 text-xs font-mono tabular-nums">
          <ArrowDown
            className={`w-4 h-4 ${
              input.fault === "EPC_OPEN_CIRCUIT" && input.lever !== "HOLD"
                ? "text-red-400"
                : isPwmActive
                  ? "text-amber-400"
                  : "text-slate-600"
            }`}
          />
          <span
            className={
              input.fault === "EPC_OPEN_CIRCUIT" && input.lever !== "HOLD"
                ? "text-red-300 font-semibold"
                : isPwmActive
                  ? "text-amber-300"
                  : "text-slate-500"
            }
          >
            {input.fault === "EPC_OPEN_CIRCUIT" && input.lever !== "HOLD"
              ? "SIRKUIT PUTUS: 0 mA (Gagal masuk ke EPC Solenoid)"
              : `Jalur PWM ke EPC Valve: ${telemetry.pwmCurrentMa} mA (${telemetry.activeSolenoid === "NONE" ? "Standby" : telemetry.activeSolenoid})`}
          </span>
        </div>

        {/* ================= LAYER 2: ELECTRO-HYDRAULIC EPC VALVE ================= */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelectLayer("layer2")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectLayer("layer2");
            }
          }}
          className={`rounded-lg border p-3.5 sm:p-4 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400 ${
            selectedLayer === "layer2"
              ? "border-sky-500/70 bg-[#15202D]"
              : "border-slate-800 bg-[#0E151E] hover:border-slate-700"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-100">
                02. Lapisan Modulasi Elektro-Hidrolik (Hoist EPC Valve)
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="font-mono text-xs tabular-nums text-slate-300">
                Suplai Pilot:{" "}
                <strong
                  className={
                    input.fault === "PILOT_PRESSURE_DROP" ? "text-red-400" : "text-sky-300"
                  }
                >
                  {telemetry.pilotSupplyMpa.toFixed(2)} MPa
                </strong>
                <span className="mx-2 text-slate-600" aria-hidden="true">|</span>
                Pilot Output:{" "}
                <strong className="text-sky-300">
                  {telemetry.epcPilotPressureMpa.toFixed(2)} MPa
                </strong>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowEpcCutaway((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700/80 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                {showEpcCutaway ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-sky-400" />
                    <span>Tutup Penampang</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-sky-400" />
                    <span>Penampang EPC</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <svg
            viewBox="0 0 760 122"
            className="w-full h-auto block"
            aria-label="Diagram Layer 2 EPC Valve"
          >
            {/* Pilot Pump & Filter */}
            <rect
              x="10"
              y="22"
              width="175"
              height="70"
              rx="6"
              fill="#131C26"
              stroke={input.fault === "PILOT_PRESSURE_DROP" ? "#EF4444" : "#0EA5E9"}
              strokeWidth="1.5"
            />
            <text x="22" y="42" fill="#94A3B8" fontSize="10" fontWeight="600">
              PILOT PUMP &amp; FILTER
            </text>
            <text x="22" y="61" fill="#F8FAFC" fontSize="12.5" fontWeight="700" className="font-mono">
              Suplai: {telemetry.pilotSupplyMpa.toFixed(2)} MPa
            </text>
            <text
              x="22"
              y="79"
              fill={input.fault === "PILOT_PRESSURE_DROP" ? "#FCA5A5" : "#7DD3FC"}
              fontSize="10.5"
            >
              {input.fault === "PILOT_PRESSURE_DROP"
                ? "Filter Tersumbat / Drop!"
                : "Tekanan Konstan Terjaga"}
            </text>

            {/* Pilot Supply Line to EPC Valve */}
            <line
              x1="185"
              y1="57"
              x2="256"
              y2="57"
              stroke={input.fault === "PILOT_PRESSURE_DROP" ? "#F87171" : "#0EA5E9"}
              strokeWidth="3"
              strokeDasharray="8 4"
              className="flow-animate-forward"
            />
            <polygon
              points="256,52 266,57 256,62"
              fill={input.fault === "PILOT_PRESSURE_DROP" ? "#F87171" : "#0EA5E9"}
            />

            {/* EPC Valve Body & Proportional Solenoid */}
            <rect
              x="266"
              y="10"
              width="275"
              height="94"
              rx="6"
              fill="#16212E"
              stroke={isPilotActive ? "#0EA5E9" : "#334155"}
              strokeWidth="1.75"
            />
            <text x="280" y="29" fill="#7DD3FC" fontSize="10" fontWeight="600">
              HOIST EPC VALVE (PROPORTIONAL)
            </text>

            {/* Solenoid Coil */}
            <rect
              x="280"
              y="40"
              width="72"
              height="36"
              rx="4"
              fill={isPwmActive ? "#78350F" : "#1E293B"}
              stroke={isPwmActive ? "#F59E0B" : "#475569"}
              strokeWidth="1.5"
            />
            <text x="291" y="56" fill="#F8FAFC" fontSize="9.5" fontWeight="600">
              SOLENOID
            </text>
            <text x="291" y="70" fill="#FCD34D" fontSize="10" className="font-mono">
              {telemetry.pwmCurrentMa} mA
            </text>

            {/* Moving EPC Plunger & Spool */}
            <g transform={`translate(${epcSpoolOffset}, 0)`}>
              <rect
                x="358"
                y="50"
                width="102"
                height="16"
                rx="3"
                fill="#94A3B8"
                stroke="#E2E8F0"
                strokeWidth="1"
              />
              <rect x="376" y="45" width="16" height="26" rx="2" fill="#CBD5E1" />
              <rect x="416" y="45" width="16" height="26" rx="2" fill="#CBD5E1" />
            </g>

            {/* Return Spring */}
            <path
              d="M480 58 L486 49 L492 67 L498 49 L504 67 L510 49 L516 58 L528 58"
              fill="none"
              stroke="#64748B"
              strokeWidth="2"
            />
            <text x="280" y="94" fill="#CBD5E1" fontSize="10.5">
              {isPilotActive
                ? `Plunger terdorong +${epcSpoolOffset.toFixed(0)}mm · Modulasi aktif`
                : "Spool tertutup pegas · Saluran pilot ke drain"}
            </text>

            {/* Output Gauge Box */}
            <rect
              x="570"
              y="22"
              width="180"
              height="70"
              rx="6"
              fill="#131C26"
              stroke={isPilotActive ? "#0EA5E9" : "#334155"}
              strokeWidth="1.5"
            />
            <text x="582" y="42" fill="#94A3B8" fontSize="10" fontWeight="600">
              SINYAL PILOT KE MAIN VALVE
            </text>
            <text x="582" y="63" fill="#38BDF8" fontSize="15" fontWeight="700" className="font-mono">
              {telemetry.epcPilotPressureMpa.toFixed(2)} MPa
            </text>
            <text x="582" y="80" fill="#CBD5E1" fontSize="10.5">
              ({(telemetry.epcPilotPressureMpa * 10.2).toFixed(1)} kg/cm²)
            </text>

            {/* Line EPC -> Output Gauge -> Down to Layer 3 */}
            <line
              x1="541"
              y1="57"
              x2="570"
              y2="57"
              stroke={isPilotActive ? "#0EA5E9" : "#475569"}
              strokeWidth="3"
              strokeDasharray={isPilotActive ? "8 4" : "none"}
              className={isPilotActive ? "flow-animate-forward" : ""}
            />
            <line
              x1="418"
              y1="104"
              x2="418"
              y2="122"
              stroke={isPilotActive ? "#0EA5E9" : "#475569"}
              strokeWidth="3.5"
              strokeDasharray={isPilotActive ? "8 4" : "none"}
              className={isPilotActive ? "flow-animate-forward" : ""}
            />
          </svg>

          {/* Optional Collapsible Physical EPC Valve Cutaway View */}
          {showEpcCutaway && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
            >
              <div className="md:col-span-5 overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
                {!cutawayImgError ? (
                  <img
                    src="/src/assets/images/epc_proportional_valve_cutaway_1796426397617.jpg"
                    alt="Penampang internal Hoist EPC Proportional Valve"
                    referrerPolicy="no-referrer"
                    onError={() => setCutawayImgError(true)}
                    className="w-full aspect-[4/3] object-cover"
                  />
                ) : (
                  <div className="w-full aspect-[4/3] flex flex-col items-center justify-center p-4 text-center bg-slate-900 text-slate-400 text-xs">
                    <Cpu className="w-6 h-6 mb-2 text-sky-400" />
                    <span>Ilustrasi Penampang EPC Valve</span>
                  </div>
                )}
              </div>
              <div className="md:col-span-7 space-y-2 text-xs text-slate-300 leading-relaxed">
                <h4 className="text-sm font-semibold text-slate-100">
                  Anatomi Fisik Hoist EPC Valve
                </h4>
                <p>
                  Koil tembaga di sisi atas menerima arus PWM ({telemetry.pwmCurrentMa} mA) dan
                  mengubahnya menjadi gaya dorong magnetik pada plunger. Plunger menekan spool
                  baja presisi untuk membuka celah aliran oli pilot (jalur biru) berbanding lurus
                  dengan kuat arus.
                </p>
                <p className="text-slate-400">
                  Jika ada gram kotoran pada celah spool atau oli pilot tidak tersaring, spool
                  macet dan Main Hoist Control Valve di Layer 3 gagal merespons perintah kabin.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Inter-Layer Bridge 2 -> 3 */}
        <div className="flex items-center justify-center gap-3 py-0.5 text-xs font-mono tabular-nums">
          <ArrowDown
            className={`w-4 h-4 ${isPilotActive ? "text-sky-400" : "text-slate-600"}`}
          />
          <span className={isPilotActive ? "text-sky-300" : "text-slate-500"}>
            Tekanan Oli Pilot ke Ujung Main Spool: {telemetry.epcPilotPressureMpa.toFixed(2)} MPa
            {telemetry.mainSpoolShiftPct !== 0
              ? ` -> Menggeser Spool ${Math.abs(telemetry.mainSpoolShiftPct)}%`
              : " -> Spool Netral (Terkunci Pegas)"}
          </span>
        </div>

        {/* ================= LAYER 3: MAIN HYDRAULIC ACTUATION ================= */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelectLayer("layer3")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectLayer("layer3");
            }
          }}
          className={`rounded-lg border p-3.5 sm:p-4 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 ${
            selectedLayer === "layer3"
              ? "border-emerald-500/70 bg-[#15202D]"
              : "border-slate-800 bg-[#0E151E] hover:border-slate-700"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Gauge className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-100">
                03. Lapisan Aktuasi Hidrolik Utama (Main Valve &amp; Hoist Cylinder)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
              <span className="text-slate-300">
                Debit Pompa: <strong className="text-amber-300">{telemetry.hoistPumpFlowLpm} L/min</strong>
              </span>
              <span className="text-slate-600" aria-hidden="true">|</span>
              <span className="text-slate-300">
                Tekanan Utama:{" "}
                <strong className={telemetry.reliefValveOpen ? "text-red-400" : "text-amber-300"}>
                  {telemetry.mainSystemPressureMpa.toFixed(1)} MPa
                </strong>
              </span>
              <span className="text-slate-600" aria-hidden="true">|</span>
              <span className="text-slate-300">
                Sudut Bak: <strong className="text-emerald-300">{input.bodyAngleDeg.toFixed(1)}°</strong>
              </span>
            </div>
          </div>

          <svg
            viewBox="0 0 760 192"
            className="w-full h-auto block"
            aria-label="Diagram Layer 3 Main Hoist Control Valve dan Dump Body HD785-7"
          >
            {/* Left Side: Animated HD785-7 Chassis + Twin Telescopic Cylinder + Rotating Dump Body */}
            <rect
              x="10"
              y="10"
              width="290"
              height="172"
              rx="6"
              fill="#0B1117"
              stroke="#1E293B"
              strokeWidth="1.2"
            />
            <text x="22" y="28" fill="#94A3B8" fontSize="10" fontWeight="600">
              DUMP BODY &amp; TWIN HOIST CYLINDER
            </text>

            {/* Ground line */}
            <line x1="22" y1="168" x2="286" y2="168" stroke="#334155" strokeWidth="1.5" />

            {/* Truck Chassis Frame */}
            <rect x="44" y="142" width="176" height="12" rx="2" fill="#334155" />
            {/* Cab */}
            <path
              d="M46 142 L46 112 L72 112 L80 124 L80 142 Z"
              fill="#D97706"
              stroke="#F59E0B"
              strokeWidth="1"
            />
            <rect x="52" y="117" width="16" height="11" rx="1" fill="#0F172A" />

            {/* Wheels */}
            <circle cx="72" cy="158" r="11" fill="#1E293B" stroke="#64748B" strokeWidth="2.5" />
            <circle cx="72" cy="158" r="4" fill="#94A3B8" />
            <circle cx="194" cy="158" r="11" fill="#1E293B" stroke="#64748B" strokeWidth="2.5" />
            <circle cx="194" cy="158" r="4" fill="#94A3B8" />

            {/* Telescopic Hoist Cylinder connecting chassis (cylBase) to rotating dump body (cylTop) */}
            <line
              x1={cylBaseX}
              y1={cylBaseY}
              x2={(cylBaseX + cylTopX) / 2}
              y2={(cylBaseY + cylTopY) / 2}
              stroke="#64748B"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <line
              x1={cylBaseX}
              y1={cylBaseY}
              x2={cylTopX}
              y2={cylTopY}
              stroke={
                input.lever === "RAISE" && isMainFlowActive
                  ? "#F59E0B"
                  : isMainFlowActive
                    ? "#38BDF8"
                    : "#CBD5E1"
              }
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <circle cx={cylBaseX} cy={cylBaseY} r="3.5" fill="#F59E0B" />
            <circle cx={cylTopX} cy={cylTopY} r="3.5" fill="#F59E0B" />

            {/* Rotating Dump Body (Vessel) */}
            <g transform={`rotate(${input.bodyAngleDeg}, ${pivotX}, ${pivotY})`}>
              {/* Main dump vessel */}
              <path
                d="M78 140 L216 140 L236 105 L96 105 L82 96 L64 96 L64 106 L82 110 Z"
                fill="#EAB308"
                stroke="#FDE047"
                strokeWidth="1.2"
              />
              {/* Visual Payload inside vessel proportional to payloadTons */}
              {input.payloadTons > 0 && (
                <path
                  d={`M100 105 Q155 ${102 - (input.payloadTons / 91) * 16} 224 105 Z`}
                  fill="#475569"
                  stroke="#64748B"
                  strokeWidth="1"
                />
              )}
              <circle cx={pivotX} cy={pivotY} r="4" fill="#0F172A" stroke="#F8FAFC" strokeWidth="1.5" />
            </g>

            {/* Angle & Payload readout inside vehicle frame */}
            <text x="22" y="50" fill="#34D399" fontSize="13" fontWeight="700" className="font-mono">
              {input.bodyAngleDeg.toFixed(1)}° / 49.0°
            </text>
            <text x="22" y="66" fill="#94A3B8" fontSize="10" className="font-mono">
              Muatan: {input.payloadTons} Ton
            </text>

            {/* Hydraulic Lines: Main Valve -> Hoist Cylinder */}
            <path
              d="M366 96 L325 96 L325 144 L300 144"
              fill="none"
              stroke={
                input.lever === "RAISE" && isMainFlowActive
                  ? "#F59E0B"
                  : input.lever === "FLOAT" && isMainFlowActive
                    ? "#64748B"
                    : "#475569"
              }
              strokeWidth={input.lever === "RAISE" && isMainFlowActive ? "3.5" : "2.5"}
              strokeDasharray={isMainFlowActive ? "8 4" : "none"}
              className={
                input.lever === "RAISE" && isMainFlowActive
                  ? "flow-animate-forward"
                  : isMainFlowActive
                    ? "flow-animate-reverse"
                    : ""
              }
            />

            {/* Right Side: Main Hoist Control Valve + Hoist Pump + Relief Valve */}
            <rect
              x="366"
              y="18"
              width="228"
              height="108"
              rx="6"
              fill="#16212E"
              stroke={isMainFlowActive ? "#10B981" : "#334155"}
              strokeWidth="1.75"
            />
            <text x="380" y="38" fill="#6EE7B7" fontSize="10" fontWeight="600">
              MAIN HOIST CONTROL VALVE
            </text>

            {/* Spool housing */}
            <rect
              x="384"
              y="52"
              width="192"
              height="34"
              rx="4"
              fill="#0B1117"
              stroke="#334155"
              strokeWidth="1"
            />
            <text x="392" y="48" fill="#94A3B8" fontSize="9">
              LOWER
            </text>
            <text x="466" y="48" fill="#94A3B8" fontSize="9">
              HOLD
            </text>
            <text x="542" y="48" fill="#94A3B8" fontSize="9">
              RAISE
            </text>

            {/* Sliding Main Spool */}
            <g transform={`translate(${mainSpoolOffset}, 0)`}>
              <rect
                x="416"
                y="60"
                width="128"
                height="18"
                rx="3"
                fill={
                  mainSpoolOffset > 2
                    ? "#F59E0B"
                    : mainSpoolOffset < -2
                      ? "#38BDF8"
                      : "#94A3B8"
                }
              />
              <rect x="434" y="56" width="18" height="26" rx="2" fill="#E2E8F0" />
              <rect x="471" y="56" width="18" height="26" rx="2" fill="#E2E8F0" />
              <rect x="508" y="56" width="18" height="26" rx="2" fill="#E2E8F0" />
            </g>

            <text x="380" y="109" fill="#CBD5E1" fontSize="10.5" className="font-mono">
              Posisi Spool:{" "}
              {telemetry.mainSpoolShiftPct > 0
                ? `RAISE +${telemetry.mainSpoolShiftPct}%`
                : telemetry.mainSpoolShiftPct < 0
                  ? `${input.lever} ${telemetry.mainSpoolShiftPct}%`
                  : "HOLD (Terkunci 0%)"}
            </text>

            {/* Hoist Pump Box */}
            <rect
              x="616"
              y="18"
              width="134"
              height="68"
              rx="6"
              fill="#131C26"
              stroke="#F59E0B"
              strokeWidth="1.5"
            />
            <text x="626" y="37" fill="#94A3B8" fontSize="10" fontWeight="600">
              HOIST PUMP (PTO)
            </text>
            <text x="626" y="56" fill="#FBBF24" fontSize="13" fontWeight="700" className="font-mono">
              {telemetry.hoistPumpFlowLpm} L/min
            </text>
            <text x="626" y="73" fill="#CBD5E1" fontSize="10" className="font-mono">
              {input.engineRpm} RPM
            </text>

            {/* Line Hoist Pump -> Main Valve */}
            <line
              x1="616"
              y1="52"
              x2="594"
              y2="52"
              stroke="#F59E0B"
              strokeWidth="3.5"
              strokeDasharray="8 4"
              className="flow-animate-forward"
            />

            {/* Main Relief Valve & Brake Cooling Return Box */}
            <rect
              x="366"
              y="136"
              width="384"
              height="46"
              rx="6"
              fill={telemetry.reliefValveOpen ? "#450A0A" : "#131C26"}
              stroke={telemetry.reliefValveOpen ? "#EF4444" : "#334155"}
              strokeWidth="1.3"
            />
            <text x="380" y="156" fill={telemetry.reliefValveOpen ? "#FCA5A5" : "#94A3B8"} fontSize="10" fontWeight="600">
              MAIN RELIEF VALVE (20,6 MPa) &amp; BRAKE COOLING BYPASS
            </text>
            <text x="380" y="172" fill="#E2E8F0" fontSize="10.5">
              {telemetry.reliefValveOpen
                ? "AKTIF MEMBUANG TEKANAN: Silinder mentok 49°, relief melindungi sirkuit."
                : input.lever === "HOLD"
                  ? "Bypass Terbuka: Oli pompa dialirkan ke pendingin rem (Brake Cooling)."
                  : "Relief Tertutup: Tekanan utama tersalurkan ke Hoist Cylinder."}
            </text>
          </svg>
        </div>
      </div>

      {/* Transmission Safety Interlock Footer inside Stage */}
      <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>{telemetry.transmissionSafetyNote}</span>
        <span className="font-mono text-slate-500">
          Komatsu HD785-7 · Maks. Sudut Buang 49°
        </span>
      </div>
    </div>
  );
};
