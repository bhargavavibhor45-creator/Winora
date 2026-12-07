// Pure standings computation from completed matches. No DB access.

/**
 * Build a points table for a round-robin tournament.
 * @param {string[]} teamIds
 * @param {Array<object>} matches  completed matches with homeTeam/awayTeam/homeScore/awayScore
 * @param {{win:number, draw:number, loss:number}} points
 * @returns {Array<object>} sorted standings rows
 */
export function computeStandings(teamIds, matches, points) {
  const table = new Map();
  for (const id of teamIds) {
    table.set(String(id), {
      team: String(id),
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
    });
  }

  for (const m of matches) {
    if (m.status !== "completed" || m.isBye) continue;
    if (!m.homeTeam || !m.awayTeam) continue;
    const home = table.get(String(m.homeTeam));
    const away = table.get(String(m.awayTeam));
    if (!home || !away) continue;

    const hs = m.homeScore ?? 0;
    const as = m.awayScore ?? 0;

    home.played++;
    away.played++;
    home.goalsFor += hs;
    home.goalsAgainst += as;
    away.goalsFor += as;
    away.goalsAgainst += hs;

    if (hs > as) {
      home.won++;
      away.lost++;
      home.points += points.win;
      away.points += points.loss;
    } else if (hs < as) {
      away.won++;
      home.lost++;
      away.points += points.win;
      home.points += points.loss;
    } else {
      home.drawn++;
      away.drawn++;
      home.points += points.draw;
      away.points += points.draw;
    }
  }

  const rows = [...table.values()];
  for (const r of rows) r.goalDiff = r.goalsFor - r.goalsAgainst;

  // Sort: points, then goal difference, then goals for.
  rows.sort(
    (a, b) =>
      b.points - a.points ||
      b.goalDiff - a.goalDiff ||
      b.goalsFor - a.goalsFor
  );

  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}
