import {
  EvidenceClassification,
  LayerId,
  SimulationInput,
} from "./hd785SystemData";

export interface SubtitleCue {
  id: string;
  startOffsetSec: number;
  endOffsetSec: number;
  text: string;
}

export interface VideoScene {
  id: string;
  sceneNumber: string;
  title: string;
  layerFocus: LayerId;
  layerLabel: string;
  durationSec: number; // Exact C02 V1.3 scene duration (sum = 90s)
  startTimeSec: number; // Cumulative start offset inside 90s timeline
  visualDirection: string;
  keyTakeaway: string;
  evidenceTag: EvidenceClassification;
  simulationState: SimulationInput;
  bodyAngleEndDeg: number;
  narrationScript: string;
  finalVoUrl: string;
  defaultSubtitles: SubtitleCue[];
}

export const C02_TOTAL_DURATION_SEC = 90;

export const OFFICIAL_SCENE_06_CTA =
  "Dengan memahami ketiga layer ini, kita dapat membaca hubungan sistem EPC Valve dan Hoist dengan lebih terstruktur. Bagian mana yang paling sulit dipahami? Tulis jawabanmu di kolom komentar. MECHANIC FIELD ACADEMY. Understand the Machine. Master the System.";

export function buildAutoSubtitlesFromScript(
  sceneId: string,
  script: string,
  durationSec: number
): SubtitleCue[] {
  const sentences = script
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length === 0) {
    return [
      {
        id: `${sceneId}-cue-1`,
        startOffsetSec: 0,
        endOffsetSec: durationSec,
        text: "",
      },
    ];
  }

  // Split long sentences into readable 9:16 portrait captions (~8-12 words each)
  const chunks: string[] = [];
  for (const sentence of sentences) {
    const words = sentence.split(/\s+/);
    if (words.length <= 12) {
      chunks.push(sentence);
    } else {
      const mid = Math.ceil(words.length / 2);
      chunks.push(words.slice(0, mid).join(" "));
      chunks.push(words.slice(mid).join(" "));
    }
  }

  const totalWeight = chunks.reduce((sum, c) => sum + Math.max(4, c.length), 0);
  let cursor = 0;
  return chunks.map((text, idx) => {
    const share = (Math.max(4, text.length) / totalWeight) * durationSec;
    const startOffsetSec = Number(cursor.toFixed(2));
    const endOffsetSec =
      idx === chunks.length - 1
        ? durationSec
        : Number(Math.min(durationSec, cursor + share).toFixed(2));
    cursor = endOffsetSec;
    return {
      id: `${sceneId}-cue-${idx + 1}`,
      startOffsetSec,
      endOffsetSec,
      text,
    };
  });
}

const RAW_SCENES: Omit<VideoScene, "defaultSubtitles">[] = [
  {
    id: "scene-01",
    sceneNumber: "01",
    title: "Opening · Arsitektur 3 Layer HD785-7",
    layerFocus: "overview",
    layerLabel: "Scene 01 · Opening",
    durationSec: 10,
    startTimeSec: 0,
    visualDirection:
      "Tampilkan kerangka 3 layer terpisah pada posisi awal HOLD (0.00 MPa kondisi awal/default simulasi, bukan pengukuran aktual/target OEM): Layer 1 Electrical Control, Layer 2 Pilot EPC Valve, dan Layer 3 Main Hydraulic.",
    keyTakeaway:
      "Pengendalian hoist HD785-7 memisahkan sinyal listrik, tekanan pilot EPC, dan aliran hidrolik utama.",
    evidenceTag: "OEM FACT",
    simulationState: {
      lever: "HOLD",
      leverOpeningPct: 100,
      engineRpm: 650,
      payloadTons: 70,
      bodyAngleDeg: 0,
      fault: "NONE",
    },
    bodyAngleEndDeg: 0,
    narrationScript:
      "Sistem hoist Komatsu HD785-7 bekerja melalui tiga layer: Kontrol Elektronik, Pilot EPC Valve, dan Hidrolik Utama.",
    finalVoUrl: "/audio/c02-v1.3/scene-01.wav",
  },
  {
    id: "scene-02",
    sceneNumber: "02",
    title: "Electrical Control · Lever & Retarder Controller",
    layerFocus: "layer1",
    layerLabel: "Scene 02 · Electrical Control",
    durationSec: 17,
    startTimeSec: 10,
    visualDirection:
      "Animasi Dump Control Lever (RAISE/HOLD/FLOAT/LOWER) memutar potentiometer dengan dua sinyal berlawanan menuju Retarder Controller -> output HEPC & HSOL.",
    keyTakeaway:
      "Potentiometer mengirim dua sinyal berlawanan ke Retarder Controller untuk mengendalikan HEPC dan HSOL (SEN05917-03 pp. 42–47).",
    evidenceTag: "OEM FACT",
    simulationState: {
      lever: "RAISE",
      leverOpeningPct: 75,
      engineRpm: 1650,
      payloadTons: 70,
      bodyAngleDeg: 0,
      fault: "NONE",
    },
    bodyAngleEndDeg: 14,
    narrationScript:
      "Di Layer Satu, dump control lever memutar potensiometer dan mengirim dua sinyal berlawanan ke Retarder Controller. Controller lalu mengeluarkan sinyal HEPC ke Hoist EPC Valve serta HSOL ke Hoist Selector Valve secara terpisah dari jalur oli.",
    finalVoUrl: "/audio/c02-v1.3/scene-02.wav",
  },
  {
    id: "scene-03",
    sceneNumber: "03",
    title: "Pilot / Control Function · EPC Valve (P1/P2/T1/T2)",
    layerFocus: "layer2",
    layerLabel: "Scene 03 · Pilot / Control Function",
    durationSec: 18,
    startTimeSec: 27,
    visualDirection:
      "Sesuai SEN05913-00 p. 37 & V0.6: P1 = from hydraulic tank, P2 = pick-up port (bukan jalur output pilot ke Hoist Valve), T1/T2 = to hydraulic tank, A = RAISE pilot side, B = LOWER pilot side. Korelasi EPC↔Hoist (PA/PB) garis titik-titik; P2 vs plug (2) SEN05929-06 PARTIAL.",
    keyTakeaway:
      "P1 dari tangki, T1/T2 ke tangki, P2 khusus pick-up port (bukan jalur output pilot ke Hoist Valve); acuan OEM 2.6/3.4±0.49 MPa pada oli 50–80 °C.",
    evidenceTag: "OEM FACT",
    simulationState: {
      lever: "RAISE",
      leverOpeningPct: 50,
      engineRpm: 1900,
      payloadTons: 70,
      bodyAngleDeg: 14,
      fault: "NONE",
    },
    bodyAngleEndDeg: 28,
    narrationScript:
      "Di Layer Dua, grup port EPC Valve terdiri dari P1 dari tangki, T1 dan T2 ke tangki, port A ke sisi Raise, port B ke sisi Lower, serta P2 khusus pick-up port, bukan output pilot ke Hoist Valve.",
    finalVoUrl: "/audio/c02-v1.3/scene-03.wav",
  },
  {
    id: "scene-04",
    sceneNumber: "04",
    title: "Main Hydraulic · Port Eksternal A/B vs Chamber Internal",
    layerFocus: "layer3",
    layerLabel: "Scene 04 · Main Hydraulic",
    durationSec: 13,
    startTimeSec: 45,
    visualDirection:
      "Ilustrasi eksternal Hoist Valve (VA-05, tanpa cutaway): Steering Control Valve → Port P; Port Eksternal A (Head End) & B (Bottom End) terpisah tegas dari Chamber Internal A/B (SEN05913-00 p. 35); Pilot Interface PA/PB & Supply/Return P/T.",
    keyTakeaway:
      "Port Eksternal A (Head End) & B (Bottom End) pada Master V0.6 terpisah dari penamaan Chamber Internal A/B (SEN05913-00 p. 35).",
    evidenceTag: "OEM FACT",
    simulationState: {
      lever: "RAISE",
      leverOpeningPct: 100,
      engineRpm: 1900,
      payloadTons: 70,
      bodyAngleDeg: 28,
      fault: "NONE",
    },
    bodyAngleEndDeg: 49,
    narrationScript:
      "Di Layer Tiga, suplai Steering masuk port P Hoist Valve. Hanya port eksternal A Head End dan B Bottom End terhubung ke silinder, terpisah dari chamber internal.",
    finalVoUrl: "/audio/c02-v1.3/scene-04.wav",
  },
  {
    id: "scene-05",
    sceneNumber: "05",
    title: "System Integration · FLOAT (p. 34) & Korelasi Teknik",
    layerFocus: "overview",
    layerLabel: "Scene 05 · System Integration",
    durationSec: 16,
    startTimeSec: 58,
    visualDirection:
      "Pada mode FLOAT (SEN05913-00 p. 34), tampilkan mekanisme internal: Chamber C↔D, B & H↔D, oli steering via C/B→silinder, sebagian C/D→cooler, sisi head & bottom saling terhubung; JANGAN gambar panah eksternal A/B pada FLOAT.",
    keyTakeaway:
      "FLOAT (p. 34): C↔D, B&H↔D, head & bottom terhubung; standar turun OEM 14±1.5s @ 650 rpm, oli 50–80 °C; panah eksternal A/B ditahan.",
    evidenceTag: "ENGINEERING CORRELATION",
    simulationState: {
      lever: "FLOAT",
      leverOpeningPct: 100,
      engineRpm: 650,
      payloadTons: 0,
      bodyAngleDeg: 49,
      fault: "NONE",
    },
    bodyAngleEndDeg: 6,
    narrationScript:
      "Pada mode Float sesuai manual halaman tiga empat, chamber C, B, dan H terhubung ke D sehingga sisi head dan bottom silinder bebas bergerak, sambil menunggu verifikasi diagram eksternal.",
    finalVoUrl: "/audio/c02-v1.3/scene-05.wav",
  },
  {
    id: "scene-06",
    sceneNumber: "06",
    title: "Closing · Call to Action Resmi C02 V1.3",
    layerFocus: "overview",
    layerLabel: "Scene 06 · Closing",
    durationSec: 16,
    startTimeSec: 74,
    visualDirection:
      "Tampilkan ringkasan 3 layer utuh bersama branding MECHANIC FIELD ACADEMY dan takarir ajakan komentar resmi C02 V1.3 (HOLD default 0.00 MPa disertai keterangan simulasi).",
    keyTakeaway:
      "MECHANIC FIELD ACADEMY — Understand the Machine. Master the System.",
    evidenceTag: "ENGINEERING EXPLANATION",
    simulationState: {
      lever: "HOLD",
      leverOpeningPct: 100,
      engineRpm: 650,
      payloadTons: 0,
      bodyAngleDeg: 0,
      fault: "NONE",
    },
    bodyAngleEndDeg: 0,
    narrationScript: OFFICIAL_SCENE_06_CTA,
    finalVoUrl: "/audio/c02-v1.3/scene-06.wav",
  },
];

export const VIDEO_STORYBOARD_SCENES: VideoScene[] = RAW_SCENES.map((scene) => ({
  ...scene,
  defaultSubtitles: buildAutoSubtitlesFromScript(
    scene.id,
    scene.narrationScript,
    scene.durationSec
  ),
}));

export function formatStoryboardAsText(
  scenes: VideoScene[],
  subtitlesByScene?: Record<string, SubtitleCue[]>
): string {
  return scenes
    .map((s) => {
      const cues = subtitlesByScene?.[s.id] ?? s.defaultSubtitles;
      const cueText = cues
        .map(
          (c) =>
            `  [${c.startOffsetSec.toFixed(1)}s - ${c.endOffsetSec.toFixed(1)}s] ${c.text}`
        )
        .join("\n");
      return (
        `=== ADEGAN ${s.sceneNumber}: ${s.title} ===\n` +
        `Waktu: ${s.startTimeSec}s - ${s.startTimeSec + s.durationSec}s (Durasi ${s.durationSec} detik)\n` +
        `Fokus: ${s.layerLabel} | Klasifikasi: ${s.evidenceTag}\n` +
        `Arahan Visual: ${s.visualDirection}\n` +
        `Poin Kunci: ${s.keyTakeaway}\n` +
        `Naskah Voiceover:\n"${s.narrationScript}"\n` +
        `Takarir:\n${cueText}\n`
      );
    })
    .join("\n");
}
