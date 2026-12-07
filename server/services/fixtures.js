// Pure fixture-generation logic. Takes team ids, returns plain match objects
// (no DB access) so it can be unit-tested in isolation.

/**
 * Round-robin using the circle method. Every team plays every other once.
 * If the team count is odd, a null "bye" slot rotates through, producing one
 * bye per round (represented as a match with a null opponent).
 * @param {string[]} teamIds
 * @returns {Array<{round:number, slot:number, homeTeam:string|null, awayTeam:string|null, isBye:boolean}>}
 */
export function generateRoundRobin(teamIds) {
  const teams = [...teamIds];
  if (teams.length < 2) return [];

  const hasBye = teams.length % 2 !== 0;
  if (hasBye) teams.push(null); // placeholder "bye" team

  const n = teams.length;
  const rounds = n - 1;
  const half = n / 2;
  const matches = [];
  const rotation = [...teams];

  for (let round = 0; round < rounds; round++) {
    for (let i = 0; i < half; i++) {
      const home = rotation[i];
      const away = rotation[n - 1 - i];
      if (home === null || away === null) continue; // skip the bye pairing
      matches.push({
        round: round + 1,
        slot: i,
        homeTeam: home,
        awayTeam: away,
        isBye: false,
      });
    }
    // rotate: keep first fixed, move the rest clockwise
    const fixed = rotation[0];
    const rest = rotation.slice(1);
    rest.unshift(rest.pop());
    rotation.splice(0, rotation.length, fixed, ...rest);
  }

  return matches;
}

/**
 * Smallest power of two greater than or equal to n.
 */
function nextPowerOfTwo(n) {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

const GROUP_LABELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

/**
 * Distributes teams across the requested number of groups using a snake/
 * round-robin assignment so group sizes differ by at most one.
 * @param {string[]} teamIds
 * @param {number} numGroups
 * @returns {Array<{label:string, teamIds:string[]}>}
 */
export function splitIntoGroups(teamIds, numGroups) {
  const groups = Math.max(1, Math.min(numGroups, teamIds.length));
  const buckets = Array.from({ length: groups }, (_, i) => ({
    label: GROUP_LABELS[i] || `G${i + 1}`,
    teamIds: [],
  }));
  teamIds.forEach((id, i) => {
    buckets[i % groups].teamIds.push(id);
  });
  return buckets;
}

/**
 * Round-robin within each group. Each group's matches are tagged with the
 * group label and phase "group". Rounds are numbered per group but kept
 * distinct across groups by not relying on round uniqueness (group label plus
 * round identifies the matchday).
 * @param {string[]} teamIds
 * @param {number} numGroups
 * @returns {Array<object>} group-phase matches
 */
export function generateGroupStage(teamIds, numGroups) {
  const groups = splitIntoGroups(teamIds, numGroups);
  const matches = [];
  for (const group of groups) {
    const groupMatches = generateRoundRobin(group.teamIds);
    for (const m of groupMatches) {
      matches.push({
        ...m,
        phase: "group",
        group: group.label,
      });
    }
  }
  return matches;
}

/**
 * Builds the knockout bracket for the group-knockout format from an ordered
 * list of qualifying team ids. Returns matches tagged phase "knockout". The
 * knockout rounds start at round 1 within the knockout phase.
 * @param {string[]} qualifierIds  seeded order of advancing teams
 * @returns {Array<object>} knockout-phase matches
 */
export function generateKnockoutPhase(qualifierIds) {
  return generateKnockout(qualifierIds).map((m) => ({ ...m, phase: "knockout" }));
}

/**
 * Knockout bracket seeding. Pads to the next power of two with BYEs so the
 * bracket is balanced. A BYE match is auto-completed with the present team as
 * winner. Later rounds are created empty and filled by winner progression.
 * @param {string[]} teamIds
 * @returns {Array<object>} first-round + placeholder later-round matches
 */
export function generateKnockout(teamIds) {
  const teams = [...teamIds];
  if (teams.length < 2) return [];

  const size = nextPowerOfTwo(teams.length);
  const byeCount = size - teams.length;

  // Pad with nulls (BYEs). Interleave so byes are spread across the bracket.
  const padded = [...teams];
  for (let i = 0; i < byeCount; i++) padded.push(null);

  const matches = [];
  const firstRoundMatches = size / 2;

  for (let i = 0; i < firstRoundMatches; i++) {
    const home = padded[i];
    const away = padded[size - 1 - i];
    const isBye = home === null || away === null;
    const present = home !== null ? home : away;
    matches.push({
      round: 1,
      slot: i,
      homeTeam: home,
      awayTeam: away,
      isBye,
      status: isBye ? "completed" : "scheduled",
      winner: isBye ? present : null,
    });
  }

  // Create empty placeholder matches for every subsequent round.
  let roundMatches = firstRoundMatches / 2;
  let round = 2;
  while (roundMatches >= 1) {
    for (let i = 0; i < roundMatches; i++) {
      matches.push({
        round,
        slot: i,
        homeTeam: null,
        awayTeam: null,
        isBye: false,
        status: "scheduled",
        winner: null,
      });
    }
    roundMatches /= 2;
    round += 1;
  }

  return matches;
}

/**
 * Given a completed match in a knockout bracket, return where its winner feeds.
 * Winner of (round r, slot s) goes to (round r+1, slot floor(s/2)) and occupies
 * the home side when s is even, away side when s is odd.
 */
export function nextKnockoutPosition(round, slot) {
  return {
    round: round + 1,
    slot: Math.floor(slot / 2),
    side: slot % 2 === 0 ? "home" : "away",
  };
}
