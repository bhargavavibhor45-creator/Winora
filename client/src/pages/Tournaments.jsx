import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import {
  Card,
  Input,
  Select,
  Button,
  Empty,
  StatusBadge,
  Badge,
  IconBadge,
  SkeletonCard,
} from "../components/ui.jsx";

const SPORTS = ["football", "cricket", "basketball", "badminton", "volleyball", "other"];

const SPORT_ICON = {
  football: "⚽",
  cricket: "🏏",
  basketball: "🏀",
  badminton: "🏸",
  volleyball: "🏐",
  other: "🏆",
};

const FORMAT_LABEL = {
  "round-robin": "Round-robin",
  knockout: "Knockout",
  "group-knockout": "Group + Knockout",
};

export default function Tournaments() {
  const { user } = useAuth();
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ q: "", sport: "", status: "", format: "" });

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => v && params.append(k, v));
    const data = await api.get(`/tournaments?${params.toString()}`);
    setTournaments(data.tournaments);
    setLoading(false);
  }

  useEffect(() => {
    const t = setTimeout(load, 250); // debounce search
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const canCreate = user && (user.role === "admin" || user.role === "organizer");
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-brand-gradient p-8 text-white shadow-lg sm:p-10">
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="relative max-w-2xl">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">
            🏆 Tournament platform
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Run every tournament, end to end.
          </h1>
          <p className="mt-2 max-w-xl text-sm text-white/80 sm:text-base">
            Fixtures, live scores, standings, player stats, and a real-time match center — all in
            one place.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {canCreate ? (
              <Link to="/tournaments/new">
                <Button variant="secondary" size="lg">+ New tournament</Button>
              </Link>
            ) : !user ? (
              <Link to="/register">
                <Button variant="secondary" size="lg">Get started</Button>
              </Link>
            ) : null}
            <Link to="/players">
              <Button variant="ghost" size="lg" className="!text-white hover:!bg-white/15">
                Browse players →
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900">
          Tournaments{" "}
          {!loading && (
            <span className="ml-1 text-sm font-medium text-slate-400">({tournaments.length})</span>
          )}
        </h2>
        {canCreate && (
          <Link to="/tournaments/new" className="hidden sm:block">
            <Button>+ New tournament</Button>
          </Link>
        )}
      </div>

      {/* Filters */}
      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            placeholder="🔍  Search by name"
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          />
          <Select value={filters.sport} onChange={(e) => setFilters({ ...filters, sport: e.target.value })}>
            <option value="">All sports</option>
            {SPORTS.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Select value={filters.format} onChange={(e) => setFilters({ ...filters, format: e.target.value })}>
            <option value="">All formats</option>
            <option value="round-robin">Round-robin</option>
            <option value="knockout">Knockout</option>
            <option value="group-knockout">Group + Knockout</option>
          </Select>
          <Select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="registration">Registration</option>
            <option value="ongoing">Ongoing</option>
            <option value="completed">Completed</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : tournaments.length === 0 ? (
        <Empty
          icon="🗂️"
          action={
            hasFilters ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setFilters({ q: "", sport: "", status: "", format: "" })}
              >
                Clear filters
              </Button>
            ) : canCreate ? (
              <Link to="/tournaments/new">
                <Button size="sm">Create one</Button>
              </Link>
            ) : null
          }
        >
          {hasFilters
            ? "No tournaments match your filters."
            : "No tournaments yet. Create the first one to get started."}
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tournaments.map((t) => (
            <Link key={t._id} to={`/tournaments/${t._id}`} className="block">
              <Card hover className="flex h-full flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <IconBadge>{SPORT_ICON[t.sport] || "🏆"}</IconBadge>
                    <h3 className="font-semibold leading-tight text-slate-800">{t.name}</h3>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Badge color="slate">{t.sport}</Badge>
                  <Badge color="indigo">{FORMAT_LABEL[t.format] || t.format}</Badge>
                </div>
                <div className="mt-auto pt-4 text-xs text-slate-400">
                  {t.venue && <span className="mr-3">📍 {t.venue}</span>}
                  <span>👤 {t.organizer?.name || "Unknown"}</span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
