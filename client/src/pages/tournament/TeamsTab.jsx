import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { Button, Input, Card, Empty, ErrorText, Spinner, Badge } from "../../components/ui.jsx";
import FormationBuilder from "../../components/FormationBuilder.jsx";

export default function TeamsTab({ tournament, canManage, onChange }) {
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [builderFor, setBuilderFor] = useState(null);

  async function load() {
    setLoading(true);
    const data = await api.get(`/teams/tournament/${tournament._id}`);
    setTeams(data.teams);
    setLoading(false);
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [tournament._id]);

  async function addTeam(e) {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/teams", { name, tournament: tournament._id });
      setName("");
      await load();
      onChange?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeTeam(id) {
    setError(null);
    try {
      await api.del(`/teams/${id}`);
      await load();
      onChange?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function addPlayer(teamId, playerName, position) {
    if (!playerName) return;
    await api.post(`/teams/${teamId}/players`, { name: playerName, position });
    await load();
  }

  if (loading) return <Spinner />;

  const locked = tournament.fixturesGenerated;

  return (
    <div className="space-y-4">
      {canManage && !locked && (
        <Card>
          <form onSubmit={addTeam} className="flex items-end gap-3">
            <div className="flex-1">
              <Input label="Team name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <Button type="submit">Register team</Button>
          </form>
          <ErrorText>{error}</ErrorText>
        </Card>
      )}
      {canManage && locked && (
        <p className="text-sm text-amber-600">Fixtures are generated. Teams are locked.</p>
      )}

      {teams.length === 0 ? (
        <Empty>No teams registered yet.</Empty>
      ) : (
        <div className="space-y-3">
          {teams.map((team) => (
            <Card key={team._id}>
              <div className="flex items-center justify-between">
                <button
                  className="text-left font-semibold text-slate-800"
                  onClick={() => setExpanded(expanded === team._id ? null : team._id)}
                >
                  {team.name}{" "}
                  <span className="text-xs font-normal text-slate-400">
                    ({team.players.length} players)
                  </span>
                </button>
                {canManage && !locked && (
                  <Button variant="danger" onClick={() => removeTeam(team._id)}>Remove</Button>
                )}
              </div>

              {expanded === team._id && (
                <div className="mt-3 border-t border-slate-100 pt-3">
                  {team.players.length === 0 ? (
                    <p className="text-sm text-slate-500">No players added.</p>
                  ) : (
                    <ul className="space-y-1 text-sm">
                      {team.players.map((p) => (
                        <li key={p._id} className="flex justify-between">
                          <span className="flex items-center gap-2">
                            {p.jerseyNumber ? (
                              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                                {p.jerseyNumber}
                              </span>
                            ) : null}
                            {p.name}
                            {p.starter && <Badge color="green">XI</Badge>}
                          </span>
                          <span className="text-slate-400">{p.position}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {canManage && <PlayerForm onAdd={(n, pos) => addPlayer(team._id, n, pos)} />}

                  {canManage && team.players.length > 0 && (
                    <div className="mt-3">
                      <Button
                        variant="ghost"
                        onClick={() => setBuilderFor(builderFor === team._id ? null : team._id)}
                      >
                        {builderFor === team._id ? "Hide lineup builder" : "Build lineup / formation"}
                      </Button>
                      {builderFor === team._id && (
                        <div className="mt-2">
                          <FormationBuilder team={team} onSaved={load} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function PlayerForm({ onAdd }) {
  const [name, setName] = useState("");
  const [position, setPosition] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onAdd(name, position);
        setName("");
        setPosition("");
      }}
      className="mt-3 flex items-end gap-2"
    >
      <Input placeholder="Player name" value={name} onChange={(e) => setName(e.target.value)} />
      <Input placeholder="Position" value={position} onChange={(e) => setPosition(e.target.value)} />
      <Button type="submit" variant="secondary">Add</Button>
    </form>
  );
}
