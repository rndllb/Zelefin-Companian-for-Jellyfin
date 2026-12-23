// Evey's Web Push, relayed. Evey posts a message encrypted to the phone (RFC 8291, aes128gcm) to an address the app
// registered; the relay passes those bytes to Apple or Firebase. Only the phone holds the key, so nothing here can
// read an alert. The address carries the device token, so the relay keeps no state about it.

/** Evey pads relayed messages to 2048 bytes; more than this would not fit in an Apple or Firebase message. */
export const MAX_BODY = 2816;

export function validToken(platform, token) {
  if (platform === "apns") return /^[0-9a-fA-F]{64,200}$/.test(token);
  if (platform === "fcm") return /^[A-Za-z0-9_:\-]{20,512}$/.test(token);
  return false;
}

/** The raw encrypted body, or null when it is larger than [MAX_BODY]. A JSON parser must not touch it. */
export async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= MAX_BODY) chunks.push(chunk);
  }
  return size <= MAX_BODY ? Buffer.concat(chunks) : null;
}

/** What Apple shows if the app's notification extension cannot decrypt. */
export function apnsPayload(body) {
  return JSON.stringify({
    aps: { alert: { title: "Zelefin", body: "New notification" }, sound: "default", "mutable-content": 1 },
    wp: body.toString("base64"),
  });
}

/** A data-only message: the Android app decrypts it and draws the notification itself. */
export function fcmPayload(token, body) {
  return { message: { token, data: { wp: body.toString("base64") }, android: { priority: "HIGH" } } };
}

/** At most [limit] messages a minute for one address. */
export class MinuteLimit {
  constructor(limit) {
    this.limit = limit;
    this.counts = new Map();
    this.minute = 0;
  }

  allow(key, now = Date.now()) {
    const minute = Math.floor(now / 60_000);
    if (minute !== this.minute) {
      this.minute = minute;
      this.counts.clear();
    }
    const count = (this.counts.get(key) || 0) + 1;
    this.counts.set(key, count);
    return count <= this.limit;
  }
}
