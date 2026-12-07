import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { Card, Input, Select, Button, ErrorText } from "../components/ui.jsx";

const SPORTS = ["football", "cricket", "basketball", "badminton", "volleyball", "other"];

export default function TournamentForm() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    sport: "football",
    format: "round-robin",
    venue: "",
    maxTeams: 8,
    pointsWin: 3,
    pointsDraw: 1,
    pointsLoss: 0,
    numGroups: 2,
    teamsAdvancingPerGroup: 2,
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  function update(key, numeric = false) {
    return (e) => setForm({ ...form, [key]: numeric ? Number(e.target.value) : e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const data = await api.post("/tournaments", form);
      navigate(`/tournaments/${data.tournament._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Card title="Create tournament">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Name" value={form.name} onChange={update("name")} required />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Sport" value={form.sport} onChange={update("sport")}>
              {SPORTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
            <Select label="Format" value={form.format} onChange={update("format")}>
              <option value="round-robin">Round-robin</option>
              <option value="knockout">Knockout</option>
              <option value="group-knockout">Group stage + knockout</option>
            </Select>
          </div>
          <Input label="Venue" value={form.venue} onChange={update("venue")} />
          <Input label="Max teams" type="number" min={2} value={form.maxTeams} onChange={update("maxTeams", true)} />

          {form.format === "group-knockout" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Number of groups"
                type="number"
                min={1}
                value={form.numGroups}
                onChange={update("numGroups", true)}
              />
              <Input
                label="Teams advancing per group"
                type="number"
                min={1}
                value={form.teamsAdvancingPerGroup}
                onChange={update("teamsAdvancingPerGroup", true)}
              />
            </div>
          )}

          {form.format !== "knockout" && (
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Points: win" type="number" value={form.pointsWin} onChange={update("pointsWin", true)} />
              <Input label="Points: draw" type="number" value={form.pointsDraw} onChange={update("pointsDraw", true)} />
              <Input label="Points: loss" type="number" value={form.pointsLoss} onChange={update("pointsLoss", true)} />
            </div>
          )}
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>{busy ? "Creating..." : "Create"}</Button>
            <Button type="button" variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
