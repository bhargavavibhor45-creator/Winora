import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getSocket, joinTournament } from "../socket.js";
import { Card, Spinner, Empty, Badge, StatusBadge, Button, Input, ErrorText } from "../components/ui.jsx";

const EVENT_ICON = {
  goal: "⚽",
  yellow_card: "🟨",
  red_card: "🟥",
  substitution: "🔁",
};

export default function LiveMatch() {
  const { id } = useParams();
  const { user } = useAuth();
  const [match, setMatch] = useState(null);
  const [tournament, setTournament] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [live, setLive] = useState(false);
  const feedRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const data = await api.get(`/matches/${id}`);
      setMatch(data.match);
      // Load the parent tournament for naming + management checks.
      const tid = data.match.tournament;
      const t = await api.get(`/tournaments/${tid}`);
      setTournament(t.tournament);
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Subscribe to realtime updates for this match's tournament.
  useEffect(() => {
    if (!match) return;
    const socket = getSocket();
    const leave = joinTournament(match.tournament);
    setLive(socket.connected);

    const onConnect = () => setLive(true);
    const onDisconnect = () => setLive(false);

    const applyIfThisMatch = (payload, fn) => {
      if (String(payload.matchId) !== String(id)) return;
      setMatch((prev) => (prev ? fn(prev) : prev));
    };

    const onScore = (p) =>
      applyIfThisMatch(p, (m) => ({ ...m, homeScore: p.homeScore, awayScore: p.awayScore, status: p.status }));
    const onStatus = (p) => applyIfThisMatch(p, (m) => ({ ...m, status: p.status }));
    const onResult = (p) =>
      applyIfThisMatch(p, (m) => ({ ...m, homeScore: p.homeScore, awayScore: p.awayScore, status: p.status, winner: p.winner }));
    const onEvent = (p) =>
      applyIfThisMatch(p, (m) => ({ ...m, events: [...(m.events || []), p.event] }));
    const onEventRemoved = (p) =>
      applyIfThisMatch(p, (m) => ({ ...m, events: (m.events || []).filter((e) => String(e._id) !== String(p.eventId)) }));
    const onCommentary = (p) =>
      applyIfThisMatch(p, (m) => ({ ...m, commentary: [...(m.commentary || []), p.commentary] }));

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("match:score", onScore);
    socket.on("match:status", onStatus);
    socket.on("match:result", onResult);
    socket.on("match:event", onEvent);
    socket.on("match:event_removed", onEventRemoved);
    socket.on("match:commentary", onCommentary);

    return () => {
      leave();
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("match:score", onScore);
      socket.off("match:status", onStatus);
      socket.off("match:result", onResult);
      socket.off("match:event", onEvent);
      socket.off("match:event_removed", onEventRemoved);
      socket.off("match:commentary", onCommentary);
    };
  }, [match?.tournament, id]);

  if (loading) return <Spinner />;
  if (notFound || !match) return <Empty>Match not found.</Empty>;

  const homeName = match.homeTeam?.name || "TBD";
  const awayName = match.awayTeam?.name || "TBD";
  const canManage =
    user &&
    tournament &&
    (user.role === "admin" ||
      String(tournament.organizer?._id || tournament.organizer) === String(user._id));

  // Merge events + commentary into one chronological feed.
  const feed = [
    ...(match.events || []).map((e) => ({
      kind: "event",
      minute: e.minute,
      icon: EVENT_ICON[e.type] || "•",
      text: `${e.playerName || "Unknown"}${
        e.type === "substitution" && e.relatedPlayerName ? ` → ${e.relatedPlayerName}` : ""
      }`,
      ts: e.createdAt,
      id: `e-${e._id}`,
    })),
    ...(match.commentary || []).map((c) => ({
      kind: "comment",
      minute: c.minute,
      icon: "🎙️",
      text: c.text,
      ts: c.createdAt,
      id: `c-${c._id}`,
    })),
  ].sort((a, b) => (a.minute || 0) - (b.minute || 0) || new Date(a.ts) - new Date(b.ts));

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        {tournament && (
          <Link to={`/tournaments/${tournament._id}`} className="text-sm text-indigo-600 hover:underline">
            ← {tournament.name}
          </Link>
        )}
        <Badge color={live ? "green" : "slate"}>{live ? "● Live" : "○ Offline"}</Badge>
      </div>

      {/* Scoreboard */}
      <Card>
        <div className="flex items-center justify-between">
          <div className="flex-1 text-center">
            <div className="text-sm font-medium text-slate-500">{homeName}</div>
            <div className="text-5xl font-bold text-slate-900">{match.homeScore}</div>
          </div>
          <div className="px-4 text-center">
            <StatusBadge status={match.status} />
          </div>
          <div className="flex-1 text-center">
            <div className="text-sm font-medium text-slate-500">{awayName}</div>
            <div className="text-5xl font-bold text-slate-900">{match.awayScore}</div>
          </div>
        </div>
        {match.playerOfTheMatchName && (
          <div className="mt-3 text-center">
            <Badge color="green">🏆 Player of the Match: {match.playerOfTheMatchName}</Badge>
          </div>
        )}
      </Card>

      {canManage && <LiveControls match={match} onChanged={load} />}

      {/* Live feed */}
      <Card title="Live feed">
        {feed.length === 0 ? (
          <Empty>No updates yet.</Empty>
        ) : (
          <ul ref={feedRef} className="space-y-2">
            {feed.map((item) => (
              <li key={item.id} className="flex items-start gap-3 text-sm">
                <span className="w-8 shrink-0 text-right text-xs text-slate-400">
                  {item.minute ? `${item.minute}'` : "—"}
                </span>
                <span>{item.icon}</span>
                <span className={item.kind === "comment" ? "text-slate-600" : "font-medium text-slate-800"}>
                  {item.text}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

// Organizer controls: quick score update and posting commentary.
function LiveControls({ match, onChanged }) {
  const [home, setHome] = useState(match.homeScore);
  const [away, setAway] = useState(match.awayScore);
  const [minute, setMinute] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState(null);

  async function saveScore() {
    setError(null);
    try {
      await api.put(`/matches/${match._id}/score`, { homeScore: Number(home), awayScore: Number(away) });
      // Realtime will update the view; no explicit reload needed.
    } catch (err) {
      setError(err.message);
    }
  }

  async function postCommentary(e) {
    e.preventDefault();
    setError(null);
    if (!text.trim()) return;
    try {
      await api.post(`/matches/${match._id}/commentary`, {
        text,
        minute: minute ? Number(minute) : 0,
      });
      setText("");
      setMinute("");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Card title="Live controls">
      <div className="flex flex-wrap items-end gap-2">
        <Input className="w-20" type="number" min={0} label="Home" value={home} onChange={(e) => setHome(e.target.value)} />
        <Input className="w-20" type="number" min={0} label="Away" value={away} onChange={(e) => setAway(e.target.value)} />
        <Button variant="secondary" onClick={saveScore}>Update score</Button>
      </div>
      <form onSubmit={postCommentary} className="mt-3 flex flex-wrap items-end gap-2">
        <Input className="w-20" type="number" min={0} label="Minute" value={minute} onChange={(e) => setMinute(e.target.value)} />
        <div className="flex-1 min-w-[12rem]">
          <Input label="Commentary" value={text} onChange={(e) => setText(e.target.value)} placeholder="What just happened?" />
        </div>
        <Button type="submit">Post</Button>
      </form>
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
