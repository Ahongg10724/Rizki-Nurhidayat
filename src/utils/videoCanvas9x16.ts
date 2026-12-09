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
  lineWidth = 4,
  pulsePhase?: number
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2 - 12, y);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y);
  ctx.lineTo(x2 - 14, y - 8);
  ctx.lineTo(x2 - 14, y + 8);
  ctx.closePath();
  ctx.fill();

  if (pulsePhase !== undefined) {
    const span = Math.max(8, x2 - 18 - (x1 + 6));
    const px = x1 + 6 + span * (pulsePhase % 1);
    ctx.beginPath();
    ctx.arc(px, y, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "#F8FAFC";
    ctx.fill();
  }
}

function drawBidirectionalArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  color: string,
  lineWidth = 4.5,
  pulsePhase?: number
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x1 + 12, y);
  ctx.lineTo(x2 - 12, y);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x1 + 14, y - 8.5);
  ctx.lineTo(x1 + 14, y + 8.5);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x2, y);
  ctx.lineTo(x2 - 14, y - 8.5);
  ctx.lineTo(x2 - 14, y + 8.5);
  ctx.closePath();
  ctx.fill();

  if (pulsePhase !== undefined) {
    const span = Math.max(12, x2 - 18 - (x1 + 18));
    const p1 = x1 + 18 + span * (pulsePhase % 1);
    const p2 = x2 - 18 - span * ((pulsePhase + 0.5) % 1);
    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.arc(p1, y - 3, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p2, y + 3, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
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

function drawDimmedLayer1Strip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  lever: string,
  chA: number,
  chB: number,
  hepcState: string,
  hsolState: string
) {
  ctx.save();
  ctx.globalAlpha = 0.48;
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = "#0D141D";
  ctx.fill();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#FBBF24";
  ctx.font = "700 17px 'IBM Plex Mono', monospace";
  ctx.fillText("01 · ELECTRICAL CONTROL (KONTEKS)", x + 24, y + 36);

  ctx.save();
  ctx.textAlign = "right";
  ctx.fillStyle = "#CBD5E1";
  ctx.font = "600 17px 'IBM Plex Mono', monospace";
  ctx.fillText(`LEVER: ${lever}`, x + w - 24, y + 36);
  ctx.restore();

  drawRoundedRect(ctx, x + 24, y + 54, w - 48, h - 72, 10);
  ctx.fillStyle = "#0B1117";
  ctx.fill();
  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#E2E8F0";
  ctx.font = "600 18px 'IBM Plex Mono', monospace";
  ctx.fillText(
    `Lever ${lever} → Potentiometer Ch A ${chA}% / Ch B ${chB}% → Controller HEPC (${hepcState === "STANDBY" ? "Standby" : "Aktif"}) & HSOL (${hsolState})`,
    x + 40,
    y + 54 + (h - 72) / 2 + 6,
    w - 80
  );
  ctx.restore();
}

function drawDimmedLayer2Strip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pilotMpa: number,
  activeEpcPort: string
) {
  ctx.save();
  ctx.globalAlpha = 0.48;
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = "#0D141D";
  ctx.fill();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#38BDF8";
  ctx.font = "700 17px 'IBM Plex Mono', monospace";
  ctx.fillText("02 · PILOT / CONTROL — EPC VALVE (KONTEKS)", x + 24, y + 36);

  ctx.save();
  ctx.textAlign = "right";
  ctx.fillStyle = "#BAE6FD";
  ctx.font = "600 17px 'IBM Plex Mono', monospace";
  ctx.fillText(`Pilot: ${pilotMpa.toFixed(2)} MPa`, x + w - 24, y + 36);
  ctx.restore();

  drawRoundedRect(ctx, x + 24, y + 54, w - 48, h - 72, 10);
  ctx.fillStyle = "#0B1117";
  ctx.fill();
  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#E2E8F0";
  ctx.font = "600 18px 'IBM Plex Mono', monospace";
  ctx.fillText(
    `P1 (Tank) · T1/T2 (Tangki) · EPC Port ${activeEpcPort === "NONE" ? "A/B Standby" : `${activeEpcPort} Aktif`} · P2 Pick-up Terpisah`,
    x + 40,
    y + 54 + (h - 72) / 2 + 6,
    w - 80
  );
  ctx.restore();
}

function drawDimmedLayer3Strip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  modeSummary: string
) {
  ctx.save();
  ctx.globalAlpha = 0.48;
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = "#0D141D";
  ctx.fill();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#34D399";
  ctx.font = "700 17px 'IBM Plex Mono', monospace";
  ctx.fillText("03 · MAIN HYDRAULIC — HOIST VALVE (KONTEKS)", x + 24, y + 36);

  drawRoundedRect(ctx, x + 24, y + 54, w - 48, h - 72, 10);
  ctx.fillStyle = "#0B1117";
  ctx.fill();
  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#E2E8F0";
  ctx.font = "600 18px 'IBM Plex Mono', monospace";
  ctx.fillText(modeSummary, x + 40, y + 54 + (h - 72) / 2 + 6, w - 80);
  ctx.restore();
}

function drawSignalConnector(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y1: number,
  y2: number,
  color: string,
  label: string,
  alpha = 1,
  pulsePhase?: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(cx, y1);
  ctx.lineTo(cx, y2 - 8);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, y2);
  ctx.lineTo(cx - 8, y2 - 12);
  ctx.lineTo(cx + 8, y2 - 12);
  ctx.closePath();
  ctx.fill();

  if (pulsePhase !== undefined) {
    const py = y1 + 4 + Math.max(4, y2 - y1 - 16) * (pulsePhase % 1);
    ctx.beginPath();
    ctx.arc(cx, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#F8FAFC";
    ctx.fill();
  }

  ctx.font = "700 17px 'IBM Plex Mono', monospace";
  ctx.fillStyle = color;
  ctx.fillText(label, cx + 22, (y1 + y2) / 2 + 6);
  ctx.restore();
}

function drawCorrelationBridge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  prominent: boolean
) {
  ctx.save();
  ctx.globalAlpha = prominent ? 1 : 0.72;
  drawRoundedRect(ctx, x, y - 20, w, 40, 10);
  ctx.fillStyle = prominent ? "rgba(91, 33, 182, 0.24)" : "rgba(30, 41, 59, 0.45)";
  ctx.fill();
  ctx.strokeStyle = "#A78BFA";
  ctx.lineWidth = prominent ? 2.5 : 1.5;
  ctx.setLineDash([5, 8]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#DDD6FE";
  ctx.font = prominent
    ? "700 18px 'IBM Plex Mono', monospace"
    : "700 16px 'IBM Plex Mono', monospace";
  ctx.fillText(
    "KORELASI TEKNIK (Bukan Jalur Oli Langsung): EPC Port A/B ↔ Hoist Port PB/PA",
    x + 24,
    y + 6,
    w - 48
  );
  ctx.restore();
}

/**
 * Deterministic 1080 x 1920 (9:16 Vertical) Technical Animation Renderer.
 * Implements MF-AC-PR-001:
 * - RF-01: Progressive layer focus per scene (Scene 02 L1, Scene 03 L2, Scene 04 L3; Overview Scenes 01/05/06)
 * - RF-02: Official FLOAT wording without truncation, strict max 2 lines
 * - RF-03: Unobstructed animated flows, mobile-legible port blocks, enlarged HD785-7 kinematics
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

  // Deterministic animation phase (smooth at 0.1s export steps and live playback)
  const pulsePhase = (timeInSceneSec * 0.65) % 1;
  const isFlowActive = scene.simulationState.lever !== "HOLD";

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

  // 2. Clean Brand & Scene Header (y: 66..196)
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

  const l1ArrowColor =
    telemetry.hepcOutputState === "STANDBY" ? "#475569" : "#F59E0B";

  // 3. Progressive 3-Layer Visual System Stage (y: 214..1074)
  if (scene.layerFocus === "layer1") {
    // =========================================================================
    // SCENE 02 (RF-01): EXPANDED LAYER 1 — ELECTRICAL CONTROL (y: 214..658)
    // =========================================================================
    drawRoundedRect(ctx, SAFE_X, 214, CONTENT_W, 444, 18);
    ctx.fillStyle = "#131E2B";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = "#FBBF24";
    ctx.font = "700 22px 'IBM Plex Mono', monospace";
    ctx.fillText("01 · ELECTRICAL CONTROL — FOKUS UTAMA", SAFE_X + 28, 256);

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "#FDE68A";
    ctx.font = "700 21px 'IBM Plex Mono', monospace";
    ctx.fillText(
      `LEVER: ${scene.simulationState.lever} (${telemetry.effectiveOpeningPct}%)`,
      W - SAFE_X - 28,
      256
    );
    ctx.restore();

    // Card 1: Dump Lever Quadrant (x: 92..344, y: 282..574)
    drawRoundedRect(ctx, SAFE_X + 28, 282, 252, 292, 14);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = "#F59E0B";
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText("DUMP LEVER", SAFE_X + 48, 318);

    const leverModes = ["RAISE", "HOLD", "FLOAT", "LOWER"];
    leverModes.forEach((mode, idx) => {
      const ly = 338 + idx * 54;
      const selected = scene.simulationState.lever === mode;
      drawRoundedRect(ctx, SAFE_X + 48, ly, 212, 44, 8);
      ctx.fillStyle = selected ? "#B45309" : "#111827";
      ctx.fill();
      ctx.strokeStyle = selected ? "#FBBF24" : "#334155";
      ctx.lineWidth = selected ? 2.5 : 1.2;
      ctx.stroke();

      ctx.fillStyle = selected ? "#FFFFFF" : "#64748B";
      ctx.font = "700 18px 'IBM Plex Mono', monospace";
      ctx.fillText(mode, SAFE_X + 68, ly + 29);

      if (selected) {
        ctx.save();
        ctx.textAlign = "right";
        ctx.fillStyle = "#FDE68A";
        ctx.font = "700 15px 'IBM Plex Mono', monospace";
        ctx.fillText("AKTIF", SAFE_X + 244, ly + 28);
        ctx.restore();
      }
    });

    // Animated Flow Arrow 1 -> 2 (unobstructed gap x: 346..396)
    drawRightArrow(
      ctx,
      SAFE_X + 284,
      SAFE_X + 334,
      428,
      l1ArrowColor,
      5,
      isFlowActive ? pulsePhase : undefined
    );

    // Card 2: Potentiometer Dual Opposite Signal (x: 400..682, y: 282..574)
    drawRoundedRect(ctx, SAFE_X + 336, 282, 282, 292, 14);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = "#F59E0B";
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText("POTENTIOMETER", SAFE_X + 356, 318);
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "500 16px 'DM Sans', sans-serif";
    ctx.fillText("2 Sinyal Berlawanan Arah", SAFE_X + 356, 344);

    // Ch A Bar
    ctx.fillStyle = "#FDE68A";
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText(
      `Channel A : ${telemetry.leverChannelAPct}%`,
      SAFE_X + 356,
      392
    );
    drawRoundedRect(ctx, SAFE_X + 356, 406, 242, 22, 6);
    ctx.fillStyle = "#1E293B";
    ctx.fill();
    drawRoundedRect(
      ctx,
      SAFE_X + 356,
      406,
      Math.max(18, (242 * telemetry.leverChannelAPct) / 100),
      22,
      6
    );
    ctx.fillStyle = "#F59E0B";
    ctx.fill();

    // Ch B Bar
    ctx.fillStyle = "#BAE6FD";
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText(
      `Channel B : ${telemetry.leverChannelBPct}%`,
      SAFE_X + 356,
      472
    );
    drawRoundedRect(ctx, SAFE_X + 356, 486, 242, 22, 6);
    ctx.fillStyle = "#1E293B";
    ctx.fill();
    drawRoundedRect(
      ctx,
      SAFE_X + 356,
      486,
      Math.max(18, (242 * telemetry.leverChannelBPct) / 100),
      22,
      6
    );
    ctx.fillStyle = "#38BDF8";
    ctx.fill();

    ctx.fillStyle = "#94A3B8";
    ctx.font = "500 15px 'DM Sans', sans-serif";
    ctx.fillText("Validasi silang sensor posisi tuas", SAFE_X + 356, 548, 242);

    // Animated Flow Arrow 2 -> 3 (unobstructed gap x: 682..736)
    drawRightArrow(
      ctx,
      SAFE_X + 622,
      SAFE_X + 672,
      428,
      l1ArrowColor,
      5,
      isFlowActive ? (pulsePhase + 0.35) % 1 : undefined
    );

    // Card 3: Retarder Controller Outputs (HEPC & HSOL) (x: 738..988, y: 282..574)
    drawRoundedRect(ctx, SAFE_X + 674, 282, 250, 292, 14);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = "#F59E0B";
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText("RETARDER CTRL", SAFE_X + 694, 318);
    ctx.fillStyle = "#94A3B8";
    ctx.font = "500 15px 'DM Sans', sans-serif";
    ctx.fillText("Keluaran Kontrol Listrik", SAFE_X + 694, 344);

    // HEPC card
    drawRoundedRect(ctx, SAFE_X + 694, 368, 210, 84, 10);
    ctx.fillStyle = "#451A03";
    ctx.fill();
    ctx.strokeStyle = "#FBBF24";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#FDE68A";
    ctx.font = "700 17px 'IBM Plex Mono', monospace";
    ctx.fillText("SINYAL HEPC", SAFE_X + 712, 398);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 19px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(
      telemetry.hepcOutputState === "STANDBY" ? "STANDBY" : "AKTIF (RAISE)",
      SAFE_X + 712,
      430,
      174
    );

    // HSOL card
    drawRoundedRect(ctx, SAFE_X + 694, 468, 210, 84, 10);
    ctx.fillStyle = "#1E293B";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = "#FBBF24";
    ctx.font = "700 17px 'IBM Plex Mono', monospace";
    ctx.fillText("SINYAL HSOL", SAFE_X + 712, 498);
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 18px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(telemetry.hsolOutputState, SAFE_X + 712, 530, 174);

    // Clear isolation footer inside Layer 1
    ctx.fillStyle = "#FDE68A";
    ctx.font = "600 18px 'IBM Plex Mono', monospace";
    ctx.fillText(
      "KONTROL LISTRIK TERPISAH DARI JALUR OLI · Mengirim perintah HEPC & HSOL ke EPC Valve",
      SAFE_X + 28,
      628,
      CONTENT_W - 56
    );

    // Animated electrical signal connector to compact Layer 2
    drawSignalConnector(
      ctx,
      W / 2,
      658,
      714,
      "#F59E0B",
      "SINYAL LISTRIK: HEPC & HSOL",
      0.95,
      pulsePhase
    );

    // Compact dimmed Layer 2 strip (y: 714..858)
    drawDimmedLayer2Strip(
      ctx,
      SAFE_X,
      714,
      CONTENT_W,
      144,
      telemetry.epcPilotPressureMpa,
      telemetry.activeEpcPort
    );

    // Quiet correlation connector (y: 858..896)
    drawCorrelationBridge(ctx, SAFE_X, 878, CONTENT_W, false);

    // Compact dimmed Layer 3 strip (y: 902..1074)
    drawDimmedLayer3Strip(
      ctx,
      SAFE_X,
      902,
      CONTENT_W,
      172,
      "Steering Valve → Port P · Hoist Valve (A, B, P, T, PA, PB) ↔ Hoist Cylinder"
    );
  } else if (scene.layerFocus === "layer2") {
    // =========================================================================
    // SCENE 03 (RF-01): EXPANDED LAYER 2 — HOIST EPC VALVE (y: 392..884)
    // =========================================================================
    drawDimmedLayer1Strip(
      ctx,
      SAFE_X,
      214,
      CONTENT_W,
      126,
      scene.simulationState.lever,
      telemetry.leverChannelAPct,
      telemetry.leverChannelBPct,
      telemetry.hepcOutputState,
      telemetry.hsolOutputState
    );

    drawSignalConnector(
      ctx,
      W / 2,
      340,
      392,
      "#F59E0B",
      "SINYAL LISTRIK: HEPC & HSOL",
      0.95,
      pulsePhase
    );

    // Expanded Layer 2 Spotlight Container (y: 392..882, h: 490)
    drawRoundedRect(ctx, SAFE_X, 392, CONTENT_W, 490, 18);
    ctx.fillStyle = "#131E2B";
    ctx.fill();
    ctx.strokeStyle = "#0EA5E9";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = "#38BDF8";
    ctx.font = "700 22px 'IBM Plex Mono', monospace";
    ctx.fillText("02 · PILOT / CONTROL — HOIST EPC VALVE", SAFE_X + 28, 434);

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "#BAE6FD";
    ctx.font = "700 22px 'IBM Plex Mono', monospace";
    ctx.fillText(
      `Pilot: ${telemetry.epcPilotPressureMpa.toFixed(2)} MPa`,
      W - SAFE_X - 28,
      434
    );
    ctx.restore();

    // Left column: P1 From Hydraulic Tank & T1/T2 To Tank (x: 92..308)
    drawRoundedRect(ctx, SAFE_X + 28, 466, 214, 134, 12);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#38BDF8";
    ctx.font = "700 21px 'IBM Plex Mono', monospace";
    ctx.fillText("Port P1", SAFE_X + 46, 506);
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 18px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("From Hydraulic", SAFE_X + 46, 540, 178);
    ctx.fillText("Tank (Supply)", SAFE_X + 46, 566, 178);

    // Unobstructed flow arrow P1 -> EPC Body (x: 306..360, y: 533)
    drawRightArrow(
      ctx,
      SAFE_X + 246,
      SAFE_X + 296,
      533,
      "#38BDF8",
      4.5,
      pulsePhase
    );

    drawRoundedRect(ctx, SAFE_X + 28, 622, 214, 134, 12);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = "#BAE6FD";
    ctx.font = "700 21px 'IBM Plex Mono', monospace";
    ctx.fillText("Port T1 / T2", SAFE_X + 46, 662);
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "600 17px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("Return To", SAFE_X + 46, 696, 178);
    ctx.fillText("Hydraulic Tank", SAFE_X + 46, 722, 178);

    // Return arrow EPC -> T1/T2 (left-pointing, clean unobstructed channel)
    ctx.strokeStyle = "#64748B";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(SAFE_X + 296, 689);
    ctx.lineTo(SAFE_X + 258, 689);
    ctx.stroke();
    ctx.fillStyle = "#64748B";
    ctx.beginPath();
    ctx.moveTo(SAFE_X + 246, 689);
    ctx.lineTo(SAFE_X + 260, 681);
    ctx.lineTo(SAFE_X + 260, 697);
    ctx.closePath();
    ctx.fill();

    // Center Expanded HOIST EPC VALVE Body (x: 364..734, y: 466..756)
    drawRoundedRect(ctx, SAFE_X + 300, 466, 370, 290, 14);
    ctx.fillStyle = "#0A2A42";
    ctx.fill();
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 24px 'IBM Plex Mono', monospace";
    ctx.fillText("HOIST EPC VALVE", SAFE_X + 324, 510);
    ctx.fillStyle = "#BAE6FD";
    ctx.font = "500 16px 'DM Sans', sans-serif";
    ctx.fillText(
      "Katup Pilot Proporsional Elektronik",
      SAFE_X + 324,
      538,
      322
    );

    const portAActive = telemetry.activeEpcPort === "A";
    const portBActive = telemetry.activeEpcPort === "B";

    // Port A (Raise) large card
    drawRoundedRect(ctx, SAFE_X + 324, 566, 322, 74, 10);
    ctx.fillStyle = portAActive ? "#0369A1" : "#0B1117";
    ctx.fill();
    ctx.strokeStyle = portAActive ? "#38BDF8" : "#334155";
    ctx.lineWidth = portAActive ? 2.8 : 1.5;
    ctx.stroke();
    ctx.fillStyle = portAActive ? "#FFFFFF" : "#BAE6FD";
    ctx.font = "700 20px 'IBM Plex Mono', monospace";
    ctx.fillText("Port A · Sisi RAISE", SAFE_X + 344, 600);
    ctx.fillStyle = portAActive ? "#E0F2FE" : "#94A3B8";
    ctx.font = "600 16px 'DM Sans', sans-serif";
    ctx.fillText(
      portAActive ? "AKTIF · Output Pilot Sisi Raise" : "Standby",
      SAFE_X + 344,
      625
    );

    // Port B (Lower) large card
    drawRoundedRect(ctx, SAFE_X + 324, 658, 322, 74, 10);
    ctx.fillStyle = portBActive ? "#0369A1" : "#0B1117";
    ctx.fill();
    ctx.strokeStyle = portBActive ? "#38BDF8" : "#334155";
    ctx.lineWidth = portBActive ? 2.8 : 1.5;
    ctx.stroke();
    ctx.fillStyle = portBActive ? "#FFFFFF" : "#BAE6FD";
    ctx.font = "700 20px 'IBM Plex Mono', monospace";
    ctx.fillText("Port B · Sisi LOWER", SAFE_X + 344, 692);
    ctx.fillStyle = portBActive ? "#E0F2FE" : "#94A3B8";
    ctx.font = "600 16px 'DM Sans', sans-serif";
    ctx.fillText("Terpisah dari jalur Port A", SAFE_X + 344, 717);

    // Right Column: Prominently Isolated P2 Pick-up Port (x: 758..988, y: 466..756)
    drawRoundedRect(ctx, SAFE_X + 694, 466, 230, 290, 14);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#FBBF24";
    ctx.font = "700 22px 'IBM Plex Mono', monospace";
    ctx.fillText("PORT P2", SAFE_X + 714, 508);
    ctx.fillStyle = "#38BDF8";
    ctx.font = "700 17px 'IBM Plex Mono', monospace";
    ctx.fillText("PICK-UP PORT", SAFE_X + 714, 536);

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "600 17px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("Port Terpisah", SAFE_X + 714, 586, 190);
    ctx.fillText("(SEN05913-00 p. 37)", SAFE_X + 714, 612, 190);

    ctx.fillStyle = "#CBD5E1";
    ctx.font = "500 16px 'DM Sans', sans-serif";
    ctx.fillText("BUKAN jalur output", SAFE_X + 714, 668, 190);
    ctx.fillText("pilot ke Hoist Valve.", SAFE_X + 714, 694, 190);

    // OEM Root Pressure Benchmark Box (y: 782..858)
    drawRoundedRect(ctx, SAFE_X + 28, 782, CONTENT_W - 56, 74, 10);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = "#1E3A5F";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#BAE6FD";
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText(
      "ACUAN ROOT OEM: 2.6 ± 0.49 MPa (@650 rpm) · 3.4 ± 0.49 MPa (@2,250 rpm)",
      SAFE_X + 48,
      814,
      CONTENT_W - 96
    );
    ctx.fillStyle = "#94A3B8";
    ctx.font = "500 16px 'DM Sans', sans-serif";
    ctx.fillText(
      "Temperatur oli hidrolik saat pengukuran: 50 – 80 °C",
      SAFE_X + 48,
      842,
      CONTENT_W - 96
    );

    // Prominent Engineering Correlation Bridge (y: 884..942)
    drawCorrelationBridge(ctx, SAFE_X, 912, CONTENT_W, true);

    // Compact dimmed Layer 3 context strip (y: 944..1074)
    drawDimmedLayer3Strip(
      ctx,
      SAFE_X,
      944,
      CONTENT_W,
      130,
      "Steering → Port P · Hoist Valve (A, B, P, T, PA, PB) ↔ Hoist Cylinder"
    );
  } else if (scene.layerFocus === "layer3") {
    // =========================================================================
    // SCENE 04 (RF-01): EXPANDED LAYER 3 — MAIN HYDRAULIC (y: 522..1074)
    // =========================================================================
    drawDimmedLayer1Strip(
      ctx,
      SAFE_X,
      214,
      CONTENT_W,
      114,
      scene.simulationState.lever,
      telemetry.leverChannelAPct,
      telemetry.leverChannelBPct,
      telemetry.hepcOutputState,
      telemetry.hsolOutputState
    );

    drawSignalConnector(
      ctx,
      W / 2,
      328,
      358,
      "#F59E0B",
      "SINYAL HEPC & HSOL",
      0.52
    );

    drawDimmedLayer2Strip(
      ctx,
      SAFE_X,
      358,
      CONTENT_W,
      118,
      telemetry.epcPilotPressureMpa,
      telemetry.activeEpcPort
    );

    drawCorrelationBridge(ctx, SAFE_X, 499, CONTENT_W, false);

    // Expanded Layer 3 Spotlight Container (y: 524..1074, h: 550)
    drawRoundedRect(ctx, SAFE_X, 524, CONTENT_W, 550, 18);
    ctx.fillStyle = "#131E2B";
    ctx.fill();
    ctx.strokeStyle = "#10B981";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = "#34D399";
    ctx.font = "700 22px 'IBM Plex Mono', monospace";
    ctx.fillText("03 · MAIN HYDRAULIC — HOIST VALVE & CYLINDER", SAFE_X + 28, 566);

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "#6EE7B7";
    ctx.font = "700 20px 'IBM Plex Mono', monospace";
    ctx.fillText("SUPPLY P→B · RETURN A→T", W - SAFE_X - 28, 566);
    ctx.restore();

    // Main Hydraulic Schematic Row (y: 590..784, h: 194)
    // Left: Steering Control Valve (x: 92..286)
    drawRoundedRect(ctx, SAFE_X + 28, 594, 194, 186, 14);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = "#10B981";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#6EE7B7";
    ctx.font = "700 20px 'IBM Plex Mono', monospace";
    ctx.fillText("STEERING", SAFE_X + 46, 640);
    ctx.fillText("CONTROL", SAFE_X + 46, 666);
    ctx.fillText("VALVE", SAFE_X + 46, 692);
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "500 16px 'DM Sans', sans-serif";
    ctx.fillText("Sumber Aliran", SAFE_X + 46, 734);
    ctx.fillText("Utama → Port P", SAFE_X + 46, 758);

    // Unidirectional Flow Arrow: Steering -> Hoist Port P (x: 288..356, y: 688)
    // Label cleanly placed ABOVE arrow shaft so flow dots never collide with text
    ctx.fillStyle = "#6EE7B7";
    ctx.font = "700 16px 'IBM Plex Mono', monospace";
    ctx.fillText("Port P", SAFE_X + 228, 666);
    drawRightArrow(
      ctx,
      SAFE_X + 226,
      SAFE_X + 290,
      692,
      "#10B981",
      5,
      pulsePhase
    );

    // Center: Enlarged External HOIST VALVE Manifold (x: 356..706, y: 590..784)
    drawRoundedRect(ctx, SAFE_X + 292, 590, 348, 194, 14);
    ctx.fillStyle = "#064E3B";
    ctx.fill();
    ctx.strokeStyle = "#34D399";
    ctx.lineWidth = 3;
    ctx.stroke();

    // PA & PB Pilot Caps
    drawRoundedRect(ctx, SAFE_X + 308, 604, 62, 46, 8);
    ctx.fillStyle =
      telemetry.correlatedHoistPilotPort === "PA (LOWER/FLOAT)"
        ? "#5B21B6"
        : "#1E293B";
    ctx.fill();
    ctx.strokeStyle = "#A78BFA";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = "#EDE9FE";
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText("PA", SAFE_X + 327, 634);

    drawRoundedRect(ctx, SAFE_X + 562, 604, 62, 46, 8);
    ctx.fillStyle =
      telemetry.correlatedHoistPilotPort === "PB (RAISE)"
        ? "#5B21B6"
        : "#1E293B";
    ctx.fill();
    ctx.strokeStyle = "#A78BFA";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#EDE9FE";
    ctx.fillText("PB", SAFE_X + 581, 634);

    // Manifold Core
    drawRoundedRect(ctx, SAFE_X + 382, 604, 168, 102, 10);
    ctx.fillStyle = "#1E293B";
    ctx.fill();
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 22px 'IBM Plex Mono', monospace";
    ctx.fillText("HOIST", SAFE_X + 430, 644);
    ctx.fillText("VALVE", SAFE_X + 430, 672);
    ctx.fillStyle = "#94A3B8";
    ctx.font = "500 14px 'DM Sans', sans-serif";
    ctx.fillText("Ilustrasi Eksternal", SAFE_X + 408, 694, 120);

    // Port labels on manifold perimeter (clean, unobstructed)
    ctx.fillStyle = "#BAE6FD";
    ctx.font = "700 16px 'IBM Plex Mono', monospace";
    ctx.fillText("P (Supply) · T (Return)", SAFE_X + 354, 738);
    ctx.fillStyle = "#6EE7B7";
    ctx.fillText("A (Head) · B (Bottom)", SAFE_X + 358, 766);

    // Bidirectional Arrow: Hoist Valve <-> Hoist Cylinder (x: 706..796, y: 692)
    ctx.fillStyle = "#6EE7B7";
    ctx.font = "700 16px 'IBM Plex Mono', monospace";
    ctx.fillText("A / B ↔", SAFE_X + 654, 666);
    drawBidirectionalArrow(
      ctx,
      SAFE_X + 644,
      SAFE_X + 728,
      692,
      "#10B981",
      5,
      pulsePhase
    );

    // Right: Enlarged Hoist Cylinder (x: 794..988, y: 594..780)
    drawRoundedRect(ctx, SAFE_X + 730, 594, 194, 186, 14);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = "#10B981";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#6EE7B7";
    ctx.font = "700 20px 'IBM Plex Mono', monospace";
    ctx.fillText("HOIST", SAFE_X + 748, 638);
    ctx.fillText("CYLINDER", SAFE_X + 748, 664);

    ctx.fillStyle = "#E2E8F0";
    ctx.font = "600 16px 'DM Sans', sans-serif";
    ctx.fillText("Head (Port A)", SAFE_X + 748, 704);
    ctx.fillText("Bottom (Port B)", SAFE_X + 748, 728);

    const strokeNormL3 = Math.max(0.05, Math.min(1, angle / 49));
    drawRoundedRect(ctx, SAFE_X + 748, 748, 158, 14, 7);
    ctx.fillStyle = "#1E293B";
    ctx.fill();
    drawRoundedRect(
      ctx,
      SAFE_X + 748,
      748,
      Math.max(16, 158 * strokeNormL3),
      14,
      7
    );
    ctx.fillStyle = "#10B981";
    ctx.fill();

    // Large 2x3 Mobile-Legible Port Identification Grid (y: 806..996)
    const portDetailL3: Record<
      string,
      { role: string; tag: string; accent: string; bg: string }
    > = {
      A: {
        role: "Head End Connection",
        tag: "Kerja Silinder",
        accent: "#10B981",
        bg: "#064E3B",
      },
      B: {
        role: "Bottom End Connection",
        tag: "Kerja Silinder",
        accent: "#10B981",
        bg: "#064E3B",
      },
      P: {
        role: "Main Supply (Steering)",
        tag: "Supply Utama",
        accent: "#38BDF8",
        bg: "#0C4A6E",
      },
      T: {
        role: "Return ke Tangki",
        tag: "Return Utama",
        accent: "#38BDF8",
        bg: "#0B1117",
      },
      PA: {
        role: "Pilot (Lower / Float)",
        tag: "Pilot Control",
        accent: "#A78BFA",
        bg: "#0B1117",
      },
      PB: {
        role: "Pilot (Raise) · AKTIF",
        tag: "Pilot Control",
        accent: "#A78BFA",
        bg: "#2E1065",
      },
    };

    const gridOrder = ["A", "B", "P", "T", "PA", "PB"];
    gridOrder.forEach((portKey, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const bx = SAFE_X + 28 + col * 304;
      const by = 806 + row * 98;
      const info = portDetailL3[portKey];

      drawRoundedRect(ctx, bx, by, 288, 86, 12);
      ctx.fillStyle = info.bg;
      ctx.fill();
      ctx.strokeStyle = info.accent;
      ctx.lineWidth = portKey === "A" || portKey === "B" || portKey === "P" || portKey === "PB" ? 2.4 : 1.5;
      ctx.stroke();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 22px 'IBM Plex Mono', monospace";
      ctx.fillText(`Port ${portKey}`, bx + 16, by + 34);

      ctx.save();
      ctx.textAlign = "right";
      ctx.fillStyle = info.accent;
      ctx.font = "700 14px 'IBM Plex Mono', monospace";
      ctx.fillText(info.tag, bx + 272, by + 32);
      ctx.restore();

      ctx.fillStyle = "#E2E8F0";
      ctx.font = "600 17px 'DM Sans', sans-serif";
      ctx.fillText(info.role, bx + 16, by + 66, 256);
    });

    // Clear Single-line Footer Inside Layer 3 (y: 1018..1054)
    ctx.fillStyle = "#6EE7B7";
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText(
      "Port Eksternal A & B terpisah dari Chamber Internal · Hanya A/B terhubung ke Silinder",
      SAFE_X + 28,
      1044,
      CONTENT_W - 56
    );
  } else {
    // =========================================================================
    // SCENES 01, 05, 06 ("overview"): BALANCED 3-LAYER INTEGRATED VIEW
    // =========================================================================
    // --- LAYER 1: ELECTRICAL CONTROL (y: 214..394, h: 180) ---
    drawRoundedRect(ctx, SAFE_X, 214, CONTENT_W, 180, 16);
    ctx.fillStyle = "#131E2B";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.fillStyle = "#FBBF24";
    ctx.font = "700 19px 'IBM Plex Mono', monospace";
    ctx.fillText("01 · ELECTRICAL CONTROL", SAFE_X + 28, 248);

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = scene.simulationState.lever === "HOLD" ? "#94A3B8" : "#FBBF24";
    ctx.font = "700 19px 'IBM Plex Mono', monospace";
    ctx.fillText(`LEVER: ${scene.simulationState.lever}`, W - SAFE_X - 28, 248);
    ctx.restore();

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
      drawRoundedRect(ctx, box.x, 268, box.w, 102, 12);
      ctx.fillStyle = "#0B1117";
      ctx.fill();
      ctx.strokeStyle = box.active ? "#F59E0B" : "#334155";
      ctx.lineWidth = box.active ? 2 : 1.2;
      ctx.stroke();

      ctx.fillStyle = "#F59E0B";
      ctx.font = "700 15px 'IBM Plex Mono', monospace";
      ctx.fillText(box.title, box.x + 18, 296, box.w - 36);

      ctx.fillStyle = "#F8FAFC";
      ctx.font = "700 20px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(box.line1, box.x + 18, 328, box.w - 36);

      ctx.fillStyle = "#94A3B8";
      ctx.font = "500 15px 'DM Sans', sans-serif";
      ctx.fillText(box.line2, box.x + 18, 354, box.w - 36);
    });

    drawRightArrow(
      ctx,
      SAFE_X + 276,
      SAFE_X + 328,
      319,
      l1ArrowColor,
      3.5,
      isFlowActive ? pulsePhase : undefined
    );
    drawRightArrow(
      ctx,
      SAFE_X + 610,
      SAFE_X + 662,
      319,
      l1ArrowColor,
      3.5,
      isFlowActive ? (pulsePhase + 0.4) % 1 : undefined
    );

    drawSignalConnector(
      ctx,
      W / 2,
      394,
      438,
      l1ArrowColor,
      "SINYAL LISTRIK: HEPC & HSOL",
      1,
      isFlowActive ? pulsePhase : undefined
    );

    // --- LAYER 2: PILOT / CONTROL — EPC VALVE (y: 438..662, h: 224) ---
    drawRoundedRect(ctx, SAFE_X, 438, CONTENT_W, 224, 16);
    ctx.fillStyle = "#131E2B";
    ctx.fill();
    ctx.strokeStyle = "#0EA5E9";
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.fillStyle = "#38BDF8";
    ctx.font = "700 19px 'IBM Plex Mono', monospace";
    ctx.fillText("02 · PILOT / CONTROL — EPC VALVE", SAFE_X + 28, 472);

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "#BAE6FD";
    ctx.font = "700 20px 'IBM Plex Mono', monospace";
    ctx.fillText(
      `Pilot: ${telemetry.epcPilotPressureMpa.toFixed(2)} MPa`,
      W - SAFE_X - 28,
      472
    );
    ctx.restore();

    drawRoundedRect(ctx, SAFE_X + 28, 492, 206, 56, 10);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#BAE6FD";
    ctx.font = "700 17px 'IBM Plex Mono', monospace";
    ctx.fillText("P1 · Dari Tangki", SAFE_X + 44, 526, 174);

    drawRoundedRect(ctx, SAFE_X + 28, 558, 206, 56, 10);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#BAE6FD";
    ctx.font = "700 17px 'IBM Plex Mono', monospace";
    ctx.fillText("T1 / T2 · Tangki", SAFE_X + 44, 592, 174);

    drawRoundedRect(ctx, SAFE_X + 260, 492, 388, 122, 12);
    ctx.fillStyle = "#0A2A42";
    ctx.fill();
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 20px 'IBM Plex Mono', monospace";
    ctx.fillText("HOIST EPC VALVE", SAFE_X + 284, 526);

    const portAColor = telemetry.activeEpcPort === "A";
    const portBColor = telemetry.activeEpcPort === "B";

    drawRoundedRect(ctx, SAFE_X + 280, 544, 166, 52, 8);
    ctx.fillStyle = portAColor ? "#0369A1" : "#0B1117";
    ctx.fill();
    ctx.strokeStyle = portAColor ? "#38BDF8" : "#334155";
    ctx.lineWidth = portAColor ? 2.5 : 1.2;
    ctx.stroke();
    ctx.fillStyle = portAColor ? "#FFFFFF" : "#BAE6FD";
    ctx.font = "700 16px 'IBM Plex Mono', monospace";
    ctx.fillText("Port A · Raise", SAFE_X + 294, 576, 138);

    drawRoundedRect(ctx, SAFE_X + 462, 544, 166, 52, 8);
    ctx.fillStyle = portBColor ? "#0369A1" : "#0B1117";
    ctx.fill();
    ctx.strokeStyle = portBColor ? "#38BDF8" : "#334155";
    ctx.lineWidth = portBColor ? 2.5 : 1.2;
    ctx.stroke();
    ctx.fillStyle = portBColor ? "#FFFFFF" : "#BAE6FD";
    ctx.font = "700 16px 'IBM Plex Mono', monospace";
    ctx.fillText("Port B · Lower", SAFE_X + 476, 576, 138);

    drawRoundedRect(ctx, SAFE_X + 674, 492, 250, 122, 12);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#38BDF8";
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText("P2 · PICK-UP PORT", SAFE_X + 694, 530, 210);
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "500 16px 'DM Sans', sans-serif";
    ctx.fillText("Bukan jalur output", SAFE_X + 694, 564, 210);
    ctx.fillText("pilot ke Hoist Valve", SAFE_X + 694, 588, 210);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "500 16px 'DM Sans', sans-serif";
    ctx.fillText(
      "Acuan Root OEM: 2.6 MPa @650 rpm · 3.4 MPa @2,250 rpm (Oli 50–80 °C)",
      SAFE_X + 28,
      644,
      CONTENT_W - 56
    );

    // Correlation bridge (y: 664..714)
    drawCorrelationBridge(ctx, SAFE_X, 689, CONTENT_W, true);

    // --- LAYER 3: MAIN HYDRAULIC — HOIST VALVE & CYLINDER (y: 716..1074, h: 358) ---
    drawRoundedRect(ctx, SAFE_X, 716, CONTENT_W, 358, 16);
    ctx.fillStyle = "#131E2B";
    ctx.fill();
    ctx.strokeStyle = "#10B981";
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.fillStyle = "#34D399";
    ctx.font = "700 19px 'IBM Plex Mono', monospace";
    ctx.fillText("03 · MAIN HYDRAULIC — HOIST VALVE", SAFE_X + 28, 752);

    const layer3ModeBadge =
      scene.simulationState.lever === "RAISE"
        ? "SUPPLY P→B · RETURN A→T"
        : scene.simulationState.lever === "FLOAT"
          ? "CHAMBER C↔D, B&H↔D (p. 34)"
          : scene.simulationState.lever === "LOWER"
            ? "MODE LOWER · CHAMBER P.35"
            : "PORT A/B TERTAHAN";

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = scene.simulationState.lever === "FLOAT" ? "#FBBF24" : "#6EE7B7";
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText(layer3ModeBadge, W - SAFE_X - 28, 752);
    ctx.restore();

    // Left: Steering Control Valve
    drawRoundedRect(ctx, SAFE_X + 28, 774, 190, 134, 12);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = "#10B981";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#6EE7B7";
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText("STEERING", SAFE_X + 46, 814, 154);
    ctx.fillText("VALVE", SAFE_X + 46, 838, 154);
    ctx.fillStyle = "#94A3B8";
    ctx.font = "500 15px 'DM Sans', sans-serif";
    ctx.fillText("Main Supply → P", SAFE_X + 46, 878, 154);

    drawRightArrow(ctx, SAFE_X + 220, SAFE_X + 278, 841, "#10B981", 4.5);

    // Center: Hoist Valve External Manifold
    drawRoundedRect(ctx, SAFE_X + 278, 770, 368, 142, 12);
    ctx.fillStyle = "#064E3B";
    ctx.fill();
    ctx.strokeStyle = "#34D399";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    drawRoundedRect(ctx, SAFE_X + 292, 784, 46, 42, 6);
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
    ctx.fillText("PA", SAFE_X + 304, 811);

    drawRoundedRect(ctx, SAFE_X + 586, 784, 46, 42, 6);
    ctx.fillStyle =
      telemetry.correlatedHoistPilotPort === "PB (RAISE)" ? "#5B21B6" : "#1E293B";
    ctx.fill();
    ctx.strokeStyle = "#A78BFA";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#EDE9FE";
    ctx.fillText("PB", SAFE_X + 598, 811);

    drawRoundedRect(ctx, SAFE_X + 348, 784, 228, 72, 8);
    ctx.fillStyle = "#1E293B";
    ctx.fill();
    ctx.strokeStyle = scene.simulationState.lever === "FLOAT" ? "#FBBF24" : "#94A3B8";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 22px 'IBM Plex Mono', monospace";
    ctx.fillText("HOIST VALVE", SAFE_X + 382, 818, 168);
    ctx.fillStyle = scene.simulationState.lever === "FLOAT" ? "#FDE68A" : "#94A3B8";
    ctx.font = "500 14px 'DM Sans', sans-serif";
    ctx.fillText(
      scene.simulationState.lever === "FLOAT"
        ? "Chamber C↔D · B&H↔D"
        : "Ilustrasi Eksternal Manifold",
      SAFE_X + 370,
      842,
      190
    );

    ctx.fillStyle = "#CBD5E1";
    ctx.font = "600 15px 'IBM Plex Mono', monospace";
    ctx.fillText("A (Head) · B (Bottom) | P / T", SAFE_X + 324, 890, 290);

    // Valve <-> Cylinder Interface (NEVER draw external A/B flow arrows on FLOAT or LOWER)
    if (
      scene.simulationState.lever === "FLOAT" ||
      scene.simulationState.lever === "LOWER"
    ) {
      ctx.save();
      ctx.strokeStyle = "#FBBF24";
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(SAFE_X + 648, 845);
      ctx.lineTo(SAFE_X + 732, 845);
      ctx.stroke();
      ctx.restore();
      if (scene.simulationState.lever === "FLOAT") {
        // Gentle bidirectional equilibrium indicator (no external A/B arrowheads)
        const eqX =
          SAFE_X +
          656 +
          68 * (0.5 + 0.5 * Math.sin(pulsePhase * Math.PI * 2));
        ctx.beginPath();
        ctx.arc(eqX, 845, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = "#FDE68A";
        ctx.fill();
      }
      ctx.fillStyle = "#FBBF24";
      ctx.font = "700 14px 'IBM Plex Mono', monospace";
      ctx.fillText(
        scene.simulationState.lever === "FLOAT" ? "Head↔Btm" : "Chamber p.35",
        SAFE_X + 654,
        824
      );
    } else {
      const cylColor = telemetry.drawExternalCylinderArrows
        ? "#10B981"
        : "#64748B";
      ctx.fillStyle = "#6EE7B7";
      ctx.font = "700 15px 'IBM Plex Mono', monospace";
      ctx.fillText("A/B ↔", SAFE_X + 666, 822);
      drawBidirectionalArrow(
        ctx,
        SAFE_X + 646,
        SAFE_X + 734,
        845,
        cylColor,
        4.5
      );
    }

    // Right: Hoist Cylinder
    drawRoundedRect(ctx, SAFE_X + 734, 774, 190, 134, 12);
    ctx.fillStyle = "#0B1117";
    ctx.fill();
    ctx.strokeStyle = telemetry.drawExternalCylinderArrows
      ? "#10B981"
      : scene.simulationState.lever === "FLOAT"
        ? "#FBBF24"
        : "#334155";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#6EE7B7";
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText("HOIST", SAFE_X + 752, 810, 154);
    ctx.fillText("CYLINDER", SAFE_X + 752, 834, 154);
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "500 14.5px 'DM Sans', sans-serif";
    ctx.fillText(
      scene.simulationState.lever === "FLOAT"
        ? "Bebas (Head↔Bottom)"
        : "Head & Bottom",
      SAFE_X + 752,
      868,
      154
    );

    const strokeNorm = Math.max(0, Math.min(1, angle / 49));
    drawRoundedRect(ctx, SAFE_X + 752, 884, 154, 10, 5);
    ctx.fillStyle = "#1E293B";
    ctx.fill();
    if (strokeNorm > 0.02) {
      drawRoundedRect(
        ctx,
        SAFE_X + 752,
        884,
        Math.max(12, 154 * strokeNorm),
        10,
        5
      );
      ctx.fillStyle =
        scene.simulationState.lever === "FLOAT" ? "#FBBF24" : "#10B981";
      ctx.fill();
    }

    // 6 Hoist Valve Port Chips (y: 936..998)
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
      const by = 936;
      const isCylinder = hp.portCategory === "Working Cylinder Interface";
      const isPilot = hp.portCategory === "Pilot Control Interface";
      const active =
        hp.port === "P" ||
        (hp.port === "PB" && telemetry.correlatedHoistPilotPort === "PB (RAISE)") ||
        (hp.port === "PA" &&
          telemetry.correlatedHoistPilotPort === "PA (LOWER/FLOAT)") ||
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

    const modeFlowCaption =
      scene.simulationState.lever === "RAISE"
        ? "RAISE: Supply Port P → Port B (Bottom) · Return Port A (Head) → Port T"
        : scene.simulationState.lever === "LOWER"
          ? "LOWER: Port Eksternal A/B terpisah dari Chamber Internal (p. 35)"
          : scene.simulationState.lever === "FLOAT"
            ? "FLOAT (p. 34): Chamber C↔D, B&H↔D · C/B→Silinder · C/D→Cooler · Head↔Bottom"
            : "HOLD: Port Eksternal A (Head) & B (Bottom) menahan silinder";

    ctx.fillStyle =
      scene.simulationState.lever === "FLOAT" ? "#FBBF24" : "#CBD5E1";
    ctx.font = "600 17px 'IBM Plex Mono', monospace";
    ctx.fillText(modeFlowCaption, SAFE_X + 28, 1044, CONTENT_W - 56);
  }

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

  ctx.fillStyle =
    scene.simulationState.lever === "FLOAT" ? "#FBBF24" : "#34D399";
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
      : scene.simulationState.lever === "FLOAT"
        ? "#FBBF24"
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
    ctx.fillStyle =
      scene.simulationState.lever === "FLOAT" ? "#FBBF24" : "#10B981";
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

  // 5. Concise Broadcast Subtitles (Max 2 Lines, Zero Truncation) (y: 1602..1776)
  drawRoundedRect(ctx, SAFE_X, 1602, CONTENT_W, 174, 16);
  ctx.fillStyle = "rgba(11, 17, 23, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const activeSubtitle = findActiveSubtitleText(subtitles, timeInSceneSec);
  const subMaxW = CONTENT_W - 60; // 892px
  ctx.save();
  ctx.fillStyle = "#F8FAFC";
  ctx.textAlign = "center";
  let subFontSize = 33;
  ctx.font = `700 ${subFontSize}px 'Plus Jakarta Sans', sans-serif`;
  let subLines = wrapLines(ctx, activeSubtitle, subMaxW);
  while (subLines.length > 2 && subFontSize > 26) {
    subFontSize -= 2;
    ctx.font = `700 ${subFontSize}px 'Plus Jakarta Sans', sans-serif`;
    subLines = wrapLines(ctx, activeSubtitle, subMaxW);
  }
  const lineH = subFontSize + 15;
  const startY = subLines.length <= 1 ? 1700 : 1674;
  subLines.forEach((line, i) => {
    ctx.fillText(line, W / 2, startY + i * lineH, subMaxW);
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
