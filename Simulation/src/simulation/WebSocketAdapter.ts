// ============================================================
// WebSocket Adapter — Connects to FastAPI backend
// Falls back to simulation adapter when backend unavailable
// ============================================================

import type { WSMessage, WSMessageType } from '../types';

type MessageHandler = (message: WSMessage) => void;

export class WebSocketAdapter {
  private ws: WebSocket | null = null;
  private endpoint: string;
  private handlers: Map<string, MessageHandler[]> = new Map();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 2000;
  private _isConnected = false;

  constructor(endpoint: string = 'ws://localhost:8000/ws/intentia') {
    this.endpoint = endpoint;
  }

  get isConnected(): boolean {
    return this._isConnected;
  }

  connect(): void {
    try {
      this.ws = new WebSocket(this.endpoint);

      this.ws.onopen = () => {
        this._isConnected = true;
        this.reconnectAttempts = 0;
        console.log('[WS] Connected to', this.endpoint);
        this.emit('connection.open', { connected: true });
      };

      this.ws.onmessage = (event) => {
        try {
          const msg: WSMessage = JSON.parse(event.data);
          this.dispatch(msg);
        } catch (err) {
          console.error('[WS] Failed to parse message:', err);
        }
      };

      this.ws.onclose = () => {
        this._isConnected = false;
        console.log('[WS] Disconnected');
        this.emit('connection.close', { connected: false });
        this.scheduleReconnect();
      };

      this.ws.onerror = (err) => {
        console.warn('[WS] Connection error — backend may not be running');
        this._isConnected = false;
      };
    } catch (err) {
      console.warn('[WS] Cannot connect — using simulation adapter');
      this._isConnected = false;
    }
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this._isConnected = false;
  }

  send(type: WSMessageType, data: unknown): void {
    const message: WSMessage = {
      version: 1,
      type,
      timestamp: Date.now(),
      data,
    };

    if (this.ws && this._isConnected) {
      this.ws.send(JSON.stringify(message));
    }
  }

  on(type: string, handler: MessageHandler): void {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, []);
    }
    this.handlers.get(type)!.push(handler);
  }

  off(type: string, handler: MessageHandler): void {
    const handlers = this.handlers.get(type);
    if (handlers) {
      const idx = handlers.indexOf(handler);
      if (idx >= 0) handlers.splice(idx, 1);
    }
  }

  private dispatch(message: WSMessage): void {
    const handlers = this.handlers.get(message.type);
    if (handlers) {
      handlers.forEach((h) => h(message));
    }
    // Also dispatch to wildcard listeners
    const wildcardHandlers = this.handlers.get('*');
    if (wildcardHandlers) {
      wildcardHandlers.forEach((h) => h(message));
    }
  }

  private emit(type: string, data: unknown): void {
    this.dispatch({ version: 1, type, timestamp: Date.now(), data });
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('[WS] Max reconnect attempts reached — staying in simulation mode');
      return;
    }
    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1);
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }
}

/**
 * Simulation Adapter — generates mock WebSocket messages
 * Uses the same WSMessage protocol as the real backend.
 */
export class SimulationAdapter {
  private handlers: Map<string, MessageHandler[]> = new Map();

  on(type: string, handler: MessageHandler): void {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, []);
    }
    this.handlers.get(type)!.push(handler);
  }

  /** Emit a simulated message through the same protocol */
  emit(type: WSMessageType, data: unknown): void {
    const message: WSMessage = {
      version: 1,
      type,
      timestamp: Date.now(),
      data,
    };
    const handlers = this.handlers.get(type);
    if (handlers) {
      handlers.forEach((h) => h(message));
    }
  }
}

export const wsAdapter = new WebSocketAdapter();
export const simAdapter = new SimulationAdapter();
