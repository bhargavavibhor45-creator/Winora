import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { Button, Select, Badge, ErrorText } from "./ui.jsx";

// Player of the Match voting panel for a single match. Spectators vote while
// voting is open; organizers open/close voting and finalize the award.
export default function PlayerOfTheMatch({ match, teams, canManage, onChanged }) {
  const { user } = useAuth();
  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);
  const [votingOpen, setVotingOpen] = useState(match.votingOpen);
  const [potmName, setPotmName] = useState(match.playerOfTheMatchName || "");
  const [myVote, setMyVote] = useState(null);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // Candidate players are the rosters of both teams in the match.
  const candidates = [];
  for (const side of [match.homeTeam, match.awayTeam]) {
    const teamId = side?._id || side;
    const team = teams.find((t) => String(t._id) === String(teamId));
    if (team) {
      for (const p of team.players) {
        candidates.push({ id: p._id, name: p.name, team: team.name });
      }
    }
  }

  const load = useCallback(async () => {
    const data = await api.get(`/votes/match/${match._id}/results`);
    setResults(data.results);
    setTotal(data.total);
    setVotingOpen(data.votingOpen);
    setPotmName(data.playerOfTheMatchName || "");
    if (user) {
      try {
        const mine = await api.get(`/votes/match/${match._id}/mine`);
        setMyVote(mine.vote);
        if (mine.vote) setSelected(String(mine.vote.player));
      } catch {
        // ignore
      }
    }
  }, [match._id, user]);

  useEffect(() => {
    load();
  }, [load]);

  async function castVote() {
    setError(null);
    setBusy(true);
    try {
      await api.post(`/votes/match/${match._id}`, { player: selected });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleVoting() {
    setError(null);
    try {
      await api.put(`/votes/match/${match._id}/voting`, { open: !votingOpen });
      await load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function finalize() {
    setError(null);
    try {
      await api.put(`/votes/match/${match._id}/finalize`, {});
      await load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  const maxVotes = results[0]?.votes || 0;

  return (
    <div className="mt-2 rounded-lg bg-indigo-50/50 p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
          Player of the Match
        </span>
        {potmName ? (
          <Badge color="green">🏆 {potmName}</Badge>
        ) : votingOpen ? (
          <Badge color="amber">Voting open</Badge>
        ) : (
          <Badge>Voting closed</Badge>
        )}
      </div>

      {/* Results bars */}
      {results.length > 0 && (
        <ul className="mt-2 space-y-1">
          {results.map((r) => (
            <li key={r.player} className="text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-700">{r.playerName}</span>
                <span className="text-xs text-slate-500">{r.votes}</span>
              </div>
              <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-indigo-500"
                  style={{ width: maxVotes ? `${(r.votes / maxVotes) * 100}%` : "0%" }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {results.length === 0 && (
        <p className="mt-2 text-xs text-slate-500">No votes yet.</p>
      )}
      <p className="mt-1 text-xs text-slate-400">{total} total vote(s)</p>

      {/* Voting control for spectators */}
      {user && votingOpen && !potmName && (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <div className="w-52">
            <Select
              label={myVote ? "Change your vote" : "Vote"}
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
            >
              <option value="">— select a player —</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.team})
                </option>
              ))}
            </Select>
          </div>
          <Button variant="secondary" onClick={castVote} disabled={!selected || busy}>
            {myVote ? "Update vote" : "Vote"}
          </Button>
        </div>
      )}

      {/* Organizer controls */}
      {canManage && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="ghost" onClick={toggleVoting}>
            {votingOpen ? "Close voting" : "Open voting"}
          </Button>
          {!potmName && total > 0 && (
            <Button variant="secondary" onClick={finalize}>
              Finalize (vote leader)
            </Button>
          )}
        </div>
      )}

      <ErrorText>{error}</ErrorText>
    </div>
  );
}
