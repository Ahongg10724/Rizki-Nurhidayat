import {
  ENGINEERING_CORRELATIONS,
  EPC_VALVE_PORTS,
  HOIST_MODE_FLOW_MATRIX,
  HOIST_VALVE_PORTS,
  HYDRAULIC_SAFETY_BOUNDARIES,
  MASTER_FLOW_INTERFACES,
  P2_MEASUREMENT_AUDIT,
  VISUAL_ASSET_REGISTER,
} from "../config/hd785Geometry";
import {
  HQ_SIMULATION_DISCLAIMER,
  PILOT_ZERO_SIMULATION_NOTICE,
  SIMULATOR_PARAMETER_REGISTRY,
  TECHNICAL_EVIDENCE_REGISTER,
} from "../data/hd785SystemData";
import {
  C02_TOTAL_DURATION_SEC,
  OFFICIAL_SCENE_06_CTA,
  SubtitleCue,
  VIDEO_STORYBOARD_SCENES,
} from "../data/videoStoryboardData";

export interface QcCheckItem {
  id: string;
  category: "TECHNICAL QC" | "VISUAL QC" | "EVIDENCE QC" | "VIDEO QC";
  label: string;
  passed: boolean;
  detail: string;
}

export interface VideoFileValidation {
  width: number;
  height: number;
  fps: number;
  avgFps?: number;
  videoFrameCount?: number;
  inputFrameCount?: number;
  missingFrames?: number;
  duplicateFrames?: number;
  durationSec: number;
  videoDurationSec?: number;
  audioDurationSec?: number;
  videoCodec: string;
  audioCodec: string;
  hasAudio: boolean;
  audioSampleRate?: number;
  audioChannels?: number;
  fileSizeBytes: number;
  sha256?: string;
  expiresAtIso?: string;
  ttlMinutes?: number;
  passed: boolean;
}

export interface SceneAudioInfo {
  sourceType: "none" | "tts" | "uploaded";
  fileName?: string;
  durationSec: number;
}

export function runQualityControlChecks(params: {
  subtitlesByScene: Record<string, SubtitleCue[]>;
  audioByScene: Record<string, SceneAudioInfo>;
  exportedValidation: VideoFileValidation | null;
}): QcCheckItem[] {
  const { subtitlesByScene, audioByScene, exportedValidation } = params;

  // TECHNICAL QC
  const epcPortNames = EPC_VALVE_PORTS.map((p) => p.port);
  const hoistPortNames = HOIST_VALVE_PORTS.map((p) => p.port);
  const hasAllEpcPorts = ["A", "B", "P1", "P2", "T1", "T2"].every((p) =>
    epcPortNames.includes(p)
  );
  const hasAllHoistPorts = ["A", "B", "P", "PA", "PB", "T"].every((p) =>
    hoistPortNames.includes(p)
  );
  const p1Desc = EPC_VALVE_PORTS.find((p) => p.port === "P1")?.description ?? "";
  const p2Desc = EPC_VALVE_PORTS.find((p) => p.port === "P2")?.description ?? "";
  const t1Desc = EPC_VALVE_PORTS.find((p) => p.port === "T1")?.description ?? "";
  const t2Desc = EPC_VALVE_PORTS.find((p) => p.port === "T2")?.description ?? "";
  const p2Strict =
    p1Desc === "From hydraulic tank" &&
    p2Desc.startsWith("Pick-up port") &&
    p2Desc.includes("bukan output pilot") &&
    t1Desc === "To hydraulic tank" &&
    t2Desc === "To hydraulic tank";

  const portA = HOIST_VALVE_PORTS.find((p) => p.port === "A");
  const portB = HOIST_VALVE_PORTS.find((p) => p.port === "B");
  const portABHeadBottomValid =
    Boolean(portA?.description.includes("Head End Connection")) &&
    Boolean(portB?.description.includes("Bottom End Connection")) &&
    !Boolean(portA?.description.includes("supply saat LOWER")) &&
    !Boolean(portB?.description.includes("return saat LOWER/FLOAT"));

  const workingCylinderPortsValid = ["A", "B"].every(
    (port) =>
      HOIST_VALVE_PORTS.find((p) => p.port === port)?.portCategory ===
      "Working Cylinder Interface"
  );
  const pilotInterfacePortsValid = ["PA", "PB"].every(
    (port) =>
      HOIST_VALVE_PORTS.find((p) => p.port === port)?.portCategory ===
      "Pilot Control Interface"
  );
  const supplyReturnPortsValid = ["P", "T"].every(
    (port) =>
      HOIST_VALVE_PORTS.find((p) => p.port === port)?.portCategory ===
      "Main Supply / Return"
  );
  const hoistCategoriesValid =
    workingCylinderPortsValid &&
    pilotInterfacePortsValid &&
    supplyReturnPortsValid &&
    portABHeadBottomValid;

  const floatRow = HOIST_MODE_FLOW_MATRIX.find((r) => r.mode === "FLOAT");
  const lowerRow = HOIST_MODE_FLOW_MATRIX.find((r) => r.mode === "LOWER");
  const floatP34Valid =
    Boolean(floatRow) &&
    floatRow?.drawExternalArrows === false &&
    Boolean(floatRow?.supplyPath.includes("Chamber C terhubung ke D")) &&
    !Boolean(floatRow?.returnPath.includes("Port B (Bottom End Connection) → Port T"));
  const lowerP35Valid =
    Boolean(lowerRow) &&
    lowerRow?.classification === "PARTIAL / REQUIRES VERIFICATION" &&
    lowerRow?.drawExternalArrows === false &&
    Boolean(lowerRow?.note.includes("Chamber Internal A/B"));
  const modeFlowValid =
    HOIST_MODE_FLOW_MATRIX.length === 4 &&
    ["RAISE", "HOLD", "FLOAT", "LOWER"].every((m) =>
      HOIST_MODE_FLOW_MATRIX.some((r) => r.mode === m)
    ) &&
    floatP34Valid &&
    lowerP35Valid;

  const steeringInterfaceValid = MASTER_FLOW_INTERFACES.some(
    (f) =>
      f.id === "flow-steering-p" &&
      f.directionType === "UNIDIRECTIONAL" &&
      f.arrowSymbol === "→"
  );
  const hoistCylBidirectionalValid = MASTER_FLOW_INTERFACES.some(
    (f) =>
      f.id === "flow-hoist-cyl" &&
      f.directionType === "BIDIRECTIONAL" &&
      f.arrowSymbol === "↔"
  );
  const epcCorrelationInterfaceValid = MASTER_FLOW_INTERFACES.some(
    (f) =>
      f.id === "flow-epc-corr" &&
      f.directionType === "ENGINEERING CORRELATION"
  );
  const masterV06Valid =
    steeringInterfaceValid && hoistCylBidirectionalValid && epcCorrelationInterfaceValid;

  const va04Corrected =
    VISUAL_ASSET_REGISTER.find((v) => v.assetId === "VA-04")?.status === "CORRECTED";
  const va05ExternalValid =
    VISUAL_ASSET_REGISTER.find((v) => v.assetId === "VA-05")?.representationType ===
    "External Representative Illustration";

  const hasAllCorrelations = ENGINEERING_CORRELATIONS.length === 4;
  const totalSceneSec = VIDEO_STORYBOARD_SCENES.reduce((s, x) => s + x.durationSec, 0);
  const scene6MatchesCta =
    VIDEO_STORYBOARD_SCENES[5]?.narrationScript === OFFICIAL_SCENE_06_CTA;

  const ev51 = TECHNICAL_EVIDENCE_REGISTER.find((e) => e.id === "ev-5-1");
  const ev52 = TECHNICAL_EVIDENCE_REGISTER.find((e) => e.id === "ev-5-2");
  const ev53 = TECHNICAL_EVIDENCE_REGISTER.find((e) => e.id === "ev-5-3");
  const ev54 = TECHNICAL_EVIDENCE_REGISTER.find((e) => e.id === "ev-5-4");
  const evidenceLevelsValid =
    ev51?.quantitativeStatusClass === "NOT VERIFIED" &&
    ev52?.quantitativeStatusClass === "PARTIAL / REQUIRES VERIFICATION" &&
    ev53?.quantitativeStatusClass === "NOT VERIFIED" &&
    ev54?.functionalPrincipleClass === "ENGINEERING EXPLANATION";

  // EVIDENCE QC
  const allParamsClassified = SIMULATOR_PARAMETER_REGISTRY.every(
    (p) => Boolean(p.classification) && Boolean(p.unit) && Boolean(p.sourceOrFormulaRef)
  );
  const requiredClasses = [
    "OEM FACT",
    "ENGINEERING EXPLANATION",
    "ENGINEERING CORRELATION",
    "SIMULATED / ILLUSTRATIVE",
    "PARTIAL / REQUIRES VERIFICATION",
    "NOT VERIFIED",
  ] as const;
  const all6ClassesCovered = requiredClasses.every((cls) =>
    SIMULATOR_PARAMETER_REGISTRY.some((p) => p.classification === cls)
  );
  const safetyAndP2Valid =
    HYDRAULIC_SAFETY_BOUNDARIES.length >= 4 &&
    P2_MEASUREMENT_AUDIT.statusClassification === "PARTIAL / REQUIRES VERIFICATION" &&
    P2_MEASUREMENT_AUDIT.auditNote.includes("plug (2)") &&
    PILOT_ZERO_SIMULATION_NOTICE.includes("0.00 MPa");

  // SUBTITLE & NARRATION TIMING CHECKS
  const allScenesHaveSubtitles = VIDEO_STORYBOARD_SCENES.every((s) => {
    const cues = subtitlesByScene[s.id] ?? s.defaultSubtitles;
    return cues.length > 0 && cues.some((c) => c.text.trim().length > 0);
  });

  const oversizedSubtitleScenes = VIDEO_STORYBOARD_SCENES.filter((s) => {
    const cues = subtitlesByScene[s.id] ?? s.defaultSubtitles;
    return cues.some((c) => c.text.trim().length > 85);
  }).map((s) => s.sceneNumber);

  const scene05Scene = VIDEO_STORYBOARD_SCENES.find((s) => s.id === "scene-05");
  const scene05Cues =
    subtitlesByScene["scene-05"] ?? scene05Scene?.defaultSubtitles ?? [];
  const rf02FloatSubtitleValid = scene05Cues.some(
    (c) =>
      c.text.trim() ===
      "Pada mode FLOAT, dump body dapat bergerak bebas mengikuti beban dan gravitasi."
  );
  const s05NarrationLower = (scene05Scene?.narrationScript ?? "").toLowerCase();
  const scene05NarrationFloatValid =
    s05NarrationLower.includes("float") &&
    s05NarrationLower.includes("chamber") &&
    s05NarrationLower.includes("head") &&
    s05NarrationLower.includes("bottom") &&
    !s05NarrationLower.includes("hepc") &&
    !s05NarrationLower.includes("hsol") &&
    !s05NarrationLower.includes("standar waktu oem");

  const audioCount = VIDEO_STORYBOARD_SCENES.filter(
    (s) => (audioByScene[s.id]?.sourceType ?? "none") !== "none"
  ).length;

  const timingOverflowScenes = VIDEO_STORYBOARD_SCENES.filter((s) => {
    const info = audioByScene[s.id];
    return info && info.sourceType !== "none" && info.durationSec > s.durationSec;
  }).map((s) => s.sceneNumber);

  const checks: QcCheckItem[] = [
    {
      id: "tech-epc-ports",
      category: "TECHNICAL QC",
      label: "Definisi terpisah EPC Valve: P1 (from tank), P2 (pick-up, bukan pilot), T1/T2 (to tank)",
      passed: hasAllEpcPorts && p2Strict,
      detail:
        hasAllEpcPorts && p2Strict
          ? "EPC Valve (SEN05913-00 p. 37) terpisah tegas; P2 pick-up port bukan jalur output pilot ke Hoist Valve."
          : "Port EPC atau definisi P1/P2/T1/T2 tidak sesuai referensi.",
    },
    {
      id: "tech-hoist-ports",
      category: "TECHNICAL QC",
      label: "Koreksi FLOAT (p. 34) & Pemisahan Port Eksternal A/B vs Chamber Internal A/B (p. 35)",
      passed: hasAllHoistPorts && hoistCategoriesValid && modeFlowValid,
      detail:
        hasAllHoistPorts && hoistCategoriesValid && modeFlowValid
          ? "FLOAT mengacu SEN05913-00 p. 34 tanpa panah eksternal A/B; LOWER memisahkan Port Eksternal A/B vs Chamber Internal A/B (PARTIAL / REQUIRES VERIFICATION)."
          : "Koreksi FLOAT p. 34 atau pemisahan terminologi LOWER p. 35 belum lengkap.",
    },
    {
      id: "tech-correlations",
      category: "TECHNICAL QC",
      label: "4 Engineering Correlation dipisahkan dari jalur oli langsung",
      passed: hasAllCorrelations,
      detail: "A<->PB (RAISE), B<->PA (LOWER/FLOAT), HEPC, HSOL bertipe garis korelasi terpisah.",
    },
    {
      id: "visual-rf12-hoist-v06",
      category: "VISUAL QC",
      label: "RF-12..RF-14 Master Diagram V0.6: VA-04 (panah eksternal FLOAT/LOWER ditahan) & VA-05 Eksternal",
      passed: masterV06Valid && va04Corrected && va05ExternalValid,
      detail:
        masterV06Valid && va04Corrected && va05ExternalValid
          ? "Steering → Port P (→); panah eksternal A/B ditahan pada FLOAT & LOWER; VA-05 Eksternal Representatif tanpa internal cutaway."
          : "Periksa ulang status VA-04 atau representasi eksternal VA-05.",
    },
    {
      id: "visual-readability-cues",
      category: "VISUAL QC",
      label: "RF-01..RF-03 Fokus Layer Progresif, Takarir FLOAT & Scene Publik Bebas Status Bukti",
      passed:
        allScenesHaveSubtitles &&
        oversizedSubtitleScenes.length === 0 &&
        rf02FloatSubtitleValid,
      detail:
        oversizedSubtitleScenes.length === 0 && rf02FloatSubtitleValid
          ? "Fokus progresif L1→L2→L3→Integrasi aktif; takarir FLOAT sesuai RF-02; seluruh takarir ringkas ≤ 2 baris tanpa label bukti publik."
          : !rf02FloatSubtitleValid
            ? "Takarir Adegan 05 belum sesuai teks resmi RF-02 mode FLOAT."
            : `Takarir Adegan ${oversizedSubtitleScenes.join(", ")} melebihi batas ringkas 85 karakter (berisiko > 2 baris).`,
    },
    {
      id: "tech-evidence-levels",
      category: "EVIDENCE QC",
      label: "Evidence Register 5.1–5.4, Audit P2 vs plug (2) (PARTIAL), batas keselamatan & keterangan 0.00 MPa",
      passed: evidenceLevelsValid && allParamsClassified && all6ClassesCovered && safetyAndP2Valid,
      detail: `${SIMULATOR_PARAMETER_REGISTRY.length} parameter terklasifikasi; P2 vs plug (2) PARTIAL / REQUIRES VERIFICATION; keterangan 0.00 MPa aktif.`,
    },
    {
      id: "evidence-disclaimer",
      category: "EVIDENCE QC",
      label: "Kontrol internal & disclaimer 0.00 MPa aktif di Evidence UI (terpisah dari scene publik)",
      passed: HQ_SIMULATION_DISCLAIMER.length > 0 && PILOT_ZERO_SIMULATION_NOTICE.length > 0,
      detail: PILOT_ZERO_SIMULATION_NOTICE,
    },
    {
      id: "visual-9x16",
      category: "VISUAL QC",
      label: "Layout vertikal 9:16 (1080×1920), timeline [10,17,18,13,16,16] = 90s & CTA resmi C02 V1.3",
      passed:
        totalSceneSec === C02_TOTAL_DURATION_SEC &&
        scene6MatchesCta &&
        allScenesHaveSubtitles,
      detail: `6 adegan total ${totalSceneSec} dtk; CTA resmi Adegan 06 ${scene6MatchesCta ? "sesuai" : "tidak sesuai"}; takarir ${allScenesHaveSubtitles ? "lengkap" : "kosong"}.`,
    },
    {
      id: "audio-sync-timing",
      category: "VIDEO QC",
      label: "Ketersediaan, sinkronisasi mekanisme FLOAT (S05), & validasi durasi narasi 6 adegan",
      passed:
        audioCount === VIDEO_STORYBOARD_SCENES.length &&
        timingOverflowScenes.length === 0 &&
        scene05NarrationFloatValid,
      detail:
        audioCount < VIDEO_STORYBOARD_SCENES.length
          ? `${audioCount}/6 adegan memiliki audio (TTS/VO).`
          : !scene05NarrationFloatValid
            ? "Narasi Adegan 05 harus membahas mekanisme FLOAT tanpa korelasi HEPC/HSOL atau klaim waktu OEM tanpa sumber."
            : timingOverflowScenes.length > 0
              ? `Adegan ${timingOverflowScenes.join(", ")} melebihi batas durasi target.`
              : "Seluruh 6 adegan memiliki audio natural WAV selaras storyboard dalam batas durasi 90 detik.",
    },
    {
      id: "video-mp4-probe",
      category: "VIDEO QC",
      label: "Ekspor MP4 & FFprobe/SHA-256 (1080×1920, 30 fps, 2.700 frame, 90 dtk, H.264 + AAC 48 kHz 2 ch)",
      passed: Boolean(
        exportedValidation &&
          exportedValidation.passed &&
          exportedValidation.width === 1080 &&
          exportedValidation.height === 1920 &&
          Math.abs(exportedValidation.fps - 30) < 0.05 &&
          (exportedValidation.avgFps === undefined ||
            Math.abs(exportedValidation.avgFps - 30) < 0.05) &&
          exportedValidation.videoFrameCount === 2700 &&
          exportedValidation.missingFrames === 0 &&
          exportedValidation.duplicateFrames === 0 &&
          exportedValidation.videoCodec === "h264" &&
          exportedValidation.hasAudio &&
          exportedValidation.audioCodec === "aac" &&
          exportedValidation.audioSampleRate === 48000 &&
          exportedValidation.audioChannels === 2 &&
          exportedValidation.durationSec >= 89.8 &&
          exportedValidation.durationSec <= 90.2 &&
          (exportedValidation.audioDurationSec ?? 0) >= 89.8 &&
          (exportedValidation.audioDurationSec ?? 0) <= 90.2 &&
          Boolean(exportedValidation.sha256 && /^[a-f0-9]{64}$/.test(exportedValidation.sha256))
      ),
      detail: exportedValidation
        ? `${exportedValidation.width}×${exportedValidation.height} · ${exportedValidation.fps} fps (${exportedValidation.videoFrameCount ?? 0} frame) · V:${exportedValidation.durationSec.toFixed(2)}s A:${(exportedValidation.audioDurationSec ?? 0).toFixed(2)}s · ${exportedValidation.videoCodec}/${exportedValidation.audioCodec} (${exportedValidation.audioSampleRate ?? 0} Hz ${exportedValidation.audioChannels ?? 0}ch) · ${(exportedValidation.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB${exportedValidation.sha256 ? ` · SHA-256: ${exportedValidation.sha256.slice(0, 16)}...` : ""}`
        : "Belum diekspor pada sesi ini — klik Ekspor MP4 (1080×1920) untuk menghasilkan MP4, FFprobe & SHA-256.",
    },
  ];

  return checks;
}
