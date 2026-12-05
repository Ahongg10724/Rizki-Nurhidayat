import {
  computeHoistKinematics,
  EPC_VALVE_PORTS,
  HD785_CANONICAL_GEOMETRY,
  HOIST_VALVE_PORTS,
} from "../config/hd785Geometry";
import {
  computeSystemTelemetry,
  HQ_SIMULATION_DISCLAIMER,
  OEM_PERFORMANCE_STANDARDS,
} from "../data/hd785SystemData";
import {
  C02_TOTAL_DURATION_SEC,
  SubtitleCue,
  VideoScene,
} from "../data/videoStoryboardData";

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function findActiveSubtitleText(
  cues: SubtitleCue[],
  timeInSceneSec: number
): string {
  if (!cues || cues.length === 0) return "";
  const exact = cues.find(
    (c) => timeInSceneSec >= c.startOffsetSec && timeInSceneSec <= c.endOffsetSec
  );
  if (exact) return exact.text;
  const lastPassed = [...cues]
    .reverse()
    .find((c) => timeInSceneSec >= c.startOffsetSec);
  return lastPassed?.text ?? cues[0]?.text ?? "";
}

/**
 * Deterministic 1080 x 1920 (9:16 Vertical) Technical Animation Renderer.
 * Used identically for the live browser preview canvas and the 30 fps MP4 export.
 */
export function drawVerticalSceneFrame(params: {
  ctx: CanvasRenderingContext2D;
  scene: VideoScene;
  sceneIndex: number;
  totalScenes: number;
  timeInSceneSec: number;
  subtitles: SubtitleCue[];
}) {
  const { ctx, scene, sceneIndex, totalScenes, timeInSceneSec, subtitles } = params;
  const W = 1080;
  const H = 1920;
  const SAFE_X = 64;
  const CONTENT_W = W - SAFE_X * 2; // 952px

  const progressInScene =
    scene.durationSec > 0
      ? Math.min(1, Math.max(0, timeInSceneSec / scene.durationSec))
      : 0;

  const angle =
    scene.simulationState.bodyAngleDeg +
    (scene.bodyAngleEndDeg - scene.simulationState.bodyAngleDeg) * progressInScene;

  const telemetry = computeSystemTelemetry({
    ...scene.simulationState,
    bodyAngleDeg: angle,
  });

  // 1. Background Slate (#0B1117) + subtle blueprint grid
  ctx.fillStyle = "#0B1117";
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "rgba(30, 41, 59, 0.42)";
  ctx.lineWidth = 1;
  for (let gx = 0; gx < W; gx += 54) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += 54) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // 2. Top Safe Header (y: 80..248)
  ctx.fillStyle = "#111923";
  drawRoundedRect(ctx, SAFE_X, 80, CONTENT_W, 168, 16);
  ctx.fill();
  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#F59E0B";
  ctx.font = "700 22px 'IBM Plex Mono', monospace";
  ctx.fillText(
    `MECHANIC FIELD ACADEMY  ·  KOMATSU HD785-7 (SEN05900-10 SN 30001+)`,
    SAFE_X + 28,
    120
  );

  ctx.fillStyle = "#F8FAFC";
  ctx.font = "700 28px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(
    `ADEGAN ${scene.sceneNumber}/0${totalScenes}: ${scene.title}`,
    SAFE_X + 28,
    168,
    CONTENT_W - 56
  );

  ctx.fillStyle = "#94A3B8";
  ctx.font = "500 21px 'IBM Plex Mono', monospace";
  ctx.fillText(
    `Klasifikasi: ${scene.evidenceTag}  ·  Durasi ${scene.durationSec}s  ·  1080×1920 30fps`,
    SAFE_X + 28,
    214
  );

  // 3. Deterministic 3-Layer Stack (y: 268..1020)
  const l1Active = scene.layerFocus === "layer1" || scene.layerFocus === "overview";
  const l2Active = scene.layerFocus === "layer2" || scene.layerFocus === "overview";
  const l3Active = scene.layerFocus === "layer3" || scene.layerFocus === "overview";

  // --- LAYER 1: ELECTRICAL CONTROL ---
  drawRoundedRect(ctx, SAFE_X, 268, CONTENT_W, 186, 14);
  ctx.fillStyle = l1Active ? "#15202D" : "#0E151E";
  ctx.fill();
  ctx.strokeStyle = l1Active ? "#F59E0B" : "#1E293B";
  ctx.lineWidth = l1Active ? 3 : 1.5;
  ctx.stroke();

  ctx.fillStyle = "#FBBF24";
  ctx.font = "700 21px 'IBM Plex Mono', monospace";
  ctx.fillText(
    "01. ELECTRICAL CONTROL (SEN05917-03 pp. 42–47)",
    SAFE_X + 26,
    304
  );

  ctx.fillStyle = "#F8FAFC";
  ctx.font = "600 24px 'IBM Plex Mono', monospace";
  ctx.fillText(
    `Lever: ${scene.simulationState.lever}  ->  Potentiometer Ch A ${telemetry.leverChannelAPct}% / Ch B ${telemetry.leverChannelBPct}%`,
    SAFE_X + 26,
    346
  );

  ctx.fillStyle = "#CBD5E1";
  ctx.font = "500 20px 'DM Sans', sans-serif";
  ctx.fillText(
    `Retarder Controller -> Output Terpisah: HEPC (${telemetry.hepcOutputState}) & HSOL (${telemetry.hsolOutputState})`,
    SAFE_X + 26,
    386
  );
  ctx.fillStyle = "#94A3B8";
  ctx.font = "500 17px 'IBM Plex Mono', monospace";
  ctx.fillText(
    `Monitor 45600: 0–1000 mA (Display Ref.) · Mapping Volt: PARTIAL / VERIFY`,
    SAFE_X + 26,
    424,
    CONTENT_W - 52
  );

  // Connector 1 -> 2: Electrical Signal (Dashed Amber)
  ctx.save();
  ctx.strokeStyle = telemetry.hepcOutputState === "STANDBY" ? "#475569" : "#F59E0B";
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(W / 2, 454);
  ctx.lineTo(W / 2, 498);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = telemetry.hepcOutputState === "STANDBY" ? "#475569" : "#F59E0B";
  ctx.font = "600 18px 'IBM Plex Mono', monospace";
  ctx.fillText("ELECTRICAL SIGNAL: HEPC / HSOL", W / 2 + 18, 483);

  // --- LAYER 2: PILOT / CONTROL FUNCTION (EPC VALVE) ---
  drawRoundedRect(ctx, SAFE_X, 498, CONTENT_W, 212, 14);
  ctx.fillStyle = l2Active ? "#15202D" : "#0E151E";
  ctx.fill();
  ctx.strokeStyle = l2Active ? "#0EA5E9" : "#1E293B";
  ctx.lineWidth = l2Active ? 3 : 1.5;
  ctx.stroke();

  ctx.fillStyle = "#38BDF8";
  ctx.font = "700 21px 'IBM Plex Mono', monospace";
  ctx.fillText(
    "02. PILOT / CONTROL FUNCTION — EPC VALVE (SEN05913-00 p. 37)",
    SAFE_X + 26,
    534
  );

  ctx.fillStyle = "#F8FAFC";
  ctx.font = "600 18.5px 'IBM Plex Mono', monospace";
  ctx.fillText(
    `Root OEM (50–80°C): 2.6±0.49 (@650) / 3.4±0.49 MPa (@2250) · Sim: ${telemetry.epcPilotPressureMpa.toFixed(2)} MPa`,
    SAFE_X + 26,
    572,
    CONTENT_W - 52
  );

  // Render the 6 separated EPC Valve Ports in 2 rows x 3 cols
  EPC_VALVE_PORTS.forEach((p, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const bx = SAFE_X + 26 + col * 304;
    const by = 588 + row * 45;
    const highlighted = telemetry.activeEpcPort === p.port;
    drawRoundedRect(ctx, bx, by, 288, 38, 8);
    ctx.fillStyle = highlighted ? "#0C4A6E" : "#0B1117";
    ctx.fill();
    ctx.strokeStyle = highlighted ? "#38BDF8" : "#334155";
    ctx.lineWidth = highlighted ? 2 : 1;
    ctx.stroke();

    ctx.fillStyle = highlighted ? "#38BDF8" : "#F8FAFC";
    ctx.font = "600 14.5px 'IBM Plex Mono', monospace";
    const desc = p.port === "P2" ? "Pick-up (bukan pilot)" : p.description;
    ctx.fillText(`Port ${p.port}: ${desc}`, bx + 10, by + 24, 268);
  });

  ctx.fillStyle = telemetry.pilotZeroNotice ? "#FBBF24" : "#94A3B8";
  ctx.font = "600 13px 'IBM Plex Mono', monospace";
  ctx.fillText(
    telemetry.pilotZeroNotice
      ? telemetry.pilotZeroNotice
      : "P1: from tank · P2: pick-up port (bukan output pilot ke Hoist Valve) · T1/T2: to tank",
    SAFE_X + 26,
    697,
    CONTENT_W - 52
  );

  // --- ENGINEERING CORRELATION BRIDGE (Dotted Violet, Distinct from Hydraulic Lines) ---
  ctx.save();
  ctx.strokeStyle = "#A78BFA";
  ctx.lineWidth = l2Active ? 4.5 : 3.5;
  ctx.setLineDash([4, 10]);
  ctx.beginPath();
  ctx.moveTo(SAFE_X + 16, 736);
  ctx.lineTo(SAFE_X + 126, 736);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#C4B5FD";
  ctx.font = "700 16px 'IBM Plex Mono', monospace";
  ctx.fillText(
    scene.layerFocus === "layer2"
      ? "ENGINEERING CORRELATION (Bukan Jalur Oli Langsung): EPC A/B ↔ Hoist PB/PA"
      : "CORRELATION: EPC A ↔ Hoist PB (RAISE) · EPC B ↔ Hoist PA (LOWER/FLOAT)",
    SAFE_X + 138,
    742,
    CONTENT_W - 148
  );

  // --- LAYER 3: MAIN HYDRAULIC (HOIST VALVE SPOTLIGHT & VA-04 BIDIRECTIONAL) ---
  drawRoundedRect(ctx, SAFE_X, 764, CONTENT_W, 256, 14);
  ctx.fillStyle = l3Active ? "#15202D" : "#0E151E";
  ctx.fill();
  ctx.strokeStyle = l3Active ? "#10B981" : "#1E293B";
  ctx.lineWidth = l3Active ? 3.5 : 1.5;
  ctx.stroke();

  ctx.fillStyle = "#34D399";
  ctx.font = "700 19px 'IBM Plex Mono', monospace";
  ctx.fillText(
    scene.layerFocus === "layer3"
      ? "03. MAIN HYDRAULIC — HOIST VALVE UTAMA (V0.6 · HANYA A/B ↔ CYLINDER)"
      : "03. MAIN HYDRAULIC: STEERING → PORT P · HANYA A(HEAD)/B(BOTTOM) ↔ CYL",
    SAFE_X + 26,
    798,
    CONTENT_W - 52
  );

  // Flow diagram row inside Layer 3: [Steering Valve] -> [Hoist Valve External Illustration] <-> [Cylinder]
  // Left Box: Steering Control Valve
  drawRoundedRect(ctx, SAFE_X + 26, 812, 200, 66, 8);
  ctx.fillStyle = "#0B1117";
  ctx.fill();
  ctx.strokeStyle = "#10B981";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#6EE7B7";
  ctx.font = "700 15px 'IBM Plex Mono', monospace";
  ctx.fillText("STEERING CONTROL", SAFE_X + 38, 836, 176);
  ctx.fillText("VALVE", SAFE_X + 38, 855, 176);
  ctx.fillStyle = "#94A3B8";
  ctx.font = "500 13px 'IBM Plex Mono', monospace";
  ctx.fillText("Main Supply → Port P", SAFE_X + 38, 871, 176);

  // Unidirectional Arrow: Steering Control Valve -> Hoist Valve Port P
  ctx.strokeStyle = "#10B981";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(SAFE_X + 226, 845);
  ctx.lineTo(SAFE_X + 278, 845);
  ctx.stroke();
  ctx.fillStyle = "#10B981";
  ctx.beginPath();
  ctx.moveTo(SAFE_X + 286, 845);
  ctx.lineTo(SAFE_X + 273, 837);
  ctx.lineTo(SAFE_X + 273, 853);
  ctx.closePath();
  ctx.fill();

  // Center Spotlight Box: Hoist Valve External Representative Manifold Illustration (VA-05)
  drawRoundedRect(ctx, SAFE_X + 286, 808, 380, 74, 8);
  ctx.fillStyle = scene.layerFocus === "layer3" ? "#064E3B" : "#0F172A";
  ctx.fill();
  ctx.strokeStyle = scene.layerFocus === "layer3" ? "#34D399" : "#64748B";
  ctx.lineWidth = scene.layerFocus === "layer3" ? 2.5 : 1.5;
  ctx.stroke();

  // Pilot end-caps PA & PB on valve exterior (No internal cutaway)
  drawRoundedRect(ctx, SAFE_X + 296, 820, 34, 34, 4);
  ctx.fillStyle = telemetry.correlatedHoistPilotPort === "PA (LOWER/FLOAT)" ? "#4C1D95" : "#1E293B";
  ctx.fill();
  ctx.strokeStyle = "#A78BFA";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#DDD6FE";
  ctx.font = "700 13px 'IBM Plex Mono', monospace";
  ctx.fillText("PA", SAFE_X + 305, 842);

  drawRoundedRect(ctx, SAFE_X + 622, 820, 34, 34, 4);
  ctx.fillStyle = telemetry.correlatedHoistPilotPort === "PB (RAISE)" ? "#4C1D95" : "#1E293B";
  ctx.fill();
  ctx.strokeStyle = "#A78BFA";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#DDD6FE";
  ctx.fillText("PB", SAFE_X + 631, 842);

  // External Manifold Cast Body Center
  drawRoundedRect(ctx, SAFE_X + 336, 814, 280, 46, 5);
  ctx.fillStyle = "#1E293B";
  ctx.fill();
  ctx.strokeStyle = "#94A3B8";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#F8FAFC";
  ctx.font = "700 17px 'IBM Plex Mono', monospace";
  ctx.fillText("HOIST VALVE MANIFOLD", SAFE_X + 372, 836, 220);
  ctx.fillStyle = "#94A3B8";
  ctx.font = "500 12px 'IBM Plex Mono', monospace";
  ctx.fillText("Ilustrasi Eksternal · Tanpa Cutaway", SAFE_X + 356, 853, 240);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = "500 11.5px 'IBM Plex Mono', monospace";
  ctx.fillText("Port Ekst: A(Head)/B(Bottom) ≠ Chamber Int (p.35) | PA/PB | P/T", SAFE_X + 294, 874, 364);

  // VA-04 Interface: NEVER draw external A/B arrows on FLOAT (SEN05913-00 p.34) or unverified LOWER (p.35)
  if (scene.simulationState.lever === "FLOAT" || scene.simulationState.lever === "LOWER") {
    ctx.save();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(SAFE_X + 668, 845);
    ctx.lineTo(SAFE_X + 730, 845);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#FBBF24";
    ctx.font = "700 11.5px 'IBM Plex Mono', monospace";
    ctx.fillText(
      scene.simulationState.lever === "FLOAT" ? "A/B Hold" : "Verif p35",
      SAFE_X + 668,
      830
    );
  } else {
    ctx.strokeStyle = telemetry.drawExternalCylinderArrows ? "#10B981" : "#64748B";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(SAFE_X + 674, 845);
    ctx.lineTo(SAFE_X + 724, 845);
    ctx.stroke();
    // Left arrowhead (toward Hoist Valve)
    ctx.fillStyle = telemetry.drawExternalCylinderArrows ? "#10B981" : "#64748B";
    ctx.beginPath();
    ctx.moveTo(SAFE_X + 666, 845);
    ctx.lineTo(SAFE_X + 678, 837);
    ctx.lineTo(SAFE_X + 678, 853);
    ctx.closePath();
    ctx.fill();
    // Right arrowhead (toward Hoist Cylinder)
    ctx.beginPath();
    ctx.moveTo(SAFE_X + 732, 845);
    ctx.lineTo(SAFE_X + 720, 837);
    ctx.lineTo(SAFE_X + 720, 853);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#6EE7B7";
    ctx.font = "700 13px 'IBM Plex Mono', monospace";
    ctx.fillText("A/B ↔", SAFE_X + 678, 830);
  }

  // Right Box: Hoist Cylinder
  drawRoundedRect(ctx, SAFE_X + 732, 812, 194, 66, 8);
  ctx.fillStyle = "#0B1117";
  ctx.fill();
  ctx.strokeStyle = telemetry.drawExternalCylinderArrows ? "#10B981" : "#334155";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#6EE7B7";
  ctx.font = "700 15px 'IBM Plex Mono', monospace";
  ctx.fillText("HOIST CYLINDER", SAFE_X + 748, 836, 162);
  ctx.fillStyle = "#CBD5E1";
  ctx.font = "500 12px 'IBM Plex Mono', monospace";
  ctx.fillText(
    scene.simulationState.lever === "FLOAT"
      ? "Head ↔ Bottom (p.34)"
      : "Port Ekst. A & B",
    SAFE_X + 748,
    856,
    162
  );
  ctx.fillStyle = "#94A3B8";
  ctx.font = "500 11.5px 'IBM Plex Mono', monospace";
  ctx.fillText("Head End / Bottom End", SAFE_X + 748, 872, 162);

  // Differentiated 6 Hoist Valve Port Badges (Grouped cleanly)
  const canvasSubLabels: Record<string, string> = {
    A: "Head End Conn.",
    B: "Bottom End Conn.",
    PA: "Pilot Interface",
    PB: "Pilot Interface",
    P: "Main Supply",
    T: "Main Return",
  };

  HOIST_VALVE_PORTS.forEach((hp, idx) => {
    const bx = SAFE_X + 26 + idx * 150;
    const by = 890;
    const isCylinder = hp.portCategory === "Working Cylinder Interface";
    const isPilot = hp.portCategory === "Pilot Control Interface";
    const active =
      hp.port === "P" ||
      (hp.port === "PB" && telemetry.correlatedHoistPilotPort === "PB (RAISE)") ||
      (hp.port === "PA" && telemetry.correlatedHoistPilotPort === "PA (LOWER/FLOAT)") ||
      (telemetry.drawExternalCylinderArrows && isCylinder);

    drawRoundedRect(ctx, bx, by, 138, 48, 8);
    ctx.fillStyle = active
      ? isPilot
        ? "#2E1065"
        : isCylinder
          ? "#064E3B"
          : "#0C4A6E"
      : "#0B1117";
    ctx.fill();
    ctx.strokeStyle = isPilot
      ? "#A78BFA"
      : isCylinder
        ? "#10B981"
        : "#38BDF8";
    ctx.lineWidth = active ? 2 : 1;
    ctx.stroke();

    ctx.fillStyle = isPilot ? "#DDD6FE" : isCylinder ? "#6EE7B7" : "#BAE6FD";
    ctx.font = "700 17px 'IBM Plex Mono', monospace";
    ctx.fillText(`Port ${hp.port}`, bx + 12, by + 22);
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "500 11.5px 'IBM Plex Mono', monospace";
    ctx.fillText(canvasSubLabels[hp.port] ?? "", bx + 12, by + 40, 118);
  });

  const modeFlowCaption =
    scene.simulationState.lever === "RAISE"
      ? "RAISE: Supply Port P → Port B (Bottom End) · Return Port A (Head End) → T"
      : scene.simulationState.lever === "LOWER"
        ? "LOWER (PARTIAL): Port Ekst. A/B ≠ Chamber Int. A/B (Verif. SEN05913-00 p. 35)"
        : scene.simulationState.lever === "FLOAT"
          ? "FLOAT (p.34): Chamber C↔D, B&H↔D · C/B→Silinder · C/D→Cooler · Head↔Bottom"
          : "HOLD: Port Ekst. A/B Tertahan · 0.00 MPa = Kondisi Awal Simulasi";

  ctx.fillStyle = "#FBBF24";
  ctx.font = "600 15.5px 'IBM Plex Mono', monospace";
  ctx.fillText(modeFlowCaption, SAFE_X + 26, 962, CONTENT_W - 52);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = "500 15.5px 'DM Sans', sans-serif";
  ctx.fillText(
    `OEM: ${OEM_PERFORMANCE_STANDARDS.bodyLiftingStandard.split(" (")[0]} · ${OEM_PERFORMANCE_STANDARDS.bodyLoweringStandard.split(" (")[0]}`,
    SAFE_X + 26,
    986,
    CONTENT_W - 52
  );
  ctx.fillStyle = "#94A3B8";
  ctx.font = "500 14.5px 'IBM Plex Mono', monospace";
  ctx.fillText(
    "SIMULATED / ILLUSTRATIVE – NOT OEM CHARACTERISTIC (mA-MPa: NOT VERIFIED)",
    SAFE_X + 26,
    1009,
    CONTENT_W - 52
  );

  // 4. Lower-Middle Stage: Canonical HD785-7 Hoist Kinematics + Flow Legend (y: 1032..1418)
  drawRoundedRect(ctx, SAFE_X, 1032, CONTENT_W, 386, 14);
  ctx.fillStyle = "#0E151E";
  ctx.fill();
  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Left metrics & legend inside vehicle box
  ctx.fillStyle = "#94A3B8";
  ctx.font = "700 20px 'IBM Plex Mono', monospace";
  ctx.fillText("SIMULASI DUMP BODY (HD785-7)", SAFE_X + 28, 1072);

  ctx.fillStyle = "#34D399";
  ctx.font = "700 48px 'IBM Plex Mono', monospace";
  ctx.fillText(`${angle.toFixed(1)}°`, SAFE_X + 28, 1134);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = "500 21px 'IBM Plex Mono', monospace";
  ctx.fillText(`Putaran Mesin: ${scene.simulationState.engineRpm} RPM`, SAFE_X + 28, 1178);
  ctx.fillText(`Muatan (Sim): ${scene.simulationState.payloadTons} Ton`, SAFE_X + 28, 1210);

  // Line semantics legend
  const legItems = [
    { color: "#F59E0B", label: "---  Electrical Signal (HEPC/HSOL)" },
    { color: "#0EA5E9", label: "───  Pilot / Control Function (EPC)" },
    { color: "#10B981", label: "━━━  Main Hydraulic Flow" },
    { color: "#A78BFA", label: "···  Engineering Correlation" },
  ];
  legItems.forEach((item, idx) => {
    ctx.fillStyle = item.color;
    ctx.font = "600 18px 'IBM Plex Mono', monospace";
    ctx.fillText(item.label, SAFE_X + 28, 1270 + idx * 32);
  });

  // Canonical HD785-7 Truck scaled 2.05x on the right side (x: 425..999, y: 1055..1407)
  const kinematics = computeHoistKinematics(angle);
  const geom = HD785_CANONICAL_GEOMETRY;
  const { payloadLocalBounds } = geom;
  const isMainFlowActive = Math.abs(telemetry.mainSpoolShiftPct) > 4;

  ctx.save();
  ctx.translate(425, 1060);
  ctx.scale(2.02, 2.02);

  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(geom.groundLine.x1, geom.groundLine.y);
  ctx.lineTo(geom.groundLine.x2, geom.groundLine.y);
  ctx.stroke();

  ctx.fillStyle = "#334155";
  drawRoundedRect(
    ctx,
    geom.chassis.x,
    geom.chassis.y,
    geom.chassis.width,
    geom.chassis.height,
    geom.chassis.rx
  );
  ctx.fill();

  ctx.fillStyle = "#D97706";
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 1;
  ctx.beginPath();
  geom.cabPolygon.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#0F172A";
  drawRoundedRect(
    ctx,
    geom.cabWindow.x,
    geom.cabWindow.y,
    geom.cabWindow.width,
    geom.cabWindow.height,
    geom.cabWindow.rx
  );
  ctx.fill();

  geom.wheels.forEach((w) => {
    ctx.beginPath();
    ctx.arc(w.cx, w.cy, w.r, 0, Math.PI * 2);
    ctx.fillStyle = "#1E293B";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#64748B";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(w.cx, w.cy, w.hubR, 0, Math.PI * 2);
    ctx.fillStyle = "#94A3B8";
    ctx.fill();
  });

  ctx.strokeStyle = "#64748B";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(kinematics.cylinderBase.x, kinematics.cylinderBase.y);
  ctx.lineTo(kinematics.stage1SleeveEnd.x, kinematics.stage1SleeveEnd.y);
  ctx.stroke();

  ctx.strokeStyle =
    scene.simulationState.lever === "RAISE" && isMainFlowActive
      ? "#10B981"
      : isMainFlowActive
        ? "#38BDF8"
        : "#CBD5E1";
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(kinematics.cylinderBase.x, kinematics.cylinderBase.y);
  ctx.lineTo(kinematics.cylinderTopPin.x, kinematics.cylinderTopPin.y);
  ctx.stroke();

  [kinematics.cylinderBase, kinematics.cylinderTopPin].forEach((pin) => {
    ctx.beginPath();
    ctx.arc(pin.x, pin.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = "#10B981";
    ctx.fill();
  });

  ctx.save();
  ctx.translate(kinematics.pivot.x, kinematics.pivot.y);
  ctx.rotate(kinematics.angleRad);
  ctx.fillStyle = "#EAB308";
  ctx.strokeStyle = "#FDE047";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  geom.dumpBodyLocalPolygon.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (scene.simulationState.payloadTons > 0) {
    const ctrlY =
      payloadLocalBounds.baseY -
      (scene.simulationState.payloadTons / 91) * payloadLocalBounds.maxLiftY;
    ctx.fillStyle = "#475569";
    ctx.strokeStyle = "#64748B";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(payloadLocalBounds.startX, payloadLocalBounds.baseY);
    ctx.quadraticCurveTo(
      payloadLocalBounds.ctrlX,
      ctrlY,
      payloadLocalBounds.endX,
      payloadLocalBounds.baseY
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#0F172A";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#F8FAFC";
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // 5. Synchronized Broadcast Subtitles (y: 1440..1710)
  drawRoundedRect(ctx, SAFE_X, 1440, CONTENT_W, 270, 16);
  ctx.fillStyle = "#111923";
  ctx.fill();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#F59E0B";
  ctx.font = "700 20px 'IBM Plex Mono', monospace";
  ctx.fillText(
    `TAKARIR NARASI — ADEGAN ${scene.sceneNumber} (${(scene.startTimeSec + timeInSceneSec).toFixed(1)}s / ${C02_TOTAL_DURATION_SEC}.0s)`,
    SAFE_X + 28,
    1482
  );

  const activeSubtitle = findActiveSubtitleText(subtitles, timeInSceneSec);
  ctx.fillStyle = "#F8FAFC";
  ctx.font = "600 32px 'Plus Jakarta Sans', sans-serif";
  const subLines = wrapLines(ctx, activeSubtitle, CONTENT_W - 56);
  subLines.slice(0, 4).forEach((line, i) => {
    ctx.fillText(line, SAFE_X + 28, 1534 + i * 44);
  });

  // 6. Mandatory HQ Disclaimer & 90s Progress Footer (y: 1730..1820)
  ctx.fillStyle = "#94A3B8";
  ctx.font = "400 17px 'DM Sans', sans-serif";
  const discLines = wrapLines(ctx, HQ_SIMULATION_DISCLAIMER, CONTENT_W);
  discLines.slice(0, 2).forEach((line, i) => {
    ctx.fillText(line, SAFE_X, 1742 + i * 24);
  });

  const overallTime = scene.startTimeSec + timeInSceneSec;
  const overallProgress = Math.min(1, Math.max(0, overallTime / C02_TOTAL_DURATION_SEC));

  drawRoundedRect(ctx, SAFE_X, 1802, CONTENT_W, 14, 7);
  ctx.fillStyle = "#1E293B";
  ctx.fill();

  if (overallProgress > 0) {
    drawRoundedRect(
      ctx,
      SAFE_X,
      1802,
      Math.max(14, CONTENT_W * overallProgress),
      14,
      7
    );
    ctx.fillStyle = "#F59E0B";
    ctx.fill();
  }
}
