// Thin wrapper around the Socket.IO server instance. The HTTP entry point
// (server.js) sets the io instance after creating it; routes import the emit
// helpers. When no io is attached (e.g. in unit tests), emits are no-ops, so
// route handlers never need to know whether realtime is active.

let io = null;

export function setIo(instance) {
  io = instance;
}

export function getIo() {
  return io;
}

// Room name for a tournament's live updates.
export function tournamentRoom(tournamentId) {
  return `tournament:${tournamentId}`;
}

// Emits an event to everyone watching a tournament. Safe no-op if realtime is
// not configured.
export function emitToTournament(tournamentId, event, payload) {
  if (!io) return;
  io.to(tournamentRoom(tournamentId)).emit(event, payload);
}

// Registers the connection handlers. Clients join/leave per-tournament rooms so
// updates are scoped to the tournament they are viewing.
export function registerSocketHandlers(ioInstance) {
  setIo(ioInstance);
  ioInstance.on("connection", (socket) => {
    socket.on("join:tournament", (tournamentId) => {
      if (tournamentId) socket.join(tournamentRoom(tournamentId));
    });
    socket.on("leave:tournament", (tournamentId) => {
      if (tournamentId) socket.leave(tournamentRoom(tournamentId));
    });
  });
}
