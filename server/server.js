import "dotenv/config";
import { createServer } from "http";
import { Server as SocketServer } from "socket.io";
import { createApp } from "./app.js";
import { connectDB } from "./config/db.js";
import { registerSocketHandlers } from "./services/realtime.js";

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await connectDB(process.env.MONGODB_URI);
    const app = createApp();

    // Wrap the Express app in an HTTP server so Socket.IO can share the port.
    const httpServer = createServer(app);
    const io = new SocketServer(httpServer, {
      cors: {
        origin: process.env.CLIENT_URL || "http://localhost:5173",
        credentials: true,
      },
    });
    registerSocketHandlers(io);

    httpServer.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
      console.log("Realtime (Socket.IO) enabled");
    });
  } catch (err) {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  }
}

start();
