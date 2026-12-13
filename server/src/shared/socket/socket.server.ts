import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { config } from '../config/config.js';
import { logger } from '../config/logger.js';
import { resolveAuthenticatedUser } from '../middleware/auth.middleware.js';
import { USER_ROLES, type UserResponseDto } from '../../modules/user/user.types.js';

/** Room every authenticated socket joins; incident broadcasts go here */
export const AUTHENTICATED_ROOM = 'authenticated';

/** Admin sockets also join this room; system metrics go here */
export const ADMIN_ROOM = 'admins';

/** Personal room for targeted notifications */
export const userRoom = (userId: string): string => `user:${userId}`;

class SocketServerManager {
  private io: SocketIOServer | null = null;

  public initialize(httpServer: HttpServer): SocketIOServer {
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: config.corsOrigin,
        credentials: true,
        methods: ['GET', 'POST'],
      },
      pingTimeout: 60000,
    });

    // Handshake authentication: clients pass { auth: { token } }
    this.io.use((socket, next) => {
      const token: unknown = socket.handshake.auth['token'];
      if (typeof token !== 'string' || token === '') {
        next(new Error('Unauthorized'));
        return;
      }
      resolveAuthenticatedUser(token)
        .then(({ user, expiresAt }) => {
          socket.data.user = user;
          if (expiresAt) {
            // Access tokens are short-lived; drop the connection when this one expires.
            // Capped: Node fires delays above 2^31-1 ms (~24.8 days) after 1 ms instead.
            const delay = Math.min(expiresAt * 1000 - Date.now(), 2 ** 31 - 1);
            const timer = setTimeout(() => socket.disconnect(true), delay);
            socket.once('disconnect', () => clearTimeout(timer));
          }
          next();
        })
        .catch(() => next(new Error('Unauthorized')));
    });

    this.io.on('connection', (socket: Socket) => {
      const user = socket.data.user as UserResponseDto;
      void socket.join([AUTHENTICATED_ROOM, userRoom(user.id)]);
      if (user.role === USER_ROLES.ADMIN) void socket.join(ADMIN_ROOM);
      logger.debug(`🔌 Socket connected: ${socket.id} (user ${user.id})`);

      socket.on('disconnect', (reason) => {
        logger.debug(`🔌 Socket disconnected: ${socket.id} (${reason})`);
      });
    });

    logger.info('⚡ Socket.IO server initialized');
    return this.io;
  }

  /**
   * Emits to a room. A no-op when Socket.IO is not running (e.g. HTTP-only tests),
   * so domain services can publish events unconditionally.
   */
  public emitToRoom(room: string, event: string, payload: unknown): void {
    this.io?.to(room).emit(event, payload);
  }

  /** Number of sockets in a room (this process only) */
  public roomSize(room: string): number {
    return this.io?.sockets.adapter.rooms.get(room)?.size ?? 0;
  }

  /** Disconnects every socket of a user, e.g. after deactivation or a role change */
  public disconnectUser(userId: string): void {
    this.io?.in(userRoom(userId)).disconnectSockets(true);
  }

  public getIO(): SocketIOServer {
    if (!this.io) {
      throw new Error('Socket.IO is not initialized. Call initialize() first.');
    }
    return this.io;
  }

  public close(): Promise<void> {
    return new Promise((resolve) => {
      if (this.io) {
        this.io.close(() => {
          logger.info('⚡ Socket.IO server closed');
          this.io = null;
          resolve();
        });
      } else {
        resolve();
      }
    });
  }
}

export const socketManager = new SocketServerManager();
