// Reusable table for listing attempts, used by the per-quiz attempts page.

import type { Attempt } from "@/types/index";

export interface AttemptsTableProps {
  attempts: Attempt[];
}

export default function AttemptsTable({ attempts }: AttemptsTableProps) {
  return (
    <div className="admin-table-scroll">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Score</th>
            <th>%</th>
            <th>Timed out</th>
            <th>Finished at</th>
          </tr>
        </thead>
        <tbody>
          {attempts.map((a) => (
            <tr key={a.$id}>
              <td>{a.student_name}</td>
              <td>{a.student_email}</td>
              <td>
                {a.score}/{a.total}
              </td>
              <td>{a.percentage.toFixed(1)}</td>
              <td>{a.timed_out ? "Yes" : "No"}</td>
              <td>{a.finished_at}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
