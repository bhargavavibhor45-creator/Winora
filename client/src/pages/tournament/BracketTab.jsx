import { useCallback, useEffect, useState } from "react";
import { api } from "../../api.js";
import { Card, Empty, Spinner } from "../../components/ui.jsx";

// Visual knockout bracket. Renders one column per round; within a round,
// matches are laid out top-to-bottom by slot. Works for a plain knockout
// tournament (phase "league") and the knockout phase of a group-knockout
// tournament (phase "knockout").
export default function BracketTab({ tournament }) {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const data = await api.get(`/matches/tournament/${tournament._id}`);
    setMatches(data.matches);
    setLoading(false);
  }, [tournament._id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Spinner />;

  // Select the knockout matches depending on format.
  const knockout =
    tournament.format === "group-knockout"
      ? matches.filter((m) => m.phase === "knockout")
      : matches.filter((m) => m.phase === "league" || !m.phase);

  if (knockout.length === 0) {
    return (
      <Empty>
        {tournament.format === "group-knockout"
          ? "The knockout bracket appears once the knockout phase is generated."
          : "No bracket yet. Generate knockout fixtures on the Matches tab."}
      </Empty>
    );
  }

  const rounds = [...new Set(knockout.map((m) => m.round))].sort((a, b) => a - b);
  const roundName = (round, total) => {
    const fromEnd = total - round; // 0 = final, 1 = semis, ...
    if (fromEnd === 0) return "Final";
    if (fromEnd === 1) return "Semi-finals";
    if (fromEnd === 2) return "Quarter-finals";
    return `Round ${round}`;
  };

  return (
    <Card className="overflow-x-auto">
      <div className="flex gap-6">
        {rounds.map((round) => {
          const roundMatches = knockout
            .filter((m) => m.round === round)
            .sort((a, b) => a.slot - b.slot);
          return (
            <div key={round} className="flex min-w-[220px] flex-col justify-around gap-4">
              <div className="text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                {roundName(round, rounds.length)}
              </div>
              {roundMatches.map((m) => (
                <BracketMatch key={m._id} match={m} />
              ))}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function BracketMatch({ match }) {
  const homeName = match.homeTeam?.name || (match.isBye ? "BYE" : "TBD");
  const awayName = match.awayTeam?.name || (match.isBye ? "BYE" : "TBD");

  const winnerId = match.winner && match.winner !== "draw" ? String(match.winner) : null;
  const homeId = String(match.homeTeam?._id || match.homeTeam || "");
  const awayId = String(match.awayTeam?._id || match.awayTeam || "");
  const homeWon = winnerId && winnerId === homeId;
  const awayWon = winnerId && winnerId === awayId;

  const side = (name, score, won) => (
    <div
      className={`flex items-center justify-between px-3 py-1.5 text-sm ${
        won ? "font-bold text-slate-900" : "text-slate-600"
      }`}
    >
      <span className="truncate">{name}</span>
      {!match.isBye && <span className="ml-2 tabular-nums">{score}</span>}
    </div>
  );

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      {side(homeName, match.homeScore, homeWon)}
      <div className="border-t border-slate-100" />
      {side(awayName, match.awayScore, awayWon)}
    </div>
  );
}
