<div align="center">

# Winora

**A web platform for organizing and managing sports tournaments.**

[![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=flat&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-000000?style=flat&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=flat&logo=mongodb&logoColor=white)](https://www.mongodb.com/)

</div>

## Overview

Winora is a MERN application for running sports tournaments end to end: user accounts with roles and account management, tournament setup, team and player registration, automatic fixture generation (round-robin, knockout, and group + knockout), match scoring with an event timeline, live-updating results, standings, player statistics, knockout brackets, in-app notifications, and an audit log. It is sport independent, with configurable points and tie-breaking per tournament.

The stack is a React frontend (Vite, Tailwind) talking to an Express REST API backed by MongoDB via Mongoose. A Live Match Center pushes score, event, and commentary updates in real time over Socket.IO; list views still poll on a short interval as a simple fallback.

## Features

- **Authentication and roles.** JWT auth with three roles: admin, organizer, viewer. The first registered account becomes the admin; later self-signups are viewers.
- **Role-based authorization.** Admins manage everything; organizers manage tournaments they own; viewers read public data.
- **Account management.** Users edit their own profile (name, bio, avatar), change their password, and can request promotion to organizer. Admins review requests, manage all users, and change roles.
- **Password reset.** Email-based "forgot password" flow using a hashed, one-hour token; enumeration-safe responses.
- **Audit log.** Append-only record of noteworthy writes (score changes, status transitions, role changes, resets). Admins view a global log; organizers see entries scoped to their tournament.
- **Tournament management.** Create, edit, delete, search, and filter tournaments by sport, format, and status.
- **Teams and players.** Register teams (capped by `maxTeams`), manage rosters, with teams locked once fixtures are generated.
- **Fixture generation.** Round-robin via the circle method with no duplicate pairings, knockout brackets padded to a power of two with automatic BYE handling, and a group-stage + knockout hybrid.
- **Group + knockout hybrid.** Split teams into balanced groups, play round-robin within each, then generate a knockout bracket seeded from the group standings once group play completes.
- **Match management.** Scheduling (venue, time), live score entry, status transitions (scheduled, live, completed), and final results.
- **Smart fixture scheduler.** Auto-assign kickoff times and venues across matches, respecting per-team rest periods, venue availability, and matches-per-day limits.
- **Match events and timeline.** Record goals, yellow/red cards, and substitutions per match with minute and player, shown as a play-by-play timeline.
- **Real-time Live Match Center.** A per-match live page with scoreboard, event timeline, and commentary that update instantly over Socket.IO; organizers post live scores and commentary.
- **Team formation builder.** Drag-and-drop lineup editor with formations, jersey numbers, and starter/substitute assignment.
- **Player of the Match voting.** Spectators vote for the best player after a match; organizers open/close voting and finalize the award, with live result bars.
- **Knockout progression.** Winners advance automatically into the correct next-round slot; the final completes the tournament.
- **Bracket visualization.** A visual knockout bracket with columns per round, round names, and winner highlighting.
- **Standings.** Automatic points table with goal difference and goals-for tie-breakers.
- **Player and team statistics.** Leaderboards and per-player stats (goals, cards) aggregated from match events, with a top-scorers board.
- **Advanced player profiles.** Cross-tournament player directory and profiles aggregating goals, cards, Player-of-the-Match awards, and career history by name.
- **Notifications.** Follow a tournament to receive in-app notifications for goals, results, and announcements, with an unread badge.
- **Dashboard.** Aggregate counts of tournaments, teams, and matches, scoped by role.
- **Announcements.** Per-tournament announcements, with optional email delivery when SMTP is configured, that also fan out as in-app notifications to followers.
- **Exports.** Standings as CSV, player statistics as CSV, and the fixture list as PDF.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 5, Tailwind CSS 3, React Router 6 |
| Backend | Node.js, Express 4 (ES modules) |
| Database | MongoDB with Mongoose 8 |
| Realtime | Socket.IO 4 (server + client) |
| Drag and drop | @dnd-kit (core, sortable) |
| Auth | JSON Web Tokens, bcryptjs |
| Validation | express-validator |
| Exports | pdfkit (PDF), csv-stringify (CSV) |
| Email | nodemailer (optional) |
| Testing | Node test runner, supertest, socket.io-client, mongodb-memory-server |

## Architecture

```mermaid
flowchart TD
    User([User])
    subgraph Client["React Client (Vite + Tailwind)"]
        UI[Pages, Tabs, Reusable UI]
        Ctx[Auth Context + API client]
    end
    subgraph Server["Express API (Node.js)"]
        R[Routes]
        MW[Auth + Validation Middleware]
        SVC[Fixtures / Standings / Email services]
    end
    DB[(MongoDB via Mongoose)]

    User --> UI
    UI --> Ctx
    Ctx -->|HTTP + JWT| R
    R --> MW
    MW --> SVC
    SVC --> DB
    R --> DB
```

The Live Match Center subscribes to a Socket.IO room per tournament and receives score, event, and commentary pushes in real time; other list views poll on a short interval. Authorization is enforced on the server: `requireAuth` validates the JWT and loads the user, and `requireRole` plus per-resource ownership checks gate writes.

### Data Model

| Collection | Description |
| --- | --- |
| Users | Accounts, hashed passwords, role, profile (bio, avatar), organizer-request state, and hashed reset token |
| Tournaments | Format, sport, status, points config, group-knockout config, organizer |
| Teams | Team name, roster (embedded players with jersey number and starter flag), formation, tournament ref |
| Matches | Phase, group, round, slot, teams, scores, status, winner, BYE flag, embedded events timeline, commentary, Player of the Match, voting state |
| Announcements | Per-tournament notices |
| Notifications | In-app notifications delivered per user |
| TournamentFollows | Links a user to a tournament they follow |
| AuditLogs | Append-only record of noteworthy actions |
| Votes | One Player-of-the-Match vote per user per match |

## Tournament Workflows

### Match lifecycle

```mermaid
stateDiagram-v2
    [*] --> scheduled
    scheduled --> live: score entered
    live --> completed: result finalized
    scheduled --> completed: result finalized
    completed --> [*]
```

### Knockout progression

```mermaid
flowchart LR
    A[Generate bracket] --> B[Pad to power of two with BYEs]
    B --> C[Auto-complete BYE matches]
    C --> D[Play round]
    D --> E[Finalize result]
    E --> F[Advance winner to next slot]
    F --> G{Final played?}
    G -->|No| D
    G -->|Yes| H[Tournament completed]
```

### Group + knockout hybrid

```mermaid
flowchart LR
    A[Split teams into groups] --> B[Round-robin within each group]
    B --> C{All group matches done?}
    C -->|No| B
    C -->|Yes| D[Seed qualifiers from group standings]
    D --> E[Generate knockout bracket]
    E --> F[Knockout progression]
```

## Project Structure

```text
Winora/
├── client/                      # React + Vite frontend
│   └── src/
│       ├── api.js               # fetch wrapper with JWT
│       ├── context/             # auth context
│       ├── components/          # Layout, ProtectedRoute, UI primitives
│       └── pages/               # tournaments, detail tabs, auth, dashboard
├── server/                      # Express + Node.js backend
│   ├── config/db.js             # Mongoose connection
│   ├── models/                  # User, Tournament, Team, Match, Announcement, Notification, TournamentFollow, AuditLog, Vote
│   ├── middleware/              # auth, validate
│   ├── routes/                  # auth, tournaments, teams, fixtures, matches, standings, dashboard, announcements, stats, notifications, audit, votes, players
│   ├── services/                # fixtures, standings, email, stats, notifications, audit, scheduler, players, realtime
│   ├── tests/                   # logic + opt-in API tests
│   ├── seed.js                  # demo data seeder
│   └── server.js                # entry point
└── README.md
```

## Prerequisites

- Node.js 18 or newer, with npm
- A MongoDB database: a local instance or a MongoDB Atlas cluster

## Installation

```bash
git clone https://github.com/your-username/winora.git
cd winora
```

Backend:

```bash
cd server
npm install
cp .env.example .env   # then edit .env
```

Frontend:

```bash
cd ../client
npm install
```

## Environment Variables

Set these in `server/.env` (see `server/.env.example`):

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | no | API port (default `5000`) |
| `MONGODB_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | Secret for signing JWTs |
| `CLIENT_URL` | no | Frontend origin for CORS (default `http://localhost:5173`) |
| `SMTP_HOST` | no | SMTP host; email is disabled if unset |
| `SMTP_PORT` | no | SMTP port (default `587`) |
| `SMTP_USER` | no | SMTP username |
| `SMTP_PASS` | no | SMTP password |
| `SMTP_FROM` | no | From address (defaults to `SMTP_USER`) |

Email is optional. With no SMTP settings, announcements still post and email sending is skipped.

## Development

Run the backend (from `server/`):

```bash
npm run dev
```

Run the frontend in a second terminal (from `client/`):

```bash
npm run dev
```

The frontend serves on `http://localhost:5173` and proxies `/api` to the backend on `http://localhost:5000`.

Seed demo data (admin, organizer, a tournament, teams, and fixtures):

```bash
cd server
npm run seed
```

Seeded logins: `admin@winora.test / admin123` and `organizer@winora.test / organizer123`.

## Testing

From `server/`:

```bash
npm test                 # fixture, group-stage, and standings logic tests
RUN_DB_TESTS=1 npm test  # also run API tests against an ephemeral MongoDB
```

The logic tests cover round-robin, knockout, and group-stage fixture generation plus standings. The DB-backed tests exercise full HTTP flows (auth, round-robin, knockout BYE progression, the group-knockout phase, and match-events-to-stats). They download a MongoDB binary on first run, so they are opt-in behind `RUN_DB_TESTS`.

## API

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | public | Register (first user becomes admin) |
| POST | `/api/auth/login` | public | Authenticate |
| GET | `/api/auth/me` | auth | Current user |
| PUT | `/api/auth/profile` | auth | Update own profile (name, bio, avatar) |
| PUT | `/api/auth/password` | auth | Change own password |
| POST | `/api/auth/forgot-password` | public | Request a password-reset email |
| POST | `/api/auth/reset-password` | public | Complete a reset with the emailed token |
| POST | `/api/auth/request-organizer` | auth | Viewer requests the organizer role |
| GET | `/api/auth/organizer-requests` | admin | List pending organizer requests |
| PUT | `/api/auth/organizer-requests/:id` | admin | Approve or reject a request |
| GET | `/api/auth/users` | admin | List all users |
| PUT | `/api/auth/users/:id/role` | admin | Change a user's role |
| GET | `/api/tournaments` | public | List with search and filters |
| POST | `/api/tournaments` | admin, organizer | Create |
| GET | `/api/tournaments/:id` | public | Details and team count |
| PUT | `/api/tournaments/:id` | owner, admin | Update |
| DELETE | `/api/tournaments/:id` | owner, admin | Delete (cascades) |
| GET | `/api/teams/tournament/:id` | public | List teams |
| POST | `/api/teams` | owner, admin | Register team |
| PUT | `/api/teams/:id` | owner, admin | Update team |
| DELETE | `/api/teams/:id` | owner, admin | Remove team |
| POST | `/api/teams/:id/players` | owner, admin | Add player |
| POST | `/api/fixtures/generate/:id` | owner, admin | Generate fixtures (group stage for group-knockout) |
| POST | `/api/fixtures/generate-knockout/:id` | owner, admin | Generate the knockout phase from group standings |
| POST | `/api/fixtures/schedule/:id` | owner, admin | Auto-schedule kickoff times and venues |
| DELETE | `/api/fixtures/:id` | owner, admin | Reset fixtures |
| PUT | `/api/teams/:id/formation` | owner, admin | Save formation, jersey numbers, and lineup |
| GET | `/api/matches/tournament/:id` | public | List matches |
| GET | `/api/matches/:id` | public | Single match (for the Live Center) |
| PUT | `/api/matches/:id/schedule` | owner, admin | Set venue and time |
| PUT | `/api/matches/:id/score` | owner, admin | Live score update |
| PUT | `/api/matches/:id/status` | owner, admin | Change status |
| PUT | `/api/matches/:id/result` | owner, admin | Finalize result |
| POST | `/api/matches/:id/events` | owner, admin | Add a timeline event (goal, card, sub) |
| DELETE | `/api/matches/:id/events/:eventId` | owner, admin | Remove a timeline event |
| POST | `/api/matches/:id/commentary` | owner, admin | Post a live commentary line |
| GET | `/api/standings/:id` | public | Points table |
| GET | `/api/standings/:id/export/csv` | public | Standings CSV |
| GET | `/api/standings/:id/export/fixtures.pdf` | public | Fixtures PDF |
| GET | `/api/stats/tournament/:id` | public | Player and team statistics |
| GET | `/api/stats/tournament/:id/top-scorers` | public | Top-scorers leaderboard |
| GET | `/api/stats/tournament/:id/export/csv` | public | Player statistics CSV |
| GET | `/api/players` | public | Cross-tournament player directory (searchable) |
| GET | `/api/players/:name` | public | A player's aggregated profile and career history |
| GET | `/api/votes/match/:id/results` | public | Player-of-the-Match vote tally |
| GET | `/api/votes/match/:id/mine` | auth | The current user's vote for a match |
| POST | `/api/votes/match/:id` | auth | Cast or change a vote |
| PUT | `/api/votes/match/:id/voting` | owner, admin | Open or close voting |
| PUT | `/api/votes/match/:id/finalize` | owner, admin | Finalize Player of the Match |
| GET | `/api/dashboard/stats` | auth | Aggregate stats |
| GET | `/api/announcements/tournament/:id` | public | List announcements |
| POST | `/api/announcements` | owner, admin | Post announcement |
| GET | `/api/notifications` | auth | List own notifications with unread count |
| GET | `/api/notifications/unread-count` | auth | Unread count (for the badge) |
| PUT | `/api/notifications/:id/read` | auth | Mark one notification read |
| PUT | `/api/notifications/read-all` | auth | Mark all read |
| POST | `/api/notifications/follow/:id` | auth | Follow a tournament |
| DELETE | `/api/notifications/follow/:id` | auth | Unfollow a tournament |
| GET | `/api/notifications/follow/:id` | auth | Whether the user follows a tournament |
| GET | `/api/audit` | admin | Global audit log (paginated, filterable) |
| GET | `/api/audit/tournament/:id` | owner, admin | Audit log scoped to a tournament |

## Deployment

The client and server deploy independently.

- **Frontend.** From `client/`, run `npm run build` and host the static `dist/` output on any static host or CDN.
- **Backend.** Run `npm start` from `server/` on a Node host, with MongoDB Atlas as the managed database. Set the production environment variables, and point `CLIENT_URL` at the deployed frontend origin.

## License

To be defined by the project contributors.
#   W i n o r a  
 