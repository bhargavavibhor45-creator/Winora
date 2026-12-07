import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api.js";
import {
  Button,
  Card,
  Empty,
  Input,
  Select,
  Spinner,
  StatusBadge,
  Badge,
  ErrorText,
} from "../../components/ui.jsx";
import PlayerOfTheMatch from "../../components/PlayerOfTheMatch.jsx";

const EVENT_TYPES = [
  { value: "goal", label: "Goal ⚽" },
  { value: "yellow_card", label: "Yellow card 🟨" },
  { value: "red_card", label: "Red card 🟥" },
  { value: "substitution", label: "Substitution 🔁" },
];

const EVENT_ICON = {
  goal: "⚽",
  yellow_card: "🟨",
  red_card: "🟥",
  substitution: "🔁",
};

export default function MatchesTab({ tournament, canManage, onChange }) {
  const [matches, setMatches] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const pollRef = useRef(null);

  const load = useCallback(async () => {
    const data = await api.get(`/matches/tournament/${tournament._id}`);
    setMatches(data.matches);
    setLoading(false);
  }, [tournament._id]);

  // Rosters are needed to populate player dropdowns in the event editor.
  const loadTeams = useCallback(async () => {
    const data = await api.get(`/teams/tournament/${tournament._id}`);
    setTeams(data.teams);
  }, [tournament._id]);

  useEffect(() => {
    load();
    loadTeams();
    // Poll for live score updates every 10s (no websockets).
    pollRef.current = setInterval(load, 10000);
    return () => clearInterval(pollRef.current);
  }, [load, loadTeams]);

  async function generate() {
    setError(null);
    try {
      await api.post(`/fixtures/generate/${tournament._id}`);
      await load();
      onChange?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function resetFixtures() {
    setError(null);
    try {
      await api.del(`/fixtures/${tournament._id}`);
      await load();
      onChange?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function generateKnockout() {
    setError(null);
    try {
      await api.post(`/fixtures/generate-knockout/${tournament._id}`);
      await load();
      onChange?.();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <Spinner />;

  const schedulerPanel = canManage ? (
    <SchedulerPanel
      tournament={tournament}
      onScheduled={load}
      onError={setError}
    />
  ) : null;

  if (matches.length === 0) {
    return (
      <div className="space-y-4">
        {canManage && (
          <Card>
            <p className="mb-3 text-sm text-slate-600">
              No fixtures yet. Generate them from the registered teams.
            </p>
            <Button onClick={generate}>Generate fixtures</Button>
            <ErrorText>{error}</ErrorText>
          </Card>
        )}
        {!canManage && <Empty>Fixtures have not been generated yet.</Empty>}
      </div>
    );
  }

  const isGroupKnockout = tournament.format === "group-knockout";
  const groupMatches = matches.filter((m) => m.phase === "group");
  const knockoutMatches = matches.filter((m) => m.phase === "knockout");
  const leagueMatches = matches.filter((m) => m.phase === "league" || !m.phase);

  // Group-stage matches grouped by their group label.
  const groupLabels = [...new Set(groupMatches.map((m) => m.group))].sort();

  function renderByRound(list, keyPrefix) {
    const rounds = [...new Set(list.map((m) => m.round))].sort((a, b) => a - b);
    return rounds.map((round) => (
      <Card key={`${keyPrefix}-${round}`} title={`Round ${round}`}>
        <div className="space-y-2">
          {list
            .filter((m) => m.round === round)
            .map((m) => (
              <MatchRow key={m._id} match={m} teams={teams} canManage={canManage} onSaved={load} />
            ))}
        </div>
      </Card>
    ));
  }

  // Whether every group match is finished (gates the knockout generation).
  const groupComplete =
    groupMatches.length > 0 &&
    groupMatches.every((m) => m.status === "completed" || m.isBye);

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <Button variant="danger" onClick={resetFixtures}>Reset fixtures</Button>
        </div>
      )}
      {schedulerPanel}
      <ErrorText>{error}</ErrorText>

      {isGroupKnockout ? (
        <>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Group stage
          </h3>
          {groupLabels.map((label) => (
            <Card key={`group-${label}`} title={`Group ${label}`}>
              <div className="space-y-2">
                {groupMatches
                  .filter((m) => m.group === label)
                  .sort((a, b) => a.round - b.round || a.slot - b.slot)
                  .map((m) => (
                    <MatchRow
                      key={m._id}
                      match={m}
                      teams={teams}
                      canManage={canManage}
                      onSaved={load}
                    />
                  ))}
              </div>
            </Card>
          ))}

          {canManage && !tournament.knockoutGenerated && (
            <Card>
              <p className="mb-3 text-sm text-slate-600">
                {groupComplete
                  ? "All group matches are complete. Generate the knockout phase from the group standings."
                  : "Complete every group match to unlock the knockout phase."}
              </p>
              <Button onClick={generateKnockout} disabled={!groupComplete}>
                Generate knockout phase
              </Button>
            </Card>
          )}

          {knockoutMatches.length > 0 && (
            <>
              <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-slate-500">
                Knockout stage
              </h3>
              {renderByRound(knockoutMatches, "ko")}
            </>
          )}
        </>
      ) : (
        renderByRound(leagueMatches, "league")
      )}
    </div>
  );
}

function MatchRow({ match, teams, canManage, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [home, setHome] = useState(match.homeScore);
  const [away, setAway] = useState(match.awayScore);
  const [error, setError] = useState(null);
  const [showTimeline, setShowTimeline] = useState(false);

  const homeName = match.homeTeam?.name || (match.isBye ? "BYE" : "TBD");
  const awayName = match.awayTeam?.name || (match.isBye ? "BYE" : "TBD");
  const canScore = canManage && !match.isBye && match.homeTeam && match.awayTeam;
  const events = [...(match.events || [])].sort((a, b) => a.minute - b.minute);

  async function saveLive() {
    setError(null);
    try {
      await api.put(`/matches/${match._id}/score`, { homeScore: Number(home), awayScore: Number(away) });
      await onSaved();
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveResult() {
    setError(null);
    try {
      await api.put(`/matches/${match._id}/result`, { homeScore: Number(home), awayScore: Number(away) });
      setEditing(false);
      await onSaved();
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeEvent(eventId) {
    setError(null);
    try {
      await api.del(`/matches/${match._id}/events/${eventId}`);
      await onSaved();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="rounded-lg border border-slate-100 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-1 items-center justify-between">
          <span className="font-medium text-slate-700">{homeName}</span>
          <span className="px-3 font-bold text-slate-800">
            {match.isBye ? "BYE" : `${match.homeScore} - ${match.awayScore}`}
          </span>
          <span className="font-medium text-slate-700">{awayName}</span>
        </div>
        <div className="flex items-center gap-2">
          {!match.isBye && match.homeTeam && match.awayTeam && (
            <Link
              to={`/matches/${match._id}/live`}
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              Live ↗
            </Link>
          )}
          <StatusBadge status={match.status} />
        </div>
      </div>

      {(match.scheduledAt || match.venue) && !match.isBye && (
        <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-400">
          {match.scheduledAt && (
            <span>🕑 {new Date(match.scheduledAt).toLocaleString()}</span>
          )}
          {match.venue && <span>📍 {match.venue}</span>}
        </div>
      )}

      {!match.isBye && (events.length > 0 || canScore) && (
        <div className="mt-2">
          <button
            onClick={() => setShowTimeline((s) => !s)}
            className="text-xs font-medium text-indigo-600 hover:underline"
          >
            {showTimeline ? "Hide" : "Show"} timeline ({events.length})
          </button>
        </div>
      )}

      {showTimeline && (
        <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
          {events.length === 0 ? (
            <p className="text-xs text-slate-400">No events recorded.</p>
          ) : (
            events.map((ev) => {
              const teamName =
                String(ev.team) === String(match.homeTeam?._id || match.homeTeam)
                  ? homeName
                  : awayName;
              return (
                <div
                  key={ev._id}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <span className="flex items-center gap-2">
                    <span className="w-8 text-right text-xs text-slate-400">
                      {ev.minute ? `${ev.minute}'` : "—"}
                    </span>
                    <span>{EVENT_ICON[ev.type] || "•"}</span>
                    <span className="text-slate-700">
                      {ev.playerName || "Unknown"}
                      {ev.type === "substitution" && ev.relatedPlayerName
                        ? ` → ${ev.relatedPlayerName}`
                        : ""}
                    </span>
                    <Badge>{teamName}</Badge>
                  </span>
                  {canManage && (
                    <button
                      onClick={() => removeEvent(ev._id)}
                      className="text-xs text-red-500 hover:underline"
                    >
                      remove
                    </button>
                  )}
                </div>
              );
            })
          )}
          {canScore && (
            <EventForm match={match} teams={teams} onAdded={onSaved} onError={setError} />
          )}
          <PlayerOfTheMatch
            match={match}
            teams={teams}
            canManage={canManage}
            onChanged={onSaved}
          />
        </div>
      )}

      {canScore && (
        <div className="mt-3 border-t border-slate-100 pt-3">
          {editing ? (
            <div className="flex flex-wrap items-end gap-2">
              <Input className="w-20" type="number" min={0} label="Home" value={home} onChange={(e) => setHome(e.target.value)} />
              <Input className="w-20" type="number" min={0} label="Away" value={away} onChange={(e) => setAway(e.target.value)} />
              <Button variant="secondary" onClick={saveLive}>Save live</Button>
              <Button onClick={saveResult}>Finalize</Button>
              <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
          ) : (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              {match.status === "completed" ? "Edit result" : "Enter score"}
            </Button>
          )}
          <ErrorText>{error}</ErrorText>
        </div>
      )}
    </div>
  );
}

// Inline editor to add a timeline event to a match.
function EventForm({ match, teams, onAdded, onError }) {
  const [type, setType] = useState("goal");
  const [teamId, setTeamId] = useState(match.homeTeam?._id || match.homeTeam || "");
  const [playerId, setPlayerId] = useState("");
  const [relatedPlayerId, setRelatedPlayerId] = useState("");
  const [minute, setMinute] = useState("");
  const [busy, setBusy] = useState(false);

  const homeId = match.homeTeam?._id || match.homeTeam;
  const awayId = match.awayTeam?._id || match.awayTeam;
  const homeName = match.homeTeam?.name || "Home";
  const awayName = match.awayTeam?.name || "Away";

  const roster = teams.find((t) => String(t._id) === String(teamId))?.players || [];

  async function submit(e) {
    e.preventDefault();
    onError?.(null);
    setBusy(true);
    try {
      await api.post(`/matches/${match._id}/events`, {
        type,
        team: teamId,
        player: playerId || undefined,
        relatedPlayer: type === "substitution" ? relatedPlayerId || undefined : undefined,
        minute: minute ? Number(minute) : 0,
      });
      setPlayerId("");
      setRelatedPlayerId("");
      setMinute("");
      await onAdded();
    } catch (err) {
      onError?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-2 flex flex-wrap items-end gap-2 rounded-lg bg-slate-50 p-2">
      <div className="w-36">
        <Select label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          {EVENT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </Select>
      </div>
      <div className="w-36">
        <Select
          label="Team"
          value={teamId}
          onChange={(e) => {
            setTeamId(e.target.value);
            setPlayerId("");
            setRelatedPlayerId("");
          }}
        >
          <option value={homeId}>{homeName}</option>
          <option value={awayId}>{awayName}</option>
        </Select>
      </div>
      <div className="w-40">
        <Select
          label={type === "substitution" ? "Off" : "Player"}
          value={playerId}
          onChange={(e) => setPlayerId(e.target.value)}
        >
          <option value="">— select —</option>
          {roster.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </Select>
      </div>
      {type === "substitution" && (
        <div className="w-40">
          <Select label="On" value={relatedPlayerId} onChange={(e) => setRelatedPlayerId(e.target.value)}>
            <option value="">— select —</option>
            {roster.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
      )}
      <Input className="w-20" type="number" min={0} label="Minute" value={minute} onChange={(e) => setMinute(e.target.value)} />
      <Button type="submit" variant="secondary" disabled={busy}>
        {busy ? "Adding..." : "Add event"}
      </Button>
    </form>
  );
}

// Auto-scheduler control panel. Collects scheduling constraints and calls the
// schedule endpoint, which assigns kickoff times and venues to all matches.
function SchedulerPanel({ tournament, onScheduled, onError }) {
  const [open, setOpen] = useState(false);
  const [venues, setVenues] = useState(tournament.venue || "Main Venue");
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [restHours, setRestHours] = useState(24);
  const [matchesPerDay, setMatchesPerDay] = useState(4);
  const [slotMinutes, setSlotMinutes] = useState(120);
  const [firstSlotHour, setFirstSlotHour] = useState(10);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  async function run() {
    onError?.(null);
    setNote(null);
    setBusy(true);
    try {
      const data = await api.post(`/fixtures/schedule/${tournament._id}`, {
        venues: venues.split(",").map((v) => v.trim()).filter(Boolean),
        startDate: new Date(`${startDate}T00:00:00`).toISOString(),
        restHours: Number(restHours),
        matchesPerDay: Number(matchesPerDay),
        slotMinutes: Number(slotMinutes),
        firstSlotHour: Number(firstSlotHour),
      });
      setNote(`Scheduled ${data.scheduled} match(es).`);
      await onScheduled();
    } catch (err) {
      onError?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-700">Smart fixture scheduler</span>
        <Button variant="ghost" onClick={() => setOpen((o) => !o)}>
          {open ? "Hide" : "Configure"}
        </Button>
      </div>
      {open && (
        <div className="mt-3 space-y-3">
          <Input
            label="Venues (comma-separated)"
            value={venues}
            onChange={(e) => setVenues(e.target.value)}
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Input label="Start date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <Input label="Rest between matches (hours)" type="number" min={0} value={restHours} onChange={(e) => setRestHours(e.target.value)} />
            <Input label="Matches per day (per venue)" type="number" min={1} value={matchesPerDay} onChange={(e) => setMatchesPerDay(e.target.value)} />
            <Input label="Slot length (minutes)" type="number" min={30} value={slotMinutes} onChange={(e) => setSlotMinutes(e.target.value)} />
            <Input label="First slot hour (0-23)" type="number" min={0} max={23} value={firstSlotHour} onChange={(e) => setFirstSlotHour(e.target.value)} />
          </div>
          <div className="flex items-center gap-3">
            <Button onClick={run} disabled={busy}>
              {busy ? "Scheduling..." : "Auto-schedule matches"}
            </Button>
            {note && <span className="text-sm text-green-600">{note}</span>}
          </div>
          <p className="text-xs text-slate-400">
            Assigns kickoff times and venues so no team plays without the chosen rest period and
            no venue is double-booked.
          </p>
        </div>
      )}
    </Card>
  );
}
