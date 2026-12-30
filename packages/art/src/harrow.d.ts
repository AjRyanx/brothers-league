/** The typed edge of Harrow Bay's drawing code. Only `characters.ts` should use it. */
export interface HarrowLook { skin: number; hair: number; eye: number; hs: string; tx: number; nat: number; fc: number[]; fh: string; fit: string; top: number; len?: number; gl?: string; jw?: string }
export interface HarrowPerson { id: number; g: 'm' | 'f'; age: number; mood: number; wt: number; num?: number; name?: string; look: HarrowLook }
export interface Outfit { n: string; tag: string; q: number; neck: string; sl: string; bot: string; bc: string; fix: string; trim?: string; tie?: string; sock?: string; sleeve?: string; pat?: string; numc?: string; numb?: string; band?: string }
export interface Pose { hip: [number, number]; rot: number; turn: number; back: boolean; a: [number, number][]; h: [number, number][]; el: number; kn: number; sit: number; stiff?: number; knOut?: number; elOut?: number; /** ours: longer arms at full stretch, and gloves */ reach?: number; glove?: string }
export interface Pen { s: string; parts?: Record<string, string> }
export const SKIN: string[], HAIR: string[], EYES: string[], SKIN_ROW: number[], PX: number, HNAME: Record<string, string>, OUTFITS: Record<string, Outfit>, FC: Record<string, number>, TORSO: Record<string, string>;
export const PARTS: Record<'hairB' | 'head' | 'rear' | 'torso' | 'torsoB' | 'face', [number, number, number, number, number]>;
export const FACES: Record<string, string[]>;
export function useRandom(next: () => number): void;
export function drawOn(c: unknown): void;
export function randomFace(g: 'm' | 'f'): number[];
export function headSvg(p: HarrowPerson, happy?: number | string, turned?: 0 | 1 | 2): [string, string, string];
export function torsoSvg(p: HarrowPerson, back?: boolean): string;
export function partSvg(p: HarrowPerson): Record<string, string>;
export function avatar(p: HarrowPerson, size: number, happy?: number | string): string;
export function figure(p: HarrowPerson, height: number, happy?: number | string): string;
export function svgPen(): Pen;
export const pen: object;
export function body(pen: object, p: HarrowPerson, pose: Pose, o: { half?: boolean }): void;
export function poseOf(kind: string, seconds: number, o: { id: number; back?: boolean }): Pose;
export function dk(hex: string, f: number): string;
export function mixc(hex: string, to: string, a: number): string;
