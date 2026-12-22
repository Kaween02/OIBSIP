import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createSocketClient } from "../services/socket.js";
import { useAuth } from "./AuthContext.jsx";

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token, user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);

  const userId = user?.id || user?._id || "";
  const shouldConnect = Boolean(token && userId);

  useEffect(() => {
    if (!shouldConnect) {
      socketRef.current = null;
      setSocket(null);
      setConnected(false);
      return undefined;
    }

    const client = createSocketClient(token);
    socketRef.current = client;
    setSocket(client);
    setConnected(false);

    const handleConnect = () => setConnected(true);
    const handleDisconnect = () => setConnected(false);
    const handleConnectError = () => setConnected(false);

    client.on("connect", handleConnect);
    client.on("disconnect", handleDisconnect);
    client.on("connect_error", handleConnectError);
    client.connect();

    return () => {
      client.off("connect", handleConnect);
      client.off("disconnect", handleDisconnect);
      client.off("connect_error", handleConnectError);
      client.disconnect();

      if (socketRef.current === client) {
        socketRef.current = null;
      }
    };
  }, [shouldConnect, token, userId]);

  const joinOrderRoom = useCallback((orderId) => {
    const client = socketRef.current;
    if (!client || !orderId || !client.connected) {
      return;
    }
    client.emit("join-order-room", String(orderId));
  }, []);

  const leaveOrderRoom = useCallback((orderId) => {
    const client = socketRef.current;
    if (!client || !orderId || !client.connected) {
      return;
    }
    client.emit("leave-order-room", String(orderId));
  }, []);

  const value = useMemo(
    () => ({ socket, connected, joinOrderRoom, leaveOrderRoom }),
    [socket, connected, joinOrderRoom, leaveOrderRoom]
  );

  return (
    <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);

  if (!context) {
    throw new Error("useSocket must be used inside a SocketProvider.");
  }

  return context;
}
