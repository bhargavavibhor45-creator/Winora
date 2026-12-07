import { useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { api } from "../api.js";
import { Button, Input, Select, Badge, ErrorText } from "./ui.jsx";

const FORMATIONS = ["4-4-2", "4-3-3", "4-2-3-1", "3-5-2", "3-4-3", "5-3-2", "4-5-1"];

// A single draggable player card.
function PlayerCard({ player, onJersey }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: player._id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
    >
      <div className="flex items-center gap-2">
        <span
          {...attributes}
          {...listeners}
          className="cursor-grab select-none text-slate-400"
          title="Drag"
        >
          ⠿
        </span>
        <span className="text-sm font-medium text-slate-700">{player.name}</span>
        {player.position && <Badge>{player.position}</Badge>}
      </div>
      <input
        type="number"
        min={0}
        value={player.jerseyNumber || ""}
        onChange={(e) => onJersey(player._id, e.target.value)}
        placeholder="#"
        className="w-14 rounded-md border border-slate-300 px-2 py-1 text-center text-sm outline-none focus:border-indigo-500"
      />
    </div>
  );
}

// A droppable column (starters or substitutes).
function Column({ id, title, players, onJersey }) {
  return (
    <div className="flex-1 rounded-xl bg-slate-50 p-3">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title} ({players.length})
      </div>
      <SortableContext items={players.map((p) => p._id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2" data-column={id}>
          {players.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 py-4 text-center text-xs text-slate-400">
              Drag players here
            </p>
          ) : (
            players.map((p) => <PlayerCard key={p._id} player={p} onJersey={onJersey} />)
          )}
        </div>
      </SortableContext>
    </div>
  );
}

// Drag-and-drop lineup editor for a team. Starters vs substitutes are two
// sortable lists; dragging a card between them toggles its starter flag.
export default function FormationBuilder({ team, onSaved }) {
  const [formation, setFormation] = useState(team.formation || "4-4-2");
  const [players, setPlayers] = useState(
    team.players.map((p) => ({ ...p, starter: Boolean(p.starter) }))
  );
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const starters = players.filter((p) => p.starter);
  const subs = players.filter((p) => !p.starter);

  function handleDragEnd(event) {
    const { active, over } = event;
    if (!over) return;
    const activeId = active.id;
    const overId = over.id;
    if (activeId === overId) return;

    setPlayers((prev) => {
      const activeP = prev.find((p) => p._id === activeId);
      const overP = prev.find((p) => p._id === overId);
      if (!activeP) return prev;

      // Dropped onto a player in the other group -> move to that group.
      if (overP && overP.starter !== activeP.starter) {
        return prev.map((p) =>
          p._id === activeId ? { ...p, starter: overP.starter } : p
        );
      }

      // Reorder within the same group.
      const from = prev.findIndex((p) => p._id === activeId);
      const to = prev.findIndex((p) => p._id === overId);
      if (from === -1 || to === -1) return prev;
      return arrayMove(prev, from, to);
    });
  }

  function setJersey(playerId, value) {
    setPlayers((prev) =>
      prev.map((p) => (p._id === playerId ? { ...p, jerseyNumber: Number(value) || 0 } : p))
    );
  }

  function toggleStarter(playerId) {
    setPlayers((prev) =>
      prev.map((p) => (p._id === playerId ? { ...p, starter: !p.starter } : p))
    );
  }

  async function save() {
    setError(null);
    setNote(null);
    setSaving(true);
    try {
      const data = await api.put(`/teams/${team._id}/formation`, {
        formation,
        lineup: players.map((p) => ({
          playerId: p._id,
          jerseyNumber: p.jerseyNumber || 0,
          starter: p.starter,
        })),
      });
      setNote("Lineup saved.");
      onSaved?.(data.team);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (players.length === 0) {
    return <p className="text-sm text-slate-500">Add players to build a lineup.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-40">
          <Select label="Formation" value={formation} onChange={(e) => setFormation(e.target.value)}>
            {FORMATIONS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </Select>
        </div>
        <Button onClick={save} disabled={saving}>
          {saving ? "Saving..." : "Save lineup"}
        </Button>
        {note && <span className="text-sm text-green-600">{note}</span>}
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Column id="starter" title="Starting lineup" players={starters} onJersey={setJersey} />
          <Column id="sub" title="Substitutes" players={subs} onJersey={setJersey} />
        </div>
      </DndContext>

      {/* Fallback toggle for accessibility / non-drag use. */}
      <details className="text-xs text-slate-500">
        <summary className="cursor-pointer">Toggle starters without dragging</summary>
        <ul className="mt-2 space-y-1">
          {players.map((p) => (
            <li key={p._id} className="flex items-center justify-between">
              <span>{p.name}</span>
              <button
                onClick={() => toggleStarter(p._id)}
                className="text-indigo-600 hover:underline"
              >
                {p.starter ? "Move to subs" : "Move to starters"}
              </button>
            </li>
          ))}
        </ul>
      </details>

      <ErrorText>{error}</ErrorText>
    </div>
  );
}
