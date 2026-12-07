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

export const CONCISE_SUBTITLES_BY_SCENE: Record<string, SubtitleCue[]> = {
  "scene-01": [
    {
      id: "scene-01-cue-1",
      startOffsetSec: 0,
      endOffsetSec: 4.6,
      text: "Sistem hoist HD785-7 bekerja dalam tiga layer utama.",
    },
    {
      id: "scene-01-cue-2",
      startOffsetSec: 4.6,
      endOffsetSec: 10,
      text: "Kontrol Elektronik, Pilot EPC Valve, dan Hidrolik Utama.",
    },
  ],
  "scene-02": [
    {
      id: "scene-02-cue-1",
      startOffsetSec: 0,
      endOffsetSec: 5.8,
      text: "Tuas dump memutar potensiometer dengan dua sinyal berlawanan.",
    },
    {
      id: "scene-02-cue-2",
      startOffsetSec: 5.8,
      endOffsetSec: 11.4,
      text: "Retarder Controller mengaktifkan sinyal HEPC dan HSOL.",
    },
    {
      id: "scene-02-cue-3",
      startOffsetSec: 11.4,
      endOffsetSec: 17,
      text: "Kontrol listrik ini bekerja terpisah dari jalur oli.",
    },
  ],
  "scene-03": [
    {
      id: "scene-03-cue-1",
      startOffsetSec: 0,
      endOffsetSec: 6,
      text: "EPC Valve: P1 dari tangki, T1 dan T2 kembali ke tangki.",
    },
    {
      id: "scene-03-cue-2",
      startOffsetSec: 6,
      endOffsetSec: 12,
      text: "Port A ke sisi Raise, Port B ke sisi Lower.",
    },
    {
      id: "scene-03-cue-3",
      startOffsetSec: 12,
      endOffsetSec: 18,
      text: "P2 berfungsi sebagai pick-up port, bukan jalur pilot.",
    },
  ],
  "scene-04": [
    {
      id: "scene-04-cue-1",
      startOffsetSec: 0,
      endOffsetSec: 4.4,
      text: "Suplai Steering masuk ke Port P Hoist Valve.",
    },
    {
      id: "scene-04-cue-2",
      startOffsetSec: 4.4,
      endOffsetSec: 9,
      text: "Hanya Port A (Head) dan B (Bottom) terhubung ke silinder.",
    },
    {
      id: "scene-04-cue-3",
      startOffsetSec: 9,
      endOffsetSec: 13,
      text: "Port eksternal A dan B berbeda dari chamber internal.",
    },
  ],
  "scene-05": [
    {
      id: "scene-05-cue-1",
      startOffsetSec: 0,
      endOffsetSec: 5.2,
      text: "Mode FLOAT: chamber C, B, dan H terhubung ke D.",
    },
    {
      id: "scene-05-cue-2",
      startOffsetSec: 5.2,
      endOffsetSec: 10.4,
      text: "Sisi head dan bottom silinder terhubung melalui Hoist Valve.",
    },
    {
      id: "scene-05-cue-3",
      startOffsetSec: 10.4,
      endOffsetSec: 16,
      text: "Pada mode FLOAT, dump body dapat bergerak bebas mengikuti beban dan gravitasi.",
    },
  ],
  "scene-06": [
    {
      id: "scene-06-cue-1",
      startOffsetSec: 0,
      endOffsetSec: 6.5,
      text: "Pahami hubungan EPC Valve dan Hoist lewat 3 layer ini.",
    },
    {
      id: "scene-06-cue-2",
      startOffsetSec: 6.5,
      endOffsetSec: 11.5,
      text: "Bagian mana yang paling sulit? Tulis di kolom komentar!",
    },
    {
      id: "scene-06-cue-3",
      startOffsetSec: 11.5,
      endOffsetSec: 16,
      text: "MECHANIC FIELD ACADEMY — Understand the Machine.",
    },
  ],
};

export function getDefaultSubtitlesForScene(sceneId: string): SubtitleCue[] {
  const preset = CONCISE_SUBTITLES_BY_SCENE[sceneId];
  if (preset && preset.length > 0) {
    return preset.map((cue) => ({ ...cue }));
  }
  return [];
}

const RAW_SCENES: Omit<VideoScene, "defaultSubtitles">[] = [
  {
    id: "scene-01",
    sceneNumber: "01",
    title: "Arsitektur 3 Layer Hoist HD785-7",
    layerFocus: "overview",
    layerLabel: "Scene 01 · Opening",
    durationSec: 10,
    startTimeSec: 0,
    visualDirection:
      "Tampilkan diagram 3 layer yang lega pada posisi awal HOLD (0.00 MPa) dan unit HD785-7 diperbesar tanpa label status bukti atau blok naskah.",
    keyTakeaway:
      "Pengendalian hoist HD785-7 memisahkan Kontrol Elektronik, Pilot EPC Valve, dan Hidrolik Utama.",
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
    title: "Electrical Control · Lever & Controller",
    layerFocus: "layer1",
    layerLabel: "Scene 02 · Electrical Control",
    durationSec: 17,
    startTimeSec: 10,
    visualDirection:
      "RF-01 Fokus Progresif Layer 1: Perbesar blok Dump Lever → Potentiometer (2 kanal berlawanan) → Retarder Controller (HEPC & HSOL); Layer 2 & 3 tampil ringkas redup sebagai konteks.",
    keyTakeaway:
      "Potentiometer mengirim dua sinyal berlawanan ke Retarder Controller untuk mengaktifkan HEPC dan HSOL secara terpisah dari oli.",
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
    title: "Pilot / Control · EPC Valve (P1/P2/T1/T2)",
    layerFocus: "layer2",
    layerLabel: "Scene 03 · Pilot / Control Function",
    durationSec: 18,
    startTimeSec: 27,
    visualDirection:
      "RF-01 Fokus Progresif Layer 2: Perbesar skematik EPC Valve (P1 dari tangki, T1/T2 ke tangki, Port A Raise, Port B Lower, dan P2 pick-up port terpisah) dengan jembatan korelasi titik-titik ke Hoist PA/PB; Layer 1 & 3 sebagai konteks ringkas redup.",
    keyTakeaway:
      "P1 dari tangki, T1/T2 ke tangki, A/B ke sisi Raise/Lower, dan P2 khusus pick-up port (bukan jalur output pilot).",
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
    title: "Main Hydraulic · Hoist Valve & Cylinder",
    layerFocus: "layer3",
    layerLabel: "Scene 04 · Main Hydraulic",
    durationSec: 13,
    startTimeSec: 45,
    visualDirection:
      "RF-01 Fokus Progresif Layer 3: Perbesar Hoist Valve eksternal & Hoist Cylinder bersama panah aliran animasi Steering → P dan P→B / A→T (A Head, B Bottom) saat dump body naik ke 49°; Layer 1 & 2 tampil ringkas redup.",
    keyTakeaway:
      "Suplai Steering masuk Port P Hoist Valve; hanya Port Eksternal A (Head) dan B (Bottom) terhubung ke silinder dan terpisah dari chamber internal.",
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
    title: "System Integration · Mode FLOAT",
    layerFocus: "overview",
    layerLabel: "Scene 05 · System Integration",
    durationSec: 16,
    startTimeSec: 58,
    visualDirection:
      "RF-01 Integrasi 3 Layer Utuh pada mode FLOAT: tampilkan Layer 1, 2, dan 3 seimbang bersama mekanisme chamber internal C↔D, B&H↔D, C/B→silinder, sebagian C/D→steering cooler, head↔bottom terhubung melalui Hoist Valve tanpa panah eksternal A/B.",
    keyTakeaway:
      "Mode FLOAT (p. 34): chamber C, B, H terhubung ke D dan sisi head/bottom silinder saling terhubung tanpa panah eksternal A/B.",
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
      "Pada mode Float, chamber C, B, dan H terhubung ke chamber D. Sisi head dan bottom silinder saling terhubung melalui Hoist Valve, sehingga dump body bergerak bebas mengikuti beban dan gravitasi.",
    finalVoUrl: "/audio/c02-v1.3/scene-05.wav",
  },
  {
    id: "scene-06",
    sceneNumber: "06",
    title: "Closing · 3 Layer & Diskusi Teknis",
    layerFocus: "overview",
    layerLabel: "Scene 06 · Closing",
    durationSec: 16,
    startTimeSec: 74,
    visualDirection:
      "Tampilkan keseluruhan arsitektur 3 layer bersih bersama unit HD785-7 posisi HOLD, branding MECHANIC FIELD ACADEMY, dan takarir CTA ringkas maks. 2 baris.",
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
  defaultSubtitles: getDefaultSubtitlesForScene(scene.id),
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
        `Fokus: ${s.layerLabel}\n` +
        `Arahan Visual: ${s.visualDirection}\n` +
        `Poin Kunci: ${s.keyTakeaway}\n` +
        `Naskah Voiceover:\n"${s.narrationScript}"\n` +
        `Takarir Ringkas (Maks. 2 Baris):\n${cueText}\n`
      );
    })
    .join("\n");
}
