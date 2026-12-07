import { useEffect, useState } from "react";
import { api, getToken } from "../../api.js";
import { Card, Empty, Spinner, Button } from "../../components/ui.jsx";

export default function StandingsTab({ tournament }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const data = await api.get(`/standings/${tournament._id}`);
    setRows(data.standings);
    setLoading(false);
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [tournament._id]);

  // Downloads use a Blob so the Authorization header is not needed (these
  // routes are public), but we keep the same origin via the dev proxy.
  async function download(path, filename) {
    const res = await fetch(`/api${path}`, {
      headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) return <Spinner />;

  const isKnockout = tournament.format === "knockout";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={() => download(`/standings/${tournament._id}/export/csv`, "standings.csv")}>
          Export standings CSV
        </Button>
        <Button variant="secondary" onClick={() => download(`/standings/${tournament._id}/export/fixtures.pdf`, "fixtures.pdf")}>
          Export fixtures PDF
        </Button>
      </div>

      {isKnockout && (
        <p className="text-sm text-slate-500">
          This is a knockout tournament. The table below reflects any completed group-style
          results; the bracket progresses on the Matches tab.
        </p>
      )}

      {rows.length === 0 ? (
        <Empty>No standings yet.</Empty>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">Team</th>
                <th className="py-2 px-2 text-center">P</th>
                <th className="py-2 px-2 text-center">W</th>
                <th className="py-2 px-2 text-center">D</th>
                <th className="py-2 px-2 text-center">L</th>
                <th className="py-2 px-2 text-center">GF</th>
                <th className="py-2 px-2 text-center">GA</th>
                <th className="py-2 px-2 text-center">GD</th>
                <th className="py-2 pl-2 text-center font-semibold">Pts</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.team} className="border-b border-slate-50">
                  <td className="py-2 pr-2 text-slate-400">{r.rank}</td>
                  <td className="py-2 pr-2 font-medium text-slate-800">{r.teamName}</td>
                  <td className="py-2 px-2 text-center">{r.played}</td>
                  <td className="py-2 px-2 text-center">{r.won}</td>
                  <td className="py-2 px-2 text-center">{r.drawn}</td>
                  <td className="py-2 px-2 text-center">{r.lost}</td>
                  <td className="py-2 px-2 text-center">{r.goalsFor}</td>
                  <td className="py-2 px-2 text-center">{r.goalsAgainst}</td>
                  <td className="py-2 px-2 text-center">{r.goalDiff}</td>
                  <td className="py-2 pl-2 text-center font-bold text-slate-900">{r.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
