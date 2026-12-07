import { useEffect, useState } from "react";
import { api, getToken } from "../../api.js";
import { Card, Empty, Spinner, Button, Badge } from "../../components/ui.jsx";

export default function StatsTab({ tournament }) {
  const [players, setPlayers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const data = await api.get(`/stats/tournament/${tournament._id}`);
    setPlayers(data.players);
    setTeams(data.teams);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tournament._id]);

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

  const scorers = players.filter((p) => p.goals > 0);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          variant="secondary"
          onClick={() =>
            download(`/stats/tournament/${tournament._id}/export/csv`, "player-stats.csv")
          }
        >
          Export player stats CSV
        </Button>
      </div>

      <Card title="Top scorers">
        {scorers.length === 0 ? (
          <Empty>No goals recorded yet. Add goal events on the Matches tab.</Empty>
        ) : (
          <ol className="space-y-2">
            {scorers.slice(0, 10).map((p) => (
              <li
                key={p.playerId}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 text-center text-sm font-bold text-slate-400">
                    {p.rank}
                  </span>
                  <div>
                    <div className="text-sm font-medium text-slate-800">{p.name}</div>
                    <div className="text-xs text-slate-500">{p.teamName}</div>
                  </div>
                </div>
                <Badge color="indigo">{p.goals} ⚽</Badge>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card title="Player statistics" className="overflow-x-auto">
        {players.length === 0 ? (
          <Empty>No player statistics yet.</Empty>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">Player</th>
                <th className="py-2 pr-2">Team</th>
                <th className="py-2 px-2 text-center">Goals</th>
                <th className="py-2 px-2 text-center">🟨</th>
                <th className="py-2 px-2 text-center">🟥</th>
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.playerId} className="border-b border-slate-50">
                  <td className="py-2 pr-2 text-slate-400">{p.rank}</td>
                  <td className="py-2 pr-2 font-medium text-slate-800">{p.name}</td>
                  <td className="py-2 pr-2 text-slate-600">{p.teamName}</td>
                  <td className="py-2 px-2 text-center font-semibold">{p.goals}</td>
                  <td className="py-2 px-2 text-center">{p.yellowCards}</td>
                  <td className="py-2 px-2 text-center">{p.redCards}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card title="Team statistics" className="overflow-x-auto">
        {teams.length === 0 ? (
          <Empty>No team statistics yet.</Empty>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-2">Team</th>
                <th className="py-2 px-2 text-center">Goals</th>
                <th className="py-2 px-2 text-center">🟨</th>
                <th className="py-2 px-2 text-center">🟥</th>
              </tr>
            </thead>
            <tbody>
              {teams.map((t) => (
                <tr key={t.teamId} className="border-b border-slate-50">
                  <td className="py-2 pr-2 font-medium text-slate-800">{t.teamName}</td>
                  <td className="py-2 px-2 text-center font-semibold">{t.goals}</td>
                  <td className="py-2 px-2 text-center">{t.yellowCards}</td>
                  <td className="py-2 px-2 text-center">{t.redCards}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
