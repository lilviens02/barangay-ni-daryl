// services/websocket.js

class WebSocketManager {
  constructor(baseUrl = "ws://localhost:5000") {
    this.baseUrl = baseUrl;
    this.connections = {};
    this.listeners = {};
    this.reconnectTimers = {};
    this.retryCount = {}; // ✅ from sir
    this.MAX_RETRIES = 5; // ✅ from sir
  }

  connect(endpoint, token, params = {}) {
    return new Promise((resolve, reject) => {
      try {
        const queryString = new URLSearchParams({
          token,
          ...params
        }).toString();

        const url = `${this.baseUrl}/api/${endpoint}?${queryString}`;
        const ws = new WebSocket(url);

        ws.onopen = () => {
          console.log(`✅ WebSocket connected: ${endpoint}`);
          this.connections[endpoint] = ws;
          this.retryCount[endpoint] = 0; // ✅ reset retries
          resolve(ws);
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            this.notifyListeners(endpoint, data);
          } catch (err) {
            console.error("Failed to parse WebSocket message:", err);
          }
        };

        ws.onerror = (error) => {
          console.error(`❌ WebSocket error (${endpoint}):`, error);
          reject(error);
        };

        ws.onclose = () => {
          console.log(`⚠️ WebSocket disconnected: ${endpoint}`);
          delete this.connections[endpoint];

          if (this.reconnectTimers[endpoint]) {
            clearTimeout(this.reconnectTimers[endpoint]);
          }

          // ✅ LIMIT retries (from sir)
          if (!this.retryCount[endpoint]) this.retryCount[endpoint] = 0;

          if (this.retryCount[endpoint] >= this.MAX_RETRIES) {
            console.warn(`❌ Max retries reached for ${endpoint}`);
            return;
          }

          this.retryCount[endpoint]++;

          this.reconnectTimers[endpoint] = setTimeout(
            () => this.reconnect(endpoint, token, params),
            5000
          );
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  subscribe(endpoint, callback) {
    if (!this.listeners[endpoint]) {
      this.listeners[endpoint] = [];
    }
    this.listeners[endpoint].push(callback);

    return () => {
      this.listeners[endpoint] = this.listeners[endpoint].filter(
        (cb) => cb !== callback
      );
    };
  }

  notifyListeners(endpoint, data) {
    if (this.listeners[endpoint]) {
      this.listeners[endpoint].forEach((callback) => {
        try {
          callback(data);
        } catch (err) {
          console.error("Error in WebSocket listener:", err);
        }
      });
    }
  }

  send(endpoint, message) {
    const ws = this.connections[endpoint];
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    } else {
      console.warn(`Cannot send message: ${endpoint} not connected`);
    }
  }

  disconnect(endpoint) {
    const ws = this.connections[endpoint];
    if (ws) {
      ws.close();
      delete this.connections[endpoint];
    }

    if (this.listeners[endpoint]) {
      delete this.listeners[endpoint];
    }

    if (this.reconnectTimers[endpoint]) {
      clearTimeout(this.reconnectTimers[endpoint]);
      delete this.reconnectTimers[endpoint];
    }
  }

  disconnectAll() {
    Object.keys(this.connections).forEach((endpoint) => {
      this.disconnect(endpoint);
    });
  }

  reconnect(endpoint, token, params) {
    console.log(`🔄 Reconnecting (${this.retryCount[endpoint]})`);
    this.connect(endpoint, token, params).catch(() => {});
  }

  isConnected(endpoint) {
    const ws = this.connections[endpoint];
    return ws && ws.readyState === WebSocket.OPEN;
  }
}

const wsManager = new WebSocketManager();
export default wsManager; // ✅ FIXED