export type HoistLeverPosition = "RAISE" | "HOLD" | "FLOAT" | "LOWER";

export type FaultMode = "NONE" | "EPC_OPEN_CIRCUIT" | "PILOT_PRESSURE_DROP";

export type LayerId = "overview" | "layer1" | "layer2" | "layer3";

export interface SimulationInput {
  lever: HoistLeverPosition;
  leverOpeningPct: number; // 15 - 100% (feathering proportional control)
  engineRpm: number; // 700 - 2100 RPM
  payloadTons: number; // 0 - 91 Ton
  bodyAngleDeg: number; // 0 - 49 degrees
  fault: FaultMode;
}

export interface SystemTelemetry {
  potentiometerVolts: number; // 0.5V - 4.5V
  pwmCurrentMa: number; // 0 - 950 mA
  activeSolenoid: "NONE" | "RAISE_EPC" | "LOWER_EPC";
  snubbingActive: boolean;
  pilotSupplyMpa: number; // Nominal 3.2 MPa
  epcPilotPressureMpa: number; // 0.0 - 3.0 MPa
  mainSpoolShiftPct: number; // -100% (Lower) .. 0 (Hold) .. +100% (Raise)
  hoistPumpFlowLpm: number; // L/min proportional to RPM
  mainSystemPressureMpa: number; // Up to 20.6 MPa relief
  reliefValveOpen: boolean;
  cylinderTargetVelocityDegPerSec: number; // Rate of body angle change
  transmissionSafetyNote: string;
  systemStatusLabel: string;
  causalSummary: string;
}

export function computeSystemTelemetry(input: SimulationInput): SystemTelemetry {
  const { lever, leverOpeningPct, engineRpm, payloadTons, bodyAngleDeg, fault } = input;
  const openingFactor = Math.max(0.1, Math.min(1, leverOpeningPct / 100));

  // Layer 1: Hoist Lever Potentiometer & Retarder/Hoist Controller
  let potentiometerVolts = 2.5; // Neutral / HOLD center voltage
  let targetMa = 0;
  let activeSolenoid: "NONE" | "RAISE_EPC" | "LOWER_EPC" = "NONE";
  let snubbingActive = false;

  if (lever === "RAISE") {
    potentiometerVolts = 2.5 + 2.0 * openingFactor; // 2.7V .. 4.5V
    // Cushion / deceleration near max stroke (> 46 deg)
    const topCushion = bodyAngleDeg >= 46 ? 0.45 : 1.0;
    if (bodyAngleDeg >= 46 && bodyAngleDeg < 49) {
      snubbingActive = true;
    }
    targetMa = Math.round((320 + 610 * openingFactor) * topCushion);
    activeSolenoid = "RAISE_EPC";
  } else if (lever === "LOWER") {
    potentiometerVolts = 2.5 - 2.0 * openingFactor; // 2.3V .. 0.5V
    // Body snubbing / cushion zone when descending below 7 deg
    if (bodyAngleDeg > 0 && bodyAngleDeg <= 7) {
      snubbingActive = true;
      targetMa = Math.round((280 + 540 * openingFactor) * 0.42);
    } else {
      targetMa = Math.round(280 + 540 * openingFactor);
    }
    activeSolenoid = "LOWER_EPC";
  } else if (lever === "FLOAT") {
    potentiometerVolts = 1.45;
    // Float opens lower/float pilot slightly so body drops by gravity smoothly
    if (bodyAngleDeg > 0 && bodyAngleDeg <= 7) {
      snubbingActive = true;
      targetMa = 260;
    } else {
      targetMa = 440;
    }
    activeSolenoid = "LOWER_EPC";
  } else {
    // HOLD
    potentiometerVolts = 2.5;
    targetMa = 0;
    activeSolenoid = "NONE";
  }

  // Fault injection Layer 1 -> Layer 2 link
  const pwmCurrentMa = fault === "EPC_OPEN_CIRCUIT" ? 0 : targetMa;

  // Layer 2: EPC Valve & Pilot Hydraulic Pressure
  const pilotSupplyMpa = fault === "PILOT_PRESSURE_DROP" ? 1.15 : 3.2;

  let epcPilotPressureMpa = 0;
  if (pwmCurrentMa > 150) {
    const normalizedCurrent = Math.min(1, Math.max(0, (pwmCurrentMa - 150) / 780));
    const maxAchievablePilot = Math.max(0, pilotSupplyMpa - 0.2);
    epcPilotPressureMpa = Number((normalizedCurrent * maxAchievablePilot).toFixed(2));
  }

  // Layer 3: Main Hoist Control Valve & Telescopic Cylinders
  // Main spool requires ~0.45 MPa pilot to crack spring and reaches full stroke near 2.6 MPa
  const spoolMagnitude =
    epcPilotPressureMpa <= 0.35
      ? 0
      : Math.min(1, (epcPilotPressureMpa - 0.35) / 2.25);

  let mainSpoolShiftPct = 0;
  if (lever === "RAISE" && fault !== "EPC_OPEN_CIRCUIT") {
    mainSpoolShiftPct = Math.round(spoolMagnitude * 100);
  } else if ((lever === "LOWER" || lever === "FLOAT") && fault !== "EPC_OPEN_CIRCUIT") {
    mainSpoolShiftPct = -Math.round(spoolMagnitude * (lever === "FLOAT" ? 55 : 100));
  }

  // Hoist Pump Flow proportional to RPM (approx 160 L/min at 700 RPM up to 480 L/min at 2100 RPM)
  const hoistPumpFlowLpm = Math.round(160 + ((engineRpm - 700) / 1400) * 320);

  // Main System Hydraulic Pressure (MPa)
  let mainSystemPressureMpa = 1.4; // Standby bypass / brake cooling return pressure
  let reliefValveOpen = false;
  let cylinderTargetVelocityDegPerSec = 0;

  if (fault === "EPC_OPEN_CIRCUIT" && lever !== "HOLD") {
    mainSystemPressureMpa = 1.4;
    cylinderTargetVelocityDegPerSec = 0;
  } else if (lever === "RAISE") {
    if (bodyAngleDeg >= 49) {
      // Dead-heading at full extension -> Main Relief Valve opens at 20.6 MPa
      mainSystemPressureMpa = 20.6;
      reliefValveOpen = true;
      cylinderTargetVelocityDegPerSec = 0;
    } else if (mainSpoolShiftPct > 0) {
      // Pressure proportional to payload & stage geometry
      const baseLiftPressure = 7.2 + (payloadTons / 91) * 11.4;
      mainSystemPressureMpa = Number(baseLiftPressure.toFixed(1));
      const flowFactor = hoistPumpFlowLpm / 480;
      const loadFactor = 1 - (payloadTons / 91) * 0.22;
      cylinderTargetVelocityDegPerSec = Number(
        ((mainSpoolShiftPct / 100) * 5.8 * flowFactor * loadFactor).toFixed(2)
      );
    }
  } else if (lever === "LOWER") {
    if (bodyAngleDeg <= 0) {
      mainSystemPressureMpa = mainSpoolShiftPct < 0 ? 12.5 : 1.4;
      cylinderTargetVelocityDegPerSec = 0;
    } else if (mainSpoolShiftPct < 0) {
      mainSystemPressureMpa = Number((5.2 + Math.abs(mainSpoolShiftPct) * 0.04).toFixed(1));
      const flowFactor = hoistPumpFlowLpm / 480;
      cylinderTargetVelocityDegPerSec = -Number(
        ((Math.abs(mainSpoolShiftPct) / 100) * 6.5 * flowFactor).toFixed(2)
      );
    }
  } else if (lever === "FLOAT") {
    if (bodyAngleDeg <= 0) {
      mainSystemPressureMpa = 1.2;
      cylinderTargetVelocityDegPerSec = 0;
    } else if (mainSpoolShiftPct < 0) {
      mainSystemPressureMpa = 1.8;
      // Gravity-assisted controlled descent
      const gravityRate = 2.6 + (payloadTons / 91) * 1.4;
      cylinderTargetVelocityDegPerSec = -Number(
        ((Math.abs(mainSpoolShiftPct) / 55) * gravityRate).toFixed(2)
      );
    }
  } else {
    // HOLD
    mainSystemPressureMpa = bodyAngleDeg > 0 ? 1.4 : 1.2;
    cylinderTargetVelocityDegPerSec = 0;
  }

  // Transmission & Body Sensor Interlock Note
  const transmissionSafetyNote =
    bodyAngleDeg > 2
      ? "Body Position Sensor: Bak Terangkat (> 2°) · Pembatas gigi mundur & kecepatan aktif"
      : "Body Position Sensor: Bak Duduk Penuh (0°) · Seluruh gigi transmisi diizinkan";

  // Human-readable System Status Label (no hue-only signaling)
  let systemStatusLabel = "HOLD · Sirkuit Tertahan";
  if (fault === "EPC_OPEN_CIRCUIT" && lever !== "HOLD") {
    systemStatusLabel = "GANGGUAN EPC · Putus Arus Solenoid (0 mA)";
  } else if (fault === "PILOT_PRESSURE_DROP" && lever !== "HOLD") {
    systemStatusLabel = "TEKANAN PILOT RENDAH · Spool Terbuka Terbatas";
  } else if (reliefValveOpen) {
    systemStatusLabel = "RELIEF VALVE AKTIF · Tekanan Maksimal 20,6 MPa";
  } else if (snubbingActive) {
    systemStatusLabel = "SNUBBING AKTIF · Peredaman Otomatis EPC";
  } else if (lever === "RAISE") {
    systemStatusLabel = `RAISE · Modulasi Proporsional ${leverOpeningPct}%`;
  } else if (lever === "LOWER") {
    systemStatusLabel = `POWER LOWER · Penurunan Terkendali ${leverOpeningPct}%`;
  } else if (lever === "FLOAT") {
    systemStatusLabel = "FLOAT · Bak Turun Terkendali Gravitasi";
  }

  // Dynamic causal summary in crisp Indonesian
  let causalSummary = "";
  if (fault === "EPC_OPEN_CIRCUIT" && lever !== "HOLD") {
    causalSummary = `Tuas berada di posisi ${lever} (${potentiometerVolts.toFixed(2)} V), namun kabel solenoid EPC terputus sehingga arus ke koil menjadi 0 mA. Tanpa gaya elektromagnetik di Layer 2, tekanan oli pilot tetap 0,00 MPa dan Main Spool di Layer 3 terkunci pada posisi HOLD.`;
  } else if (fault === "PILOT_PRESSURE_DROP" && lever !== "HOLD") {
    causalSummary = `Controller di Layer 1 mengirim arus normal ${pwmCurrentMa} mA, tetapi suplai oli pilot di Layer 2 turun ke ${pilotSupplyMpa.toFixed(2)} MPa akibat filter tersumbat. Tekanan pilot menuju Main Valve hanya ${epcPilotPressureMpa.toFixed(2)} MPa, sehingga pergeseran spool terbatas (${Math.abs(mainSpoolShiftPct)}%) dan gerak hoist melambat drastis.`;
  } else if (lever === "HOLD") {
    causalSummary =
      "Tuas berada di posisi HOLD (2,50 V). Controller memutus arus ke kedua solenoid EPC (0 mA), tekanan pilot 0,00 MPa, dan pegas mengembalikan Main Spool ke tengah untuk mengunci oli di dalam silinder hoist.";
  } else if (reliefValveOpen) {
    causalSummary =
      "Silinder hoist mencapai langkah penuh (49°). Pompa terus memasok oli, sehingga tekanan utama naik mencapai 20,6 MPa dan membuka Main Relief Valve untuk melindungi silinder serta selang hidrolik.";
  } else if (snubbingActive && (lever === "LOWER" || lever === "FLOAT")) {
    causalSummary = `Body Position Sensor mendeteksi sudut bak mendekati sasis (${bodyAngleDeg.toFixed(1)}°). Controller menurunkan arus PWM ke ${pwmCurrentMa} mA agar EPC Valve mengecilkan tekanan pilot menjadi ${epcPilotPressureMpa.toFixed(2)} MPa—mencegah benturan keras pada rangka.`;
  } else if (lever === "RAISE") {
    causalSummary = `Bukaan tuas ${leverOpeningPct}% menghasilkan tegangan ${potentiometerVolts.toFixed(2)} V ke Controller. Arus PWM ${pwmCurrentMa} mA menggerakkan EPC Valve menghasilkan tekanan pilot ${epcPilotPressureMpa.toFixed(2)} MPa, menggeser Main Spool ${mainSpoolShiftPct}% untuk mengalirkan ${hoistPumpFlowLpm} L/min oli ke silinder pada tekanan ${mainSystemPressureMpa.toFixed(1)} MPa.`;
  } else if (lever === "FLOAT") {
    causalSummary = `Posisi FLOAT memerintahkan arus ${pwmCurrentMa} mA ke sisi Lower EPC (${epcPilotPressureMpa.toFixed(2)} MPa) untuk membuka jalur balik silinder ke tangki. Dump body turun lembut oleh beratnya sendiri dengan kontrol aliran dari EPC.`;
  } else {
    causalSummary = `Mode POWER LOWER mengirim arus ${pwmCurrentMa} mA ke Lower EPC, menghasilkan tekanan pilot ${epcPilotPressureMpa.toFixed(2)} MPa. Main Spool bergeser ${Math.abs(mainSpoolShiftPct)}% mengarahkan oli pompa ke sisi rod silinder agar bak turun cepat.`;
  }

  return {
    potentiometerVolts,
    pwmCurrentMa,
    activeSolenoid,
    snubbingActive,
    pilotSupplyMpa,
    epcPilotPressureMpa,
    mainSpoolShiftPct,
    hoistPumpFlowLpm,
    mainSystemPressureMpa,
    reliefValveOpen,
    cylinderTargetVelocityDegPerSec,
    transmissionSafetyNote,
    systemStatusLabel,
    causalSummary,
  };
}

export interface LayerDetail {
  id: LayerId;
  indexLabel: string;
  title: string;
  subtitle: string;
  roleSummary: string;
  signalFlow: {
    input: string;
    process: string;
    output: string;
  };
  keyComponents: {
    name: string;
    functionDesc: string;
    nominalSpec: string;
  }[];
  diagnosticRule: string;
  narrationScript: string;
}

export const LAYER_DETAILS: Record<LayerId, LayerDetail> = {
  overview: {
    id: "overview",
    indexLabel: "Sintesis 3 Layer",
    title: "Arsitektur Hubungan EPC Valve & Hoist HD785-7",
    subtitle: "Mengapa tuas kabin tidak terhubung kabel mekanis ke katup utama?",
    roleSummary:
      "Pada Komatsu HD785-7, gerakan tuas operator diterjemahkan secara berurutan melalui tiga lapisan: sinyal listrik (Layer 1), tekanan pilot proporsional oleh EPC Valve (Layer 2), dan aliran oli hidrolik bertekanan tinggi ke silinder hoist (Layer 3).",
    signalFlow: {
      input: "Gerakan Tuas Operator & Sensor Sudut Dump Body",
      process: "Konversi Tegangan -> Arus PWM -> Tekanan Pilot EPC -> Pergeseran Main Spool",
      output: "Ekstensi atau Retraksi Silinder Hoist 2-Stage dengan Cushioning Presisi",
    },
    keyComponents: [
      {
        name: "Layer 1: Kontrol Elektronik",
        functionDesc: "Mengubah sudut tuas menjadi arus PWM terkalibrasi + proteksi safety.",
        nominalSpec: "0,5–4,5 V / 0–950 mA",
      },
      {
        name: "Layer 2: EPC Valve & Pilot",
        functionDesc: "Jembatan elektro-hidrolik; mengubah arus mA menjadi tekanan pilot halus.",
        nominalSpec: "Suplai 3,2 MPa / Pilot 0–3,0 MPa",
      },
      {
        name: "Layer 3: Main Valve & Cylinder",
        functionDesc: "Mengalirkan debit besar pompa hoist menuju twin telescopic cylinder.",
        nominalSpec: "Relief 20,6 MPa / Sudut Max 49°",
      },
    ],
    diagnosticRule:
      "Prinsip diagnosis berurutan: pastikan arus PWM di Layer 1 hadir terlebih dahulu sebelum membongkar tekanan pilot di Layer 2 atau katup utama di Layer 3.",
    narrationScript:
      "Mari kita pahami hubungan sistem EPC Valve dengan Hoist pada dump truck Komatsu HD785-7 melalui tiga layer utama. Pertama, pada Layer Kontrol Elektronik: ketika operator menggerakkan tuas hoist di kabin, potensiometer mengirim sinyal tegangan ke Controller, lalu Controller menghitung arus PWM dan memeriksanya bersama sensor posisi bak. Kedua, pada Layer Modulasi Elektro-Hidrolik: arus PWM tersebut menggerakkan solenoid pada EPC Valve secara proporsional. Di sinilah EPC Valve berperan krusial sebagai jembatan—mengubah perintah listrik menjadi tekanan oli pilot yang halus dan presisi. Ketiga, pada Layer Aktuasi Hidrolik Utama: tekanan oli pilot dari EPC Valve mendorong spool pada Main Hoist Control Valve, sehingga aliran oli bertekanan tinggi dari pompa hoist mengalir ke kedua silinder teleskopik untuk mengangkat atau menurunkan dump body dengan mulus, termasuk peredaman otomatis saat bak hampir menyentuh sasis.",
  },
  layer1: {
    id: "layer1",
    indexLabel: "Layer 01",
    title: "Lapisan Kontrol Elektronik (Electronic Command)",
    subtitle: "Hoist Lever Potentiometer, Body Sensor & Controller PWM",
    roleSummary:
      "Layer 1 bertugas membaca intensi operator secara presisi dan menggabungkannya dengan umpan balik posisi dump body sebelum mengirim perintah arus listrik ke EPC Valve.",
    signalFlow: {
      input: "Posisi Tuas Hoist (0,5–4,5 V) + Body Position Sensor + Engine RPM",
      process: "Controller memetakan sudut tuas & menerapkan kurva snubbing / safety interlock",
      output: "Arus Modulasi PWM (0 – 950 mA) ke Solenoid EPC Raise atau Lower",
    },
    keyComponents: [
      {
        name: "Hoist Lever Potentiometer",
        functionDesc: "Sensor posisi tuas 4-mode (Raise, Hold, Float, Lower) tanpa linkage kabel.",
        nominalSpec: "2,50 V (Hold) / 0,5–4,5 V",
      },
      {
        name: "Retarder / Chassis Controller",
        functionDesc: "Mengolah sinyal tuas, mengaktifkan pembatas gigi mundur & modulasi arus.",
        nominalSpec: "Output PWM 0 – 950 mA",
      },
      {
        name: "Body Position Sensor",
        functionDesc: "Mendeteksi sudut bak untuk memulai perlambatan (snubbing) di bawah 7°.",
        nominalSpec: "Aktif Cushion < 7° / > 46°",
      },
    ],
    diagnosticRule:
      "Jika tuas digerakkan tetapi arus ke koil EPC terbaca 0 mA, fokus pemeriksaan ada pada fuse, harness, potensiometer tuas, atau output driver Controller.",
    narrationScript:
      "Kita masuk ke Layer Pertama, yaitu Lapisan Kontrol Elektronik. Pada Komatsu HD785-7, tidak ada kabel mekanis yang menarik katup hidrolik. Sebaliknya, tuas hoist terhubung ke potensiometer yang menghasilkan tegangan 2,5 volt saat posisi Hold, naik hingga 4,5 volt saat Raise, dan turun menuju 0,5 volt saat Lower. Sinyal ini dibaca oleh Controller, digabungkan dengan data dari Body Position Sensor. Hasilnya adalah arus listrik PWM dalam satuan miliampere yang sangat presisi. Bahkan ketika bak hampir menyentuh rangka di bawah sudut tujuh derajat, Controller secara otomatis menurunkan arus PWM agar bak tidak terbanting. Inilah kecerdasan utama di Layer Pertama.",
  },
  layer2: {
    id: "layer2",
    indexLabel: "Layer 02",
    title: "Lapisan Modulasi Elektro-Hidrolik (EPC Valve)",
    subtitle: "Proportional Solenoid, Spool Modulasi & Sirkuit Oli Pilot",
    roleSummary:
      "Hoist EPC Valve adalah jantung konversi sistem ini: mengubah arus listrik PWM dari Controller menjadi tekanan oli pilot yang berbanding lurus (proporsional).",
    signalFlow: {
      input: "Arus PWM (mA) dari Layer 1 + Suplai Oli Pilot konstan (~3,2 MPa)",
      process: "Gaya elektromagnetik plunger menekan spool EPC melawan pegas balik",
      output: "Tekanan Oli Pilot termodulasi (0,00 – 3,00 MPa) menuju ujung Main Spool",
    },
    keyComponents: [
      {
        name: "Hoist EPC Solenoid (Raise & Lower)",
        functionDesc: "Mengubah arus mA menjadi gaya dorong aksial sebanding pada plunger.",
        nominalSpec: "Resistansi Koil ± 10–14 Ω",
      },
      {
        name: "EPC Modulating Spool",
        functionDesc: "Membuka jalur suplai pilot atau membuang ke drain untuk menjaga tekanan target.",
        nominalSpec: "Output Pilot 0,0 – 3,0 MPa",
      },
      {
        name: "Pilot Supply & Oil Filter",
        functionDesc: "Menyediakan oli pilot bersih bertekanan stabil dari sirkuit kontrol.",
        nominalSpec: "Tekanan Suplai 3,2 MPa",
      },
    ],
    diagnosticRule:
      "Jika arus mA di Layer 1 normal tetapi tekanan pilot di port EPC di bawah 1,0 MPa, periksa saringan pilot tersumbat, spool EPC macet (scoring), atau suplai tekanan pilot drop.",
    narrationScript:
      "Sekarang perhatikan Layer Kedua, yaitu Lapisan Modulasi Elektro-Hidrolik tempat Hoist EPC Valve bekerja. EPC adalah singkatan dari Electronic Proportional Control. Saat arus PWM dari Layer Satu mengalir ke koil solenoid EPC, tercipta gaya magnet yang mendorong spool kecil di dalam EPC Valve. Semakin besar arus miliampere yang masuk, semakin lebar jalur oli pilot bertekanan 3,2 megapascal yang diteruskan menuju katup utama. Sebaliknya, jika operator hanya menarik tuas setengah jalan, EPC Valve hanya mengeluarkan separuh tekanan pilot. Dengan cara inilah EPC Valve menjamin pergerakan bak terasa halus, terukur, dan bebas hentakan.",
  },
  layer3: {
    id: "layer3",
    indexLabel: "Layer 03",
    title: "Lapisan Aktuasi Hidrolik Utama (Main Hoist System)",
    subtitle: "Main Hoist Control Valve, Gear Pump & Twin Telescopic Cylinders",
    roleSummary:
      "Layer 3 mengeksekusi tenaga mekanis sesungguhnya: tekanan pilot dari EPC Valve menggeser Main Spool berukuran besar untuk mengarahkan ratusan liter oli per menit ke silinder hoist.",
    signalFlow: {
      input: "Tekanan Oli Pilot dari EPC (Layer 2) + Debit Oli Hoist Pump (L/min)",
      process: "Main Spool bergeser mengarahkan oli ke Cap End, Rod End, atau Drain/Cooling",
      output: "Ekstensi/Retraksi Twin Hoist Cylinder (Sudut Dump Body 0° – 49°)",
    },
    keyComponents: [
      {
        name: "Main Hoist Control Valve",
        functionDesc: "Katup kapasitas besar pengarah aliran pompa & pengunci beban di posisi Hold.",
        nominalSpec: "Cracking Pilot ± 0,45 MPa",
      },
      {
        name: "Main Relief Valve",
        functionDesc: "Membatasi tekanan puncak sirkuit saat silinder mentok atau beban berlebih.",
        nominalSpec: "Setting Raise 20,6 MPa",
      },
      {
        name: "Twin 2-Stage Hoist Cylinders",
        functionDesc: "Mengangkat dump body bermuatan hingga 91 ton sampai sudut buang maksimal.",
        nominalSpec: "Sudut Buang Maksimal 49°",
      },
    ],
    diagnosticRule:
      "Jika tekanan pilot dari EPC sudah mencapai 2,6–3,0 MPa namun bak lambat naik, periksa kebocoran internal seal silinder, keausan Hoist Pump, atau Main Relief Valve bocor.",
    narrationScript:
      "Terakhir, kita lihat Layer Ketiga, yaitu Lapisan Aktuasi Hidrolik Utama. Di sinilah tenaga besar bekerja mengangkat material tambang hingga sembilan puluh satu ton. Tekanan oli pilot yang dikirim oleh EPC Valve mendorong Main Spool di dalam Main Hoist Control Valve melawan pegas penahan. Ketika spool bergeser ke posisi Raise, debit oli besar dari Hoist Pump dialirkan ke dasar dua silinder teleskopik hingga bak terangkat sampai empat puluh sembilan derajat. Saat tuas kembali ke Hold, tekanan pilot hilang, spool kembali ke tengah mengunci silinder dengan rapat, dan oli pompa dialihkan menuju sistem pendingin rem.",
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
    id: "full-raise",
    label: "Angkat Penuh (Raise 100%)",
    description: "Arus PWM penuh menggerakkan EPC & Main Spool maksimal.",
    apply: () => ({
      lever: "RAISE",
      leverOpeningPct: 100,
      engineRpm: 1900,
      payloadTons: 85,
      fault: "NONE",
    }),
  },
  {
    id: "feathering",
    label: "Modulasi Halus (Feathering 40%)",
    description: "Bukti sifat proporsional EPC: tuas 40% menghasilkan gerak lambat presisi.",
    apply: () => ({
      lever: "RAISE",
      leverOpeningPct: 40,
      engineRpm: 1200,
      payloadTons: 70,
      fault: "NONE",
    }),
  },
  {
    id: "snubbing",
    label: "Cushioning Bak (Snubbing 5°)",
    description: "Sensor bak < 7° memerintahkan EPC meredam arus saat turun.",
    apply: () => ({
      lever: "FLOAT",
      leverOpeningPct: 100,
      engineRpm: 850,
      payloadTons: 0,
      bodyAngleDeg: 5,
      fault: "NONE",
    }),
  },
  {
    id: "fault-open",
    label: "Gangguan: Putus Kabel EPC",
    description: "Layer 1 gagal mengirim mA -> Layer 2 & 3 berhenti total.",
    apply: () => ({
      lever: "RAISE",
      leverOpeningPct: 100,
      engineRpm: 1600,
      payloadTons: 80,
      fault: "EPC_OPEN_CIRCUIT",
    }),
  },
  {
    id: "fault-pilot",
    label: "Gangguan: Tekanan Pilot Drop",
    description: "Arus Layer 1 normal, tetapi suplai pilot Layer 2 tersumbat.",
    apply: () => ({
      lever: "RAISE",
      leverOpeningPct: 100,
      engineRpm: 1600,
      payloadTons: 80,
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
      "Instruktur teknis alat berat senior berbahasa Indonesia: edukatif, profesional, tegas, artikulasi jelas, ritme terstruktur dan komunikatif.",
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
      ? `posisi Raise dengan bukaan tuas ${input.leverOpeningPct} persen`
      : input.lever === "LOWER"
        ? `posisi Power Lower dengan bukaan tuas ${input.leverOpeningPct} persen`
        : input.lever === "FLOAT"
          ? "posisi Float"
          : "posisi Hold";

  if (input.fault === "EPC_OPEN_CIRCUIT" && input.lever !== "HOLD") {
    return `Perhatikan kondisi gangguan saat ini. Operator menggerakkan tuas ke ${modeText}, namun terjadi putus sirkuit pada kabel solenoid EPC. Akibatnya, arus di Layer Satu jatuh ke nol miliampere, tekanan oli pilot di Layer Dua tetap nol megapascal, dan spool utama di Layer Tiga terkunci di tengah. Dump body tidak akan bergerak sama sekali sebelum jalur listrik EPC diperbaiki.`;
  }

  if (input.fault === "PILOT_PRESSURE_DROP" && input.lever !== "HOLD") {
    return `Pada skenario tekanan pilot drop ini, Layer Satu bekerja normal dengan arus ${telemetry.pwmCurrentMa} miliampere. Namun di Layer Dua, suplai oli pilot merosot menjadi ${telemetry.pilotSupplyMpa.toFixed(1)} megapascal. Hasilnya, tekanan pilot keluaran EPC hanya mencapai ${telemetry.epcPilotPressureMpa.toFixed(2)} megapascal sehingga spool utama hanya terbuka ${Math.abs(telemetry.mainSpoolShiftPct)} persen dan gerakan hoist melambat signifikan.`;
  }

  if (input.lever === "HOLD") {
    return `Saat ini tuas berada pada posisi Hold dengan sudut bak ${input.bodyAngleDeg.toFixed(0)} derajat. Controller memutus arus ke solenoid EPC menjadi nol miliampere. Tanpa tekanan oli pilot, pegas mengembalikan spool utama ke posisi netral, mengunci oli di dalam silinder hoist dengan aman.`;
  }

  if (telemetry.snubbingActive) {
    return `Perhatikan fungsi snubbing aktif pada sudut bak ${input.bodyAngleDeg.toFixed(1)} derajat. Body Position Sensor di Layer Satu mendeteksi bak mendekati batas akhir, sehingga Controller menurunkan arus PWM ke ${telemetry.pwmCurrentMa} miliampere. EPC Valve langsung meredam tekanan pilot menjadi ${telemetry.epcPilotPressureMpa.toFixed(2)} megapascal agar pergerakan bak melambat halus tanpa benturan.`;
  }

  return `Pada kondisi ${modeText} dengan putaran mesin ${input.engineRpm} RPM dan muatan ${input.payloadTons} ton: Layer Satu mengirim tegangan ${telemetry.potentiometerVolts.toFixed(2)} volt yang dikonversi menjadi arus ${telemetry.pwmCurrentMa} miliampere. Di Layer Dua, EPC Valve memodulasi tekanan pilot menjadi ${telemetry.epcPilotPressureMpa.toFixed(2)} megapascal. Tekanan pilot ini menggeser Main Spool di Layer Tiga sebesar ${Math.abs(telemetry.mainSpoolShiftPct)} persen pada tekanan kerja ${telemetry.mainSystemPressureMpa.toFixed(1)} megapascal.`;
}
