// Aggregates a global, cross-tournament view of players. Players are embedded
// subdocuments on teams and are scoped to one tournament, so there is no global
// player identity. We aggregate by normalized player name: a profile combines
// every roster entry sharing that name across all tournaments.

function normalizeName(name) {
  return String(name || "").trim().toLowerCase();
}

// Counts a player's events across a set of matches, keyed by the embedded
// player id. Returns a map of playerId -> { goals, assists, yellow, red, potm }.
function tallyEventsByPlayerId(matches) {
  const stats = new Map();
  function ensure(id) {
    if (!stats.has(id)) {
      stats.set(id, { goals: 0, assists: 0, yellowCards: 0, redCards: 0, potm: 0 });
    }
    return stats.get(id);
  }
  for (const match of matches) {
    for (const ev of match.events || []) {
      if (!ev.player) continue;
      const row = ensure(String(ev.player));
      if (ev.type === "goal") {
        row.goals += 1;
        // A substitution's relatedPlayer isn't an assist; assists would need a
        // dedicated event type. Kept at 0 unless an "assist" event type exists.
      } else if (ev.type === "yellow_card") row.yellowCards += 1;
      else if (ev.type === "red_card") row.redCards += 1;
    }
    if (match.playerOfTheMatch) {
      ensure(String(match.playerOfTheMatch)).potm += 1;
    }
  }
  return stats;
}

// Builds the global player directory: one entry per distinct player name, with
// combined career stats and the list of teams/tournaments they appear in.
export function buildPlayerDirectory(teams, tournaments, matches) {
  const tournamentById = new Map(tournaments.map((t) => [String(t._id), t]));
  const eventStats = tallyEventsByPlayerId(matches);

  // name -> aggregate profile
  const byName = new Map();

  for (const team of teams) {
    const tournament = tournamentById.get(String(team.tournament));
    for (const player of team.players || []) {
      const key = normalizeName(player.name);
      if (!key) continue;
      if (!byName.has(key)) {
        byName.set(key, {
          key,
          name: player.name,
          goals: 0,
          assists: 0,
          yellowCards: 0,
          redCards: 0,
          potm: 0,
          appearances: 0,
          teams: [],
        });
      }
      const profile = byName.get(key);
      const ev = eventStats.get(String(player._id)) || {
        goals: 0,
        assists: 0,
        yellowCards: 0,
        redCards: 0,
        potm: 0,
      };
      profile.goals += ev.goals;
      profile.assists += ev.assists;
      profile.yellowCards += ev.yellowCards;
      profile.redCards += ev.redCards;
      profile.potm += ev.potm;
      profile.teams.push({
        playerId: String(player._id),
        position: player.position || "",
        teamId: String(team._id),
        teamName: team.name,
        tournamentId: String(team.tournament),
        tournamentName: tournament?.name || "Unknown",
        sport: tournament?.sport || "",
        goals: ev.goals,
        yellowCards: ev.yellowCards,
        redCards: ev.redCards,
        potm: ev.potm,
      });
    }
  }

  const rows = [...byName.values()];
  for (const r of rows) r.appearances = r.teams.length;
  rows.sort((a, b) => b.goals - a.goals || b.potm - a.potm || a.name.localeCompare(b.name));
  return rows;
}

// Returns a single player's profile by name key, or null.
export function buildPlayerProfile(nameKey, teams, tournaments, matches) {
  const directory = buildPlayerDirectory(teams, tournaments, matches);
  return directory.find((p) => p.key === normalizeName(nameKey)) || null;
}
