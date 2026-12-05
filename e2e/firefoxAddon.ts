import { connect, type Socket } from 'node:net';

// Firefox's Remote Debugging Protocol frames each JSON packet as "<byte length>:<json>".
const PACKET_SEPARATOR = ':';
const CONNECT_RETRY_DELAY_MS = 100;
const CONNECT_ATTEMPTS = 50;

interface Packet {
  from?: string;
  error?: string;
  message?: string;
  [key: string]: unknown;
}

function connectWithRetry(port: number): Promise<Socket> {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const attempt = () => {
      const socket = connect(port, '127.0.0.1');
      socket.once('connect', () => resolve(socket));
      socket.once('error', (err) => {
        socket.destroy();
        // The debugger server starts listening a moment after the browser does.
        if (++attempts < CONNECT_ATTEMPTS) setTimeout(attempt, CONNECT_RETRY_DELAY_MS);
        else reject(err);
      });
    };
    attempt();
  });
}

/** Reads packets in arrival order; each call to `next` resolves with the next unread one. */
function packetReader(socket: Socket): () => Promise<Packet> {
  let buffer = Buffer.alloc(0);
  const packets: Packet[] = [];
  const waiting: ((packet: Packet) => void)[] = [];
  socket.on('data', (chunk: Buffer) => {
    buffer = Buffer.concat([buffer, chunk]);
    for (;;) {
      const separator = buffer.indexOf(PACKET_SEPARATOR);
      if (separator === -1) return;
      const length = Number(buffer.subarray(0, separator).toString());
      const end = separator + 1 + length;
      if (buffer.length < end) return;
      const packet = JSON.parse(buffer.subarray(separator + 1, end).toString()) as Packet;
      buffer = buffer.subarray(end);
      const waiter = waiting.shift();
      if (waiter) waiter(packet);
      else packets.push(packet);
    }
  });
  return () => {
    const packet = packets.shift();
    return packet ? Promise.resolve(packet) : new Promise((resolve) => waiting.push(resolve));
  };
}

/**
 * Installs an unpacked extension as a temporary add-on in a Firefox started with
 * `-start-debugger-server <port>`. Playwright has no API for Firefox extensions.
 */
export async function installTemporaryAddon(port: number, addonPath: string): Promise<void> {
  const socket = await connectWithRetry(port);
  const next = packetReader(socket);
  const request = async (packet: Packet): Promise<Packet> => {
    const body = Buffer.from(JSON.stringify(packet));
    socket.write(`${body.length}${PACKET_SEPARATOR}`);
    socket.write(body);
    const reply = await next();
    if (reply.error) throw new Error(`Firefox debugger: ${reply.error}: ${reply.message ?? ''}`);
    return reply;
  };
  try {
    // The server greets every new connection before it answers requests.
    await next();
    const root = await request({ to: 'root', type: 'getRoot' });
    await request({ to: root.addonsActor as string, type: 'installTemporaryAddon', addonPath });
  } finally {
    socket.destroy();
  }
}
