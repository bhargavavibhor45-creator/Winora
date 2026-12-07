import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";
import { Card, Spinner, Empty, Badge } from "../components/ui.jsx";

function StatBox({ label, value, accent }) {
  return (
    <div className="rounded-xl bg-white p-4 text-center shadow-sm ring-1 ring-slate-200">
      <div className={`text-2xl font-bold ${accent || "text-slate-800"}`}>{value}</div>
      <div className="mt-1 text-xs uppercase tracking-wide text-slate-500">{label}</div>
    </div>
  );
}

export default function PlayerProfile() {
  const { name } = useParams();
  const [player, setPlayer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get(`/players/${encodeURIComponent(name)}`)
      .then((d) => active && setPlayer(d.player))
      .catch(() => active && setNotFound(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [name]);

  if (loading) return <Spinner />;
  if (notFound || !player) return <Empty>Player not found.</Empty>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-100 text-2xl font-bold text-indigo-700">
          {player.name[0]?.toUpperCase()}
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{player.name}</h1>
          <p className="text-sm text-slate-500">
            {player.appearances} team registration(s) across tournaments
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatBox label="Goals" value={player.goals} accent="text-indigo-600" />
        <StatBox label="Yellow cards" value={player.yellowCards} accent="text-amber-500" />
        <StatBox label="Red cards" value={player.redCards} accent="text-red-600" />
        <StatBox label="Player of the Match" value={player.potm} accent="text-green-600" />
      </div>

      <Card title="Career history">
        <ul className="divide-y divide-slate-100">
          {player.teams.map((t) => (
            <li key={`${t.tournamentId}-${t.teamId}`} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <Link
                  to={`/tournaments/${t.tournamentId}`}
                  className="text-sm font-medium text-indigo-700 hover:underline"
                >
                  {t.tournamentName}
                </Link>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>{t.teamName}</span>
                  {t.position && <Badge>{t.position}</Badge>}
                  {t.sport && <span>{t.sport}</span>}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3 text-xs text-slate-600">
                <span title="Goals">⚽ {t.goals}</span>
                <span title="Yellow cards">🟨 {t.yellowCards}</span>
                <span title="Red cards">🟥 {t.redCards}</span>
                {t.potm > 0 && <span title="Player of the Match">🏆 {t.potm}</span>}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
