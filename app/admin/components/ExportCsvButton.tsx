"use client";

// Triggers a client-side CSV download of whatever attempts are currently
// displayed/filtered.

import type { Attempt } from "@/types/index";

export interface ExportCsvButtonProps {
  attempts: Attempt[];
}

function escapeCsvField(value: string | number | boolean): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(attempts: Attempt[]): string {
  const header = [
    "student_name",
    "student_email",
    "score",
    "total",
    "percentage",
    "timed_out",
    "finished_at",
  ].join(",");

  const rows = attempts.map((a) =>
    [
      a.student_name,
      a.student_email,
      a.score,
      a.total,
      a.percentage,
      a.timed_out,
      a.finished_at,
    ]
      .map(escapeCsvField)
      .join(",")
  );

  return [header, ...rows].join("\n");
}

function toMarksOnlyCsv(attempts: Attempt[]): string {
  const header = ["student_email", "score", "total", "percentage"].join(",");

  const rows = attempts.map((a) =>
    [a.student_email, a.score, a.total, a.percentage]
      .map(escapeCsvField)
      .join(",")
  );

  return [header, ...rows].join("\n");
}

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ExportCsvButton({ attempts }: ExportCsvButtonProps) {
  const handleFullExport = () => {
    downloadCsv(toCsv(attempts), "attempts.csv");
  };

  const handleMarksOnlyExport = () => {
    downloadCsv(toMarksOnlyCsv(attempts), "attempts-email-marks.csv");
  };

  return (
    <div className="export-csv-group">
      <button onClick={handleFullExport}>Export CSV</button>
      <button onClick={handleMarksOnlyExport} className="btn-secondary">
        Export CSV (email + marks only)
      </button>
    </div>
  );
}
