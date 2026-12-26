// Types for the pure parts of e2e-low-memory.mjs (imported by the web unit tests).
export interface ProcessRow {
  pid: number;
  ppid: number;
  start: number;
}
export declare function pickFiles(names: string[], available: string[]): { files: string[]; unknown: string[] };
export declare function javaMajor(text: string): number;
export declare function memoryWatch(limit: number, ms: number): (free: number, now: number) => boolean;
export declare function ownProcesses(list: ProcessRow[], known: Map<number, number>): ProcessRow[];
