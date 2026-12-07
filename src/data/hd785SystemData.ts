import { SIMULATION_LIMITS } from "../config/hd785Geometry";

export type HoistLeverPosition = "RAISE" | "HOLD" | "FLOAT" | "LOWER";

export type FaultMode = "NONE" | "EPC_OPEN_CIRCUIT" | "PILOT_PRESSURE_DROP";

export type LayerId = "overview" | "layer1" | "layer2" | "layer3";

export type EvidenceClassification =
  | "OEM FACT"
  | "ENGINEERING EXPLANATION"
  | "ENGINEERING CORRELATION"
  | "SIMULATED / ILLUSTRATIVE"
  | "NOT VERIFIED"
  | "PARTIAL / REQUIRES VERIFICATION";

export const HQ_SIMULATION_DISCLAIMER =
  "Simulation values are illustrative and are not actual machine measurements or OEM specifications unless explicitly identified as OEM FACT.";

export const PILOT_ZERO_SIMULATION_NOTICE =
  "Nilai 0.00 MPa merupakan kondisi awal/default simulasi, bukan hasil pengukuran aktual atau nilai target OEM.";

export const OEM_PERFORMANCE_STANDARDS = {
  epcRootPressureHighIdle: "3.4 ± 0.49 MPa @ 2,250 rpm (SEN05927-01 p. 14)",
  epcRootPressureLowIdle: "2.6 ± 0.49 MPa @ 650 rpm (SEN05927-01 p. 14)",
  monitoringCode45600: "Monitoring Code 45600 (HOIST EPC DIR), range tampilan 0–1000 mA (SEN05931-00 p. 41)",
  bodyLiftingStandard: "13 ± 1.5 detik @ 1,900 rpm, suhu oli 50–80 °C (SEN05913-00 p. 7, SEN05927-01 p. 14)",
  bodyLoweringStandard: "14 ± 1.5 detik @ 650 rpm, tuas FLOAT, suhu oli 50–80 °C (SEN05913-00 p. 7, SEN05927-01 p. 14)",
} as const;

export interface EvidenceRegisterItem {
  id: string;
  topic: string;
  functionalPrincipleClass: EvidenceClassification;
  quantitativeStatusClass: EvidenceClassification;
  oemFacts: string[];
  unverifiedGaps: string[];
  implementationRule: string;
  references: string[];
}

export interface ClassificationGuideEntry {
  classification: EvidenceClassification;
  definition: string;
}

export const EVIDENCE_CLASSIFICATION_GUIDE: readonly ClassificationGuideEntry[] = [
  {
    classification: "OEM FACT",
    definition: "Fakta teknis, port, atau standar nilai yang terkonfirmasi langsung pada Komatsu Shop Manual SEN05900-10.",
  },
  {
    classification: "ENGINEERING EXPLANATION",
    definition: "Penjelasan mekanisme kerja sistem (termasuk arah supply/return per mode operasi) yang diturunkan konsisten dari prinsip manual OEM.",
  },
  {
    classification: "ENGINEERING CORRELATION",
    definition: "Korelasi fungsional antar-layer (HEPC, HSOL, EPC A↔PB, EPC B↔PA); bukan jalur aliran oli internal langsung.",
  },
  {
    classification: "SIMULATED / ILLUSTRATIVE",
    definition: "Nilai modulasi, arus mA estimasi, tekanan pilot ilustratif, atau variasi kecepatan payload — BUKAN karakteristik resmi OEM.",
  },
  {
    classification: "PARTIAL / REQUIRES VERIFICATION",
    definition: "Prinsip umum terkonfirmasi OEM, namun nilai tegangan/halaman langkah spesifik memerlukan verifikasi manual bengkel unit.",
  },
  {
    classification: "NOT VERIFIED",
    definition: "Kurva kuantitatif (mA vs MPa, frekuensi PWM, kecepatan silinder vs payload) belum tersedia pada dokumen referensi aktif.",
  },
] as const;

export const TECHNICAL_EVIDENCE_REGISTER: readonly EvidenceRegisterItem[] = [
  {
    id: "ev-5-1",
    topic: "5.1 Arus PWM vs Tekanan Pilot EPC & Definisi P1/P2",
    functionalPrincipleClass: "OEM FACT",
    quantitativeStatusClass: "NOT VERIFIED",
    oemFacts: [
      "EPC Valve mengatur tekanan pilot menuju Hoist Valve dengan grup port terpisah (SEN05913-00 p. 37): P1 = from hydraulic tank; P2 = pick-up port (bukan jalur output pilot ke Hoist Valve); T1/T2 = to hydraulic tank; A = ke sisi RAISE; B = ke sisi LOWER.",
      "Monitoring code 45600 (HOIST EPC DIR) menampilkan rentang 0–1000 mA (SEN05931-00 p. 41) — rentang tampilan monitor, bukan kurva arus kerja terkonfirmasi.",
      "Referensi Dump EPC root pressure (SEN05927-01 p. 14): 2.6 ± 0.49 MPa @ 650 rpm (low idle) dan 3.4 ± 0.49 MPa @ 2,250 rpm (high idle) pada suhu oli hidrolik 50–80 °C.",
    ],
    unverifiedGaps: [
      "Kurva transfer arus-ke-tekanan (mA vs MPa) aktual & duty cycle PWM.",
      "Pencocokan visual posisi Pick-up Port P2 (SEN05913-00 p. 37) terhadap oil pressure testing plug (2) pada SEN05929-06 berstatus PARTIAL / REQUIRES VERIFICATION (dilarang menyatakan plug (2) identik dengan P2 tanpa bukti diagram).",
    ],
    implementationRule:
      "Tampilkan nilai simulasi 0.00 MPa hanya sebagai kondisi awal/default simulasi (bukan pengukuran aktual/target OEM); labeli kurva output sebagai SIMULATED / ILLUSTRATIVE.",
    references: ["SEN05913-00 p. 37", "SEN05931-00 p. 41", "SEN05927-01 p. 14", "SEN05929-06"],
  },
  {
    id: "ev-5-2",
    topic: "5.2 Tegangan Potentiometer vs Posisi Tuas",
    functionalPrincipleClass: "OEM FACT",
    quantitativeStatusClass: "PARTIAL / REQUIRES VERIFICATION",
    oemFacts: [
      "Gerakan dump control lever menggerakkan rod yang memutar potentiometer (SEN05917-03 pp. 46–47).",
      "Satu potentiometer menghasilkan dua sinyal tegangan berlawanan (dual opposite signal channels) ke Retarder Controller.",
      "Dump control lever memiliki 4 posisi: RAISE, HOLD, FLOAT, LOWER (SEN05917-03 pp. 42–47).",
    ],
    unverifiedGaps: [
      "Pemetaan angka tegangan (Volt) lengkap untuk RAISE, HOLD, FLOAT, LOWER belum terverifikasi.",
      "Dilarang mencampuradukkan potentiometer tuas kabin dengan Body Positioner Sensor.",
    ],
    implementationRule:
      "Menampilkan animasi gerakan tuas dan dua kanal sinyal berlawanan (Ch A / Ch B) secara fungsional tanpa mengarang angka Volt OEM.",
    references: ["SEN05917-03 pp. 42–47"],
  },
  {
    id: "ev-5-3",
    topic: "5.3 Kecepatan Silinder vs Payload",
    functionalPrincipleClass: "OEM FACT",
    quantitativeStatusClass: "NOT VERIFIED",
    oemFacts: [
      "Tekanan pilot EPC mengendalikan aktuasi Hoist Valve dan Hoist Cylinder (SEN05913-00 p. 7).",
      "Standar waktu angkat bak (Body Lifting): 13 ± 1.5 detik @ 1,900 rpm, suhu oli 50–80 °C (SEN05927-01 p. 14, SEN05913-00 p. 7).",
      "Standar waktu turun bak (Body Lowering): 14 ± 1.5 detik @ 650 rpm, tuas FLOAT, suhu oli 50–80 °C (SEN05927-01 p. 14, SEN05913-00 p. 7).",
    ],
    unverifiedGaps: [
      "Kurva kecepatan silinder terhadap payload & faktor koreksi payload numerik tidak tersedia pada manual referensi.",
    ],
    implementationRule:
      "Menampilkan standar waktu OEM beserta nilai, syarat ukur, dan sumber (13 ± 1.5 detik angkat @ 1,900 rpm; 14 ± 1.5 detik turun FLOAT @ 650 rpm; oli 50–80 °C; SEN05927-01 p. 14 & SEN05913-00 p. 7), serta melabeli variasi kecepatan payload sebagai SIMULATED / ILLUSTRATIVE – NOT OEM CHARACTERISTIC.",
    references: ["SEN05913-00 p. 7", "SEN05927-01 p. 14"],
  },
  {
    id: "ev-5-4",
    topic: "5.4 Hoist Valve FLOAT (p. 34), LOWER (p. 35) & Audit P2",
    functionalPrincipleClass: "ENGINEERING EXPLANATION",
    quantitativeStatusClass: "PARTIAL / REQUIRES VERIFICATION",
    oemFacts: [
      "Mode FLOAT (SEN05913-00 p. 34 — OEM FACT): Chamber C terhubung ke D; Chamber B dan H terhubung ke D; oli dari steering mengalir melalui C/B menuju hoist cylinder; sebagian aliran C/D menuju steering oil cooler; sisi head dan bottom cylinder saling terhubung sehingga cylinder bebas bergerak.",
      "Pemisahan Terminologi Port Eksternal vs Chamber Internal: Port Eksternal A (Head End Connection) & B (Bottom End Connection) pada Master Interface Diagram V0.6 TIDAK disamakan secara otomatis dengan penamaan Chamber Internal A/B pada SEN05913-00 p. 35.",
      "Port PA & PB terpisah sebagai Pilot Control Interface; P & T sebagai Main Supply / Return.",
    ],
    unverifiedGaps: [
      "FLOAT: Pemetaan panah port eksternal A/B belum dicocokkan ke diagram OEM relevan (panah eksternal A/B dilarang digambar pada mode FLOAT).",
      "LOWER: Pencocokan jalur supply/return Port Eksternal A/B terhadap gambar OEM SEN05913-00 p. 35 memerlukan verifikasi diagram (PARTIAL / REQUIRES VERIFICATION).",
      "P2 vs oil pressure testing plug (2) pada SEN05929-06 belum dicocokkan dengan diagram OEM (PARTIAL / REQUIRES VERIFICATION).",
    ],
    implementationRule:
      "Tahan panah eksternal A/B pada FLOAT; pisahkan Port Eksternal A/B vs Chamber Internal A/B pada LOWER; pertahankan status PARTIAL / REQUIRES VERIFICATION pada P2 vs plug (2).",
    references: ["Master Interface Diagram V0.6", "SEN05913-00 pp. 34, 35, 37", "SEN05927-01 p. 14", "SEN05929-06"],
  },
];

export interface ParameterRegistryEntry {
  id: string;
  name: string;
  unit: string;
  classification: EvidenceClassification;
  sourceOrFormulaRef: string;
  status: "Editable Input" | "Fixed Default" | "Calculated Output" | "OEM Benchmark";
}

export const SIMULATOR_PARAMETER_REGISTRY: readonly ParameterRegistryEntry[] = [
  {
    id: "lever",
    name: "Dump Control Lever Position",
    unit: "Mode (RAISE / HOLD / FLOAT / LOWER)",
    classification: "OEM FACT",
    sourceOrFormulaRef: "SEN05917-03 pp. 42–47 (4 posisi resmi tuas kabin)",
    status: "Editable Input",
  },
  {
    id: "leverOpeningPct",
    name: "Bukaan Tuas Proporsional (Simulasi)",
    unit: "%",
    classification: "SIMULATED / ILLUSTRATIVE",
    sourceOrFormulaRef: "Model ilustratif modulasi langkah tuas (15–100%, Hold=0%, Float=55%)",
    status: "Editable Input",
  },
  {
    id: "engineRpm",
    name: "Engine Speed",
    unit: "RPM",
    classification: "OEM FACT",
    sourceOrFormulaRef: "SEN05927-01 p. 14 · Low Idle 650 rpm, Lift 1,900 rpm, High Idle 2,250 rpm (oli 50–80 °C)",
    status: "Editable Input",
  },
  {
    id: "payloadTons",
    name: "Simulated Payload Load",
    unit: "Ton",
    classification: "SIMULATED / ILLUSTRATIVE",
    sourceOrFormulaRef: "Input simulasi beban (Kurva kecepatan vs payload: NOT VERIFIED)",
    status: "Editable Input",
  },
  {
    id: "bodyAngleDeg",
    name: "Visual Dump Body Angle",
    unit: "Derajat (°)",
    classification: "SIMULATED / ILLUSTRATIVE",
    sourceOrFormulaRef: "Geometri kanonik HD785-7 (0°–49° · MF-AI-STUDIO-HQ-001)",
    status: "Editable Input",
  },
  {
    id: "potChannels",
    name: "Lever Potentiometer Opposite Channels (Ch A / Ch B)",
    unit: "% Indeks Relatif",
    classification: "PARTIAL / REQUIRES VERIFICATION",
    sourceOrFormulaRef: "SEN05917-03 pp. 46–47 (Prinsip 2 kanal: OEM FACT; nilai Volt: PARTIAL / REQUIRES VERIFICATION)",
    status: "Calculated Output",
  },
  {
    id: "pwmMonitoringSim",
    name: "Simulated EPC Command (Ref. Monitor 45600)",
    unit: "mA (Simulasi)",
    classification: "SIMULATED / ILLUSTRATIVE",
    sourceOrFormulaRef: "SEN05931-00 p. 41 (Display 0–1000 mA); kurva transfer mA-MPa: NOT VERIFIED",
    status: "Calculated Output",
  },
  {
    id: "epcRootPressure",
    name: "Dump EPC Root Pressure (Ref. SEN05927-01 p. 14)",
    unit: "MPa",
    classification: "OEM FACT",
    sourceOrFormulaRef: "2.6±0.49 MPa @650 rpm (low idle); 3.4±0.49 MPa @2,250 rpm (high idle); oli 50–80 °C. Pencocokan P2 vs plug (2) SEN05929-06: PARTIAL / REQUIRES VERIFICATION",
    status: "OEM Benchmark",
  },
  {
    id: "epcPilotPressureMpa",
    name: "Simulated EPC Pilot Output Pressure",
    unit: "MPa",
    classification: "SIMULATED / ILLUSTRATIVE",
    sourceOrFormulaRef: "0.00 MPa = kondisi awal/default simulasi (bukan pengukuran aktual/target OEM); kurva mA-MPa: NOT VERIFIED",
    status: "Calculated Output",
  },
  {
    id: "epcToHoistCorrelation",
    name: "Korelasi EPC ke Pilot Interface Hoist Valve (P2 bukan jalur output pilot)",
    unit: "Pasangan Port (A↔PB, B↔PA)",
    classification: "ENGINEERING CORRELATION",
    sourceOrFormulaRef: "Master V0.6 · EPC P1=from tank, P2=pick-up port, T1/T2=to tank; A↔PB (RAISE) & B↔PA (LOWER/FLOAT) sebagai korelasi teknik",
    status: "Fixed Default",
  },
  {
    id: "hoistModeFlowDirection",
    name: "Matriks Aliran 4 Mode (Port Eksternal A/B vs Chamber Internal)",
    unit: "Mode / Chamber / Port",
    classification: "ENGINEERING EXPLANATION",
    sourceOrFormulaRef: "RAISE: P→B & A→T; HOLD: A/B terkunci; FLOAT (p. 34): Chamber C↔D, B&H↔D, steering via C/B→silinder (tanpa panah eksternal A/B); LOWER (p. 35): Port Eksternal A/B ≠ Chamber Internal A/B (PARTIAL)",
    status: "Calculated Output",
  },
  {
    id: "mainSpoolShiftPct",
    name: "Simulasi Aktuasi Pengarah Aliran Hoist Valve",
    unit: "%",
    classification: "SIMULATED / ILLUSTRATIVE",
    sourceOrFormulaRef: "Indeks simulasi bukaan aliran per mode (tanpa klaim geometri spool internal)",
    status: "Calculated Output",
  },
  {
    id: "cycleTimingRef",
    name: "Body Lifting / Lowering Standard Time",
    unit: "Detik",
    classification: "OEM FACT",
    sourceOrFormulaRef: "SEN05927-01 p. 14 & SEN05913-00 p. 7 · Lift 13±1.5s @1,900 rpm; Lower 14±1.5s @650 rpm FLOAT; Oil 50–80 °C",
    status: "OEM Benchmark",
  },
  {
    id: "pwmToMpaCurve",
    name: "Kurva Transfer Arus PWM vs Tekanan Pilot EPC (mA vs MPa)",
    unit: "MPa/mA",
    classification: "NOT VERIFIED",
    sourceOrFormulaRef: "Belum tersedia pada paket referensi SEN05900-10 aktif (dilarang diklaim sebagai data OEM)",
    status: "OEM Benchmark",
  },
];

export interface SimulationInput {
  lever: HoistLeverPosition;
  leverOpeningPct: number; // 15 - 100%
  engineRpm: number; // 650 - 2250 RPM
  payloadTons: number; // 0 - 91 Ton (SIMULATED)
  bodyAngleDeg: number; // 0 - 49 degrees (SIMULATED visual)
  fault: FaultMode;
}

export interface SystemTelemetry {
  effectiveOpeningPct: number;
  leverChannelAPct: number; // SIMULATED / ILLUSTRATIVE functional channel A (0..100%)
  leverChannelBPct: number; // SIMULATED / ILLUSTRATIVE opposite channel B (100..0%)
  potentiometerMappingStatus: "PARTIAL / REQUIRES VERIFICATION";
  hepcOutputState: "ACTIVE_RAISE" | "ACTIVE_LOWER_FLOAT" | "STANDBY" | "OPEN_CIRCUIT";
  hsolOutputState: "ENGAGED" | "STANDBY";
  monitoringDisplayRangeLabel: string; // OEM FACT: Code 45600 0-1000 mA
  simulatedCommandMa: number; // SIMULATED / ILLUSTRATIVE – NOT OEM CHARACTERISTIC
  activeSolenoid: "NONE" | "RAISE_EPC" | "LOWER_EPC";
  snubbingActive: boolean;
  epcRootPressureMpa: number; // SIMULATED interpolation between OEM 2.6 & 3.4 MPa (or 1.15 on fault)
  epcPilotPressureMpa: number; // SIMULATED / ILLUSTRATIVE – NOT OEM CHARACTERISTIC
  pilotZeroNotice: string | null;
  drawExternalCylinderArrows: boolean; // True only for verified active external path (RAISE); strictly false for FLOAT & LOWER pending OEM diagram match
  activeEpcPort: "NONE" | "A" | "B";
  correlatedHoistPilotPort: "NONE" | "PB (RAISE)" | "PA (LOWER/FLOAT)";
  mainSpoolShiftPct: number; // SIMULATED / ILLUSTRATIVE (-100..+100%)
  simulatedPumpFlowPct: number; // SIMULATED / ILLUSTRATIVE relative flow index (RPM proportional)
  simulatedLoadPressureIndexPct: number; // SIMULATED / ILLUSTRATIVE
  cylinderTargetVelocityDegPerSec: number; // SIMULATED / ILLUSTRATIVE – NOT OEM CHARACTERISTIC
  estimatedCycleTimeSec: number | null; // SIMULATED estimate vs OEM 13±1.5s / 14±1.5s
  systemStatusLabel: string;
  causalSummary: string;
  dataClassification: "SIMULATED / ILLUSTRATIVE";
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function computeSystemTelemetry(rawInput: SimulationInput): SystemTelemetry {
  const lever = rawInput.lever;
  const fault = rawInput.fault;
  const leverOpeningPct = clamp(
    rawInput.leverOpeningPct,
    SIMULATION_LIMITS.MIN_OPENING_PCT,
    SIMULATION_LIMITS.MAX_OPENING_PCT
  );
  const engineRpm = clamp(
    rawInput.engineRpm,
    SIMULATION_LIMITS.MIN_RPM,
    SIMULATION_LIMITS.MAX_RPM
  );
  const payloadTons = clamp(
    rawInput.payloadTons,
    SIMULATION_LIMITS.MIN_PAYLOAD_TONS,
    SIMULATION_LIMITS.MAX_PAYLOAD_TONS
  );
  const bodyAngleDeg = clamp(
    rawInput.bodyAngleDeg,
    SIMULATION_LIMITS.MIN_BODY_ANGLE_DEG,
    SIMULATION_LIMITS.MAX_BODY_ANGLE_DEG
  );

  const openingFactor = leverOpeningPct / 100;

  // LAYER 1: Dump Control Lever Potentiometer (Two opposite channels - SEN05917-03 pp.46-47)
  // Voltage calibration is PARTIAL / REQUIRES VERIFICATION -> expressed functionally as Ch A / Ch B %
  let effectiveOpeningPct = 0;
  let leverChannelAPct = 50;
  let leverChannelBPct = 50;
  let targetCommandMa = 0;
  let activeSolenoid: "NONE" | "RAISE_EPC" | "LOWER_EPC" = "NONE";
  let snubbingActive = false;

  if (lever === "RAISE") {
    effectiveOpeningPct = Math.round(leverOpeningPct);
    leverChannelAPct = Math.round(50 + 50 * openingFactor); // 58..100%
    leverChannelBPct = 100 - leverChannelAPct; // Opposite channel 42..0%
    const topCushion = bodyAngleDeg >= 46 ? 0.5 : 1.0;
    if (bodyAngleDeg >= 46 && bodyAngleDeg < 49) {
      snubbingActive = true;
    }
    targetCommandMa = Math.round((300 + 600 * openingFactor) * topCushion);
    activeSolenoid = "RAISE_EPC";
  } else if (lever === "LOWER") {
    effectiveOpeningPct = Math.round(leverOpeningPct);
    leverChannelAPct = Math.round(50 - 50 * openingFactor); // 42..0%
    leverChannelBPct = 100 - leverChannelAPct; // Opposite channel 58..100%
    if (bodyAngleDeg > 0 && bodyAngleDeg <= 7) {
      snubbingActive = true;
      targetCommandMa = Math.max(260, Math.round((280 + 520 * openingFactor) * 0.45));
    } else {
      targetCommandMa = Math.round(280 + 520 * openingFactor);
    }
    activeSolenoid = "LOWER_EPC";
  } else if (lever === "FLOAT") {
    effectiveOpeningPct = 55;
    leverChannelAPct = 25;
    leverChannelBPct = 75;
    if (bodyAngleDeg > 0 && bodyAngleDeg <= 7) {
      snubbingActive = true;
      targetCommandMa = 260;
    } else {
      targetCommandMa = 450;
    }
    activeSolenoid = "LOWER_EPC";
  } else {
    effectiveOpeningPct = 0;
    leverChannelAPct = 50;
    leverChannelBPct = 50;
    targetCommandMa = 0;
    activeSolenoid = "NONE";
  }

  const simulatedCommandMa =
    fault === "EPC_OPEN_CIRCUIT" && lever !== "HOLD" ? 0 : targetCommandMa;

  const hepcOutputState: SystemTelemetry["hepcOutputState"] =
    lever === "HOLD"
      ? "STANDBY"
      : fault === "EPC_OPEN_CIRCUIT"
        ? "OPEN_CIRCUIT"
        : lever === "RAISE"
          ? "ACTIVE_RAISE"
          : "ACTIVE_LOWER_FLOAT";

  const hsolOutputState: SystemTelemetry["hsolOutputState"] =
    lever === "HOLD" ? "STANDBY" : "ENGAGED";

  // LAYER 2: EPC Valve Root Pressure (Interpolated illustratively between OEM 2.6 MPa @650rpm and 3.4 MPa @2250rpm)
  const rpmFrac = (engineRpm - 650) / (2250 - 650);
  const nominalRootMpa = Number((2.6 + rpmFrac * 0.8).toFixed(2));
  const epcRootPressureMpa = fault === "PILOT_PRESSURE_DROP" ? 1.1 : nominalRootMpa;

  // Illustrative Pilot Output Pressure (NOT OEM CHARACTERISTIC)
  let epcPilotPressureMpa = 0;
  if (simulatedCommandMa > 150) {
    const normCmd = clamp((simulatedCommandMa - 150) / 750, 0, 1);
    const maxPilot = Math.max(0, epcRootPressureMpa - 0.15);
    epcPilotPressureMpa = Number((normCmd * maxPilot).toFixed(2));
  }

  const activeEpcPort: "NONE" | "A" | "B" =
    epcPilotPressureMpa <= 0.1
      ? "NONE"
      : lever === "RAISE"
        ? "A"
        : "B";

  const correlatedHoistPilotPort: "NONE" | "PB (RAISE)" | "PA (LOWER/FLOAT)" =
    activeEpcPort === "A"
      ? "PB (RAISE)"
      : activeEpcPort === "B"
        ? "PA (LOWER/FLOAT)"
        : "NONE";

  // LAYER 3: Hoist Valve Spool & Cylinder Actuation (SIMULATED / ILLUSTRATIVE)
  const spoolMag =
    epcPilotPressureMpa <= 0.35
      ? 0
      : clamp((epcPilotPressureMpa - 0.35) / 2.25, 0, 1);

  let mainSpoolShiftPct = 0;
  if (lever === "RAISE" && fault !== "EPC_OPEN_CIRCUIT") {
    mainSpoolShiftPct = Math.round(spoolMag * 100);
  } else if ((lever === "LOWER" || lever === "FLOAT") && fault !== "EPC_OPEN_CIRCUIT") {
    mainSpoolShiftPct = -Math.round(spoolMag * (lever === "FLOAT" ? 55 : 100));
  }

  const simulatedPumpFlowPct = Math.round(35 + rpmFrac * 65);
  const simulatedLoadPressureIndexPct =
    lever === "HOLD" || mainSpoolShiftPct === 0
      ? 10
      : lever === "RAISE"
        ? Math.round(30 + (payloadTons / 91) * 65)
        : lever === "FLOAT"
          ? 12
          : 42;

  // Illustrative angular velocity calibrated around OEM 13s lifting @1900rpm (~3.77 deg/s) and 14s lowering @650rpm FLOAT (~3.50 deg/s)
  let cylinderTargetVelocityDegPerSec = 0;
  if (lever === "HOLD" || fault === "EPC_OPEN_CIRCUIT") {
    cylinderTargetVelocityDegPerSec = 0;
  } else if (lever === "RAISE") {
    if (mainSpoolShiftPct > 0 && bodyAngleDeg < 49) {
      const rpmSpeedFactor = engineRpm / 1900;
      const illustrativePayloadFactor = 1 - (payloadTons / 91) * 0.22; // Explicitly SIMULATED / ILLUSTRATIVE (Section 5.3)
      cylinderTargetVelocityDegPerSec = Number(
        (3.77 * (mainSpoolShiftPct / 100) * rpmSpeedFactor * illustrativePayloadFactor).toFixed(2)
      );
    }
  } else if (lever === "LOWER") {
    if (mainSpoolShiftPct < 0 && bodyAngleDeg > 0) {
      const rpmSpeedFactor = 0.65 + (engineRpm / 1900) * 0.55;
      cylinderTargetVelocityDegPerSec = -Number(
        (4.4 * (Math.abs(mainSpoolShiftPct) / 100) * rpmSpeedFactor).toFixed(2)
      );
    }
  } else if (lever === "FLOAT") {
    if (mainSpoolShiftPct < 0 && bodyAngleDeg > 0) {
      const illustrativeGravityFactor = 1 + (payloadTons / 91) * 0.18;
      cylinderTargetVelocityDegPerSec = -Number(
        (3.5 * (Math.abs(mainSpoolShiftPct) / 55) * illustrativeGravityFactor).toFixed(2)
      );
    }
  }

  const estimatedCycleTimeSec =
    Math.abs(cylinderTargetVelocityDegPerSec) > 0.05
      ? Number((49 / Math.abs(cylinderTargetVelocityDegPerSec)).toFixed(1))
      : null;

  const pilotZeroNotice =
    epcPilotPressureMpa === 0 ? PILOT_ZERO_SIMULATION_NOTICE : null;
  const drawExternalCylinderArrows =
    lever === "RAISE" && fault !== "EPC_OPEN_CIRCUIT" && mainSpoolShiftPct > 4;

  let systemStatusLabel = "HOLD · A/B Tertahan · P → T (Simulasi 0.00 MPa)";
  if (fault === "EPC_OPEN_CIRCUIT" && lever !== "HOLD") {
    systemStatusLabel = "GANGGUAN HEPC · Sirkuit EPC Terputus (Simulasi 0.00 MPa)";
  } else if (fault === "PILOT_PRESSURE_DROP" && lever !== "HOLD") {
    systemStatusLabel = "TEKANAN ROOT RENDAH · Aktuasi Terbatas (Simulasi)";
  } else if (lever === "RAISE" && bodyAngleDeg >= 49 && mainSpoolShiftPct > 0) {
    systemStatusLabel = "RAISE · Langkah Maksimal Bak (Simulasi)";
  } else if (snubbingActive) {
    systemStatusLabel = "PEREDAMAN AKHIR LANGKAH · Modulasi Ilustratif";
  } else if (lever === "RAISE") {
    systemStatusLabel = `RAISE · Supply P→B (Bottom) · Return A (Head)→T (${effectiveOpeningPct}%)`;
  } else if (lever === "LOWER") {
    systemStatusLabel = `LOWER · Port Eksternal A/B ≠ Chamber Internal (Verifikasi SEN05913-00 p. 35)`;
  } else if (lever === "FLOAT") {
    systemStatusLabel = "FLOAT (p. 34) · Chamber C↔D, B&H↔D · Head & Bottom Terhubung";
  }

  let causalSummary = "";
  if (fault === "EPC_OPEN_CIRCUIT" && lever !== "HOLD") {
    causalSummary = `Tuas berada di ${lever} (kanal berlawanan Ch A ${leverChannelAPct}% / Ch B ${leverChannelBPct}%). Karena output HEPC terputus, tekanan pilot simulasi 0.00 MPa (${PILOT_ZERO_SIMULATION_NOTICE}) dan Port Eksternal A/B tetap tertahan.`;
  } else if (fault === "PILOT_PRESSURE_DROP" && lever !== "HOLD") {
    causalSummary = `Retarder Controller mengirim perintah HEPC & HSOL, tetapi tekanan acuan root EPC turun menjadi ${epcRootPressureMpa.toFixed(2)} MPa (Simulasi, di bawah acuan SEN05927-01 p. 14: 2.6±0.49 MPa @650 rpm & 3.4±0.49 MPa @2,250 rpm pada oli 50–80 °C). Tekanan pilot simulasi hanya ${epcPilotPressureMpa.toFixed(2)} MPa sehingga aktuasi Hoist Valve terbatas (${Math.abs(mainSpoolShiftPct)}%).`;
  } else if (lever === "HOLD") {
    causalSummary = `Dump control lever di posisi HOLD (Ch A/Ch B seimbang 50%/50%). HEPC standby dan tekanan pilot simulasi 0.00 MPa — ${PILOT_ZERO_SIMULATION_NOTICE} Port Eksternal A (Head End) & B (Bottom End) tertahan.`;
  } else if (lever === "RAISE") {
    causalSummary = `Lever di RAISE (${effectiveOpeningPct}% bukaan simulasi): Layer 1 mengaktifkan HEPC & HSOL -> Layer 2 EPC Port A (P2 tetap pick-up port, bukan output pilot) berkorelasi dengan Pilot Interface PB -> Layer 3 mengalirkan suplai Port P → Port Eksternal B (Bottom End) untuk ekstensi dan return Port Eksternal A (Head End) → T.`;
  } else if (lever === "FLOAT") {
    causalSummary = `Lever di FLOAT (detent): Berdasarkan SEN05913-00 halaman 34 (OEM FACT), Chamber C terhubung ke chamber D, Chamber B dan H terhubung ke D, oli dari steering mengalir melalui C/B menuju hoist cylinder, sebagian aliran C/D menuju steering oil cooler, serta sisi head dan bottom cylinder saling terhubung sehingga cylinder bebas bergerak. Panah port eksternal A/B tidak digambar sebelum dicocokkan dengan diagram OEM relevan. Standar turun OEM: 14 ± 1.5 detik @ 650 rpm, oli 50–80 °C.`;
  } else {
    causalSummary = `Lever di LOWER (${effectiveOpeningPct}% bukaan simulasi): EPC Port B berkorelasi dengan Pilot Interface PA Hoist Valve. Terminologi Port Eksternal A (Head End Connection) & B (Bottom End Connection) pada Master V0.6 dipisahkan tegas dari Chamber Internal A/B pada SEN05913-00 halaman 35 — verifikasi jalur supply/return LOWER berstatus PARTIAL / REQUIRES VERIFICATION sampai dicocokkan dengan gambar OEM p. 35.`;
  }

  return {
    effectiveOpeningPct,
    leverChannelAPct,
    leverChannelBPct,
    potentiometerMappingStatus: "PARTIAL / REQUIRES VERIFICATION",
    hepcOutputState,
    hsolOutputState,
    monitoringDisplayRangeLabel: "Code 45600 · 0–1000 mA (Display Ref.)",
    simulatedCommandMa,
    activeSolenoid,
    snubbingActive,
    epcRootPressureMpa,
    epcPilotPressureMpa,
    pilotZeroNotice,
    drawExternalCylinderArrows,
    activeEpcPort,
    correlatedHoistPilotPort,
    mainSpoolShiftPct,
    simulatedPumpFlowPct,
    simulatedLoadPressureIndexPct,
    cylinderTargetVelocityDegPerSec,
    estimatedCycleTimeSec,
    systemStatusLabel,
    causalSummary,
    dataClassification: "SIMULATED / ILLUSTRATIVE",
  };
}

export interface LayerDetail {
  id: LayerId;
  indexLabel: string;
  title: string;
  subtitle: string;
  sourceCitation: string;
  roleSummary: string;
  signalFlow: {
    input: string;
    process: string;
    output: string;
  };
  keyComponents: {
    name: string;
    functionDesc: string;
    classification: EvidenceClassification;
    nominalSpec: string;
  }[];
  diagnosticRule: string;
  narrationScript: string;
}

export const LAYER_DETAILS: Record<LayerId, LayerDetail> = {
  overview: {
    id: "overview",
    indexLabel: "Sintesis 3 Layer",
    title: "Arsitektur 3 Layer EPC Valve & Hoist HD785-7",
    subtitle: "Pemisahan jalur listrik, fungsi pilot EPC (P1/P2/T1/T2 terpisah), aliran hidrolik utama, dan korelasi teknik",
    sourceCitation: "Shop Manual SEN05900-10 (SN 30001+) · Master Interface Diagram V0.6",
    roleSummary:
      "Pengendalian hoist HD785-7 memisahkan Layer 1 (Electrical Control), Layer 2 (Pilot / Control Function pada EPC Valve), dan Layer 3 (Main Hydraulic dari Steering Control Valve ke Hoist Valve & Cylinder). Port Eksternal A (Head End Connection) & B (Bottom End Connection) terpisah dari penamaan Chamber Internal A/B (SEN05913-00 p. 35), sementara fungsi FLOAT mengacu pada mekanisme chamber C/D/B/H (SEN05913-00 p. 34).",
    signalFlow: {
      input: "Dump Control Lever (RAISE, HOLD, FLOAT, LOWER) -> Rod -> Potentiometer (2 sinyal berlawanan)",
      process: "Retarder Controller (HEPC & HSOL) -> EPC Valve (P1=from tank, P2=pick-up port, T1/T2=to tank, A/B=ke sisi RAISE/LOWER) ↔ Pilot Interface (PB / PA)",
      output: "Steering Control Valve → Hoist Valve Port P; Port Eksternal A/B ↔ Hoist Cylinder (FLOAT: Chamber C↔D, B&H↔D p. 34; LOWER: verifikasi p. 35)",
    },
    keyComponents: [
      {
        name: "Layer 1: Electrical Control",
        functionDesc: "Dump Control Lever memutar potentiometer (2 sinyal berlawanan) ke Retarder Controller untuk mengendalikan HEPC & HSOL.",
        classification: "OEM FACT",
        nominalSpec: "SEN05917-03 pp. 42–47 · Mapping Volt: PARTIAL",
      },
      {
        name: "Layer 2: Pilot / EPC Valve",
        functionDesc: "P1: from hydraulic tank · P2: pick-up port (bukan output pilot) · T1/T2: to hydraulic tank · A/B: ke sisi RAISE/LOWER.",
        classification: "PARTIAL / REQUIRES VERIFICATION",
        nominalSpec: "2.6±0.49 (@650rpm) / 3.4±0.49 MPa (@2250rpm), Oli 50–80 °C",
      },
      {
        name: "Layer 3: Main Hydraulic (Hoist Valve & Cylinder)",
        functionDesc: "FLOAT (p. 34): C↔D, B&H↔D, head & bottom terhubung; LOWER (p. 35): Port Eksternal A/B terpisah dari Chamber Internal A/B.",
        classification: "PARTIAL / REQUIRES VERIFICATION",
        nominalSpec: "Angkat 13±1.5s @1900rpm · Turun 14±1.5s @650rpm FLOAT",
      },
    ],
    diagnosticRule:
      "Urutan OEM: (0) Terapkan batas keselamatan hidrolik (unit rata, parking brake, chock, rilis tekanan residu, mechanical body prop bila bak terangkat); (1) Cek Layer 1 HEPC/HSOL & Monitor 45600; (2) Uji tekanan root EPC pada kondisi oli 50–80 °C (@ 650 rpm & 2,250 rpm per SEN05927-01 p. 14) — posisi P2 vs oil pressure testing plug (2) SEN05929-06 wajib diverifikasi di diagram OEM; (3) Periksa suplai Steering → Port P dan cocokan diagram p. 34/35.",
    narrationScript:
      "Hubungan sistem EPC Valve dan Hoist pada Komatsu HD785-7 bekerja melalui tiga layer terpisah. Di Layer Satu, dump control lever memutar potensiometer dan mengirim dua sinyal berlawanan ke Retarder Controller untuk mengendalikan output HEPC dan HSOL. Di Layer Dua, EPC Valve memiliki P1 dari tangki, T1 dan T2 ke tangki, port A ke sisi Raise, port B ke sisi Lower, serta P2 sebagai pick-up port dan bukan output pilot ke Hoist Valve. Di Layer Tiga, suplai Steering masuk port P Hoist Valve, dengan pemisahan port eksternal A dan B terhadap chamber internal pada mode Raise, Hold, Float, dan Lower.",
  },
  layer1: {
    id: "layer1",
    indexLabel: "Layer 01",
    title: "Layer 1 – Electrical Control",
    subtitle: "Dump Control Lever, Potentiometer & Retarder Controller (HEPC / HSOL)",
    sourceCitation: "SEN05917-03, pages 42–47 · SEN05931-00, page 41 · SEN05943-01",
    roleSummary:
      "Gerakan dump control lever menggerakkan rod dan memutar potentiometer untuk menghasilkan dua sinyal tegangan berlawanan ke Retarder Controller. Controller lalu mengendalikan Hoist EPC Valve (HEPC) dan Hoist Selector Valve (HSOL). Jalur listrik ini terpisah tegas dari jalur hidrolik.",
    signalFlow: {
      input: "Dump Control Lever (RAISE, HOLD, FLOAT, LOWER) -> Rod -> Potentiometer (2 kanal berlawanan)",
      process: "Retarder Controller memproses sudut tuas menjadi perintah output HEPC dan HSOL",
      output: "Engineering Correlation output listrik menuju Hoist EPC Valve (HEPC) & Selector Valve (HSOL)",
    },
    keyComponents: [
      {
        name: "Dump Control Lever & Rod",
        functionDesc: "Tuas 4 posisi (RAISE, HOLD, FLOAT, LOWER) yang memutar poros potentiometer.",
        classification: "OEM FACT",
        nominalSpec: "4 Posisi · SEN05917-03 pp. 42–47",
      },
      {
        name: "Lever Potentiometer (Dual Opposite)",
        functionDesc: "Satu potentiometer menghasilkan dua sinyal tegangan berlawanan (berbeda dari Body Positioner Sensor).",
        classification: "PARTIAL / REQUIRES VERIFICATION",
        nominalSpec: "Prinsip 2 kanal: OEM FACT · Angka Volt: PARTIAL",
      },
      {
        name: "Retarder Controller (HEPC & HSOL)",
        functionDesc: "Mengendalikan Hoist EPC Valve & Hoist Selector Valve; Monitor Code 45600 (HOIST EPC DIR).",
        classification: "OEM FACT",
        nominalSpec: "Monitor 45600: 0–1000 mA (Display Ref. SEN05931-00 p. 41)",
      },
    ],
    diagnosticRule:
      "Langkah pemeriksaan OEM Layer 1: Pastikan tuas pada kondisi aman sebelum pengecekan elektrikal; jangan samakan tegangan Body Positioner Sensor bak dengan potentiometer tuas kabin. Verifikasi dua sinyal berlawanan, failure code (SEN05943-01), dan pembacaan Monitor Code 45600 sebelum membuka sambungan hidrolik.",
    narrationScript:
      "Pada Layer Satu, Kontrol Elektronik, operator menggerakkan dump control lever ke posisi Raise, Hold, Float, atau Lower. Gerakan tuas mendorong rod dan memutar satu potensiometer yang menghasilkan dua sinyal tegangan berlawanan menuju Retarder Controller. Retarder Controller mengeluarkan sinyal pengendalian HEPC ke Hoist EPC Valve serta HSOL ke Hoist Selector Valve secara terpisah dari sirkuit oli hidrolik.",
  },
  layer2: {
    id: "layer2",
    indexLabel: "Layer 02",
    title: "Layer 2 – Pilot / Control Function (EPC Valve)",
    subtitle: "Definisi Terpisah P1/P2/T1/T2 (SEN05913-00 p. 37) & Audit P2 vs Plug (2) SEN05929-06",
    sourceCitation: "SEN05913-00 p. 37 · SEN05927-01 p. 14 · SEN05929-06",
    roleSummary:
      "Grup port EPC Valve (SEN05913-00 p. 37) terdiri atas P1 (from hydraulic tank), P2 (pick-up port — BUKAN jalur output pilot ke Hoist Valve), T1 & T2 (to hydraulic tank), port A (sisi RAISE), dan port B (sisi LOWER). Pencocokan posisi P2 terhadap oil pressure testing plug (2) pada SEN05929-06 dipertahankan berstatus PARTIAL / REQUIRES VERIFICATION sampai dicocokkan melalui diagram OEM.",
    signalFlow: {
      input: "Korelasi perintah HEPC (Layer 1) + P1 (from hydraulic tank); P2 khusus pick-up port (bukan output pilot)",
      process: "EPC Valve memodulasi tekanan pilot (0.00 MPa awal = kondisi default simulasi; kurva mA-MPa: NOT VERIFIED)",
      output: "Port A (korelasi sisi RAISE / PB) / Port B (korelasi sisi LOWER-FLOAT / PA) & T1, T2 (to hydraulic tank)",
    },
    keyComponents: [
      {
        name: "EPC Valve Port Group (SEN05913-00 p. 37)",
        functionDesc: "P1: from hydraulic tank · P2: pick-up port (bukan output pilot ke Hoist Valve) · T1/T2: to hydraulic tank · A/B: sisi RAISE/LOWER.",
        classification: "OEM FACT",
        nominalSpec: "6 Port Terpisah (P2 bukan jalur pilot)",
      },
      {
        name: "Dump EPC Root Pressure (SEN05927-01 p. 14)",
        functionDesc: "Nilai acuan OEM hanya berlaku pada suhu oli hidrolik 50–80 °C.",
        classification: "OEM FACT",
        nominalSpec: "Low 650 rpm: 2.6±0.49 MPa · High 2,250 rpm: 3.4±0.49 MPa",
      },
      {
        name: "Audit P2 vs Oil Pressure Testing Plug (2)",
        functionDesc: "Plug (2) pada SEN05929-06 tidak dinyatakan identik dengan P2 tanpa bukti diagram OEM; kurva mA-MPa: NOT VERIFIED.",
        classification: "PARTIAL / REQUIRES VERIFICATION",
        nominalSpec: "P2 vs Plug (2): PARTIAL · mA-MPa: NOT VERIFIED",
      },
    ],
    diagnosticRule:
      "Audit Pengukuran P2 & Keselamatan: Matikan mesin, pasang parking brake & chock, dan rilis tekanan residu sebelum melepas plug pengujian. Jangan menyatakan plug (2) SEN05929-06 identik dengan P2 sebelum dicocokkan dengan diagram OEM. Pastikan suhu oli 50–80 °C saat membandingkan pembacaan 650 rpm (2.6±0.49 MPa) dan 2,250 rpm (3.4±0.49 MPa).",
    narrationScript:
      "Di Layer Dua, Hoist EPC Valve mengatur tekanan oli pilot melalui enam port terpisah sesuai SEN05913-00 halaman tiga puluh tujuh: P1 dari tangki, T1 dan T2 ke tangki, port A ke sisi Raise, port B ke sisi Lower, serta P2 sebagai pick-up port dan bukan jalur output pilot ke Hoist Valve. Nilai referensi root pressure 2,6 megapascal pada 650 RPM dan 3,4 megapascal pada 2.250 RPM hanya berlaku pada suhu oli lima puluh hingga delapan puluh derajat Celsius.",
  },
  layer3: {
    id: "layer3",
    indexLabel: "Layer 03",
    title: "Layer 3 – Main Hydraulic (Hoist Valve & Cylinder)",
    subtitle: "FLOAT (SEN05913-00 p. 34) · Pemisahan Port Eksternal A/B vs Chamber Internal A/B (p. 35)",
    sourceCitation: "SEN05913-00 pp. 7, 34, 35 · SEN05927-01 p. 14 · Master Interface Diagram V0.6",
    roleSummary:
      "Suplai utama Steering Control Valve masuk Port P Hoist Valve. Pada mode FLOAT (SEN05913-00 p. 34), chamber C terhubung ke D, chamber B & H terhubung ke D, oli steering mengalir melalui C/B menuju hoist cylinder, sebagian aliran C/D menuju steering oil cooler, dan sisi head serta bottom cylinder saling terhubung sehingga bebas bergerak. Pada mode LOWER (SEN05913-00 p. 35), Port Eksternal A/B dipisahkan tegas dari Chamber Internal A/B sampai diagram dicocokkan.",
    signalFlow: {
      input: "Main Supply Steering Control Valve → Port P; Pilot Control Interface pada PA (LOWER/FLOAT) & PB (RAISE)",
      process: "RAISE: P→B (Bottom) & A (Head)→T | HOLD: A/B tertahan | FLOAT (p. 34): C↔D, B&H↔D, C/B→silinder, C/D→cooler | LOWER (p. 35): Port Eksternal A/B ≠ Chamber Internal A/B (PARTIAL)",
      output: "Panah eksternal A/B hanya digambar untuk kondisi terverifikasi; panah eksternal FLOAT/LOWER ditahan sampai pencocokan diagram OEM",
    },
    keyComponents: [
      {
        name: "Port Eksternal A/B vs Chamber Internal A/B",
        functionDesc: "Port Eksternal A (Head End) & B (Bottom End) pada Master V0.6 dipisahkan dari Chamber Internal A/B pada SEN05913-00 p. 35.",
        classification: "PARTIAL / REQUIRES VERIFICATION",
        nominalSpec: "Master Diagram V0.6 vs SEN05913-00 p. 35",
      },
      {
        name: "Fungsi Mode FLOAT (SEN05913-00 p. 34)",
        functionDesc: "Chamber C↔D, B&H↔D; oli steering via C/B→silinder; sebagian C/D→cooler; head & bottom saling terhubung (bebas bergerak). Panah eksternal A/B ditahan.",
        classification: "OEM FACT",
        nominalSpec: "Turun FLOAT: 14±1.5s @ 650 rpm, Oli 50–80 °C",
      },
      {
        name: "Standar Siklus OEM & Variasi Payload",
        functionDesc: "Lift 13±1.5s @1,900rpm; Lower 14±1.5s @650rpm FLOAT (oli 50–80 °C). Kurva kecepatan vs payload tidak ada di OEM.",
        classification: "NOT VERIFIED",
        nominalSpec: "Siklus: OEM FACT · Kurva Payload: NOT VERIFIED",
      },
    ],
    diagnosticRule:
      "Urutan pemeriksaan Layer 3: Pastikan Layer 1 & uji root pressure Layer 2 (oli 50–80 °C) sudah normal. Pasang mechanical body prop jika memeriksa di bawah bak. Bedakan terminologi Port Eksternal A/B dan Chamber Internal A/B (p. 35), serta gunakan mekanisme chamber C/D/B/H (p. 34) saat mengevaluasi mode FLOAT.",
    narrationScript:
      "Pada Layer Tiga, Hidrolik Utama, suplai oli dari Steering Control Valve masuk port P Hoist Valve dengan PA dan PB sebagai pilot interface. Pada mode Float sesuai SEN05913-00 halaman tiga puluh empat, chamber C terhubung ke D, B dan H ke D, oli steering mengalir melalui C dan B menuju silinder, sebagian ke steering oil cooler, dan sisi head serta bottom saling terhubung. Untuk mode Lower halaman tiga puluh lima, port eksternal A dan B dipisahkan dari chamber internal sampai dicocokkan dengan gambar OEM.",
  },
};

export interface PresetScenario {
  id: string;
  label: string;
  description: string;
  apply: () => Partial<SimulationInput>;
}

export const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: "lift-std",
    label: "RAISE Standar (1,900 RPM)",
    description: "Kondisi putaran uji angkat OEM (1,900 rpm); korelasi HEPC -> EPC A <-> Hoist PB.",
    apply: () => ({
      lever: "RAISE",
      leverOpeningPct: 100,
      engineRpm: 1900,
      payloadTons: 70,
      fault: "NONE",
    }),
  },
  {
    id: "feathering",
    label: "Modulasi RAISE 40% (Simulasi)",
    description: "Ilustrasi bukaan tuas parsial; gerakan proporsional tidak diklaim sebagai kurva OEM.",
    apply: () => ({
      lever: "RAISE",
      leverOpeningPct: 40,
      engineRpm: 1200,
      payloadTons: 60,
      fault: "NONE",
    }),
  },
  {
    id: "float-std",
    label: "FLOAT Standar (650 RPM)",
    description: "Kondisi putaran uji turun OEM (650 rpm, tuas FLOAT); korelasi EPC B <-> Hoist PA.",
    apply: () => ({
      lever: "FLOAT",
      leverOpeningPct: 100,
      engineRpm: 650,
      payloadTons: 0,
      bodyAngleDeg: 35,
      fault: "NONE",
    }),
  },
  {
    id: "fault-open",
    label: "Uji Gangguan: Putus Jalur HEPC",
    description: "Simulasi sinyal listrik Layer 1 putus sehingga EPC Layer 2 tidak membangun tekanan pilot.",
    apply: () => ({
      lever: "RAISE",
      leverOpeningPct: 100,
      engineRpm: 1900,
      payloadTons: 75,
      fault: "EPC_OPEN_CIRCUIT",
    }),
  },
  {
    id: "fault-pilot",
    label: "Uji Gangguan: Root Pressure EPC Drop",
    description: "Simulasi tekanan root EPC di bawah standar 2,6–3,4 MPa sehingga spool Hoist Valve terbatas.",
    apply: () => ({
      lever: "RAISE",
      leverOpeningPct: 100,
      engineRpm: 1900,
      payloadTons: 75,
      fault: "PILOT_PRESSURE_DROP",
    }),
  },
];

export const VOICE_PERSONAS = [
  {
    id: "firm-instructor",
    label: "Tegas & Instruktif",
    voiceName: "Charon",
    style:
      "Instruktur teknis alat berat senior berbahasa Indonesia: edukatif, profesional, tegas, artikulasi jelas, ritme stabil dan komunikatif.",
  },
  {
    id: "analytical-trainer",
    label: "Komunikatif & Analitis",
    voiceName: "Fenrir",
    style:
      "Pelatih engineering sistem hidrolik berbahasa Indonesia: komunikatif, profesional, lugas, berwibawa, penekanan jelas pada istilah teknis.",
  },
] as const;

export function buildLiveStateNarration(
  input: SimulationInput,
  telemetry: SystemTelemetry
): string {
  const modeText =
    input.lever === "RAISE"
      ? `posisi Raise dengan bukaan simulasi ${telemetry.effectiveOpeningPct} persen`
      : input.lever === "LOWER"
        ? `posisi Lower dengan bukaan simulasi ${telemetry.effectiveOpeningPct} persen`
        : input.lever === "FLOAT"
          ? "posisi Float"
          : "posisi Hold";

  if (input.fault === "EPC_OPEN_CIRCUIT" && input.lever !== "HOLD") {
    return `Simulasi gangguan jalur HEPC terputus saat tuas pada ${modeText}. Di Layer Satu, potentiometer mengirim dua sinyal berlawanan ke Retarder Controller, namun output ke Hoist EPC Valve terputus. Tekanan pilot simulasi 0,00 megapascal merupakan kondisi awal atau default simulasi, bukan hasil pengukuran aktual atau nilai target OEM.`;
  }

  if (input.fault === "PILOT_PRESSURE_DROP" && input.lever !== "HOLD") {
    return `Simulasi penurunan tekanan root EPC saat ${modeText}. Meskipun sinyal HEPC aktif, tekanan acuan simulasi turun menjadi ${telemetry.epcRootPressureMpa.toFixed(2)} megapascal di bawah standar OEM 2,6 hingga 3,4 megapascal pada suhu oli 50 sampai 80 derajat Celsius.`;
  }

  if (input.lever === "HOLD") {
    return `Dump control lever berada di posisi Hold. Nilai 0,00 megapascal merupakan kondisi awal atau default simulasi, bukan hasil pengukuran aktual atau nilai target OEM. Port eksternal A Head End dan B Bottom End menahan silinder.`;
  }

  const flowNote =
    input.lever === "RAISE"
      ? "Di Layer Tiga, suplai port P mengalir ke port eksternal B Bottom End Connection untuk mengangkat silinder, sedangkan oli Head End kembali melalui port eksternal A ke port T."
      : input.lever === "LOWER"
        ? "Di Layer Tiga, terminologi port eksternal A dan B dipisahkan tegas dari penamaan chamber internal A dan B pada SEN05913-00 halaman tiga lima, dan pencocokan jalur supply serta return menunggu verifikasi gambar OEM."
        : "Di Layer Tiga sesuai SEN05913-00 halaman tiga empat, pada mode Float chamber C terhubung ke D, chamber B dan H terhubung ke D, oli steering mengalir melalui C atau B menuju silinder, sebagian menuju steering oil cooler, dan sisi head serta bottom saling terhubung.";

  return `Pada ${modeText} dengan putaran mesin ${input.engineRpm} RPM: Layer Satu membaca dua kanal berlawanan potentiometer dan Retarder Controller mengaktifkan HEPC serta HSOL. Layer Dua memodulasi EPC Valve melalui port ${telemetry.activeEpcPort} yang berkorelasi fungsional dengan pilot interface ${telemetry.correlatedHoistPilotPort}, sedangkan P2 tetap pick-up port dan bukan jalur output pilot. ${flowNote}`;
}
