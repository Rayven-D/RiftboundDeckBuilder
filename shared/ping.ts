// Pure TypeScript shared by web/ and functions/ (no Angular, no Firebase imports).
// The reply shape of the `ping` callable: the pattern for later callables (H-836).
export interface PingReply {
  uid: string;
}

export function pingReply(uid: string): PingReply {
  return { uid };
}
