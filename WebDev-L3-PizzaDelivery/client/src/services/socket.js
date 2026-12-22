import { io } from "socket.io-client";

export function createSocketClient(token) {
  return io(import.meta.env.VITE_SOCKET_URL || "http://localhost:5000", {
    autoConnect: false,
    auth: { token },
    transports: ["websocket", "polling"],
    reconnectionAttempts: 5,
  });
}

export default createSocketClient;
