import * as net from "net";

export interface FastKvClientOptions {
  host?: string;
  port?: number;
  timeout?: number;
}

export class FastKvClient {
  private socket: net.Socket;
  private buffer: string = "";
  private pending: Array<{
    resolve: (value: string) => void;
    reject: (reason: Error) => void;
  }> = [];
  private connected: boolean = false;

  private constructor(socket: net.Socket) {
    this.socket = socket;
    this.connected = true;

    this.socket.setEncoding("utf-8");

    this.socket.on("data", (data: string) => {
      this.buffer += data;
      this.processBuffer();
    });

    this.socket.on("error", (err: Error) => {
      this.connected = false;
      while (this.pending.length > 0) {
        const item = this.pending.shift()!;
        item.reject(err);
      }
    });

    this.socket.on("close", () => {
      this.connected = false;
      const err = new Error("Connection closed");
      while (this.pending.length > 0) {
        const item = this.pending.shift()!;
        item.reject(err);
      }
    });
  }

  static connect(addr: string): Promise<FastKvClient>;
  static connect(options: FastKvClientOptions): Promise<FastKvClient>;
  static connect(addrOrOptions: string | FastKvClientOptions): Promise<FastKvClient> {
    let host: string;
    let port: number;
    let timeout: number;

    if (typeof addrOrOptions === "string") {
      const parts = addrOrOptions.split(":");
      host = parts[0] || "127.0.0.1";
      port = parseInt(parts[1], 10) || 6379;
      timeout = 5000;
    } else {
      host = addrOrOptions.host ?? "127.0.0.1";
      port = addrOrOptions.port ?? 6379;
      timeout = addrOrOptions.timeout ?? 5000;
    }

    return new Promise((resolve, reject) => {
      const socket = net.createConnection({ host, port }, () => {
        socket.removeAllListeners("error");
        resolve(new FastKvClient(socket));
      });

      socket.setTimeout(timeout);

      socket.once("error", (err: Error) => {
        reject(new Error(`Failed to connect to ${host}:${port} - ${err.message}`));
      });

      socket.once("timeout", () => {
        socket.destroy();
        reject(new Error(`Connection to ${host}:${port} timed out after ${timeout}ms`));
      });
    });
  }

  private processBuffer(): void {
    let newlineIdx: number;
    while ((newlineIdx = this.buffer.indexOf("\n")) !== -1) {
      const line = this.buffer.slice(0, newlineIdx).trim();
      this.buffer = this.buffer.slice(newlineIdx + 1);

      const item = this.pending.shift();
      if (item) {
        item.resolve(line);
      }
    }
  }

  private sendCommand(cmd: string): Promise<string> {
    if (!this.connected) {
      return Promise.reject(new Error("Not connected to FastKV server"));
    }

    return new Promise((resolve, reject) => {
      this.pending.push({ resolve, reject });

      const payload = cmd.endsWith("\n") ? cmd : cmd + "\n";
      this.socket.write(payload, (err) => {
        if (err) {
          const item = this.pending.pop();
          if (item) {
            item.reject(err);
          }
        }
      });
    });
  }

  async set(key: string, value: string): Promise<string> {
    return this.sendCommand(`SET ${key} ${value}`);
  }

  async get(key: string): Promise<string> {
    return this.sendCommand(`GET ${key}`);
  }

  async del(key: string): Promise<string> {
    return this.sendCommand(`DEL ${key}`);
  }

  async exists(key: string): Promise<boolean> {
    const res = await this.sendCommand(`EXISTS ${key}`);
    return res === "1";
  }

  async setWithExpiry(key: string, value: string, ttl: number): Promise<string> {
    return this.sendCommand(`SET ${key} ${value} --expiry ${ttl}`);
  }

  async save(path: string): Promise<string> {
    return this.sendCommand(`SAVE ${path}`);
  }

  async load(path: string): Promise<string> {
    return this.sendCommand(`LOAD ${path}`);
  }

  disconnect(): void {
    this.connected = false;
    this.socket.destroy();
  }

  get isConnected(): boolean {
    return this.connected;
  }
}

export default FastKvClient;
