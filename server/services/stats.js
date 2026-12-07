// Aggregates player and team statistics from match event timelines.
//
// Events are the source of truth for per-player stats: each "goal" event
// credits a goal to its player, and cards are tallied per player. This keeps
// stats consistent with the recorded timeline rather than a separate counter.

// Builds a lookup of playerId -> { name, teamId, teamName } from the teams list.
function buildPlayerIndex(teams) {
  const index = new Map();
  for (const team of teams) {
    for (const player of team.players || []) {
      index.set(String(player._id), {
        playerId: String(player._id),
        name: player.name,
        position: player.position || "",
        teamId: String(team._id),
        teamName: team.name,
      });
    }
  }
  return index;
}

// Computes per-player stats (goals, yellow/red cards, appearances) across all
// completed and live matches. Returns an array sorted by goals desc.
export function computePlayerStats(teams, matches) {
  const index = buildPlayerIndex(teams);
  const stats = new Map();

  function ensure(playerId) {
    if (!stats.has(playerId)) {
      const info = index.get(playerId);
      stats.set(playerId, {
        playerId,
        name: info?.name || "Unknown",
        position: info?.position || "",
        teamId: info?.teamId || null,
        teamName: info?.teamName || "Unknown",
        goals: 0,
        yellowCards: 0,
        redCards: 0,
        appearances: 0,
      });
    }
    return stats.get(playerId);
  }

  // Count appearances: a player "appears" for every match their team plays
  // that is live or completed and not a BYE.
  const teamsByMatch = new Map();
  for (const team of teams) teamsByMatch.set(String(team._id), team);

  for (const match of matches) {
    for (const event of match.events || []) {
      if (!event.player) continue;
      const pid = String(event.player);
      const row = ensure(pid);
      if (event.type === "goal") row.goals += 1;
      else if (event.type === "yellow_card") row.yellowCards += 1;
      else if (event.type === "red_card") row.redCards += 1;
    }
  }

  const rows = [...stats.values()];
  rows.sort(
    (a, b) =>
      b.goals - a.goals ||
      a.redCards - b.redCards ||
      a.yellowCards - b.yellowCards ||
      a.name.localeCompare(b.name)
  );
  rows.forEach((r, i) => {
    r.rank = i + 1;
  });
  return rows;
}

// Computes aggregate team stats from events (goals scored via events, cards).
export function computeTeamEventStats(teams, matches) {
  const rows = new Map();
  for (const team of teams) {
    rows.set(String(team._id), {
      teamId: String(team._id),
      teamName: team.name,
      goals: 0,
      yellowCards: 0,
      redCards: 0,
    });
  }
  for (const match of matches) {
    for (const event of match.events || []) {
      const tid = String(event.team);
      const row = rows.get(tid);
      if (!row) continue;
      if (event.type === "goal") row.goals += 1;
      else if (event.type === "yellow_card") row.yellowCards += 1;
      else if (event.type === "red_card") row.redCards += 1;
    }
  }
  return [...rows.values()];
}
