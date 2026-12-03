import { io, Socket } from 'socket.io-client';

const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;

class SocketClientService {
  private socket: Socket | null = null;
  private token: string | null = null;

  /**
   * Connects with the given access token (the server rejects anonymous sockets).
   * Reconnects if the token changed since the last call.
   */
  public connect(token: string): Socket {
    if (this.socket && this.token === token) {
      return this.socket;
    }

    this.disconnect();
    this.token = token;
    this.socket = io(socketUrl, {
      auth: { token },
      // Retries forever on network loss; a rejected token is never retried by socket.io
      reconnection: true,
      reconnectionDelay: 2000,
      withCredentials: true,
    });

    this.socket.on('connect_error', (error) => {
      console.warn('⚠️ Real-time connection failed:', error.message);
    });

    return this.socket;
  }

  public getSocket(): Socket | null {
    return this.socket;
  }

  public disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
    this.token = null;
  }
}

export const socketClient = new SocketClientService();
