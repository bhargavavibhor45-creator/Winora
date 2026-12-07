import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { Card, Input, Spinner, Empty, Badge } from "../components/ui.jsx";

export default function Players() {
  const [players, setPlayers] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  async function load(query = "") {
    setLoading(true);
    const data = await api.get(`/players?q=${encodeURIComponent(query)}`);
    setPlayers(data.players);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  // Debounce the search so typing doesn't hammer the endpoint.
  useEffect(() => {
    const id = setTimeout(() => load(q), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-800">Players</h1>
      <Input
        placeholder="Search players by name"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      {loading ? (
        <Spinner />
      ) : players.length === 0 ? (
        <Empty>No players found.</Empty>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-2">Player</th>
                <th className="py-2 px-2 text-center">Teams</th>
                <th className="py-2 px-2 text-center">Goals</th>
                <th className="py-2 px-2 text-center">🟨</th>
                <th className="py-2 px-2 text-center">🟥</th>
                <th className="py-2 px-2 text-center">🏆 PotM</th>
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.key} className="border-b border-slate-50">
                  <td className="py-2 pr-2 font-medium text-indigo-700">
                    <Link to={`/players/${encodeURIComponent(p.name)}`} className="hover:underline">
                      {p.name}
                    </Link>
                  </td>
                  <td className="py-2 px-2 text-center">{p.appearances}</td>
                  <td className="py-2 px-2 text-center font-semibold">{p.goals}</td>
                  <td className="py-2 px-2 text-center">{p.yellowCards}</td>
                  <td className="py-2 px-2 text-center">{p.redCards}</td>
                  <td className="py-2 px-2 text-center">{p.potm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
