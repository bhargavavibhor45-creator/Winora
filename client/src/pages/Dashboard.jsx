import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import {
  Card,
  Spinner,
  StatCard,
  SectionHeading,
  Badge,
  Button,
  Empty,
} from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const STATUS_COLOR = {
  draft: "bg-slate-400",
  registration: "bg-brand-500",
  ongoing: "bg-amber-500",
  completed: "bg-green-500",
  scheduled: "bg-slate-400",
  live: "bg-amber-500",
};

// A labelled breakdown row with a proportional bar.
function BreakdownRow({ label, value, total }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <li className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="capitalize text-slate-600">{label}</span>
        <span className="font-semibold text-slate-800">{value}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full origin-left rounded-full animate-grow-x ${STATUS_COLOR[label] || "bg-slate-400"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </li>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [failed, setFailed] = useState(false);

  async function load() {
    setFailed(false);
    try {
      const data = await api.get("/dashboard/stats");
      setStats(data);
    } catch {
      setStats(null);
      setFailed(true);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (failed) {
    return (
      <Empty
        icon="📊"
        action={
          <Button size="sm" onClick={load}>
            Retry
          </Button>
        }
      >
        Could not load dashboard stats.
      </Empty>
    );
  }
  if (!stats) return <Spinner label="Loading your dashboard…" />;

  const tourTotal = Object.values(stats.tournamentsByStatus).reduce((a, b) => a + b, 0);
  const matchTotal = Object.values(stats.matchesByStatus).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow={user.role === "admin" ? "All tournaments" : "Your tournaments"}
        title={`Welcome back, ${user.name.split(" ")[0]}`}
        subtitle="Here's what's happening across your competitions."
      >
        <Link to="/tournaments/new" className={user.role === "viewer" ? "hidden" : ""}>
          <Button>+ New tournament</Button>
        </Link>
      </SectionHeading>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon="🏆" label="Tournaments" value={stats.totals.tournaments} color="indigo" />
        <StatCard icon="🛡️" label="Teams" value={stats.totals.teams} color="green" />
        <StatCard icon="⚽" label="Matches" value={stats.totals.matches} color="amber" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="Tournaments by status">
          {tourTotal === 0 ? (
            <p className="text-sm text-slate-400">No tournaments yet.</p>
          ) : (
            <ul className="space-y-3">
              {Object.entries(stats.tournamentsByStatus).map(([k, v]) => (
                <BreakdownRow key={k} label={k} value={v} total={tourTotal} />
              ))}
            </ul>
          )}
        </Card>
        <Card title="Matches by status">
          {matchTotal === 0 ? (
            <p className="text-sm text-slate-400">No matches yet.</p>
          ) : (
            <ul className="space-y-3">
              {Object.entries(stats.matchesByStatus).map(([k, v]) => (
                <BreakdownRow key={k} label={k} value={v} total={matchTotal} />
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Quick links */}
      <Card title="Jump to">
        <div className="flex flex-wrap gap-2">
          <Link to="/"><Badge color="indigo">🏆 Tournaments</Badge></Link>
          <Link to="/players"><Badge color="purple">👤 Players</Badge></Link>
          <Link to="/notifications"><Badge color="amber">🔔 Notifications</Badge></Link>
          {user.role === "admin" && (
            <>
              <Link to="/admin/users"><Badge color="cyan">⚙️ Users</Badge></Link>
              <Link to="/admin/audit"><Badge color="slate">📜 Audit log</Badge></Link>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
