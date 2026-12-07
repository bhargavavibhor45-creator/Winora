import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { Card, Spinner, Badge, StatusBadge, Button, Select } from "../components/ui.jsx";
import TeamsTab from "./tournament/TeamsTab.jsx";
import MatchesTab from "./tournament/MatchesTab.jsx";
import StandingsTab from "./tournament/StandingsTab.jsx";
import StatsTab from "./tournament/StatsTab.jsx";
import BracketTab from "./tournament/BracketTab.jsx";
import AnnouncementsTab from "./tournament/AnnouncementsTab.jsx";
import FollowButton from "../components/FollowButton.jsx";
const STATUSES = ["draft", "registration", "ongoing", "completed"];

export default function TournamentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [tournament, setTournament] = useState(null);
  const [teamCount, setTeamCount] = useState(0);
  const [tab, setTab] = useState("Teams");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const data = await api.get(`/tournaments/${id}`);
    setTournament(data.tournament);
    setTeamCount(data.teamCount);
    setLoading(false);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;
  if (!tournament) return <p className="text-slate-500">Tournament not found.</p>;

  // Show the Bracket tab only for formats that have a knockout bracket.
  const hasBracket =
    tournament.format === "knockout" || tournament.format === "group-knockout";
  const TABS = [
    "Teams",
    "Matches",
    ...(hasBracket ? ["Bracket"] : []),
    "Standings",
    "Stats",
    "Announcements",
  ];

  const organizerId = tournament.organizer?._id || tournament.organizer;
  const canManage =
    user && (user.role === "admin" || String(organizerId) === String(user._id));

  async function updateStatus(status) {
    await api.put(`/tournaments/${id}`, { status });
    await load();
  }

  async function remove() {
    if (!confirm("Delete this tournament and all its data?")) return;
    await api.del(`/tournaments/${id}`);
    navigate("/");
  }

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-800">{tournament.name}</h1>
              <StatusBadge status={tournament.status} />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge>{tournament.sport}</Badge>
              <Badge color="indigo">{tournament.format}</Badge>
              {tournament.venue && <Badge>{tournament.venue}</Badge>}
              <Badge>{teamCount} / {tournament.maxTeams} teams</Badge>
            </div>
          </div>
          <div className="flex items-end gap-2">
            {user && <FollowButton tournamentId={id} />}
            {canManage && (
              <>
                <Select value={tournament.status} onChange={(e) => updateStatus(e.target.value)}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
                <Button variant="danger" onClick={remove}>Delete</Button>
              </>
            )}
          </div>
        </div>
      </Card>

      <div className="flex gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium transition ${tab === t
              ? "border-b-2 border-indigo-600 text-indigo-700"
              : "text-slate-500 hover:text-slate-700"
              }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Teams" && <TeamsTab tournament={tournament} canManage={canManage} onChange={load} />}
      {tab === "Matches" && <MatchesTab tournament={tournament} canManage={canManage} onChange={load} />}
      {tab === "Bracket" && <BracketTab tournament={tournament} />}
      {tab === "Standings" && <StandingsTab tournament={tournament} />}
      {tab === "Stats" && <StatsTab tournament={tournament} />}
      {tab === "Announcements" && <AnnouncementsTab tournament={tournament} canManage={canManage} />}
    </div>
  );
}
