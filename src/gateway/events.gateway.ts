import { Injectable } from '@nestjs/common';
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@Injectable()
@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true,
  },
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  handleConnection(client: Socket) {
    console.log(`[Socket.io] Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`[Socket.io] Client disconnected: ${client.id}`);
  }

  /** Broadcast log entry ใหม่ (allowed หรือ blocked) ไปยัง client ที่เชื่อมต่ออยู่ทั้งหมด */
  broadcastLog(log: Record<string, any>) {
    this.server.emit('new-log', log);
  }

  /** Broadcast timeline updated event ไปยัง client ที่เชื่อมต่ออยู่ทั้งหมด */
  broadcastTimelineUpdated() {
  this.server.emit('timeline-updated');
  }

  /** Broadcast stats updated event ไปยัง client ที่เชื่อมต่ออยู่ทั้งหมด */
  broadcastStatsUpdated() {
    this.server.emit('stats-updated');
  }
  /** Broadcast geo data updated event ไปยัง client ที่เชื่อมต่ออยู่ทั้งหมด */
  broadcastGeoDataUpdated() {
    this.server.emit('geo-data-updated');
  }

  broadcastLogDeleted() {
    this.server.emit('fetch-recent-logs');
  }

}