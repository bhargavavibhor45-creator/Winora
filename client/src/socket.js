import { io } from "socket.io-client";

// A single shared Socket.IO connection. Connects to the same origin; in dev the
// Vite proxy forwards /socket.io (and the websocket upgrade) to the API server.
let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(import.meta.env.VITE_SOCKET_URL || (import.meta.env.PROD ? "https://winora-ekq1.onrender.com" : undefined), { autoConnect: true, transports: ["websocket", "polling"] });
  }
  return socket;
}

// Joins a tournament room and returns a cleanup function that leaves it.
export function joinTournament(tournamentId) {
  const s = getSocket();
  s.emit("join:tournament", tournamentId);
  return () => s.emit("leave:tournament", tournamentId);
}
