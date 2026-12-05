import React from "react";
import { BookOpen, ShieldCheck } from "lucide-react";
import {
  ENGINEERING_CORRELATIONS,
  EPC_VALVE_PORTS,
  HOIST_MODE_FLOW_MATRIX,
  HOIST_VALVE_PORTS,
  HoistPortCategory,
  HYDRAULIC_SAFETY_BOUNDARIES,
  MASTER_FLOW_INTERFACES,
  OEM_AUTHORITY_METADATA,
  P2_MEASUREMENT_AUDIT,
  VISUAL_ASSET_REGISTER,
} from "../config/hd785Geometry";
import {
  EVIDENCE_CLASSIFICATION_GUIDE,
  EvidenceClassification,
  HQ_SIMULATION_DISCLAIMER,
  SIMULATOR_PARAMETER_REGISTRY,
  TECHNICAL_EVIDENCE_REGISTER,
} from "../data/hd785SystemData";

function getPortCategoryColor(cat: HoistPortCategory): string {
  switch (cat) {
    case "Working Cylinder Interface":
      return "text-emerald-300";
    case "Pilot Control Interface":
      return "text-violet-300";
    case "Main Supply / Return":
      return "text-sky-300";
    default:
      return "text-slate-300";
  }
}

function getAssetStatusColor(status: string): string {
  switch (status) {
    case "CORRECTED":
      return "text-emerald-300";
    case "APPROVED_BASELINE":
      return "text-sky-300";
    case "SUBMITTED_FOR_HQ_AUDIT":
      return "text-amber-300";
    default:
      return "text-slate-300";
  }
}

function getClassificationColor(cls: EvidenceClassification): string {
  switch (cls) {
    case "OEM FACT":
      return "text-emerald-300";
    case "ENGINEERING CORRELATION":
      return "text-violet-300";
    case "ENGINEERING EXPLANATION":
      return "text-sky-300";
    case "SIMULATED / ILLUSTRATIVE":
      return "text-cyan-300";
    case "PARTIAL / REQUIRES VERIFICATION":
      return "text-amber-300";
    case "NOT VERIFIED":
      return "text-red-300";
    default:
      return "text-slate-300";
  }
}

export const EvidenceRegisterPanel: React.FC = () => {
  return (
    <section
      id="evidence-register"
      className="rounded-xl border border-slate-800 bg-[#111923] p-5 sm:p-7 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-amber-400">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {OEM_AUTHORITY_METADATA.documentId} · {OEM_AUTHORITY_METADATA.revision} ·{" "}
              {OEM_AUTHORITY_METADATA.primaryManual} · {OEM_AUTHORITY_METADATA.masterDiagramRef}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-100 mt-1">
            Technical Evidence &amp; Validation Control Register
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {HQ_SIMULATION_DISCLAIMER}
          </p>
        </div>

        <div className="text-xs font-mono text-amber-300 shrink-0">
          Status: {OEM_AUTHORITY_METADATA.governanceStatus}
        </div>
      </div>

      {/* 0. 6-Classification Taxonomy Guide */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {EVIDENCE_CLASSIFICATION_GUIDE.map((entry) => (
          <div
            key={entry.classification}
            className="rounded-lg border border-slate-800 bg-[#0B1117] px-3.5 py-2.5 space-y-1"
          >
            <div className={`text-[11px] font-mono font-bold ${getClassificationColor(entry.classification)}`}>
              {entry.classification}
            </div>
            <div className="text-xs text-slate-300 leading-snug">{entry.definition}</div>
          </div>
        ))}
      </div>

      {/* 1. Revised Evidence Register (5.1, 5.2, 5.3, 5.4) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {TECHNICAL_EVIDENCE_REGISTER.map((item) => (
          <div
            key={item.id}
            className="rounded-lg border border-slate-800 bg-[#0B1117] p-4 flex flex-col justify-between gap-3"
          >
            <div className="space-y-2.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  {item.topic}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono mt-1">
                  <span className={getClassificationColor(item.functionalPrincipleClass)}>
                    Prinsip: {item.functionalPrincipleClass}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className={getClassificationColor(item.quantitativeStatusClass)}>
                    Nilai: {item.quantitativeStatusClass}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-emerald-300">
                  Data &amp; Referensi Terkonfirmasi:
                </div>
                <ul className="space-y-1 text-xs text-slate-300 leading-snug list-disc pl-4">
                  {item.oemFacts.map((fact, idx) => (
                    <li key={idx}>{fact}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-amber-300">
                  Belum Terverifikasi / Dilarang Dikarang:
                </div>
                <ul className="space-y-1 text-xs text-slate-400 leading-snug list-disc pl-4">
                  {item.unverifiedGaps.map((gap, idx) => (
                    <li key={idx}>{gap}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-800/80 text-[11px] text-slate-400">
              <strong className="text-slate-300">Aturan Tampilan:</strong>{" "}
              {item.implementationRule}
            </div>
          </div>
        ))}
      </div>

      {/* 2. Port Group Separation & Engineering Correlations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-lg border border-slate-800 bg-[#0B1117] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-sky-300">
              Grup Port EPC Valve (Layer 2)
            </h3>
            <span className="text-[11px] font-mono text-emerald-300">OEM FACT</span>
          </div>
          <div className="space-y-1.5 text-xs">
            {EPC_VALVE_PORTS.map((p) => (
              <div key={p.port} className="flex items-center justify-between gap-2 border-b border-slate-800/60 pb-1">
                <span className="font-mono font-bold text-slate-100">Port {p.port}</span>
                <span className="text-slate-300 text-right">{p.description}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0B1117] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-emerald-300">
              Grup Port Hoist Valve (Layer 3)
            </h3>
            <span className="text-[11px] font-mono text-emerald-300">OEM FACT · V0.6</span>
          </div>
          <div className="space-y-1.5 text-xs">
            {HOIST_VALVE_PORTS.map((p) => (
              <div key={p.port} className="border-b border-slate-800/60 pb-1.5 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-slate-100">Port {p.port}</span>
                  <span className={`font-mono text-[11px] ${getPortCategoryColor(p.portCategory)}`}>
                    {p.portCategory}
                  </span>
                </div>
                <div className="text-slate-400 text-[11px]">{p.description}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0B1117] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-violet-300">
              Engineering Correlation Control
            </h3>
            <span className="text-[11px] font-mono text-violet-300">CORRELATION</span>
          </div>
          <div className="space-y-2 text-xs">
            {ENGINEERING_CORRELATIONS.map((c) => (
              <div key={c.id} className="border-b border-slate-800/60 pb-1.5">
                <div className="font-mono text-slate-100 font-semibold">
                  {c.fromLabel} ↔ {c.toLabel}
                </div>
                <div className="text-slate-400 text-[11px] mt-0.5">{c.note}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2B. Master Interface Direction (V0.6) & Revised Visual Asset Register */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-lg border border-slate-800 bg-[#0B1117] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100">
              Master Interface Direction (V0.6)
            </h3>
            <span className="text-[11px] font-mono text-emerald-300">FTQ-001 VERIFIED</span>
          </div>
          <div className="space-y-2.5 text-xs">
            {MASTER_FLOW_INTERFACES.map((flow) => (
              <div key={flow.id} className="border-b border-slate-800/60 pb-2 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-slate-100">
                    {flow.label}
                  </span>
                  <span
                    className={`font-mono text-[11px] whitespace-nowrap ${
                      flow.directionType === "BIDIRECTIONAL"
                        ? "text-emerald-300"
                        : flow.directionType === "ENGINEERING CORRELATION"
                          ? "text-violet-300"
                          : "text-sky-300"
                    }`}
                  >
                    {flow.directionType}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  {flow.sourceRef}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-lg border border-slate-800 bg-[#0B1117] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100">
              Revised Visual Asset Register (MF-CD-001 RF-12..RF-14)
            </h3>
            <span className="text-[11px] font-mono text-amber-300">
              {OEM_AUTHORITY_METADATA.governanceStatus}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400">
                  <th className="py-1.5 pr-3 whitespace-nowrap">Asset</th>
                  <th className="py-1.5 pr-3">Komponen &amp; Catatan</th>
                  <th className="py-1.5 pr-3 whitespace-nowrap">Tipe Representasi</th>
                  <th className="py-1.5 text-right whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {VISUAL_ASSET_REGISTER.map((va) => (
                  <tr key={va.assetId}>
                    <td className="py-2 pr-3 font-mono font-bold text-slate-100 align-top whitespace-nowrap">
                      {va.assetId}
                      <div className="text-[10px] font-normal text-slate-400">
                        {va.sceneScope}
                      </div>
                    </td>
                    <td className="py-2 pr-3 align-top">
                      <div className="font-medium text-slate-200">{va.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{va.note}</div>
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-300 align-top whitespace-nowrap">
                      {va.representationType}
                    </td>
                    <td
                      className={`py-2 text-right font-mono text-[11px] font-semibold align-top whitespace-nowrap ${getAssetStatusColor(
                        va.status
                      )}`}
                    >
                      {va.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 2C. Mode-Based Supply/Return Flow Matrix & P2 Measurement Safety Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-lg border border-slate-800 bg-[#0B1117] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-emerald-300">
              Revised Technical Flow Matrix 4 Mode (SEN05913-00 pp. 34–35)
            </h3>
            <span className="text-[11px] font-mono text-amber-300">NO SOURCE – NO CLAIM</span>
          </div>
          <p className="text-xs text-slate-400">
            Port Eksternal A/B (Master V0.6) dipisahkan tegas dari Chamber Internal A/B (SEN05913-00 p. 35). Mode FLOAT mengacu pada mekanisme chamber C/D/B/H (p. 34) tanpa menggambar panah eksternal A/B.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400">
                  <th className="py-1.5 pr-3 whitespace-nowrap">Mode</th>
                  <th className="py-1.5 pr-3">Klasifikasi</th>
                  <th className="py-1.5 pr-3">Mekanisme Supply / Chamber</th>
                  <th className="py-1.5">Return / Status Verifikasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {HOIST_MODE_FLOW_MATRIX.map((row) => (
                  <tr key={row.mode}>
                    <td className="py-2 pr-3 font-mono font-bold text-amber-300 align-top whitespace-nowrap">
                      {row.mode}
                    </td>
                    <td className={`py-2 pr-3 font-mono text-[11px] align-top whitespace-nowrap ${getClassificationColor(row.classification)}`}>
                      {row.classification}
                    </td>
                    <td className="py-2 pr-3 text-emerald-200 align-top leading-snug">{row.supplyPath}</td>
                    <td className="py-2 text-sky-200 align-top leading-snug">{row.returnPath}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-lg border border-slate-800 bg-[#0B1117] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-amber-300">
              Audit Pengukuran P2 &amp; Batas Keselamatan
            </h3>
            <span className="text-[11px] font-mono text-amber-300">
              {P2_MEASUREMENT_AUDIT.statusClassification}
            </span>
          </div>
          <div className="text-xs space-y-1.5 text-slate-300">
            <div>
              <strong className="text-slate-100">{P2_MEASUREMENT_AUDIT.portName}:</strong>{" "}
              {P2_MEASUREMENT_AUDIT.standardValues.join(" · ")}
            </div>
            <div className="text-slate-400">{P2_MEASUREMENT_AUDIT.testConditions}</div>
            <div className="text-slate-400">{P2_MEASUREMENT_AUDIT.auditNote}</div>
          </div>
          <div className="pt-2 border-t border-slate-800/80">
            <div className="text-[11px] font-semibold text-red-300 mb-1">
              Batas Keselamatan Pengujian Hidrolik (Wajib):
            </div>
            <ul className="space-y-1 text-[11px] text-slate-300 list-disc pl-4 leading-snug">
              {HYDRAULIC_SAFETY_BOUNDARIES.map((rule, idx) => (
                <li key={idx}>{rule}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* 3. Simulator Parameter & Source Classification Table */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Daftar Parameter Simulator &amp; Klasifikasi Sumber (Section 7)</span>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0B1117] text-xs font-semibold text-slate-400">
                <th className="py-2.5 px-3.5">Parameter</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Satuan</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Klasifikasi</th>
                <th className="py-2.5 px-3.5">Referensi Sumber / Rumus</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {SIMULATOR_PARAMETER_REGISTRY.map((param) => (
                <tr key={param.id} className="bg-[#0E151E]">
                  <td className="py-2.5 px-3.5 font-medium text-slate-100">
                    {param.name}
                  </td>
                  <td className="py-2.5 px-3.5 font-mono text-slate-300 whitespace-nowrap">
                    {param.unit}
                  </td>
                  <td className={`py-2.5 px-3.5 font-mono font-semibold whitespace-nowrap ${getClassificationColor(param.classification)}`}>
                    {param.classification}
                  </td>
                  <td className="py-2.5 px-3.5 text-slate-300">
                    {param.sourceOrFormulaRef}
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono text-slate-400 whitespace-nowrap">
                    {param.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
