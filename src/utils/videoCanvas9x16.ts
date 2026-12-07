import {
  computeHoistKinematics,
  HD785_CANONICAL_GEOMETRY,
  HOIST_VALVE_PORTS,
} from "../config/hd785Geometry";
import { computeSystemTelemetry } from "../data/hd785SystemData";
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

function drawRightArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  color: string,
  lineWidth = 4
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2 - 10, y);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y);
  ctx.lineTo(x2 - 13, y - 8);
  ctx.lineTo(x2 - 13, y + 8);
  ctx.closePath();
  ctx.fill();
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
 * Visual Simplification Baseline:
 * - Zero evidence-status clutter or audit notices on public frames
 * - Zero dubbing script wall-of-text panel
 * - Enlarged component schematic & HD785-7 kinematic visualization
 * - Crisp 2-line max broadcast captions synced to audio beats
 */
export function drawVerticalSceneFrame(params: {
  ctx: CanvasRenderingContext2D;
  scene: VideoScene;
  sceneIndex: number;
  totalScenes: number;
  timeInSceneSec: number;
  subtitles: SubtitleCue[];
}) {
  const { ctx, scene, totalScenes, timeInSceneSec, subtitles } = params;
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

  ctx.strokeStyle = "rgba(30, 41, 59, 0.34)";
  ctx.lineWidth = 1;
  for (let gx = 0; gx < W; gx += 60) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += 60) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // 2. Clean Brand & Scene Header (y: 66..196) — generous whitespace, zero audit clutter
  ctx.fillStyle = "#F59E0B";
  ctx.fillRect(SAFE_X, 74, 8, 36);

  ctx.font = "700 22px 'IBM Plex Mono', monospace";
  ctx.fillText("MECHANIC FIELD ACADEMY", SAFE_X + 24, 96);

  ctx.fillStyle = "#94A3B8";
  ctx.font = "500 17px 'IBM Plex Mono', monospace";
  ctx.fillText("KOMATSU HD785-7 · HOIST & EPC SYSTEM", SAFE_X + 24, 120);

  ctx.save();
  ctx.textAlign = "right";
  ctx.fillStyle = "#CBD5E1";
  ctx.font = "700 20px 'IBM Plex Mono', monospace";
  ctx.fillText(`ADEGAN ${scene.sceneNumber} / 0${totalScenes}`, W - SAFE_X, 98);
  ctx.fillStyle = "#64748B";
  ctx.font = "500 17px 'IBM Plex Mono', monospace";
  ctx.fillText(`${scene.durationSec} DETIK`, W - SAFE_X, 122);
  ctx.restore();

  ctx.fillStyle = "#F8FAFC";
  ctx.font = "700 34px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(scene.title, SAFE_X, 174, CONTENT_W);

  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SAFE_X, 196);
  ctx.lineTo(W - SAFE_X, 196);
  ctx.stroke();

  // 3. Enlarged 3-Layer Visual System Stack (y: 214..1074)
  const l1Active = scene.layerFocus === "layer1" || scene.layerFocus === "overview";
  const l2Active = scene.layerFocus === "layer2" || scene.layerFocus === "overview";
  const l3Active = scene.layerFocus === "layer3" || scene.layerFocus === "overview";

  // --- LAYER 1: ELECTRICAL CONTROL (y: 214..398, h: 184) ---
  drawRoundedRect(ctx, SAFE_X, 214, CONTENT_W, 184, 16);
  ctx.fillStyle = l1Active ? "#131E2B" : "#0D141D";
  ctx.fill();
  ctx.strokeStyle = l1Active ? "#F59E0B" : "#1E293B";
  ctx.lineWidth = l1Active ? 3 : 1.5;
  ctx.stroke();

  ctx.fillStyle = "#FBBF24";
  ctx.font = "700 19px 'IBM Plex Mono', monospace";
  ctx.fillText("01 · ELECTRICAL CONTROL", SAFE_X + 28, 250);

  ctx.save();
  ctx.textAlign = "right";
  ctx.fillStyle = scene.simulationState.lever === "HOLD" ? "#94A3B8" : "#FBBF24";
  ctx.font = "700 19px 'IBM Plex Mono', monospace";
  ctx.fillText(`LEVER: ${scene.simulationState.lever}`, W - SAFE_X - 28, 250);
  ctx.restore();

  // 3 clean flow blocks in Layer 1 (y: 272..374, h: 102)
  const l1Boxes = [
    {
      x: SAFE_X + 28,
      w: 244,
      title: "DUMP LEVER",
      line1: scene.simulationState.lever,
      line2:
        scene.simulationState.lever === "HOLD"
          ? "Posisi Netral"
          : `Bukaan ${telemetry.effectiveOpeningPct}%`,
      active: scene.simulationState.lever !== "HOLD",
    },
    {
      x: SAFE_X + 332,
      w: 274,
      title: "POTENTIOMETER",
      line1: `Ch A ${telemetry.leverChannelAPct}% · Ch B ${telemetry.leverChannelBPct}%`,
      line2: "2 Sinyal Berlawanan",
      active: scene.simulationState.lever !== "HOLD",
    },
    {
      x: SAFE_X + 666,
      w: 258,
      title: "RETARDER CTRL",
      line1: `HEPC: ${telemetry.hepcOutputState === "STANDBY" ? "STANDBY" : "AKTIF"}`,
      line2: `HSOL: ${telemetry.hsolOutputState}`,
      active: telemetry.hepcOutputState !== "STANDBY",
    },
  ];

  l1Boxes.forEach((box) => {
    drawRoundedRect(ctx, box.x, 272, box.w, 102, 12);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = box.active && l1Active ? "#F59E0B" : "#334155";
    ctx.lineWidth = box.active && l1Active ? 2 : 1.2;
    ctx.stroke();

    ctx.fillStyle = "#F59E0B";
    ctx.font = "700 15px 'IBM Plex Mono', monospace";
    ctx.fillText(box.title, box.x + 18, 300, box.w - 36);

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 20px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(box.line1, box.x + 18, 332, box.w - 36);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "500 15px 'DM Sans', sans-serif";
    ctx.fillText(box.line2, box.x + 18, 358, box.w - 36);
  });

  const l1ArrowColor =
    telemetry.hepcOutputState === "STANDBY" ? "#475569" : "#F59E0B";
  drawRightArrow(ctx, SAFE_X + 276, SAFE_X + 328, 323, l1ArrowColor, 3.5);
  drawRightArrow(ctx, SAFE_X + 610, SAFE_X + 662, 323, l1ArrowColor, 3.5);

  // Connector 1 -> 2: Electrical Signal (Dashed Amber)
  ctx.save();
  ctx.strokeStyle = l1ArrowColor;
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(W / 2, 398);
  ctx.lineTo(W / 2, 444);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = l1ArrowColor;
  ctx.font = "700 17px 'IBM Plex Mono', monospace";
  ctx.fillText("SINYAL LISTRIK: HEPC & HSOL", W / 2 + 20, 427);

  // --- LAYER 2: PILOT / CONTROL FUNCTION — EPC VALVE (y: 444..674, h: 230) ---
  drawRoundedRect(ctx, SAFE_X, 444, CONTENT_W, 230, 16);
  ctx.fillStyle = l2Active ? "#131E2B" : "#0D141D";
  ctx.fill();
  ctx.strokeStyle = l2Active ? "#0EA5E9" : "#1E293B";
  ctx.lineWidth = l2Active ? 3 : 1.5;
  ctx.stroke();

  ctx.fillStyle = "#38BDF8";
  ctx.font = "700 19px 'IBM Plex Mono', monospace";
  ctx.fillText("02 · PILOT / CONTROL — EPC VALVE", SAFE_X + 28, 480);

  ctx.save();
  ctx.textAlign = "right";
  ctx.fillStyle = "#BAE6FD";
  ctx.font = "700 20px 'IBM Plex Mono', monospace";
  ctx.fillText(
    `Pilot: ${telemetry.epcPilotPressureMpa.toFixed(2)} MPa`,
    W - SAFE_X - 28,
    480
  );
  ctx.restore();

  // Left: P1 (tank in) & T1/T2 (tank out)
  drawRoundedRect(ctx, SAFE_X + 28, 502, 206, 56, 10);
  ctx.fillStyle = "#0B1117";
  ctx.fill();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#BAE6FD";
  ctx.font = "700 17px 'IBM Plex Mono', monospace";
  ctx.fillText("P1 · Dari Tangki", SAFE_X + 44, 536, 174);

  drawRoundedRect(ctx, SAFE_X + 28, 568, 206, 56, 10);
  ctx.fillStyle = "#0B1117";
  ctx.fill();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#BAE6FD";
  ctx.font = "700 17px 'IBM Plex Mono', monospace";
  ctx.fillText("T1 / T2 · Tangki", SAFE_X + 44, 602, 174);

  // Center: EPC Valve Body + Port A & Port B
  drawRoundedRect(ctx, SAFE_X + 260, 502, 388, 122, 12);
  ctx.fillStyle = l2Active ? "#0A2A42" : "#0B1117";
  ctx.fill();
  ctx.strokeStyle = l2Active ? "#38BDF8" : "#334155";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#F8FAFC";
  ctx.font = "700 20px 'IBM Plex Mono', monospace";
  ctx.fillText("HOIST EPC VALVE", SAFE_X + 284, 536);

  // Port A (Raise) & Port B (Lower) sub-badges inside EPC Valve
  const portAColor = telemetry.activeEpcPort === "A";
  const portBColor = telemetry.activeEpcPort === "B";

  drawRoundedRect(ctx, SAFE_X + 280, 554, 166, 52, 8);
  ctx.fillStyle = portAColor ? "#0369A1" : "#0B1117";
  ctx.fill();
  ctx.strokeStyle = portAColor ? "#38BDF8" : "#334155";
  ctx.lineWidth = portAColor ? 2.5 : 1.2;
  ctx.stroke();
  ctx.fillStyle = portAColor ? "#FFFFFF" : "#BAE6FD";
  ctx.font = "700 16px 'IBM Plex Mono', monospace";
  ctx.fillText("Port A · Raise", SAFE_X + 294, 586, 138);

  drawRoundedRect(ctx, SAFE_X + 462, 554, 166, 52, 8);
  ctx.fillStyle = portBColor ? "#0369A1" : "#0B1117";
  ctx.fill();
  ctx.strokeStyle = portBColor ? "#38BDF8" : "#334155";
  ctx.lineWidth = portBColor ? 2.5 : 1.2;
  ctx.stroke();
  ctx.fillStyle = portBColor ? "#FFFFFF" : "#BAE6FD";
  ctx.font = "700 16px 'IBM Plex Mono', monospace";
  ctx.fillText("Port B · Lower", SAFE_X + 476, 586, 138);

  // Right: P2 Separated Pick-up Port
  drawRoundedRect(ctx, SAFE_X + 674, 502, 250, 122, 12);
  ctx.fillStyle = "#0B1117";
  ctx.fill();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#38BDF8";
  ctx.font = "700 18px 'IBM Plex Mono', monospace";
  ctx.fillText("P2 · PICK-UP PORT", SAFE_X + 694, 540, 210);
  ctx.fillStyle = "#CBD5E1";
  ctx.font = "500 16px 'DM Sans', sans-serif";
  ctx.fillText("Bukan jalur output", SAFE_X + 694, 574, 210);
  ctx.fillText("pilot ke Hoist Valve", SAFE_X + 694, 598, 210);

  ctx.fillStyle = "#94A3B8";
  ctx.font = "500 16px 'DM Sans', sans-serif";
  ctx.fillText(
    "Acuan Root OEM: 2.6 MPa @650 rpm · 3.4 MPa @2,250 rpm (Oli 50–80 °C)",
    SAFE_X + 28,
    654,
    CONTENT_W - 56
  );

  // --- ENGINEERING CORRELATION BRIDGE (Dotted Violet, Distinct from Hydraulic Lines) ---
  ctx.save();
  ctx.strokeStyle = "#A78BFA";
  ctx.lineWidth = l2Active ? 5 : 4;
  ctx.setLineDash([5, 10]);
  ctx.beginPath();
  ctx.moveTo(SAFE_X + 28, 699);
  ctx.lineTo(SAFE_X + 150, 699);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#C4B5FD";
  ctx.font = "700 17px 'IBM Plex Mono', monospace";
  ctx.fillText(
    "KORELASI TEKNIK (Bukan Jalur Oli): EPC A/B ↔ Hoist PB/PA",
    SAFE_X + 168,
    705,
    CONTENT_W - 180
  );

  // --- LAYER 3: MAIN HYDRAULIC — HOIST VALVE & CYLINDER (y: 724..1074, h: 350) ---
  drawRoundedRect(ctx, SAFE_X, 724, CONTENT_W, 350, 16);
  ctx.fillStyle = l3Active ? "#131E2B" : "#0D141D";
  ctx.fill();
  ctx.strokeStyle = l3Active ? "#10B981" : "#1E293B";
  ctx.lineWidth = l3Active ? 3.5 : 1.5;
  ctx.stroke();

  ctx.fillStyle = "#34D399";
  ctx.font = "700 19px 'IBM Plex Mono', monospace";
  ctx.fillText("03 · MAIN HYDRAULIC — HOIST VALVE", SAFE_X + 28, 760);

  const layer3ModeBadge =
    scene.simulationState.lever === "RAISE"
      ? "SUPPLY P→B · RETURN A→T"
      : scene.simulationState.lever === "FLOAT"
        ? "CHAMBER C↔D, B&H↔D"
        : scene.simulationState.lever === "LOWER"
          ? "MODE LOWER · CHAMBER P.35"
          : "PORT A/B TERTAHAN";

  ctx.save();
  ctx.textAlign = "right";
  ctx.fillStyle = scene.simulationState.lever === "FLOAT" ? "#FBBF24" : "#6EE7B7";
  ctx.font = "700 18px 'IBM Plex Mono', monospace";
  ctx.fillText(layer3ModeBadge, W - SAFE_X - 28, 760);
  ctx.restore();

  // Left: Steering Control Valve (x: 92..282, y: 782..916, h: 134)
  drawRoundedRect(ctx, SAFE_X + 28, 782, 190, 134, 12);
  ctx.fillStyle = "#0B1117";
  ctx.fill();
  ctx.strokeStyle = "#10B981";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#6EE7B7";
  ctx.font = "700 18px 'IBM Plex Mono', monospace";
  ctx.fillText("STEERING", SAFE_X + 46, 822, 154);
  ctx.fillText("VALVE", SAFE_X + 46, 846, 154);
  ctx.fillStyle = "#94A3B8";
  ctx.font = "500 15px 'DM Sans', sans-serif";
  ctx.fillText("Main Supply → P", SAFE_X + 46, 886, 154);

  // Unidirectional Arrow: Steering -> Hoist Valve Port P
  drawRightArrow(ctx, SAFE_X + 220, SAFE_X + 278, 849, "#10B981", 4.5);

  // Center: Enlarged Hoist Valve External Manifold (x: 342..710, y: 778..920, h: 142)
  drawRoundedRect(ctx, SAFE_X + 278, 778, 368, 142, 12);
  ctx.fillStyle = l3Active ? "#064E3B" : "#0F172A";
  ctx.fill();
  ctx.strokeStyle = l3Active ? "#34D399" : "#64748B";
  ctx.lineWidth = l3Active ? 3 : 1.5;
  ctx.stroke();

  // Pilot end-caps PA & PB on exterior
  drawRoundedRect(ctx, SAFE_X + 292, 792, 46, 42, 6);
  ctx.fillStyle =
    telemetry.correlatedHoistPilotPort === "PA (LOWER/FLOAT)"
      ? "#5B21B6"
      : "#1E293B";
  ctx.fill();
  ctx.strokeStyle = "#A78BFA";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#EDE9FE";
  ctx.font = "700 16px 'IBM Plex Mono', monospace";
  ctx.fillText("PA", SAFE_X + 304, 819);

  drawRoundedRect(ctx, SAFE_X + 586, 792, 46, 42, 6);
  ctx.fillStyle =
    telemetry.correlatedHoistPilotPort === "PB (RAISE)" ? "#5B21B6" : "#1E293B";
  ctx.fill();
  ctx.strokeStyle = "#A78BFA";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#EDE9FE";
  ctx.fillText("PB", SAFE_X + 598, 819);

  // Cast Manifold Body
  drawRoundedRect(ctx, SAFE_X + 348, 792, 228, 72, 8);
  ctx.fillStyle = "#1E293B";
  ctx.fill();
  ctx.strokeStyle = "#94A3B8";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#F8FAFC";
  ctx.font = "700 22px 'IBM Plex Mono', monospace";
  ctx.fillText("HOIST VALVE", SAFE_X + 382, 826, 168);
  ctx.fillStyle = "#94A3B8";
  ctx.font = "500 14px 'DM Sans', sans-serif";
  ctx.fillText("Ilustrasi Eksternal Manifold", SAFE_X + 370, 850, 190);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = "600 15px 'IBM Plex Mono', monospace";
  ctx.fillText(
    "A (Head) · B (Bottom) | P / T",
    SAFE_X + 324,
    898,
    290
  );

  // Valve <-> Cylinder Interface (NEVER draw external A/B arrows on FLOAT or LOWER)
  if (
    scene.simulationState.lever === "FLOAT" ||
    scene.simulationState.lever === "LOWER"
  ) {
    ctx.save();
    ctx.strokeStyle = "#64748B";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(SAFE_X + 648, 849);
    ctx.lineTo(SAFE_X + 732, 849);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#FBBF24";
    ctx.font = "700 14px 'IBM Plex Mono', monospace";
    ctx.fillText(
      scene.simulationState.lever === "FLOAT" ? "Head↔Btm" : "Chamber p.35",
      SAFE_X + 654,
      830
    );
  } else {
    const cylColor = telemetry.drawExternalCylinderArrows ? "#10B981" : "#64748B";
    ctx.strokeStyle = cylColor;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(SAFE_X + 656, 849);
    ctx.lineTo(SAFE_X + 724, 849);
    ctx.stroke();

    ctx.fillStyle = cylColor;
    ctx.beginPath();
    ctx.moveTo(SAFE_X + 646, 849);
    ctx.lineTo(SAFE_X + 660, 840);
    ctx.lineTo(SAFE_X + 660, 858);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(SAFE_X + 734, 849);
    ctx.lineTo(SAFE_X + 720, 840);
    ctx.lineTo(SAFE_X + 720, 858);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#6EE7B7";
    ctx.font = "700 15px 'IBM Plex Mono', monospace";
    ctx.fillText("A/B ↔", SAFE_X + 666, 828);
  }

  // Right: Hoist Cylinder (x: 798..988, y: 782..916, h: 134)
  drawRoundedRect(ctx, SAFE_X + 734, 782, 190, 134, 12);
  ctx.fillStyle = "#0B1117";
  ctx.fill();
  ctx.strokeStyle = telemetry.drawExternalCylinderArrows ? "#10B981" : "#334155";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#6EE7B7";
  ctx.font = "700 18px 'IBM Plex Mono', monospace";
  ctx.fillText("HOIST", SAFE_X + 752, 818, 154);
  ctx.fillText("CYLINDER", SAFE_X + 752, 842, 154);
  ctx.fillStyle = "#CBD5E1";
  ctx.font = "500 14.5px 'DM Sans', sans-serif";
  ctx.fillText(
    scene.simulationState.lever === "FLOAT"
      ? "Head ↔ Bottom"
      : "Head & Bottom",
    SAFE_X + 752,
    876,
    154
  );

  // Mini cylinder stroke gauge bar inside Cylinder box
  const strokeNorm = Math.max(0, Math.min(1, angle / 49));
  drawRoundedRect(ctx, SAFE_X + 752, 892, 154, 10, 5);
  ctx.fillStyle = "#1E293B";
  ctx.fill();
  if (strokeNorm > 0.02) {
    drawRoundedRect(ctx, SAFE_X + 752, 892, Math.max(12, 154 * strokeNorm), 10, 5);
    ctx.fillStyle = "#10B981";
    ctx.fill();
  }

  // 6 Hoist Valve Port Chips (y: 942..1004, crisp & legible)
  const portShortRole: Record<string, string> = {
    A: "Head End",
    B: "Bottom End",
    PA: "Pilot Low/Flt",
    PB: "Pilot Raise",
    P: "Main Supply",
    T: "Tank Return",
  };

  HOIST_VALVE_PORTS.forEach((hp, idx) => {
    const bx = SAFE_X + 28 + idx * 150;
    const by = 942;
    const isCylinder = hp.portCategory === "Working Cylinder Interface";
    const isPilot = hp.portCategory === "Pilot Control Interface";
    const active =
      hp.port === "P" ||
      (hp.port === "PB" && telemetry.correlatedHoistPilotPort === "PB (RAISE)") ||
      (hp.port === "PA" && telemetry.correlatedHoistPilotPort === "PA (LOWER/FLOAT)") ||
      (telemetry.drawExternalCylinderArrows && isCylinder);

    drawRoundedRect(ctx, bx, by, 142, 62, 10);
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
    ctx.lineWidth = active ? 2.2 : 1.2;
    ctx.stroke();

    ctx.fillStyle = isPilot ? "#DDD6FE" : isCylinder ? "#6EE7B7" : "#BAE6FD";
    ctx.font = "700 19px 'IBM Plex Mono', monospace";
    ctx.fillText(`Port ${hp.port}`, bx + 14, by + 27);
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "500 14.5px 'DM Sans', sans-serif";
    ctx.fillText(portShortRole[hp.port] ?? "", bx + 14, by + 49, 114);
  });

  // Concise single-line mode explanation footer inside Layer 3
  const modeFlowCaption =
    scene.simulationState.lever === "RAISE"
      ? "RAISE: Supply Port P → Port B (Bottom) · Return Port A (Head) → Port T"
      : scene.simulationState.lever === "LOWER"
        ? "LOWER: Port Eksternal A/B terpisah dari Chamber Internal (p. 35)"
        : scene.simulationState.lever === "FLOAT"
          ? "FLOAT (p. 34): Chamber C↔D, B&H↔D · C/B→Silinder · C/D→Cooler · Head↔Bottom"
          : "HOLD: Port Eksternal A (Head) & B (Bottom) menahan silinder";

  ctx.fillStyle = scene.simulationState.lever === "FLOAT" ? "#FBBF24" : "#CBD5E1";
  ctx.font = "600 17px 'IBM Plex Mono', monospace";
  ctx.fillText(modeFlowCaption, SAFE_X + 28, 1046, CONTENT_W - 56);

  // 4. Enlarged HD785-7 Kinematic Stage (y: 1098..1574, h: 476)
  drawRoundedRect(ctx, SAFE_X, 1098, CONTENT_W, 476, 18);
  ctx.fillStyle = "#0E151E";
  ctx.fill();
  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#94A3B8";
  ctx.font = "700 19px 'IBM Plex Mono', monospace";
  ctx.fillText("KINEMATIKA DUMP BODY HD785-7", SAFE_X + 28, 1140);

  // Compact single-row color legend on top-right of stage
  const compactLegend = [
    { color: "#F59E0B", label: "Listrik" },
    { color: "#0EA5E9", label: "Pilot" },
    { color: "#10B981", label: "Hidrolik" },
    { color: "#A78BFA", label: "Korelasi" },
  ];
  let legX = W - SAFE_X - 418;
  compactLegend.forEach((item) => {
    ctx.fillStyle = item.color;
    ctx.fillRect(legX, 1126, 12, 12);
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "600 15px 'IBM Plex Mono', monospace";
    ctx.fillText(item.label, legX + 18, 1138);
    legX += 102;
  });

  // Left angle & machine state readout with generous whitespace
  ctx.fillStyle = "#34D399";
  ctx.font = "700 60px 'IBM Plex Mono', monospace";
  ctx.fillText(`${angle.toFixed(1)}°`, SAFE_X + 28, 1236);

  ctx.fillStyle = "#F8FAFC";
  ctx.font = "700 22px 'IBM Plex Mono', monospace";
  ctx.fillText(`MODE: ${scene.simulationState.lever}`, SAFE_X + 28, 1290);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = "500 20px 'IBM Plex Mono', monospace";
  ctx.fillText(`${scene.simulationState.engineRpm} RPM`, SAFE_X + 28, 1328);
  ctx.fillStyle = "#94A3B8";
  ctx.fillText(
    `Muatan: ${scene.simulationState.payloadTons} Ton`,
    SAFE_X + 28,
    1362
  );

  // Enlarged Canonical HD785-7 Truck scaled 2.38x (x: 360..972, y: 1142..1554)
  const kinematics = computeHoistKinematics(angle);
  const geom = HD785_CANONICAL_GEOMETRY;
  const { payloadLocalBounds } = geom;
  const isMainFlowActive = Math.abs(telemetry.mainSpoolShiftPct) > 4;

  ctx.save();
  ctx.translate(334, 1178);
  ctx.scale(2.38, 2.38);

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
  ctx.lineWidth = 9.5;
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
  ctx.lineWidth = 4.8;
  ctx.beginPath();
  ctx.moveTo(kinematics.cylinderBase.x, kinematics.cylinderBase.y);
  ctx.lineTo(kinematics.cylinderTopPin.x, kinematics.cylinderTopPin.y);
  ctx.stroke();

  [kinematics.cylinderBase, kinematics.cylinderTopPin].forEach((pin) => {
    ctx.beginPath();
    ctx.arc(pin.x, pin.y, 3.6, 0, Math.PI * 2);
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

  // 5. Concise Broadcast Subtitles (Max 2 Lines, Zero Dubbing Script Box) (y: 1602..1776)
  drawRoundedRect(ctx, SAFE_X, 1602, CONTENT_W, 174, 16);
  ctx.fillStyle = "rgba(11, 17, 23, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const activeSubtitle = findActiveSubtitleText(subtitles, timeInSceneSec);
  ctx.save();
  ctx.fillStyle = "#F8FAFC";
  ctx.font = "700 34px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "center";
  const subLines = wrapLines(ctx, activeSubtitle, CONTENT_W - 84).slice(0, 2);
  const startY = subLines.length <= 1 ? 1700 : 1674;
  subLines.forEach((line, i) => {
    ctx.fillText(line, W / 2, startY + i * 50, CONTENT_W - 72);
  });
  ctx.restore();

  // 6. Minimal 90s Progress Bar & Clean Tagline Footer (y: 1808..1856)
  const overallTime = scene.startTimeSec + timeInSceneSec;
  const overallProgress = Math.min(
    1,
    Math.max(0, overallTime / C02_TOTAL_DURATION_SEC)
  );

  drawRoundedRect(ctx, SAFE_X, 1808, CONTENT_W, 10, 5);
  ctx.fillStyle = "#1E293B";
  ctx.fill();

  if (overallProgress > 0) {
    drawRoundedRect(
      ctx,
      SAFE_X,
      1808,
      Math.max(10, CONTENT_W * overallProgress),
      10,
      5
    );
    ctx.fillStyle = "#F59E0B";
    ctx.fill();
  }

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#64748B";
  ctx.font = "500 17px 'IBM Plex Mono', monospace";
  ctx.fillText(
    "MECHANIC FIELD ACADEMY  ·  Understand the Machine. Master the System.",
    W / 2,
    1852
  );
  ctx.restore();
}
