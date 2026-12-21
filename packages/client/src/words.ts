/** The words on every setting, and what each one does on the pitch */
import type { Ask, Plan, Reason, RoleId, Sheet } from './types.ts';
type Choice<K extends keyof Plan> = { key: K; name: string; group: string; options: readonly (readonly [Plan[K], string, string])[] };
export const PLAN: readonly { [K in keyof Plan]: Choice<K> }[keyof Plan][] = [
  { key: 'ment', name: 'Mentality', group: 'Always', options: [[-1, 'Defensive', 'Stay back, take few risks'], [-0.5, 'Cautious', 'A little deeper'], [0, 'Balanced', 'No lean either way'], [0.5, 'Positive', 'A few metres higher'], [1, 'Attacking', 'Men forward, more space behind you']] },
  { key: 'width', name: 'Width', group: 'With the ball', options: [[0, 'Narrow', 'Close together, more through the middle'], [1, 'Normal', 'Ordinary width'], [2, 'Wide', 'Stretch them, more crosses']] },
  { key: 'tempo', name: 'Tempo', group: 'With the ball', options: [[0, 'Slow', 'Keep it and wait'], [1, 'Normal', 'Ordinary pace'], [2, 'Fast', 'Move it quickly, lose it more often']] },
  { key: 'pass', name: 'Passing', group: 'With the ball', options: [[0, 'Short', 'Safe passes to feet'], [1, 'Mixed', 'Whatever is on'], [2, 'Direct', 'Forward early']] },
  { key: 'press', name: 'Pressing', group: 'Without the ball', options: [[0, 'Stand off', 'Hold your shape, save energy'], [1, 'Normal', 'Close down in your half'], [2, 'High', 'Hunt the ball. Costs a lot of energy']] },
  { key: 'line', name: 'Defensive line', group: 'Without the ball', options: [[0, 'Deep', 'Little space behind'], [1, 'Normal', 'Ordinary height'], [2, 'High', 'Squeeze them, space behind']] },
  { key: 'compact', name: 'Distances', group: 'Without the ball', options: [[0, 'Loose', 'Cover the width'], [1, 'Normal', 'Ordinary distances'], [2, 'Tight', 'Close the middle, leave the wings']] },
  { key: 'win', name: 'When you win it', group: 'The moment it changes', options: [['counter', 'Break fast', 'Run at them at once'], ['keep', 'Keep it', 'Settle on the ball first']] },
  { key: 'lose', name: 'When you lose it', group: 'The moment it changes', options: [['press', 'Win it back', 'Swarm the ball for a few seconds'], ['regroup', 'Get back', 'Into your shape at once']] },
];
export const PIECES: readonly { key: Exclude<keyof Sheet['set'], 'aim'>; name: string; options: readonly (readonly [string | number, string])[] }[] = [
  { key: 'cor', name: 'Your corners', options: [['near', 'Near post'], ['mid', 'Middle'], ['far', 'Far post'], ['keeper', 'Crowd the keeper'], ['edge', 'Edge of the box'], ['short', 'Short']] },
  { key: 'wideFree', name: 'Wide free kicks', options: [['near', 'Near post'], ['far', 'Far post'], ['short', 'Short']] },
  { key: 'directFree', name: 'Free kicks in range', options: [['shoot', 'Shoot'], ['layoff', 'Lay it off']] },
  { key: 'defCorner', name: 'Defending corners', options: [['man', 'Man to man'], ['zonal', 'Zones'], ['mixed', 'Both']] },
  { key: 'stayUp', name: 'Men left upfield', options: [[0, 'None'], [1, 'One'], [2, 'Two']] },
];
export const ASKS: readonly (readonly [Extract<Ask, string>, string])[] = [['shoot more', 'Shoot more'], ['shoot less', 'Shoot less'], ['simple', 'Keep it simple'], ['risk', 'Try the hard pass'], ['wide', 'Stay wide'], ['inside', 'Come inside'], ['forward', 'Get forward'], ['hold', 'Hold back'], ['hard', 'Tackle hard'], ['feet', 'Stay on your feet']];
/** Two instructions that cancel each other out */
export const AGAINST: Record<string, string> = { 'shoot more': 'shoot less', 'shoot less': 'shoot more', simple: 'risk', risk: 'simple', wide: 'inside', inside: 'wide', forward: 'hold', hold: 'forward', hard: 'feet', feet: 'hard' };
export const DUTY: Record<number, string> = { [-1]: 'Defend', 0: 'Support', 1: 'Attack' };
export const HEIGHT: Record<number, string> = { [-1]: 'Deeper', 0: 'Normal', 1: 'Higher' };
/** What each role and job does on the pitch. Only things the match really does. */
export const JOBS: Record<RoleId, string> = {
  goalkeeper: 'Stays near his goal', 'sweeper keeper': 'Comes out to clean up behind the defence',
  'central defender': 'Defends first and plays it simple', 'ball-playing defender': 'Looks for the forward pass', 'full-back': 'Supports the winger in front of him', 'wing-back': 'High and wide, with crosses',
  anchor: 'Sits in front of the defence', 'ball-winner': 'Plays it simple once he has it', 'deep playmaker': 'Drops to collect it and looks forward', 'box-to-box': 'Runs, and arrives late in the box', 'central midfielder': 'A bit of everything', 'advanced playmaker': 'High up, looking for the last pass',
  winger: 'Wide, takes men on and crosses', 'inside forward': 'Comes inside to shoot', 'attacking midfielder': 'Runs beyond the striker and shoots',
  'target forward': 'Holds it up and lays it off', poacher: 'Waits for chances', 'complete forward': 'Drops, dribbles and finishes', 'pressing forward': 'Keeps moving on the shoulder of the defence', 'deep-lying forward': 'Drops off and links play',
  'hold shape': 'Keeps his place in the formation', press: 'Goes to the ball earlier than others', 'lead the press': 'Higher, and first to the ball', screen: 'Drops in and guards the middle', cover: 'A step behind the others', 'step out': 'Steps up to meet his man',
  'track back': 'Drops well back to help', 'stay up': 'Waits high for the ball', 'tuck in': 'Closes the gap inside him', 'guard the wing': 'Stays out by the line',
};
export const CONDITION: Record<Reason['condition'], string> = { role: 'His role', style: 'The way you play', coach: 'Coaching', people: 'The players around him', confidence: 'Confidence' };
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
