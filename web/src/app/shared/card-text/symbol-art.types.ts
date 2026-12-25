/** The shape of `symbol-art.ts`, the generated art file (SYM-030). Types only, so importing this adds no bytes. */

export type RuneName = 'fury' | 'calm' | 'mind' | 'body' | 'chaos' | 'order';
export type SingleSymbolName = 'legend' | 'champion' | 'unit' | 'spell' | 'gear' | 'rune' | 'battlefield' | 'might' | 'exhaust';
export type SymbolName = RuneName | 'any' | SingleSymbolName;

/** Drawn with `fill-rule: evenodd`. */
export interface SymbolPath {
  d: string;
  /** Left out: the symbol's single color (the text color; white on a rune's disc). */
  fill?: string;
}

/** A symbol in one color. */
export interface SingleSymbol {
  /** Tight around the visible edges ("minX minY width height"), or the symbol sits off the middle line (SYM-026). */
  viewBox: string;
  paths: readonly SymbolPath[];
}

/** One drawing, two uses: white on the round disc, or plain inside a tag. */
export interface RuneSymbol {
  disc: string;
  /** In the disc's coordinates: "0 0 24 24", a circle of radius 12 around 12,12. */
  mark: readonly SymbolPath[];
  /**
   * viewBox around `mark`, in the same coordinates, for the plain use. Tight, except for the wide runes (Fury, Body,
   * Order): theirs is square, so inside a tag they are lower than the energy circle, on the same middle line (SYM-026).
   */
  markBox: string;
}

/** A gradient's line in viewBox coordinates (`gradientUnits="userSpaceOnUse"`). */
export interface GradientVector {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** The rainbow; the plain use draws the same paths in the text color. */
export interface AnySymbol {
  viewBox: string;
  stops: readonly { offset: number; color: string }[];
  vectors: readonly [GradientVector, GradientVector];
  paths: readonly { d: string; vector: 0 | 1 }[];
}

export type SymbolArt = Readonly<Record<RuneName, RuneSymbol> & { any: AnySymbol } & Record<SingleSymbolName, SingleSymbol>>;
