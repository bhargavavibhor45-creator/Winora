import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:5000",
      // Proxy Socket.IO (including the websocket upgrade) to the API server.
      "/socket.io": {
        target: "http://localhost:5000",
        ws: true,
      },
    },
  },
});
