// Pure auto-scheduling logic. Given matches (with team ids), a set of venues,
// and timing constraints, assigns each match a kickoff time and a venue so that:
//   - a team never plays two matches closer together than the rest period,
//   - a venue hosts at most one match per time slot,
//   - matches are packed as early as possible from the start date.
// No DB access, so it is unit-testable in isolation.

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * @param {Array<{_id:string, round:number, slot:number, homeTeam:string|null, awayTeam:string|null, isBye?:boolean}>} matches
 * @param {object} options
 * @param {string[]} options.venues           available venue names (at least one)
 * @param {Date|string} options.startDate      first possible slot
 * @param {number} options.slotMinutes         duration of one match slot (minutes)
 * @param {number} options.restHours           minimum rest between a team's matches (hours)
 * @param {number} options.matchesPerDay        max match slots per venue per day
 * @param {number} options.firstSlotHour        hour of day the first slot starts (0-23)
 * @returns {Array<{_id:string, scheduledAt:Date, venue:string}>} assignments
 */
export function scheduleMatches(matches, options) {
  const {
    venues = ["Main Venue"],
    startDate = new Date(),
    slotMinutes = 120,
    restHours = 24,
    matchesPerDay = 4,
    firstSlotHour = 10,
  } = options || {};

  const venueList = venues.length ? venues : ["Main Venue"];
  const restMs = restHours * 60 * 60 * 1000;
  const slotMs = slotMinutes * 60 * 1000;

  // Only real matches get scheduled; BYEs and placeholder matches (no opponents
  // yet) are skipped.
  const schedulable = matches
    .filter((m) => !m.isBye && m.homeTeam && m.awayTeam)
    .sort((a, b) => a.round - b.round || a.slot - b.slot);

  // Track the last kickoff time assigned to each team so we can enforce rest.
  const lastPlayed = new Map();
  // Track which (venue, slotStart) pairs are taken.
  const venueBusy = new Set();

  const base = new Date(startDate);
  // Candidate slot generator: iterate days, then venues, then slots-per-day.
  function slotTime(dayIndex, slotIndex) {
    const d = new Date(base.getTime() + dayIndex * DAY_MS);
    d.setHours(firstSlotHour, 0, 0, 0);
    return new Date(d.getTime() + slotIndex * slotMs);
  }

  const assignments = [];

  for (const match of schedulable) {
    const home = String(match.homeTeam);
    const away = String(match.awayTeam);
    let placed = false;

    // Walk forward through days/slots/venues until a conflict-free spot is found.
    for (let day = 0; day < 365 && !placed; day++) {
      for (let slot = 0; slot < matchesPerDay && !placed; slot++) {
        const when = slotTime(day, slot);
        const t = when.getTime();

        // Rest constraint: both teams must have enough rest since last match.
        const homeLast = lastPlayed.get(home);
        const awayLast = lastPlayed.get(away);
        if (homeLast !== undefined && Math.abs(t - homeLast) < restMs) continue;
        if (awayLast !== undefined && Math.abs(t - awayLast) < restMs) continue;

        // Venue constraint: find a venue free at this slot.
        const venue = venueList.find((v) => !venueBusy.has(`${v}@${t}`));
        if (!venue) continue;

        venueBusy.add(`${venue}@${t}`);
        lastPlayed.set(home, t);
        lastPlayed.set(away, t);
        assignments.push({ _id: String(match._id), scheduledAt: when, venue });
        placed = true;
      }
    }
  }

  return assignments;
}
