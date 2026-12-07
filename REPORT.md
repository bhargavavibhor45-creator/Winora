# MAJOR PROJECT REPORT

on

## Winora: A Web Platform for Organizing and Managing Sports Tournaments

Submitted in partial fulfillment of the requirements for the award of the degree of

**BACHELOR OF TECHNOLOGY**
in
**COMPUTER SCIENCE AND ENGINEERING**

Submitted By:
Vibhor Bhargava (23BCON1947)
Saiyam Jain (23BCON1848)

Under the Supervision of
Dr./Mr./Ms. Guide Name
(Designation)

Department of Computer Science and Engineering
JECRC University, Jaipur

Session: 2025-26

---

## DECLARATION

We, Vibhor Bhargava and Saiyam Jain, certify that the work embodied in this report titled "Winora: A Web Platform for Organizing and Managing Sports Tournaments" is our own work carried out under the supervision of the named guide in the Department of Computer Science and Engineering, JECRC University, Jaipur. The work is original and has not been submitted earlier as a whole or in part for the award of any degree or diploma at this or any other institution or university in India or abroad.

Date:
Place: Jaipur

Signature of Students
Vibhor Bhargava (Reg. No. 23BCON1947)
Saiyam Jain (Reg. No. 23BCON1848)

Counter Signature
Guide

---

## CERTIFICATE

This is to certify that the Major Project titled "Winora: A Web Platform for Organizing and Managing Sports Tournaments" has been completed by Vibhor Bhargava (Reg. No. 23BCON1947) and Saiyam Jain (Reg. No. 23BCON1848) under my supervision during the VII Semester of B.Tech. (CSE), JECRC University, Jaipur.

(Project Guide Signature)
Name:
Designation:

(HOD Signature)
Head, Department of CSE

(Dean Signature)
Dean, School of Engineering

---

## ACKNOWLEDGEMENT

We thank our project guide for direction on scope and review of the implementation. We thank the Department of Computer Science and Engineering, JECRC University, for providing the resources and environment for this work. We thank our peers for testing the application and reporting defects during development.

---

## ABSTRACT

*Organizing a sports tournament by hand means tracking registrations, generating fixtures, recording scores, and recomputing standings across spreadsheets and messages, which is slow and error prone. Winora is a MERN web application that manages a tournament from account creation through to a decided winner. It supports three fixture formats (round robin, knockout, and a group stage feeding a knockout bracket), team and player registration, automatic fixture generation, match scoring with an event timeline, automatic standings, player and team statistics, and a real time Live Match Center. It adds account management with role based access, a password reset flow, an audit log, in app notifications, an automatic fixture scheduler that respects venue availability and team rest, a drag and drop team formation builder, and spectator Player of the Match voting. The stack is a React and Vite frontend with Tailwind CSS, an Express REST API on Node.js, MongoDB through Mongoose, JSON Web Token authentication, and Socket.IO for real time updates. The result is a working system with 30 automated tests covering fixture logic, standings, scheduling, HTTP flows, and the realtime pipeline, all passing.*

Keywords: tournament management, fixture generation, round robin, knockout, standings, WebSocket, role based access control.

---

## TABLE OF CONTENTS

- Chapter 1 Introduction
  - 1.1 Background of the Study
  - 1.2 Problem Statement
  - 1.3 Objectives of the Project
  - 1.4 Scope of the Project
- Chapter 2 Literature Review / Analysis
  - 2.1 Related Work
  - 2.2 Comparative Study
  - 2.3 Feasibility Study
- Chapter 3 System Design
  - 3.1 System Architecture
  - 3.2 Data Model
  - 3.3 Request and Authorization Flow
  - 3.4 Tournament Workflows
- Chapter 4 Implementation
  - 4.1 Tools and Technologies Used
  - 4.2 System Requirements
  - 4.3 Modules Description
  - 4.4 Algorithms and Logic Used
  - 4.5 API Summary
- Chapter 5 Testing and Results
  - 5.1 Test Plan
  - 5.2 Test Cases
  - 5.3 Results
- Chapter 6 Conclusion and Future Work
- References

### LIST OF FIGURES

- Figure 3.1: System architecture
- Figure 3.2: Entity relationship diagram
- Figure 3.3: Use case diagram
- Figure 3.4: Match lifecycle
- Figure 3.5: Knockout progression
- Figure 3.6: Group plus knockout flow
- Figure 4.1: Sequence diagram for a realtime score update
- Figure 4.2: Data flow diagram

---

## CHAPTER 1: INTRODUCTION

### 1.1 Background of the Study

Sports tournaments at the club, college, and amateur level are often run with manual tools. Organizers keep team lists in spreadsheets, draw fixtures by hand, relay scores over chat, and recompute league tables after each match. This approach does not scale, is prone to arithmetic and transcription errors, and gives players and spectators no single place to follow results. A web application can hold the registrations, generate correct fixtures, enforce who is allowed to change what, compute standings deterministically from recorded results, and surface live scores to everyone at once.

### 1.2 Problem Statement

There is no single, sport independent tool in common use at the amateur level that covers the full tournament lifecycle: user accounts and roles, team and player registration, fixture generation for multiple formats, match scoring, automatic standings and knockout progression, statistics, and live result distribution. Winora addresses this gap with one application that manages a tournament from setup to a decided winner.

### 1.3 Objectives of the Project

1. Provide authenticated accounts with three roles (admin, organizer, viewer) and server enforced authorization.
2. Allow organizers to create tournaments and register teams and players.
3. Generate fixtures automatically for round robin, knockout, and group plus knockout formats.
4. Record match scores and events, and compute standings and knockout progression automatically.
5. Aggregate player and team statistics from recorded match events.
6. Push live score, event, and commentary updates to viewers in real time.
7. Provide supporting features: account management, password reset, audit log, notifications, an automatic scheduler, a formation builder, and Player of the Match voting.

### 1.4 Scope of the Project

In scope: the web application (frontend and backend), the data model, fixture and standings logic, the real time layer, exports (CSV and PDF), and automated tests. The application is sport independent, with configurable points and tie breaking per tournament. Email delivery is optional and disabled when SMTP is not configured.

Out of scope: native mobile applications, online payments, and third party authentication providers.

---

## CHAPTER 2: LITERATURE REVIEW / ANALYSIS

### 2.1 Related Work

Existing tools fall into two groups. General spreadsheet and messaging workflows are flexible but manual and error prone, with no enforced rules and no live view. Dedicated commercial platforms exist for specific sports or leagues, but they are often single sport, paid, or closed, and they do not expose their fixture and standings logic for study. Winora takes the dedicated platform approach while remaining sport independent and keeping its logic explicit and testable.

### 2.2 Comparative Study

| Capability | Manual (spreadsheet + chat) | Winora |
| --- | --- | --- |
| Role based access | No | Yes (admin, organizer, viewer) |
| Automatic fixtures | No | Round robin, knockout, group plus knockout |
| Automatic standings | Manual formulas | Computed from results with tie breakers |
| Knockout progression | Manual | Automatic winner advancement |
| Live score distribution | Manual messages | Socket.IO push to subscribers |
| Statistics and profiles | Manual | Aggregated from match events |
| Exports | Copy paste | CSV and PDF |

### 2.3 Feasibility Study

#### 2.3.1 Technical Feasibility

The system uses established, actively maintained technologies: React, Express, MongoDB, Mongoose, and Socket.IO. The fixture and standings logic is implemented as pure functions with no database access, which makes it directly testable. The project builds and its test suite passes, which confirms the approach is workable.

#### 2.3.2 Economic Feasibility

All runtime dependencies are open source. The backend runs on a standard Node host and the frontend is a static build that can be served from any static host or CDN. MongoDB can run locally or on a managed free tier. There is no required licensing cost.

#### 2.3.3 Operational Feasibility

Organizers interact through a browser with no installation. The first registered account becomes the admin; later self signups are viewers, and the admin promotes organizers. Email is optional, so the system runs fully without SMTP configuration.

---

## CHAPTER 3: SYSTEM DESIGN

### 3.1 System Architecture

The application is split into a client and a server that deploy independently.

- Client: a React single page application built with Vite and styled with Tailwind CSS. It holds pages, tournament tabs, reusable UI primitives, an auth context, a fetch based API client, and a shared Socket.IO client.
- Server: an Express REST API using ES modules. Routes delegate to service modules (fixtures, standings, stats, scheduler, players, notifications, audit, email, realtime). Middleware handles JWT authentication and request validation.
- Database: MongoDB accessed through Mongoose models.
- Realtime: a Socket.IO server shares the HTTP port and emits updates to per tournament rooms.

The client calls the REST API over HTTP with a bearer token and subscribes to a Socket.IO room for the tournament it is viewing. The Live Match Center receives score, event, and commentary pushes in real time; other list views poll on a short interval as a fallback.

```mermaid
flowchart TD
    User([User])
    subgraph Client["React Client (Vite + Tailwind)"]
        UI[Pages, Tournament Tabs, UI Primitives]
        Ctx[Auth Context + API Client]
        SC[Socket.IO Client]
    end
    subgraph Server["Express API (Node.js)"]
        MW[Auth + Validation Middleware]
        R[Routes]
        SVC[Services: fixtures, standings, stats,<br/>scheduler, players, notifications, audit, email]
        RT[Socket.IO Server]
    end
    DB[(MongoDB via Mongoose)]

    User --> UI
    UI --> Ctx
    Ctx -->|HTTP + JWT| MW
    MW --> R
    R --> SVC
    SVC --> DB
    R --> DB
    R -->|emit| RT
    RT -->|push to tournament room| SC
    SC --> UI
```

Figure 3.1: System architecture.

### 3.2 Data Model

| Collection | Description |
| --- | --- |
| Users | Accounts, hashed passwords, role, profile (bio, avatar), organizer request state, hashed reset token |
| Tournaments | Format, sport, status, points configuration, group plus knockout configuration, organizer |
| Teams | Name, embedded players (with jersey number and starter flag), formation, tournament reference |
| Matches | Phase, group, round, slot, teams, scores, status, winner, BYE flag, embedded events timeline, commentary, Player of the Match, voting state |
| Announcements | Per tournament notices |
| Notifications | In app notifications per user |
| TournamentFollows | Links a user to a tournament they follow |
| AuditLogs | Append only record of noteworthy actions |
| Votes | One Player of the Match vote per user per match |

Players are embedded subdocuments on teams and are scoped to one tournament. Cross tournament player profiles are built by aggregating roster entries that share a normalized name.

```mermaid
erDiagram
    USER ||--o{ TOURNAMENT : organizes
    USER ||--o{ VOTE : casts
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ TOURNAMENTFOLLOW : follows
    USER ||--o{ AUDITLOG : "acts in"
    TOURNAMENT ||--o{ TEAM : has
    TOURNAMENT ||--o{ MATCH : has
    TOURNAMENT ||--o{ ANNOUNCEMENT : has
    TOURNAMENT ||--o{ TOURNAMENTFOLLOW : "followed by"
    TEAM ||--o{ PLAYER : "embeds"
    MATCH ||--o{ EVENT : "embeds"
    MATCH ||--o{ COMMENTARY : "embeds"
    MATCH ||--o{ VOTE : "receives"
    MATCH }o--|| TEAM : "home/away"

    USER {
        ObjectId _id
        string name
        string email
        string passwordHash
        string role
        string organizerRequest
    }
    TOURNAMENT {
        ObjectId _id
        string name
        string sport
        string format
        string status
        int numGroups
        int teamsAdvancingPerGroup
    }
    TEAM {
        ObjectId _id
        string name
        string formation
        ObjectId tournament
    }
    PLAYER {
        ObjectId _id
        string name
        int jerseyNumber
        bool starter
    }
    MATCH {
        ObjectId _id
        string phase
        string group
        int round
        int slot
        int homeScore
        int awayScore
        string status
        bool votingOpen
    }
    VOTE {
        ObjectId _id
        ObjectId match
        ObjectId user
        ObjectId player
    }
```

Figure 3.2: Entity relationship diagram. PLAYER, EVENT, and COMMENTARY are embedded subdocuments rather than separate collections.

### 3.3 Request and Authorization Flow

Authorization is enforced on the server. The `requireAuth` middleware validates the JWT and loads the user onto the request. The `requireRole` middleware restricts routes to given roles. Per resource ownership checks gate writes so that an organizer can manage only tournaments they own, while an admin can manage all. Reads of public tournament data require no authentication.

```mermaid
flowchart LR
    Viewer([Viewer])
    Organizer([Organizer])
    Admin([Admin])

    subgraph System["Winora"]
        UC1(View tournaments, standings, stats)
        UC2(Watch Live Match Center)
        UC3(Vote for Player of the Match)
        UC4(Follow tournament / notifications)
        UC5(Create and manage own tournament)
        UC6(Register teams and players)
        UC7(Generate fixtures and schedule)
        UC8(Score matches and add events)
        UC9(Manage users and roles)
        UC10(View audit log)
    end

    Viewer --> UC1
    Viewer --> UC2
    Viewer --> UC3
    Viewer --> UC4
    Organizer --> UC5
    Organizer --> UC6
    Organizer --> UC7
    Organizer --> UC8
    Admin --> UC9
    Admin --> UC10
    Organizer -.->|inherits| UC1
    Admin -.->|inherits| UC5
```

Figure 3.3: Use case diagram. An organizer can do everything a viewer can plus manage its own tournaments; an admin can do everything an organizer can plus manage users and view the audit log.

### 3.4 Tournament Workflows

Match lifecycle: a match moves from scheduled to live when a score is first entered, and to completed when a result is finalized.

```mermaid
stateDiagram-v2
    [*] --> scheduled
    scheduled --> live: score entered
    live --> completed: result finalized
    scheduled --> completed: result finalized
    completed --> [*]
```

Figure 3.4: Match lifecycle.

Knockout progression: the bracket is padded to the next power of two with BYEs, BYE matches auto complete, and the winner of each match advances into the correct slot of the next round. Finalizing the last match completes the tournament.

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

Figure 3.5: Knockout progression.

Group plus knockout: teams are split into balanced groups and play round robin within each group. Once every group match is complete, the knockout phase is generated, seeded from the group standings, with group winners interleaved across the bracket.

```mermaid
flowchart LR
    A[Split teams into groups] --> B[Round-robin within each group]
    B --> C{All group matches done?}
    C -->|No| B
    C -->|Yes| D[Seed qualifiers from group standings]
    D --> E[Generate knockout bracket]
    E --> F[Knockout progression]
```

Figure 3.6: Group plus knockout flow.

---

## CHAPTER 4: IMPLEMENTATION

### 4.1 Tools and Technologies Used

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 5, Tailwind CSS 3, React Router 6 |
| Drag and drop | @dnd-kit (core, sortable, utilities) |
| Realtime client | socket.io-client 4 |
| Backend | Node.js, Express 4 (ES modules) |
| Database | MongoDB with Mongoose 8 |
| Realtime server | Socket.IO 4 |
| Authentication | JSON Web Tokens, bcryptjs |
| Validation | express-validator |
| Exports | pdfkit (PDF), csv-stringify (CSV) |
| Email | nodemailer (optional) |
| Testing | Node test runner, supertest, socket.io-client, mongodb-memory-server |

### 4.2 System Requirements

Software: Node.js 18 or newer with npm, and a MongoDB database (local or managed).

Hardware: any machine able to run Node.js and a browser. There are no special hardware requirements.

Environment variables (server): `MONGODB_URI` and `JWT_SECRET` are required; `PORT`, `CLIENT_URL`, and the SMTP variables are optional.

### 4.3 Modules Description

- Authentication and accounts: registration, login, current user, profile edit, password change, password reset (hashed token with one hour expiry), organizer requests, and admin user and role management.
- Tournaments: create, read, update, delete (cascading to teams and matches), search, and filter.
- Teams and players: team registration capped by maximum teams, roster management, and a formation and lineup editor.
- Fixtures: generation for the three formats, knockout phase generation from group standings, an automatic scheduler, and fixture reset.
- Matches: scheduling, live scoring, status transitions, result finalization with knockout advancement, an event timeline (goal, yellow card, red card, substitution), and live commentary.
- Standings and statistics: points table with tie breakers, player and team statistics from events, and a cross tournament player directory and profiles.
- Engagement: announcements, in app notifications with tournament follow, an audit log, and Player of the Match voting.
- Realtime: a Live Match Center that updates scores, events, and commentary over Socket.IO.
- Exports: standings as CSV, player statistics as CSV, and the fixture list as PDF.

The following sequence shows the realtime score update path, where an organizer's HTTP write is pushed to every viewer subscribed to the tournament room.

```mermaid
sequenceDiagram
    participant O as Organizer (browser)
    participant V as Viewer (browser)
    participant API as Express API
    participant DB as MongoDB
    participant IO as Socket.IO

    V->>IO: join tournament room
    O->>API: PUT /matches/:id/score (JWT)
    API->>API: requireAuth + ownership check
    API->>DB: save match score
    API->>IO: emit match:score to room
    IO-->>V: match:score payload
    API-->>O: 200 updated match
    V->>V: update scoreboard and feed
```

Figure 4.1: Sequence diagram for a realtime score update.

The following data flow diagram shows how data moves between the user, the API, the services, and the database.

```mermaid
flowchart LR
    U([User]) -->|credentials, actions| P1[Auth + Routes]
    P1 -->|queries/writes| D1[(Users / Tournaments / Teams / Matches)]
    P1 -->|team ids| P2[Fixture Service]
    P2 -->|generated matches| D1
    D1 -->|completed matches| P3[Standings + Stats Service]
    P3 -->|tables, leaderboards| U
    D1 -->|match events| P4[Realtime + Notifications]
    P4 -->|live pushes, notices| U
```

Figure 4.2: Data flow diagram.

### 4.4 Algorithms and Logic Used

- Round robin: the circle method. For an odd team count a placeholder rotates through, producing one bye per round. Every team meets every other team once.
- Knockout seeding: the team count is padded to the next power of two with BYEs spread across the bracket. BYE matches are pre completed with the present team as the winner, and later rounds are created as empty placeholders filled by progression.
- Winner advancement: the winner of (round r, slot s) advances to (round r+1, slot floor(s/2)), on the home side when s is even and the away side when s is odd. Advancement is scoped to the match phase so a group plus knockout bracket advances only within its knockout matches.
- Standings: completed, non BYE matches are tallied into played, won, drawn, lost, goals for, goals against, and points using the tournament's points configuration. Rows are ranked by points, then goal difference, then goals for.
- Scheduler: matches are placed into the earliest available slot such that no team plays again within the rest period and no venue hosts two matches in the same slot. BYE and placeholder matches are skipped.
- Player statistics: events are tallied by embedded player id; goals and cards per player feed the leaderboard and per player and per team stats.

The fixture, standings, and scheduler logic are pure functions with no database access, which keeps them deterministic and unit testable.

### 4.5 API Summary

The REST API is grouped by resource under `/api`: `auth`, `tournaments`, `teams`, `fixtures`, `matches`, `standings`, `stats`, `players`, `dashboard`, `announcements`, `notifications`, `votes`, and `audit`. A health endpoint at `/api/health` reports server status and database connection state. Public reads (tournament lists, matches, standings, stats, player profiles, vote results) require no token; writes require authentication and the appropriate role or ownership.

---

## CHAPTER 5: TESTING AND RESULTS

### 5.1 Test Plan

Testing is split into two layers. Pure logic (fixtures, group stage, standings, scheduler) is unit tested without a database. HTTP flows and the realtime pipeline are integration tested against an in memory MongoDB using supertest and a Socket.IO client. The database backed tests are opt in behind the `RUN_DB_TESTS` environment variable because they provision a MongoDB binary.

### 5.2 Test Cases

Representative cases include:

- Round robin produces the correct number of unique pairings and skips bye pairings for odd counts.
- Knockout pads to a power of two, auto completes BYE matches, and maps winners to the correct next slot.
- Group stage produces the right number of matches per group, tagged by group.
- Standings tally wins, draws, and losses, ignore incomplete and BYE matches, and break ties by goal difference then goals for.
- Scheduler assigns a time and venue to every real match, honors the rest period, and keeps a single venue to one match per slot while two venues allow parallel slots.
- Full HTTP flows for round robin, knockout BYE progression, and the group plus knockout phase.
- Match events drive player statistics; Player of the Match voting opens, records, and finalizes; auto scheduling and formation saving persist correctly; cross tournament player aggregation sums goals by name.
- A score update sent over HTTP is received by a connected Socket.IO client subscribed to the tournament room.

### 5.3 Results

The full suite contains 30 tests across five files. With `RUN_DB_TESTS=1` all 30 pass, with 0 failures, including the database backed HTTP flows and the realtime socket test. The frontend production build completes without errors.

---

## CHAPTER 6: CONCLUSION AND FUTURE WORK

Summary: Winora is a working MERN application that manages the full tournament lifecycle for three fixture formats, with automatic fixtures, standings, and knockout progression, statistics, a real time Live Match Center, and supporting features for accounts, scheduling, formations, voting, notifications, and auditing.

Achievements: role based authorization enforced on the server; three fixture formats including a group plus knockout hybrid; deterministic, unit tested fixture and standings logic; a realtime layer verified end to end; and a 30 test suite that passes.

Limitations: players are embedded per tournament, so cross tournament profiles aggregate by name rather than a global player identity. Live updates use a shared Socket.IO connection with polling as a fallback rather than per client presence. Email is optional and off without SMTP.

Future scope: a global player entity with explicit identity and career records; assist events to extend player statistics; richer scheduling constraints such as per team blackout dates; and native mobile clients.

---

## REFERENCES

1. React documentation. https://react.dev/
2. Vite documentation. https://vite.dev/
3. Tailwind CSS documentation. https://tailwindcss.com/
4. Express documentation. https://expressjs.com/
5. Node.js documentation. https://nodejs.org/
6. MongoDB documentation. https://www.mongodb.com/docs/
7. Mongoose documentation. https://mongoosejs.com/
8. Socket.IO documentation. https://socket.io/docs/
9. JSON Web Tokens. https://jwt.io/
