import { io, type Socket } from 'socket.io-client';
import { API_URL } from '@/config';

let socket: Socket | null = null;
let socketToken: string | null = null;

/** One shared, authenticated Socket.IO connection (auto-reconnects). */
export function getSocket(token: string): Socket {
  if (socket && socketToken === token) return socket;
  socket?.disconnect();
  socketToken = token;
  socket = io(API_URL, {
    auth: { token },
    transports: ['websocket'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
  });
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
  socketToken = null;
}
