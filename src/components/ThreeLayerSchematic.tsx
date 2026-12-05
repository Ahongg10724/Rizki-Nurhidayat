import React from "react";
import {
  AlertTriangle,
  ArrowDown,
  Cpu,
  Gauge,
  Layers,
  Zap,
} from "lucide-react";
import {
  HQ_SIMULATION_DISCLAIMER,
  LayerId,
  OEM_PERFORMANCE_STANDARDS,
  SimulationInput,
  SystemTelemetry,
} from "../data/hd785SystemData";
import {
  computeHoistKinematics,
  EPC_VALVE_PORTS,
  HD785_CANONICAL_GEOMETRY,
  HOIST_VALVE_PORTS,
  polygonToSvgPoints,
} from "../config/hd785Geometry";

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
  const isHepcActive =
    telemetry.hepcOutputState === "ACTIVE_RAISE" ||
    telemetry.hepcOutputState === "ACTIVE_LOWER_FLOAT";
  const isHsolActive = telemetry.hsolOutputState === "ENGAGED";
  const isPilotActive = telemetry.epcPilotPressureMpa > 0.1;
  const isMainFlowActive = Math.abs(telemetry.mainSpoolShiftPct) > 4;

  const kinematics = computeHoistKinematics(input.bodyAngleDeg);
  const geom = HD785_CANONICAL_GEOMETRY;
  const { payloadLocalBounds } = geom;

  const statusTone =
    input.fault !== "NONE" && input.lever !== "HOLD"
      ? "text-red-300 border-red-500/40 bg-red-950/30"
      : telemetry.snubbingActive
        ? "text-sky-300 border-sky-500/40 bg-sky-950/30"
        : input.lever === "HOLD"
          ? "text-slate-300 border-slate-700 bg-slate-900/60"
          : "text-amber-300 border-amber-500/40 bg-amber-950/20";

  return (
    <div className="rounded-xl border border-slate-800 bg-[#111923] p-4 sm:p-5">
      {/* Stage Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <Layers className="w-4 h-4 text-amber-400 shrink-0" />
          <h2 className="text-base sm:text-lg font-semibold text-slate-100">
            Arsitektur 3 Layer HD785-7 (SEN05900-10)
          </h2>
          <span className="text-xs text-slate-400 hidden sm:inline">
            · Klik layer untuk rincian referensi OEM
          </span>
        </div>

        <div
          className={`flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs font-medium max-w-full sm:whitespace-nowrap leading-snug ${statusTone}`}
        >
          {input.fault !== "NONE" && input.lever !== "HOLD" ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Gauge className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{telemetry.systemStatusLabel}</span>
        </div>
      </div>

      {/* Explicit 4-Type Visual Distinction Legend (Section 4) */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3 text-xs text-slate-300 border-b border-slate-800/60">
        <div className="flex items-center gap-2">
          <span className="inline-block w-6 border-t-2 border-dashed border-amber-400" />
          <span>Electrical Signal (HEPC / HSOL)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-6 border-t-2 border-sky-400" />
          <span>Pilot / Control Function (EPC)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-6 border-t-[3px] border-emerald-400" />
          <span>Main Hydraulic Flow</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-6 border-t-2 border-dotted border-violet-400" />
          <span>Engineering Correlation (Bukan Jalur Oli Langsung)</span>
        </div>
      </div>

      {/* 3 STACKED LAYERS */}
      <div className="mt-4 space-y-2.5">
        {/* ================= LAYER 1: ELECTRICAL CONTROL ================= */}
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
                01. Layer 1 – Electrical Control (SEN05917-03 pp. 42–47)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
              <span className="text-slate-300">
                Potentiometer (Simulasi):{" "}
                <strong className="text-amber-300">
                  Ch A {telemetry.leverChannelAPct}% / Ch B {telemetry.leverChannelBPct}%
                </strong>
              </span>
              <span className="text-slate-600" aria-hidden="true">|</span>
              <span className="text-slate-400">
                Mapping Volt: PARTIAL
              </span>
            </div>
          </div>

          <svg
            viewBox="0 0 760 124"
            className="w-full h-auto block"
            aria-label="Diagram Layer 1 Electrical Control"
          >
            {/* Dump Control Lever & Rod */}
            <rect
              x="10"
              y="14"
              width="165"
              height="82"
              rx="6"
              fill="#131C26"
              stroke={input.lever === "HOLD" ? "#334155" : "#F59E0B"}
              strokeWidth="1.5"
            />
            <text x="20" y="32" fill="#94A3B8" fontSize="9.5" fontWeight="600">
              DUMP CONTROL LEVER
            </text>
            <text x="20" y="51" fill="#F8FAFC" fontSize="13" fontWeight="700">
              Posisi: {input.lever}
            </text>
            <text x="20" y="69" fill="#FBBF24" fontSize="10" className="font-mono">
              {input.lever === "HOLD"
                ? "Netral 0% (OEM FACT)"
                : input.lever === "FLOAT"
                  ? "Detent FLOAT (OEM FACT)"
                  : `Bukaan ${telemetry.effectiveOpeningPct}% (Simulasi)`}
            </text>
            <text x="20" y="85" fill="#94A3B8" fontSize="9">
              Rod -&gt; Potentiometer
            </text>

            {/* Lever -> Potentiometer Mechanical Link */}
            <line
              x1="175"
              y1="55"
              x2="205"
              y2="55"
              stroke="#94A3B8"
              strokeWidth="2.5"
            />
            <polygon points="205,50 213,55 205,60" fill="#94A3B8" />

            {/* Dual Opposite Signal Potentiometer */}
            <rect
              x="213"
              y="14"
              width="175"
              height="82"
              rx="6"
              fill="#131C26"
              stroke="#38BDF8"
              strokeWidth="1.3"
            />
            <text x="223" y="32" fill="#7DD3FC" fontSize="9.5" fontWeight="600">
              POTENTIOMETER (2 KANAL)
            </text>
            <text x="223" y="51" fill="#F8FAFC" fontSize="11" fontWeight="600" className="font-mono">
              Ch A: {telemetry.leverChannelAPct}% · Ch B: {telemetry.leverChannelBPct}%
            </text>
            <text x="223" y="68" fill="#CBD5E1" fontSize="9.5">
              2 sinyal tegangan berlawanan
            </text>
            <text x="223" y="84" fill="#94A3B8" fontSize="9">
              Bukan Body Positioner Sensor
            </text>

            {/* Dual Opposite Signal Lines -> Retarder Controller */}
            <line
              x1="388"
              y1="40"
              x2="426"
              y2="40"
              stroke="#F59E0B"
              strokeWidth="2"
              strokeDasharray="5 3"
              className={input.lever !== "HOLD" ? "flow-animate-forward" : ""}
            />
            <line
              x1="388"
              y1="70"
              x2="426"
              y2="70"
              stroke="#F59E0B"
              strokeWidth="2"
              strokeDasharray="5 3"
              className={input.lever !== "HOLD" ? "flow-animate-forward" : ""}
            />
            <polygon points="426,36 433,40 426,44" fill="#F59E0B" />
            <polygon points="426,66 433,70 426,74" fill="#F59E0B" />

            {/* Retarder Controller */}
            <rect
              x="433"
              y="10"
              width="175"
              height="90"
              rx="6"
              fill="#16212E"
              stroke="#38BDF8"
              strokeWidth="1.5"
            />
            <text x="444" y="29" fill="#7DD3FC" fontSize="9.5" fontWeight="600">
              RETARDER CONTROLLER
            </text>
            <text x="444" y="48" fill="#F8FAFC" fontSize="11.5" fontWeight="700">
              Output Kontrol Listrik
            </text>
            <text x="444" y="66" fill="#FBBF24" fontSize="9.5" className="font-mono">
              45600 Ref: {telemetry.simulatedCommandMa} mA (Sim)
            </text>
            <text x="444" y="83" fill="#94A3B8" fontSize="9">
              Monitor 0–1000 mA (Ref.)
            </text>

            {/* Separate HEPC and HSOL Outputs */}
            <line
              x1="608"
              y1="34"
              x2="638"
              y2="34"
              stroke={
                telemetry.hepcOutputState === "OPEN_CIRCUIT"
                  ? "#EF4444"
                  : isHepcActive
                    ? "#F59E0B"
                    : "#475569"
              }
              strokeWidth="2.5"
              strokeDasharray={telemetry.hepcOutputState === "OPEN_CIRCUIT" ? "3 3" : "6 3"}
            />
            <rect
              x="638"
              y="14"
              width="112"
              height="38"
              rx="5"
              fill="#131C26"
              stroke={
                telemetry.hepcOutputState === "OPEN_CIRCUIT"
                  ? "#EF4444"
                  : isHepcActive
                    ? "#F59E0B"
                    : "#334155"
              }
              strokeWidth="1.4"
            />
            <text x="647" y="30" fill="#FBBF24" fontSize="9.5" fontWeight="700" className="font-mono">
              HEPC OUTPUT
            </text>
            <text x="647" y="44" fill="#CBD5E1" fontSize="9">
              {telemetry.hepcOutputState === "OPEN_CIRCUIT"
                ? "PUTUS (Simulasi)"
                : isHepcActive
                  ? "Ke Hoist EPC Valve"
                  : "Standby"}
            </text>

            <line
              x1="608"
              y1="76"
              x2="638"
              y2="76"
              stroke={isHsolActive ? "#F59E0B" : "#475569"}
              strokeWidth="2.5"
              strokeDasharray="6 3"
            />
            <rect
              x="638"
              y="58"
              width="112"
              height="38"
              rx="5"
              fill="#131C26"
              stroke={isHsolActive ? "#F59E0B" : "#334155"}
              strokeWidth="1.4"
            />
            <text x="647" y="74" fill="#FBBF24" fontSize="9.5" fontWeight="700" className="font-mono">
              HSOL OUTPUT
            </text>
            <text x="647" y="88" fill="#CBD5E1" fontSize="9">
              {isHsolActive ? "Hoist Selector Aktif" : "Standby"}
            </text>

            {/* Electrical Path downwards to Layer 2 EPC Valve */}
            <line
              x1="694"
              y1="52"
              x2="694"
              y2="122"
              stroke={
                telemetry.hepcOutputState === "OPEN_CIRCUIT"
                  ? "#EF4444"
                  : isHepcActive
                    ? "#F59E0B"
                    : "#475569"
              }
              strokeWidth="2.5"
              strokeDasharray="5 4"
            />
          </svg>
        </div>

        {/* Inter-Layer Bridge 1 -> 2 (Electrical Control Signal) */}
        <div className="flex flex-wrap items-center justify-center gap-3 py-0.5 text-xs font-mono tabular-nums">
          <ArrowDown
            className={`w-4 h-4 ${
              telemetry.hepcOutputState === "OPEN_CIRCUIT"
                ? "text-red-400"
                : isHepcActive
                  ? "text-amber-400"
                  : "text-slate-600"
            }`}
          />
          <span
            className={
              telemetry.hepcOutputState === "OPEN_CIRCUIT"
                ? "text-red-300 font-semibold"
                : isHepcActive
                  ? "text-amber-300"
                  : "text-slate-500"
            }
          >
            [ENGINEERING CORRELATION] HEPC ↔ Hoist EPC Control Output ({telemetry.simulatedCommandMa} mA Simulasi) · HSOL ↔ Selector ({telemetry.hsolOutputState})
          </span>
        </div>

        {/* ================= LAYER 2: PILOT / CONTROL FUNCTION (EPC VALVE) ================= */}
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
                02. Layer 2 – Pilot / Control Function (EPC Valve · SEN05913-00 p. 37)
              </span>
            </div>

            <div className="font-mono text-xs tabular-nums text-slate-300">
              Root Ref (OEM 50–80 °C):{" "}
              <strong className="text-sky-300">2.6 / 3.4 ± 0.49 MPa</strong>
              <span className="mx-2 text-slate-600" aria-hidden="true">|</span>
              Pilot Simulasi:{" "}
              <strong className="text-amber-300">
                {telemetry.epcPilotPressureMpa.toFixed(2)} MPa
              </strong>
            </div>
          </div>

          {telemetry.pilotZeroNotice && (
            <div className="mb-2.5 rounded border border-amber-500/40 bg-amber-950/20 px-3 py-1.5 text-[11px] font-mono text-amber-200">
              {telemetry.pilotZeroNotice}
            </div>
          )}

          <svg
            viewBox="0 0 760 132"
            className="w-full h-auto block"
            aria-label="Diagram Layer 2 EPC Valve Port Group Terpisah"
          >
            {/* Left: OEM Root Pressure & Tank Reference */}
            <rect
              x="10"
              y="14"
              width="210"
              height="104"
              rx="6"
              fill="#131C26"
              stroke={input.fault === "PILOT_PRESSURE_DROP" ? "#EF4444" : "#0EA5E9"}
              strokeWidth="1.5"
            />
            <text x="22" y="33" fill="#7DD3FC" fontSize="9.5" fontWeight="600">
              DUMP EPC ROOT PRESSURE (OEM FACT)
            </text>
            <text x="22" y="52" fill="#F8FAFC" fontSize="10.5" fontWeight="600" className="font-mono">
              650 rpm: 2.6 ± 0.49 MPa
            </text>
            <text x="22" y="69" fill="#F8FAFC" fontSize="10.5" fontWeight="600" className="font-mono">
              2,250 rpm: 3.4 ± 0.49 MPa
            </text>
            <text
              x="22"
              y="90"
              fill={input.fault === "PILOT_PRESSURE_DROP" ? "#FCA5A5" : "#94A3B8"}
              fontSize="9.5"
            >
              Simulasi Root: {telemetry.epcRootPressureMpa.toFixed(2)} MPa
            </text>
            <text x="22" y="106" fill="#64748B" fontSize="9">
              Ref: SEN05927-01 p. 14
            </text>

            {/* Pilot Line into EPC Valve P1 */}
            <line
              x1="220"
              y1="66"
              x2="262"
              y2="66"
              stroke={input.fault === "PILOT_PRESSURE_DROP" ? "#F87171" : "#0EA5E9"}
              strokeWidth="2.8"
            />
            <polygon
              points="262,61 270,66 262,71"
              fill={input.fault === "PILOT_PRESSURE_DROP" ? "#F87171" : "#0EA5E9"}
            />

            {/* Center-Right: Separate EPC Valve Port Group Block (6 OEM Ports) */}
            <rect
              x="270"
              y="10"
              width="480"
              height="112"
              rx="6"
              fill="#16212E"
              stroke={isPilotActive ? "#0EA5E9" : "#334155"}
              strokeWidth="1.75"
            />
            <text x="284" y="29" fill="#7DD3FC" fontSize="9.6" fontWeight="700">
              HOIST EPC VALVE — GRUP PORT TERPISAH (SEN05913-00 p. 37)
            </text>
            <text x="580" y="29" fill="#FBBF24" fontSize="8.2" className="font-mono">
              P2: Pick-up (Bukan Output Pilot)
            </text>

            {/* Render the 6 official EPC Valve Ports clearly */}
            {EPC_VALVE_PORTS.map((p, idx) => {
              const col = idx % 3;
              const row = Math.floor(idx / 3);
              const px = 284 + col * 154;
              const py = 40 + row * 38;
              const isHighlighted =
                (p.port === "A" && telemetry.activeEpcPort === "A") ||
                (p.port === "B" && telemetry.activeEpcPort === "B");
              const shortDesc =
                p.port === "P2"
                  ? "Pick-up (Bukan pilot)"
                  : p.description;

              return (
                <g key={p.port}>
                  <rect
                    x={px}
                    y={py}
                    width="144"
                    height="32"
                    rx="4"
                    fill={isHighlighted ? "#0C4A6E" : "#0B1117"}
                    stroke={isHighlighted ? "#38BDF8" : "#334155"}
                    strokeWidth={isHighlighted ? "1.6" : "1"}
                  />
                  <text
                    x={px + 8}
                    y={py + 14}
                    fill={isHighlighted ? "#38BDF8" : "#F8FAFC"}
                    fontSize="10"
                    fontWeight="700"
                    className="font-mono"
                  >
                    Port {p.port}
                  </text>
                  <text x={px + 8} y={py + 26} fill="#94A3B8" fontSize="8.3">
                    {shortDesc}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Inter-Layer Bridge 2 <-> 3: ENGINEERING CORRELATION (Distinct Dotted Style, NEVER hydraulic flow) */}
        <div className="rounded-md border border-violet-500/30 bg-[#0B1117] px-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-violet-300 font-semibold">
              ENGINEERING CORRELATION (Bukan Jalur Internal Oli Langsung)
            </span>
            <span className="text-slate-300">
              {telemetry.activeEpcPort === "A"
                ? "Aktif: EPC Port A ↔ Hoist Valve PB / RAISE"
                : telemetry.activeEpcPort === "B"
                  ? "Aktif: EPC Port B ↔ Hoist Valve PA / LOWER-FLOAT"
                  : "Korelasi: EPC A ↔ PB (RAISE) · EPC B ↔ PA (LOWER/FLOAT)"}
            </span>
          </div>
          <svg viewBox="0 0 760 22" className="w-full h-auto block mt-1" aria-hidden="true">
            <line
              x1="150"
              y1="11"
              x2="340"
              y2="11"
              stroke={telemetry.activeEpcPort === "A" ? "#A78BFA" : "#475569"}
              strokeWidth="2"
              strokeDasharray="2 5"
            />
            <polygon
              points="150,7 156,11 150,15 144,11"
              fill="none"
              stroke={telemetry.activeEpcPort === "A" ? "#A78BFA" : "#64748B"}
              strokeWidth="1.5"
            />
            <polygon
              points="340,7 346,11 340,15 334,11"
              fill="none"
              stroke={telemetry.activeEpcPort === "A" ? "#A78BFA" : "#64748B"}
              strokeWidth="1.5"
            />

            <line
              x1="420"
              y1="11"
              x2="610"
              y2="11"
              stroke={telemetry.activeEpcPort === "B" ? "#A78BFA" : "#475569"}
              strokeWidth="2"
              strokeDasharray="2 5"
            />
            <polygon
              points="420,7 426,11 420,15 414,11"
              fill="none"
              stroke={telemetry.activeEpcPort === "B" ? "#A78BFA" : "#64748B"}
              strokeWidth="1.5"
            />
            <polygon
              points="610,7 616,11 610,15 604,11"
              fill="none"
              stroke={telemetry.activeEpcPort === "B" ? "#A78BFA" : "#64748B"}
              strokeWidth="1.5"
            />
          </svg>
        </div>

        {/* ================= LAYER 3: MAIN HYDRAULIC ================= */}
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
                03. Layer 3 – Main Hydraulic (Steering → P · Port Eksternal A/B vs Chamber Internal p. 34–35)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
              <span className="text-slate-300">
                Aktuasi Valve (Sim):{" "}
                <strong className="text-emerald-300">
                  {telemetry.mainSpoolShiftPct > 0
                    ? `+${telemetry.mainSpoolShiftPct}% RAISE`
                    : telemetry.mainSpoolShiftPct < 0
                      ? `${telemetry.mainSpoolShiftPct}% ${input.lever}`
                      : "HOLD 0%"}
                </strong>
              </span>
              <span className="text-slate-600" aria-hidden="true">|</span>
              <span className="text-slate-300">
                Sudut Bak (Sim):{" "}
                <strong className="text-emerald-300">{input.bodyAngleDeg.toFixed(1)}°</strong>
              </span>
            </div>
          </div>

          <svg
            viewBox="0 0 760 222"
            className="w-full h-auto block"
            aria-label="Diagram Layer 3 Main Hydraulic System"
          >
            {/* Left: Canonical HD785-7 Hoist Cylinder & Dump Body */}
            <rect
              x="10"
              y="10"
              width="290"
              height="192"
              rx="6"
              fill="#0B1117"
              stroke="#1E293B"
              strokeWidth="1.2"
            />
            <text x="22" y="28" fill="#94A3B8" fontSize="9.5" fontWeight="600">
              HOIST CYLINDER &amp; DUMP BODY (SIMULASI)
            </text>
            <text x="22" y="48" fill="#34D399" fontSize="13" fontWeight="700" className="font-mono">
              {kinematics.clampedAngleDeg.toFixed(1)}° / 49.0°
            </text>
            <text x="22" y="64" fill="#94A3B8" fontSize="9.5" className="font-mono">
              Payload (Sim): {input.payloadTons} T · Ekstensi {Math.round(kinematics.extensionRatio * 100)}%
            </text>

            <g transform="translate(15, 22) scale(1)">
              <line
                x1={geom.groundLine.x1}
                y1={geom.groundLine.y}
                x2={geom.groundLine.x2}
                y2={geom.groundLine.y}
                stroke="#334155"
                strokeWidth="1.5"
              />
              <rect
                x={geom.chassis.x}
                y={geom.chassis.y}
                width={geom.chassis.width}
                height={geom.chassis.height}
                rx={geom.chassis.rx}
                fill="#334155"
              />
              <polygon
                points={polygonToSvgPoints(geom.cabPolygon)}
                fill="#D97706"
                stroke="#F59E0B"
                strokeWidth="1"
              />
              <rect
                x={geom.cabWindow.x}
                y={geom.cabWindow.y}
                width={geom.cabWindow.width}
                height={geom.cabWindow.height}
                rx={geom.cabWindow.rx}
                fill="#0F172A"
              />
              {geom.wheels.map((w, idx) => (
                <g key={idx}>
                  <circle
                    cx={w.cx}
                    cy={w.cy}
                    r={w.r}
                    fill="#1E293B"
                    stroke="#64748B"
                    strokeWidth="2.5"
                  />
                  <circle cx={w.cx} cy={w.cy} r={w.hubR} fill="#94A3B8" />
                </g>
              ))}

              <line
                x1={kinematics.cylinderBase.x}
                y1={kinematics.cylinderBase.y}
                x2={kinematics.stage1SleeveEnd.x}
                y2={kinematics.stage1SleeveEnd.y}
                stroke="#64748B"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <line
                x1={kinematics.cylinderBase.x}
                y1={kinematics.cylinderBase.y}
                x2={kinematics.cylinderTopPin.x}
                y2={kinematics.cylinderTopPin.y}
                stroke={
                  input.lever === "RAISE" && isMainFlowActive
                    ? "#10B981"
                    : isMainFlowActive
                      ? "#38BDF8"
                      : "#CBD5E1"
                }
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <circle cx={kinematics.cylinderBase.x} cy={kinematics.cylinderBase.y} r="3.5" fill="#10B981" />
              <circle cx={kinematics.cylinderTopPin.x} cy={kinematics.cylinderTopPin.y} r="3.5" fill="#10B981" />

              <g
                transform={`translate(${kinematics.pivot.x}, ${kinematics.pivot.y}) rotate(${kinematics.clampedAngleDeg})`}
              >
                <polygon
                  points={polygonToSvgPoints(geom.dumpBodyLocalPolygon)}
                  fill="#EAB308"
                  stroke="#FDE047"
                  strokeWidth="1.2"
                />
                {input.payloadTons > 0 && (
                  <path
                    d={`M${payloadLocalBounds.startX} ${payloadLocalBounds.baseY} Q${payloadLocalBounds.ctrlX} ${
                      payloadLocalBounds.baseY -
                      (input.payloadTons / 91) * payloadLocalBounds.maxLiftY
                    } ${payloadLocalBounds.endX} ${payloadLocalBounds.baseY} Z`}
                    fill="#475569"
                    stroke="#64748B"
                    strokeWidth="1"
                  />
                )}
                <circle cx={0} cy={0} r="4" fill="#0F172A" stroke="#F8FAFC" strokeWidth="1.5" />
              </g>
            </g>

            {/* VA-04 Interface: Only draw external A/B directional arrowheads when verified (RAISE); NEVER draw external A/B flow arrows during FLOAT (SEN05913-00 p. 34) or unverified LOWER (p. 35) */}
            {input.lever === "FLOAT" || input.lever === "LOWER" ? (
              <>
                <path
                  d="M356 82 L326 82 L326 146 L298 146"
                  fill="none"
                  stroke="#475569"
                  strokeWidth="1.8"
                  strokeDasharray="4 4"
                />
                <text x="294" y="135" fill="#FBBF24" fontSize="7.1" fontWeight="700" className="font-mono">
                  {input.lever === "FLOAT" ? "A/B Ditahan" : "Verif. p. 35"}
                </text>
              </>
            ) : (
              <>
                <path
                  d="M356 82 L326 82 L326 146 L298 146"
                  fill="none"
                  stroke={telemetry.drawExternalCylinderArrows ? "#10B981" : "#64748B"}
                  strokeWidth={telemetry.drawExternalCylinderArrows ? "3.5" : "2.5"}
                />
                {/* Arrowhead toward Hoist Cylinder */}
                <polygon
                  points="300,141 290,146 300,151"
                  fill={telemetry.drawExternalCylinderArrows ? "#10B981" : "#64748B"}
                />
                {/* Arrowhead toward Hoist Valve (VA-04 bidirectional return/control) */}
                <polygon
                  points="350,77 360,82 350,87"
                  fill={telemetry.drawExternalCylinderArrows ? "#10B981" : "#64748B"}
                />
                <text x="301" y="135" fill="#6EE7B7" fontSize="8" fontWeight="700" className="font-mono">
                  Hanya A/B ↔
                </text>
              </>
            )}

            {/* Center: External Representative Hoist Valve Manifold (VA-05) + Differentiated Port Groups */}
            <rect
              x="356"
              y="10"
              width="244"
              height="136"
              rx="6"
              fill="#16212E"
              stroke={telemetry.drawExternalCylinderArrows ? "#10B981" : "#334155"}
              strokeWidth="1.75"
            />
            <text x="366" y="24" fill="#6EE7B7" fontSize="9.2" fontWeight="700">
              HOIST VALVE — ILUSTRASI EKSTERNAL (VA-05)
            </text>
            <text x="366" y="35" fill="#94A3B8" fontSize="6.7" className="font-mono">
              Tanpa Cutaway · Port Eksternal A/B ≠ Chamber Internal (p.35)
            </text>

            {/* External Cast Manifold Housing Silhouette (No internal spool/check valve cutaway) */}
            <g>
              {/* Left Pilot End-Cap Flange (PA) */}
              <rect
                x="372"
                y="44"
                width="20"
                height="22"
                rx="2"
                fill={telemetry.correlatedHoistPilotPort === "PA (LOWER/FLOAT)" ? "#312E81" : "#1E293B"}
                stroke={telemetry.correlatedHoistPilotPort === "PA (LOWER/FLOAT)" ? "#A78BFA" : "#64748B"}
                strokeWidth="1.2"
              />
              <text x="382" y="58" textAnchor="middle" fill="#C4B5FD" fontSize="7.5" fontWeight="700" className="font-mono">
                PA
              </text>

              {/* Central External Cast Manifold Block */}
              <rect
                x="394"
                y="40"
                width="168"
                height="30"
                rx="4"
                fill="#0F172A"
                stroke="#64748B"
                strokeWidth="1.5"
              />
              {/* External cast body ribs & mounting bolt lugs */}
              <line x1="426" y1="40" x2="426" y2="70" stroke="#334155" strokeWidth="1.5" />
              <line x1="478" y1="40" x2="478" y2="70" stroke="#334155" strokeWidth="1.5" />
              <line x1="530" y1="40" x2="530" y2="70" stroke="#334155" strokeWidth="1.5" />
              <circle cx="404" cy="47" r="2" fill="#94A3B8" />
              <circle cx="552" cy="47" r="2" fill="#94A3B8" />
              <circle cx="404" cy="63" r="2" fill="#94A3B8" />
              <circle cx="552" cy="63" r="2" fill="#94A3B8" />
              <text x="478" y="58" textAnchor="middle" fill="#E2E8F0" fontSize="8.5" fontWeight="700" className="font-mono">
                HOIST VALVE MANIFOLD
              </text>

              {/* Right Pilot End-Cap Flange (PB) */}
              <rect
                x="564"
                y="44"
                width="20"
                height="22"
                rx="2"
                fill={telemetry.correlatedHoistPilotPort === "PB (RAISE)" ? "#312E81" : "#1E293B"}
                stroke={telemetry.correlatedHoistPilotPort === "PB (RAISE)" ? "#A78BFA" : "#64748B"}
                strokeWidth="1.2"
              />
              <text x="574" y="58" textAnchor="middle" fill="#C4B5FD" fontSize="7.5" fontWeight="700" className="font-mono">
                PB
              </text>
            </g>

            {/* Differentiated Port Subgroups: Working Cylinder (A, B) vs Pilot Interface (PA, PB) vs Supply/Return (P, T) */}
            <text x="366" y="81" fill="#34D399" fontSize="6.8" fontWeight="700" className="font-mono">
              KERJA SILINDER
            </text>
            <text x="444" y="81" fill="#C4B5FD" fontSize="6.8" fontWeight="700" className="font-mono">
              PILOT INTERFACE
            </text>
            <text x="526" y="81" fill="#7DD3FC" fontSize="6.8" fontWeight="700" className="font-mono">
              SUPPLY / RET
            </text>

            {HOIST_VALVE_PORTS.map((hp) => {
              const layoutMap: Record<string, { x: number; y: number }> = {
                A: { x: 366, y: 85 },
                B: { x: 366, y: 114 },
                PA: { x: 444, y: 85 },
                PB: { x: 444, y: 114 },
                P: { x: 526, y: 85 },
                T: { x: 526, y: 114 },
              };
              const subLabelMap: Record<string, string> = {
                A: "Head End",
                B: "Bottom End",
                PA: "Pilot LWR/FLT",
                PB: "Pilot RAISE",
                P: "Main Supply",
                T: "Main Return",
              };
              const pos = layoutMap[hp.port] ?? { x: 366, y: 85 };
              const isCylinderPort = hp.portCategory === "Working Cylinder Interface";
              const isPilotPort = hp.portCategory === "Pilot Control Interface";
              const isActive =
                (hp.port === "PB" && telemetry.correlatedHoistPilotPort === "PB (RAISE)") ||
                (hp.port === "PA" && telemetry.correlatedHoistPilotPort === "PA (LOWER/FLOAT)") ||
                hp.port === "P" ||
                (telemetry.drawExternalCylinderArrows && isCylinderPort);

              return (
                <g key={hp.port}>
                  <rect
                    x={pos.x}
                    y={pos.y}
                    width="68"
                    height="25"
                    rx="3"
                    fill={
                      isActive
                        ? isPilotPort
                          ? "#2E1065"
                          : isCylinderPort
                            ? "#064E3B"
                            : "#0C4A6E"
                        : "#0B1117"
                    }
                    stroke={
                      isPilotPort
                        ? isActive
                          ? "#A78BFA"
                          : "#4C1D95"
                        : isCylinderPort
                          ? isActive
                            ? "#10B981"
                            : "#14532D"
                          : isActive
                            ? "#38BDF8"
                            : "#334155"
                    }
                    strokeWidth="1.1"
                  />
                  <text
                    x={pos.x + 34}
                    y={pos.y + 11.5}
                    textAnchor="middle"
                    fill={
                      isPilotPort
                        ? "#DDD6FE"
                        : isCylinderPort
                          ? "#6EE7B7"
                          : "#BAE6FD"
                    }
                    fontSize="8.2"
                    fontWeight="700"
                    className="font-mono"
                  >
                    Port {hp.port}
                  </text>
                  <text
                    x={pos.x + 34}
                    y={pos.y + 21}
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="6.7"
                    className="font-mono"
                  >
                    {subLabelMap[hp.port] ?? ""}
                  </text>
                </g>
              );
            })}

            {/* Right: Steering Control Valve -> Hoist Valve Port P (Unidirectional) */}
            <rect
              x="626"
              y="14"
              width="124"
              height="74"
              rx="6"
              fill="#131C26"
              stroke="#10B981"
              strokeWidth="1.5"
            />
            <text x="636" y="33" fill="#6EE7B7" fontSize="9" fontWeight="700">
              STEERING CONTROL
            </text>
            <text x="636" y="47" fill="#6EE7B7" fontSize="9" fontWeight="700">
              VALVE
            </text>
            <text x="636" y="65" fill="#F8FAFC" fontSize="9.5" className="font-mono">
              → Hoist Port P
            </text>
            <text x="636" y="80" fill="#94A3B8" fontSize="8.5" className="font-mono">
              {input.engineRpm} RPM (Flow {telemetry.simulatedPumpFlowPct}%)
            </text>

            <line
              x1="626"
              y1="52"
              x2="604"
              y2="52"
              stroke="#10B981"
              strokeWidth="4"
            />
            <polygon points="605,47 596,52 605,57" fill="#10B981" />

            {/* Bottom Right: Active Mode Flow & OEM Cycle Timing Benchmark Box */}
            <rect
              x="356"
              y="152"
              width="394"
              height="62"
              rx="6"
              fill="#131C26"
              stroke="#334155"
              strokeWidth="1.2"
            />
            <text x="368" y="167" fill="#34D399" fontSize="8.4" fontWeight="700">
              ALIRAN MODE {input.lever} · OEM REF (SEN05913-00 pp. 34–35 · SEN05927-01 p. 14)
            </text>
            <text x="368" y="181" fill="#FBBF24" fontSize="7.4" fontWeight="600" className="font-mono">
              {input.lever === "RAISE"
                ? "Supply: Port P → Port B (Bottom End) · Return: Port A (Head End) → Port T"
                : input.lever === "LOWER"
                  ? "PARTIAL: Port Ekst. A/B ≠ Chamber Int. A/B (Verif. SEN05913-00 p. 35)"
                  : input.lever === "FLOAT"
                    ? "p.34: Chamber C↔D, B&H↔D · C/B→Silinder · C/D→Cooler · Head↔Bottom"
                    : "HOLD: Port Eksternal A (Head End) & B (Bottom End) Tertahan · P → T"}
            </text>
            <text x="368" y="195" fill="#E2E8F0" fontSize="7.7" className="font-mono">
              {input.lever === "FLOAT"
                ? "Panah eksternal A/B TIDAK digambar sebelum dicocokkan diagram OEM"
                : `Angkat: ${OEM_PERFORMANCE_STANDARDS.bodyLiftingStandard.split(" (")[0]}`}
            </text>
            <text x="368" y="207" fill="#CBD5E1" fontSize="7.7" className="font-mono">
              Turun: {OEM_PERFORMANCE_STANDARDS.bodyLoweringStandard.split(" (")[0]}
            </text>
          </svg>
        </div>
      </div>

      {/* Mandatory HQ Simulation Disclaimer */}
      <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>{HQ_SIMULATION_DISCLAIMER}</span>
        <span className="font-mono text-amber-300">
          {telemetry.dataClassification}
        </span>
      </div>
    </div>
  );
};
