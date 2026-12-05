/**
 * Single Source of Truth for Komatsu HD785-7 Hoist Geometry,
 * Official Port Groups (SEN05913-00), and Engineering Correlations (MF-AI-STUDIO-HQ-001).
 */

export const SIMULATION_LIMITS = {
  MIN_OPENING_PCT: 15,
  MAX_OPENING_PCT: 100,
  OPENING_STEP_PCT: 5,
  MIN_RPM: 650, // SEN05927-01 low idle reference (650 rpm)
  MAX_RPM: 2250, // SEN05927-01 high idle reference (2,250 rpm)
  RPM_STEP: 50,
  MIN_PAYLOAD_TONS: 0,
  MAX_PAYLOAD_TONS: 91,
  MIN_BODY_ANGLE_DEG: 0,
  MAX_BODY_ANGLE_DEG: 49,
} as const;

export const SCHEMATIC_MOTION_LIMITS = {
  EPC_MAX_STROKE_PX: 18,
  MAIN_SPOOL_MAX_STROKE_PX: 22,
} as const;

export const OEM_AUTHORITY_METADATA = {
  documentId: "MF-AI-STUDIO-FTQ-001 (Final Technical Revision)",
  revision: "HQ-001 V1.0 · AC-MOD V0.6 · CB-002 V1.3 · CD RF-12..14",
  unit: "Komatsu HD785-7",
  primaryManual: "Shop Manual SEN05900-10 (Serial Number 30001 and up)",
  masterDiagramRef: "Master Interface Diagram V0.6",
  governanceStatus: "REVISION SUBMITTED — FINAL APPROVAL ON HOLD",
  references: [
    { form: "SEN05913-00", title: "Hydraulic System (pp. 7, 34, 35, 37)" },
    { form: "SEN05917-03", title: "Electrical System Part 2 (pp. 42–47)" },
    { form: "SEN05927-01", title: "Standard Value Table (p. 14)" },
    { form: "SEN05929-06", title: "Testing and Adjusting Part 2" },
    { form: "SEN05931-00", title: "Monitoring Values (p. 41)" },
    { form: "SEN05943-01", title: "Troubleshooting by Failure Code" },
  ],
} as const;

export type HoistPortCategory =
  | "Working Cylinder Interface"
  | "Pilot Control Interface"
  | "Main Supply / Return"
  | "EPC Valve Port";

export interface PortDefinition {
  port: string;
  description: string;
  sourceRef: string;
  portCategory: HoistPortCategory;
}

/**
 * Layer 2: EPC Valve Port Group (Must remain strictly separate from Hoist Valve ports)
 * Reference: SEN05913-00 page 37
 * P1 = from hydraulic tank; P2 = pick-up port (NOT pilot output to Hoist Valve); T1/T2 = to hydraulic tank.
 */
export const EPC_VALVE_PORTS: readonly PortDefinition[] = [
  { port: "A", description: "To Hoist Valve (RAISE pilot side)", sourceRef: "SEN05913-00 p. 37", portCategory: "EPC Valve Port" },
  { port: "B", description: "To Hoist Valve (LOWER pilot side)", sourceRef: "SEN05913-00 p. 37", portCategory: "EPC Valve Port" },
  { port: "P1", description: "From hydraulic tank", sourceRef: "SEN05913-00 p. 37", portCategory: "EPC Valve Port" },
  { port: "P2", description: "Pick-up port (bukan output pilot ke Hoist Valve)", sourceRef: "SEN05913-00 p. 37", portCategory: "EPC Valve Port" },
  { port: "T1", description: "To hydraulic tank", sourceRef: "SEN05913-00 p. 37", portCategory: "EPC Valve Port" },
  { port: "T2", description: "To hydraulic tank", sourceRef: "SEN05913-00 p. 37", portCategory: "EPC Valve Port" },
] as const;

/**
 * Layer 3: Hoist Valve External Port Group (Must remain strictly separate from EPC Valve ports
 * and strictly separate from internal valve chamber naming on SEN05913-00 pp. 34–35).
 * - External Port A = Head End Connection & External Port B = Bottom End Connection.
 * - PA, PB = Pilot Control Interface; P, T = Main Supply / Return.
 * Reference: SEN05913-00 & Master Interface Diagram V0.6 (MF-CD-001 RF-12..RF-14)
 */
export const HOIST_VALVE_PORTS: readonly PortDefinition[] = [
  { port: "A", description: "Port Eksternal: Head End Connection (↔ Hoist Cylinder; bukan chamber internal A)", sourceRef: "SEN05913-00 · Master V0.6", portCategory: "Working Cylinder Interface" },
  { port: "B", description: "Port Eksternal: Bottom End Connection (↔ Hoist Cylinder; bukan chamber internal B)", sourceRef: "SEN05913-00 · Master V0.6", portCategory: "Working Cylinder Interface" },
  { port: "PA", description: "Pilot Control Interface (sisi LOWER / FLOAT; korelasi EPC Port B)", sourceRef: "SEN05913-00 · Master V0.6", portCategory: "Pilot Control Interface" },
  { port: "PB", description: "Pilot Control Interface (sisi RAISE; korelasi EPC Port A)", sourceRef: "SEN05913-00 · Master V0.6", portCategory: "Pilot Control Interface" },
  { port: "P", description: "Main Supply dari Steering Control Valve", sourceRef: "SEN05913-00 · Master V0.6", portCategory: "Main Supply / Return" },
  { port: "T", description: "Main Return ke Hydraulic Tank / Cooling", sourceRef: "SEN05913-00 · Master V0.6", portCategory: "Main Supply / Return" },
] as const;

export interface HoistModeFlowRule {
  mode: "RAISE" | "HOLD" | "FLOAT" | "LOWER";
  pilotInterface: string;
  supplyPath: string;
  returnPath: string;
  portARole: string;
  portBRole: string;
  classification: "ENGINEERING EXPLANATION" | "OEM FACT" | "PARTIAL / REQUIRES VERIFICATION";
  drawExternalArrows: boolean;
  note: string;
}

/**
 * Revised 4-mode flow matrix (MF-AI-STUDIO-FTQ-001 Final Technical Revision):
 * - FLOAT: Uses confirmed SEN05913-00 p. 34 internal chamber function (C↔D, B & H↔D, steering oil via C/B to cylinder, partial C/D to steering oil cooler, head & bottom connected). External A/B mapping NOT drawn until OEM diagram match.
 * - LOWER: Strictly separates External Port A/B (Master V0.6) from Internal Chamber A/B (SEN05913-00 p. 35); marked PARTIAL / REQUIRES VERIFICATION until OEM p. 35 diagram is visually matched.
 */
export const HOIST_MODE_FLOW_MATRIX: readonly HoistModeFlowRule[] = [
  {
    mode: "RAISE",
    pilotInterface: "PB aktif (korelasi EPC Port A)",
    supplyPath: "Port Eksternal P (Steering Control Valve) → Port Eksternal B (Bottom End Connection)",
    returnPath: "Port Eksternal A (Head End Connection) → Port Eksternal T (Tank / Return)",
    portARole: "Port Eksternal A (Head End): Return ke Port T saat ekstensi",
    portBRole: "Port Eksternal B (Bottom End): Supply ekstensi silinder",
    classification: "ENGINEERING EXPLANATION",
    drawExternalArrows: true,
    note: "Standar waktu angkat OEM: 13 ± 1.5 detik @ 1,900 rpm, suhu oli 50–80 °C (SEN05927-01 p. 14).",
  },
  {
    mode: "HOLD",
    pilotInterface: "PA & PB netral (0.00 MPa pilot simulasi awal)",
    supplyPath: "Port Eksternal P → Port Eksternal T (sirkulasi netral)",
    returnPath: "Port Eksternal A & Port Eksternal B tertutup/terkunci di Hoist Valve",
    portARole: "Port Eksternal A (Head End): Tertahan",
    portBRole: "Port Eksternal B (Bottom End): Tertahan menahan beban",
    classification: "ENGINEERING EXPLANATION",
    drawExternalArrows: false,
    note: "Hoist Cylinder tertahan pada kedua sisi; nilai 0.00 MPa adalah kondisi awal/default simulasi.",
  },
  {
    mode: "FLOAT",
    pilotInterface: "PA aktif detent (korelasi EPC Port B)",
    supplyPath: "SEN05913-00 p. 34 (OEM FACT): Chamber C terhubung ke D; Chamber B & H terhubung ke D; oli dari steering mengalir melalui C/B menuju hoist cylinder; sebagian aliran C/D menuju steering oil cooler.",
    returnPath: "SEN05913-00 p. 34 (OEM FACT): Sisi head dan bottom cylinder saling terhubung sehingga cylinder bebas bergerak.",
    portARole: "Pemetaan port eksternal A untuk FLOAT belum dicocokkan ke diagram OEM (panah eksternal A/B ditahan).",
    portBRole: "Pemetaan port eksternal B untuk FLOAT belum dicocokkan ke diagram OEM (tidak digambar panah eksternal).",
    classification: "OEM FACT",
    drawExternalArrows: false,
    note: "Mekanisme internal mengacu langsung pada SEN05913-00 p. 34; standar turun OEM 14 ± 1.5 detik @ 650 rpm, tuas FLOAT, suhu oli 50–80 °C (SEN05927-01 p. 14). Panah eksternal A/B TIDAK digambar sebelum dicocokkan dengan diagram OEM yang relevan.",
  },
  {
    mode: "LOWER",
    pilotInterface: "PA aktif (korelasi EPC Port B)",
    supplyPath: "PARTIAL / REQUIRES VERIFICATION — Wajib dicocokkan terhadap gambar OEM SEN05913-00 p. 35; dilarang menyamakan chamber internal A/B dengan port eksternal A/B tanpa bukti diagram.",
    returnPath: "PARTIAL / REQUIRES VERIFICATION — Jalur supply/return Port Eksternal A/B menunggu verifikasi visual gambar OEM SEN05913-00 p. 35.",
    portARole: "Port Eksternal A (Head End Connection) — terpisah dari terminologi Chamber Internal A (p. 35).",
    portBRole: "Port Eksternal B (Bottom End Connection) — terpisah dari terminologi Chamber Internal B (p. 35).",
    classification: "PARTIAL / REQUIRES VERIFICATION",
    drawExternalArrows: false,
    note: "Terminologi Port Eksternal A/B (Master V0.6) dipisahkan dari Chamber Internal A/B (SEN05913-00 p. 35). Tidak ada klaim arah eksternal P→A / B→T sebelum bukti gambar OEM p. 35 dilampirkan.",
  },
] as const;

export const P2_MEASUREMENT_AUDIT = {
  portName: "Port P2 (Pick-up port pada EPC Valve — bukan output pilot ke Hoist Valve)",
  sourceRefs: ["SEN05913-00 p. 37", "SEN05927-01 p. 14", "SEN05929-06"],
  standardValues: [
    "Low Idle (650 rpm): 2.6 ± 0.49 MPa",
    "High Idle (2,250 rpm): 3.4 ± 0.49 MPa",
  ],
  testConditions: "Suhu oli hidrolik wajib 50–80 °C pada kondisi pengujian sesuai SEN05927-01 halaman 14.",
  auditNote:
    "Klasifikasi dipertahankan PARTIAL / REQUIRES VERIFICATION sampai posisi P2 (SEN05913-00 p. 37) dan oil pressure testing plug (2) pada SEN05929-06 dapat dicocokkan melalui diagram OEM. DILARANG menyatakan plug (2) identik dengan P2 tanpa bukti diagram. Definisi port EPC terpisah: P1 = from hydraulic tank; P2 = pick-up port (bukan jalur output pilot ke Hoist Valve); T1/T2 = to hydraulic tank.",
  statusClassification: "PARTIAL / REQUIRES VERIFICATION" as const,
} as const;

export const HYDRAULIC_SAFETY_BOUNDARIES: readonly string[] = [
  "Pastikan unit berada di permukaan rata, parking brake terpasang, roda terganjal (wheel chock), dan area radius bak bebas personel sebelum uji hidrolik.",
  "Jangan melepas plug pengujian atau memasang pressure gauge saat mesin hidup atau sirkuit masih bertekanan; matikan mesin dan rilis tekanan residu terlebih dahulu.",
  "Dilarang masuk atau bekerja di bawah dump body yang terangkat tanpa mechanical body prop / safety pin terpasang dan terkunci.",
  "Gunakan pressure gauge terkalibrasi dengan batas skala aman di atas tekanan sirkuit kerja serta APD lengkap (kacamata keselamatan, sarung tangan, pelindung kulit terhadap semburan oli bertekanan).",
  "Pastikan temperatur oli hidrolik berada pada 50–80 °C sebelum membandingkan pembacaan tekanan root (650 rpm / 2,250 rpm) atau waktu siklus dengan Standard Value Table SEN05927-01.",
] as const;

export interface FlowInterfaceContract {
  id: string;
  label: string;
  directionType: "UNIDIRECTIONAL" | "BIDIRECTIONAL" | "ENGINEERING CORRELATION";
  arrowSymbol: "→" | "↔" | "···";
  sourceRef: string;
}

export const MASTER_FLOW_INTERFACES: readonly FlowInterfaceContract[] = [
  {
    id: "flow-steering-p",
    label: "Steering Control Valve → Hoist Valve Port P",
    directionType: "UNIDIRECTIONAL",
    arrowSymbol: "→",
    sourceRef: "Master Interface Diagram V0.6 · SEN05913-00 (Main Supply)",
  },
  {
    id: "flow-hoist-cyl",
    label: "Hoist Valve (Port Eksternal A Head End & Port Eksternal B Bottom End) ↔ Hoist Cylinder (Panah eksternal FLOAT/LOWER ditahan sampai verifikasi p. 34–35)",
    directionType: "BIDIRECTIONAL",
    arrowSymbol: "↔",
    sourceRef: "Master Interface Diagram V0.6 · VA-04 Corrected",
  },
  {
    id: "flow-epc-corr",
    label: "EPC Valve (A/B) ↔ Hoist Valve Pilot Interface (PB/PA)",
    directionType: "ENGINEERING CORRELATION",
    arrowSymbol: "···",
    sourceRef: "Master Interface Diagram V0.6 · P2 bukan jalur output pilot",
  },
] as const;

export interface VisualAssetEntry {
  assetId: string;
  title: string;
  sceneScope: string;
  representationType: "OEM Schematic Block" | "External Representative Illustration" | "Correlation Overlay";
  status: "CORRECTED" | "APPROVED_BASELINE" | "SUBMITTED_FOR_HQ_AUDIT";
  note: string;
}

export const VISUAL_ASSET_REGISTER: readonly VisualAssetEntry[] = [
  {
    assetId: "VA-01",
    title: "Arsitektur 3 Layer HD785-7 Overview",
    sceneScope: "Scene 01 · Scene 06",
    representationType: "OEM Schematic Block",
    status: "APPROVED_BASELINE",
    note: "Memisahkan Layer 1 Electrical Control, Layer 2 Pilot EPC Valve, dan Layer 3 Main Hydraulic.",
  },
  {
    assetId: "VA-02",
    title: "Layer 1 Dump Lever, Potentiometer & Retarder Controller",
    sceneScope: "Scene 02",
    representationType: "OEM Schematic Block",
    status: "APPROVED_BASELINE",
    note: "Menampilkan 2 kanal sinyal berlawanan serta output terpisah HEPC & HSOL.",
  },
  {
    assetId: "VA-03",
    title: "Layer 2 EPC Valve (A, B, P1 from tank, P2 pick-up port, T1/T2 to tank) & Engineering Correlation",
    sceneScope: "Scene 03",
    representationType: "Correlation Overlay",
    status: "SUBMITTED_FOR_HQ_AUDIT",
    note: "Menegaskan P1 dari tangki, P2 khusus pick-up port (bukan output pilot ke Hoist Valve), T1/T2 ke tangki; korelasi EPC↔Hoist PA/PB berstatus ENGINEERING CORRELATION.",
  },
  {
    assetId: "VA-04",
    title: "Main Hydraulic Directional Interface (Steering → P; Port Eksternal A/B ↔ Cylinder; FLOAT/LOWER ditahan)",
    sceneScope: "Scene 04 · Scene 05",
    representationType: "OEM Schematic Block",
    status: "CORRECTED",
    note: "Memisahkan Port Eksternal A/B dari Chamber Internal A/B (p. 35); panah eksternal A/B tidak digambar saat mode FLOAT (mengacu fungsi chamber p. 34) maupun LOWER sebelum dicocokkan gambar OEM.",
  },
  {
    assetId: "VA-05",
    title: "Hoist Valve Manifold — External Representative Illustration",
    sceneScope: "Scene 04 · Simulator Layer 3",
    representationType: "External Representative Illustration",
    status: "SUBMITTED_FOR_HQ_AUDIT",
    note: "Ilustrasi eksternal representatif tanpa cutaway/spool internal; memisahkan Port Eksternal A/B, Pilot Interface (PA, PB), dan Main Supply/Return (P, T).",
  },
  {
    assetId: "VA-06",
    title: "HD785-7 Dump Body & Dual-Stage Hoist Cylinder Kinematics",
    sceneScope: "Scene 01–06 · Simulator",
    representationType: "OEM Schematic Block",
    status: "APPROVED_BASELINE",
    note: "Geometri kanonik tunggal 280×172 tanpa klaim karakteristik payload-velocity OEM.",
  },
] as const;

export interface CorrelationMapping {
  id: string;
  fromLabel: string;
  toLabel: string;
  classification: "ENGINEERING CORRELATION";
  note: string;
}

/**
 * Controlled Engineering Correlations (Section 4 of MF-AI-STUDIO-HQ-001).
 * Must NEVER be depicted as confirmed direct internal hydraulic passages.
 */
export const ENGINEERING_CORRELATIONS: readonly CorrelationMapping[] = [
  {
    id: "corr-a-pb",
    fromLabel: "EPC Valve port A",
    toLabel: "Hoist Valve PB / RAISE",
    classification: "ENGINEERING CORRELATION",
    note: "Functional correspondence for RAISE actuation; not rendered as direct internal passage.",
  },
  {
    id: "corr-b-pa",
    fromLabel: "EPC Valve port B",
    toLabel: "Hoist Valve PA / LOWER-FLOAT",
    classification: "ENGINEERING CORRELATION",
    note: "Functional correspondence for LOWER/FLOAT actuation; not rendered as direct internal passage.",
  },
  {
    id: "corr-hepc",
    fromLabel: "HEPC",
    toLabel: "Hoist EPC control output",
    classification: "ENGINEERING CORRELATION",
    note: "Controller electrical command output correlation.",
  },
  {
    id: "corr-hsol",
    fromLabel: "HSOL",
    toLabel: "Hoist Selector / Change Valve control output",
    classification: "ENGINEERING CORRELATION",
    note: "Controller electrical selector command output correlation.",
  },
] as const;

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Canonical vehicle viewport space: 280 x 172 units.
 * Positive X = right (rear of truck), Positive Y = down.
 * Positive dump body rotation = clockwise around `pivot` (raises front of dump body upward).
 */
export const HD785_CANONICAL_GEOMETRY = {
  viewportWidth: 280,
  viewportHeight: 172,
  groundLine: { x1: 12, x2: 268, y: 158 },
  chassis: { x: 34, y: 132, width: 176, height: 12, rx: 2 },
  cabPolygon: [
    { x: 36, y: 132 },
    { x: 36, y: 102 },
    { x: 62, y: 102 },
    { x: 70, y: 114 },
    { x: 70, y: 132 },
  ] as readonly Point2D[],
  cabWindow: { x: 42, y: 107, width: 16, height: 11, rx: 1 },
  wheels: [
    { cx: 62, cy: 148, r: 11, hubR: 4 },
    { cx: 184, cy: 148, r: 11, hubR: 4 },
  ] as readonly { cx: number; cy: number; r: number; hubR: number }[],
  pivot: { x: 195, y: 138 } as Point2D,
  cylinderBase: { x: 122, y: 138 } as Point2D,
  cylinderUpperPinLocal: { x: -56, y: -12 } as Point2D,
  dumpBodyLocalPolygon: [
    { x: -127, y: -8 },
    { x: 11, y: -8 },
    { x: 31, y: -43 },
    { x: -109, y: -43 },
    { x: -123, y: -52 },
    { x: -141, y: -52 },
    { x: -141, y: -42 },
    { x: -123, y: -38 },
  ] as readonly Point2D[],
  payloadLocalBounds: {
    startX: -104,
    ctrlX: -48,
    endX: 19,
    baseY: -43,
    maxLiftY: 16,
  },
} as const;

export interface HoistKinematicsResult {
  clampedAngleDeg: number;
  angleRad: number;
  pivot: Point2D;
  cylinderBase: Point2D;
  cylinderTopPin: Point2D;
  stage1SleeveEnd: Point2D;
  cylinderLength: number;
  extensionRatio: number;
}

export function rotateLocalPoint(
  pivot: Point2D,
  local: Point2D,
  angleRad: number
): Point2D {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  return {
    x: pivot.x + local.x * cos - local.y * sin,
    y: pivot.y + local.x * sin + local.y * cos,
  };
}

export function computeHoistKinematics(bodyAngleDeg: number): HoistKinematicsResult {
  const clampedAngleDeg = Math.max(
    SIMULATION_LIMITS.MIN_BODY_ANGLE_DEG,
    Math.min(SIMULATION_LIMITS.MAX_BODY_ANGLE_DEG, bodyAngleDeg)
  );
  const angleRad = (clampedAngleDeg * Math.PI) / 180;

  const { pivot, cylinderBase, cylinderUpperPinLocal } = HD785_CANONICAL_GEOMETRY;
  const cylinderTopPin = rotateLocalPoint(pivot, cylinderUpperPinLocal, angleRad);

  const dx = cylinderTopPin.x - cylinderBase.x;
  const dy = cylinderTopPin.y - cylinderBase.y;
  const cylinderLength = Math.hypot(dx, dy);

  const retractedPin = rotateLocalPoint(pivot, cylinderUpperPinLocal, 0);
  const retractedLength = Math.hypot(
    retractedPin.x - cylinderBase.x,
    retractedPin.y - cylinderBase.y
  );
  const maxRad = (SIMULATION_LIMITS.MAX_BODY_ANGLE_DEG * Math.PI) / 180;
  const maxPin = rotateLocalPoint(pivot, cylinderUpperPinLocal, maxRad);
  const maxLength = Math.hypot(
    maxPin.x - cylinderBase.x,
    maxPin.y - cylinderBase.y
  );

  const extensionRatio =
    maxLength > retractedLength
      ? Math.max(0, Math.min(1, (cylinderLength - retractedLength) / (maxLength - retractedLength)))
      : 0;

  const stage1Frac = Math.min(0.68, 0.52 + 0.08 * (1 - extensionRatio));
  const stage1SleeveEnd: Point2D = {
    x: cylinderBase.x + dx * stage1Frac,
    y: cylinderBase.y + dy * stage1Frac,
  };

  return {
    clampedAngleDeg,
    angleRad,
    pivot,
    cylinderBase,
    cylinderTopPin,
    stage1SleeveEnd,
    cylinderLength,
    extensionRatio,
  };
}

export function polygonToSvgPoints(points: readonly Point2D[]): string {
  return points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
}
