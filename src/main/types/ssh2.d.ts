/** Só o que o túnel usa. O @types/ssh2 traria outra versão do @types/node. */
declare module 'ssh2' {
  import type { Duplex } from 'stream';
  import type { EventEmitter } from 'events';

  export interface ConnectConfig {
    host: string;
    port: number;
    username: string;
    password?: string;
    privateKey?: Buffer;
    passphrase?: string;
    tryKeyboard?: boolean;
    readyTimeout?: number;
    keepaliveInterval?: number;
    keepaliveCountMax?: number;
    hostVerifier?: (key: Buffer) => boolean;
  }

  export class Client extends EventEmitter {
    connect(config: ConnectConfig): this;
    forwardOut(srcIp: string, srcPort: number, dstIp: string, dstPort: number, cb: (err: Error | undefined, stream: Duplex) => void): this;
    end(): this;
    destroy(): this;
  }

  export const Server: any;
  export const utils: any;
}
