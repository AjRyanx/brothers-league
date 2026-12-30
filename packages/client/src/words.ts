/** The words on every setting, and what each one does on the pitch */
import type { Care, IdeaId } from '@bl/engine';
import type { Playstyle, Position, Trait } from '@bl/shared';
import type { Ask, Plan, Reason, RoleId, Sheet } from './types.ts';
type Setting = Exclude<keyof Plan, 'ideas' | 'backsStay' | 'extraWho' | 'leads' | 'swaps' | 'high' | 'deep' | 'watch'>;
type Choice<K extends Setting> = { key: K; name: string; group: string; options: readonly (readonly [Exclude<Plan[K], undefined>, string, string])[] };
export const PLAN: readonly { [K in Setting]-?: Choice<K> }[Setting][] = [
  { key: 'ment', name: 'Mentality', group: 'Always', options: [[-1, 'Defensive', 'Stay back, take few risks'], [-0.5, 'Cautious', 'A little deeper'], [0, 'Balanced', 'No lean either way'], [0.5, 'Positive', 'A few metres higher'], [1, 'Attacking', 'Men forward, more space behind you']] },
  { key: 'keeperBall', name: 'From the keeper', group: 'Starting', options: [['short', 'Short', 'Your centre-backs split to the edges of the box. A ball lost there is close to your goal'], ['mixed', 'Mixed', 'Short if somebody is free, long if not'], ['long', 'Long', 'Everybody moves up first. Many of these balls go to them']] },
  { key: 'extra', name: 'Extra man at the back', group: 'Starting', options: [['none', 'Nobody', 'Your centre-backs start it by themselves'], ['mid', 'A midfielder', 'He drops between the centre-backs. One man fewer further up'], ['back', 'A full-back', 'He helps the centre-backs start it, so he arrives late up front'], ['two', 'Two players', 'Two players drop in beside the centre-backs to form a 3+2 or double-pivot base']] },
  { key: 'pressed', name: 'When they press you', group: 'Starting', options: [['through', 'Play through it', 'Short passes and one-twos. A mistake is a chance for them'], ['mixed', 'Mixed', 'They decide for themselves'], ['over', 'Go over it', 'A ball over the top at once. You need a striker who wins it or chases it']] },
  { key: 'way', name: 'Which way', group: 'Moving up', options: [['left', 'Left', 'Men gather there, two against one. They learn it and move over too'], ['flanks', 'Both flanks', 'Men spread to both wings and attack down the sides'], ['any', 'Anywhere', 'Wherever there is room'], ['middle', 'Middle', 'Short passes between their lines. Crowded, and a lost ball hurts'], ['right', 'Right', 'Men gather there, two against one. They learn it and move over too']] },
  { key: 'switches', name: 'Changing sides', group: 'Moving up', options: [[0, 'Rarely', 'You stay on one side. Easier to defend'], [1, 'Sometimes', 'When the far man is free'], [2, 'Often', 'Long balls across to a free man. Some go astray']] },
  { key: 'takeOn', name: 'Taking men on', group: 'Moving up', options: [[0, 'Seldom', 'They pass instead. Fewer gaps'], [1, 'Normal', 'When it makes sense'], [2, 'Often', 'More duels, mostly by your best dribblers. More lost balls']] },
  { key: 'width', name: 'Width', group: 'Moving up', options: [[0, 'Narrow', 'Close together, more through the middle'], [1, 'Normal', 'Ordinary width'], [2, 'Wide', 'Stretch them, more crosses']] },
  { key: 'tempo', name: 'Tempo', group: 'Moving up', options: [[0, 'Slow', 'Keep it and wait'], [1, 'Normal', 'Ordinary pace'], [2, 'Fast', 'Move it quickly, lose it more often']] },
  { key: 'pass', name: 'Passing', group: 'Moving up', options: [[0, 'Short', 'Safe passes to feet'], [1, 'Mixed', 'Whatever is on'], [2, 'Direct', 'Forward early']] },
  { key: 'patience', name: 'Patience', group: 'Finishing', options: [[0, 'Early', 'Shots and crosses at the first sight of goal. Poorer chances'], [1, 'Normal', 'They pick the moment'], [2, 'Work it in', 'They wait for a good chance. Fewer shots, and the defence gets back']] },
  { key: 'crossFrom', name: 'Crosses from', group: 'Finishing', options: [['early', 'Early', 'As soon as he has room. Far out, so easier to clear'], ['any', 'When it’s on', 'He decides'], ['line', 'The goal line', 'He runs all the way first. He has to get there']] },
  { key: 'crossKind', name: 'Kind of cross', group: 'Finishing', options: [['high', 'High', 'In the air. You need men who win headers'], ['low', 'Low', 'Hard along the ground in front of the goal'], ['cut', 'Pulled back', 'To men arriving at the edge of the six-yard box'], ['any', 'What fits', 'He looks who is free']] },
  { key: 'crossAim', name: 'Aim for', group: 'Finishing', options: [['near', 'Near post', 'The runs go there. Easier to defend once they know'], ['far', 'Far post', 'The runs go there. Easier to defend once they know'], ['any', 'Best man', 'Whoever stands best']] },
  { key: 'longShots', name: 'Long shots', group: 'Finishing', options: [[0, 'Seldom', 'They look for a pass. Defenders crowd the box'], [1, 'Normal', 'When there is room'], [2, 'Often', 'Shots from outside the box. Many attacks end early']] },
  { key: 'start', name: 'Where you start', group: 'Defending', options: [['high', 'At their box', 'Your first man goes to their defenders. More room between him and your last line'], ['mid', 'Halfway', 'You let them come to halfway'], ['low', 'Your half', 'You wait for them. They have the ball in peace until then']] },
  { key: 'press', name: 'How hard you press', group: 'Defending', options: [[0, 'Stand off', 'One man goes, the rest hold. They have time on the ball'], [1, 'Normal', 'Two men go'], [2, 'Hunt', 'Four men go. Costs a lot of energy']] },
  { key: 'push', name: 'Push them', group: 'Defending', options: [['left', 'Left flank', 'Your men force them toward the left wing to trap them there'], ['in', 'Inside', 'Your men block the wing. Bad if they get through'], ['any', 'No matter', 'You block what is nearest'], ['out', 'To the side', 'Your men block the middle. More crosses to defend'], ['right', 'Right flank', 'Your men force them toward the right wing to trap them there']] },
  { key: 'line', name: 'Defensive line', group: 'Defending', options: [[0, 'Deep', 'Your last men stand far back, always. They come closer, and a gap opens when you attack'], [1, 'Normal', 'Ordinary height'], [2, 'High', 'Your last men stand far up, always. Space behind them']] },
  { key: 'compact', name: 'Side to side', group: 'Defending', options: [[0, 'Loose', 'Your men spread over the width. Gaps in the middle'], [1, 'Normal', 'Ordinary distances'], [2, 'Tight', 'Your men stand close, side by side. Leaves the wings']] },
  { key: 'trigger', name: 'What starts it', group: 'Defending', options: [['always', 'Always', 'They press as soon as the ball is in reach'], ['slip', 'A mistake', 'They wait for a loose ball or a pass back, then go together. Good teams make few'], ['wide', 'A wide pass', 'They wait until the ball is by the line, then close it in. They can stay in the middle'], ['middle', 'A central pass', 'They wait until the ball goes into their midfield, then press around the pivot']] },
  { key: 'marking', name: 'Marking', group: 'Defending', options: [['space', 'Spaces', 'Everybody guards an area'], ['near', 'Near the ball', 'Areas first. Close to the ball everybody takes a man. A quick switch finds somebody free'], ['men', 'Men', 'Everybody follows his own man. One lost duel opens everything']] },
  { key: 'theirs', name: 'Their crosses', group: 'Defending', options: [['stop', 'Stop them', 'The full-back goes out to the winger. More room in the box'], ['any', 'Normal', 'He goes if he can get there'], ['box', 'Guard the box', 'He stays by the post. More crosses come in']] },
  { key: 'trap', name: 'Offside trap', group: 'Defending', options: [[false, 'Off', 'The line drops with their runners'], [true, 'On', 'The line steps up together. One man too slow and they are through']] },
  { key: 'win', name: 'When you win it', group: 'Winning and losing', options: [['counter', 'Break fast', 'Run at them at once'], ['keep', 'Keep it', 'Settle on the ball first']] },
  { key: 'lose', name: 'When you lose it', group: 'Winning and losing', options: [['press', 'Win it back', 'Swarm the ball for a few seconds'], ['regroup', 'Get back', 'Into your shape at once']] },
];
/** What you can do about one of theirs */
export const CARE: Record<Care, { name: string; what: string }> = {
  close: { name: 'Mark him closely', what: 'One man stays with him all match, and is missing somewhere else' },
  two: { name: 'Two men on him', what: 'He hardly gets the ball. Somebody else is free' },
  leave: { name: 'Leave him the ball', what: 'Nobody goes to him. He has all the time he wants' },
  weak: { name: 'Onto his weaker foot', what: 'Your men stand on the side of his good foot. The other way is open' },
};
/** What a closed card says about a choice that is not the normal one */
export const SAYS: Partial<Record<Setting, Record<string, string>>> = {
  keeperBall: { short: 'short from the keeper', long: 'long from the keeper' }, extra: { mid: 'a midfielder drops in', back: 'a full-back helps start it', two: 'two players help start it' }, pressed: { through: 'plays through a press', over: 'goes over a press' },
  way: { left: 'down the left', flanks: 'down both flanks', middle: 'through the middle', right: 'down the right' }, switches: { 0: 'few switches', 2: 'often switches sides' }, takeOn: { 0: 'few duels', 2: 'takes men on' }, width: { 0: 'narrow', 2: 'wide' }, tempo: { 0: 'slow', 2: 'fast' }, pass: { 0: 'short passes', 2: 'direct' },
  patience: { 0: 'early balls', 2: 'worked into the box' }, crossFrom: { early: 'early crosses', line: 'crosses from the goal line' }, crossKind: { high: 'high crosses', low: 'low crosses', cut: 'pulled back' }, crossAim: { near: 'near post', far: 'far post' }, longShots: { 0: 'few long shots', 2: 'long shots' },
  win: { counter: 'break fast', keep: 'keep it' }, lose: { press: 'win it back at once', regroup: 'get back into shape' }, start: { high: 'start at their box', low: 'wait in your half' }, press: { 0: 'stand off', 2: 'hunt the ball' }, push: { left: 'push them left', in: 'push them inside', out: 'push them wide', right: 'push them right' }, trigger: { slip: 'go when they slip up', wide: 'go when it goes wide', middle: 'go on a central pass' }, marking: { near: 'men near the ball', men: 'man for man' }, theirs: { stop: 'stop crosses', box: 'guard the box' }, trap: { true: 'offside trap' }, line: { 0: 'deep line', 2: 'high line' }, compact: { 0: 'loose', 2: 'tight' },
};
export const PIECES: readonly { key: Exclude<keyof Sheet['set'], 'aim' | 'holdWho'>; name: string; options: readonly (readonly [string | number, string])[] }[] = [
  { key: 'cor', name: 'Your corners', options: [['near', 'Near post'], ['mid', 'Middle'], ['far', 'Far post'], ['keeper', 'Crowd the keeper'], ['edge', 'Edge of the box'], ['short', 'Short']] },
  { key: 'wideFree', name: 'Wide free kicks', options: [['near', 'Near post'], ['far', 'Far post'], ['short', 'Short']] },
  { key: 'directFree', name: 'Free kicks in range', options: [['shoot', 'Shoot'], ['layoff', 'Lay it off']] },
  { key: 'defCorner', name: 'Defending corners', options: [['man', 'Man to man'], ['zonal', 'Zones'], ['mixed', 'Both']] },
  { key: 'hold', name: 'Men held back at your corners', options: [[0, 'None'], [1, 'One'], [2, 'Two'], [3, 'Three']] },
  { key: 'stayUp', name: 'Men left upfield at theirs', options: [[0, 'None'], [1, 'One'], [2, 'Two']] },
];
export const ASKS: readonly (readonly [Extract<Ask, string>, string, string])[] = [['shoot more', 'Shoot more', 'Shoots where he would have passed'], ['shoot less', 'Shoot less', 'Looks for a pass first'], ['simple', 'Keep it simple', 'Takes the safe pass'], ['risk', 'Try the hard pass', 'Looks for the pass forward, and loses more balls'], ['wide', 'Stay wide', 'Keeps to the touchline when you attack'], ['inside', 'Come inside', 'Moves in from the wing when you attack'], ['behind', 'Run behind them', 'Runs into the space behind their defence. He is offside more often'], ['short', 'Come short', 'Comes towards the ball for a pass to his feet. He is seldom behind them'], ['roam', 'Roam free', 'Goes where there is room, and leaves his place empty'], ['hard', 'Tackle hard', 'Wins more balls and gives away more fouls'], ['feet', 'Stay on his feet', 'Fewer tackles, fewer fouls']];
/** Instructions that cancel each other out */
export const AGAINST: Record<string, string[]> = { 'shoot more': ['shoot less'], 'shoot less': ['shoot more'], simple: ['risk'], risk: ['simple'], wide: ['inside', 'roam'], inside: ['wide'], roam: ['wide'], behind: ['short'], short: ['behind'], hard: ['feet'], feet: ['hard'] };
/** How far a man goes when you attack near their goal */
export const FAR: readonly (readonly [string, string])[] = [['Stays back', 'Guards against a counter-attack'], ['Supports', 'Stays behind the ball for a pass'], ['Joins in', 'Goes up to their box'], ['Into the box', 'Looks for the goal']];
export const IDEA: Record<IdeaId, { name: string; what: string; needs: string; good: string; price: string }> = {
  overlap: { name: 'Overlap', what: 'Runs outside the wide man and gets the ball at the side', needs: 'an overlapping player', good: 'narrow teams', price: 'space behind him' },
  underlap: { name: 'Underlap', what: 'Runs inside the wide man into the half-space', needs: 'an underlapping player', good: 'full-backs who go out to your winger', price: 'space behind him' },
  'cut-back': { name: 'Cut-back', what: 'Goes to the goal line and pulls it back to men arriving', needs: 'a player attacking the byline', good: 'deep defences', price: 'fewer crosses, and midfielders far forward if it fails' },
  'through ball': { name: 'Through ball', what: 'Runs behind the defence, and they play it early', needs: 'a runner in behind', good: 'high defences', price: 'offsides and lost balls' },
  'one-two': { name: 'One-two', what: 'Short passes and runs on for the return', needs: 'players to combine', good: 'gaps between their lines', price: 'balls lost in the middle' },
  'free the winger': { name: 'Free the winger', what: 'You play on one side, then switch to him, alone against his man', needs: 'a wide player', good: 'teams that move across together', price: 'long passes that can go astray' },
  'target man': { name: 'Target man', what: 'An early ball up to him, and the others close in for the second one', needs: 'a target forward', good: 'a high press, small centre-backs', price: 'you give the ball away more often' },
  'late runners': { name: 'Late runners', what: 'Waits outside the box and arrives when the cross comes', needs: 'a late runner', good: 'defences that watch only the strikers', price: 'nobody in midfield if you lose it' },
};
export const HEIGHT: Record<number, string> = { [-1]: 'Deeper', 0: 'Normal', 1: 'Higher' };
/** What each role and job does on the pitch. Only things the match really does. */
export const JOBS: Record<RoleId, string> = {
  goalkeeper: 'Stays near his goal', 'sweeper keeper': 'Comes out to clean up behind the defence',
  'central defender': 'Defends first and plays it simple', 'ball-playing defender': 'Looks for the forward pass', 'full-back': 'Supports the winger in front of him', 'wing-back': 'High and wide, with crosses', 'inverted full-back': 'Comes into midfield beside your holding man when you have the ball',
  anchor: 'Sits in front of the defence', 'ball-winner': 'Plays it simple once he has it', 'deep playmaker': 'Drops to collect it and looks forward', 'box-to-box': 'Runs, and arrives late in the box', 'central midfielder': 'A bit of everything', 'advanced playmaker': 'High up, looking for the last pass',
  winger: 'Wide, takes men on and crosses', 'inside forward': 'Comes inside to shoot', 'wide playmaker': 'Comes inside to pass, and leaves the wing to the full-back', 'attacking midfielder': 'Runs beyond the striker and shoots',
  'target forward': 'Holds it up and lays it off', poacher: 'Waits for chances', 'complete forward': 'Drops, dribbles and finishes', 'pressing forward': 'Keeps moving on the shoulder of the defence', 'deep-lying forward': 'Drops off and links play',
  'hold shape': 'Keeps his place in the formation', press: 'Goes to the ball earlier than others', 'lead the press': 'Higher, and first to the ball', screen: 'Drops in and guards the middle', cover: 'A step behind the others', 'step out': 'Steps up to meet his man',
  'track back': 'Drops well back to help', 'stay up': 'Waits high for the ball', 'tuck in': 'Closes the gap inside him', 'guard the wing': 'Stays out by the line',
};
export const CONDITION: Record<Reason['condition'], string> = { role: 'His role', style: 'The way you play', coach: 'Coaching', people: 'The players around him', confidence: 'Confidence' };
/** What kind of player he is, in a sentence */
const STYLE_SAYS: Record<Playstyle, string> = {
  'fox in the box': 'Lives in the penalty area, waits for the ball there and needs one touch.', powerhouse: 'Keeps the ball with his back to goal until the others arrive, and attacks the far post.', speedster: 'Stays on the last man and runs behind him, again and again.',
  'link player': 'Offers himself for the ball, keeps it for the others and finds them, and arrives late in the box.', sharpshooter: 'Looks for half a metre to shoot from, inside the box or outside it.', worker: 'Closes defenders down, runs into the wide spaces and plays it simple.',
  runner: 'Waits until his winger has drawn a man, then sprints past them both.', crosser: 'Needs half a metre, and crosses early from deep.', creator: 'Plays it inside, goes on and wants it back.', stopper: 'Gets tight on his man and goes for the ball. Sometimes too soon.',
  trickster: 'Waits for his man, stops him and goes past him. If it fails, he tries again.', cutter: 'Comes inside for his good foot, again and again, and shoots.',
  carrier: 'Takes the ball through a line himself, then gives it.', passer: 'Looks forward first: the pass between two lines, or the long one to the other side.', metronome: 'Always free for the ball. Two touches, never in a hurry.', hunter: 'Reads where the pass is going and is there first. Keeps it simple once he has it.',
  'shot-stopper': 'Stays near his line, waits as long as he can and reacts. He leaves crosses to his defenders.', commander: 'Comes for crosses and for balls behind the defence. Sometimes he comes too late.',
  reader: 'Keeps his distance and his place, and is already standing there. He seldom goes to ground.',
};
/** the same word for a wide man, who shows it in his own way */
const WIDE_SAYS: Partial<Record<Playstyle, string>> = {
  speedster: 'Wants the ball early. He knocks it past his man and runs.', crosser: 'Half a metre is enough for him: many crosses, also early ones.', creator: 'Looks for the last pass instead of the cross.', runner: 'You seldom see him on the ball. He is on his way behind the defence, for the goal.', worker: 'Hunts the ball, closes his man down and plays it simple.',
};
/** and for a man between their lines */
const AM_SAYS: Partial<Record<Playstyle, string>> = {
  runner: 'Gives it back first time and is on his way behind them. You seldom see him on the ball.', creator: 'Turns between their lines, waits until the others move, and plays the last pass.', carrier: 'Turns between their lines and runs at their defence with the ball.', sharpshooter: 'Turns to shoot, also from outside the box.',
};
/** and for a centre-back */
const CB_SAYS: Partial<Record<Playstyle, string>> = {
  stopper: 'Tight on his man, also when he comes short. Behind him there is room, so the other one has to stay.', carrier: 'Takes the ball out of defence himself until somebody comes to him, then gives it.', passer: 'Looks forward first: past their midfield, or over to the other side.',
};
/** and for a goalkeeper */
const GK_SAYS: Partial<Record<Playstyle, string>> = { passer: 'Looks forward first, and finds the midfielder who is free.' };
export const styleSays = (s: Playstyle, pos: Position): string => ((pos === 'GK' && GK_SAYS[s]) || (pos === 'CB' && CB_SAYS[s]) || (pos === 'AM' && AM_SAYS[s]) || /^[LR][WM]$/.test(pos) && WIDE_SAYS[s]) || (s === 'runner' && (pos === 'CM' || pos === 'DM') ? 'Seldom on the ball. Waits for his moment, then bursts out of midfield past their centre-back.' : STYLE_SAYS[s]);
export const TRAIT_SAYS: Record<Trait, string> = {
  'runs in behind': 'He goes for the space behind the defence more often.', 'likes to dribble': 'He takes the ball past people when he can.', 'shoots from distance': 'He tries it from further out.', 'plays short passes': 'He keeps it simple.', 'plays long balls': 'He looks for the long pass forward.', 'comes short': 'When a teammate has a man on him, he comes to help. Then he goes back to his place.', 'gets stuck in': 'He goes in for the ball early.',
  'places his shots': 'He passes it into the corner instead of hitting it hard.', 'hits it hard': 'Power first. It goes in, or it goes wide.', 'curls it': 'He bends it around people, also with the outside of his foot.', 'chips the keeper': 'If the keeper comes out, he lifts it over him.', 'rounds the keeper': 'Alone with the keeper, he tries to go past him.', 'shoots first time': 'In the box he hits it as it comes.', 'tries overhead kicks': 'Now and then a cross ends in something special, or in nothing.',
  'attacks the near post': 'He gets in front of his man for a cross.', 'peels off to the far post': 'He drifts away behind the defenders for a cross.', 'runs the channels': 'He runs into the space beside the centre-backs.', 'holds the ball up': 'He comes short and keeps it until help is there.',
  'cuts inside': 'He goes for his good foot whenever the way inside is open.', 'goes outside': 'He takes his man on down the line, all the way to the goal line.', 'knocks it past his man': 'He plays it past his man and races him for it.', 'stops his man first': 'He slows down until his man stands still, then he goes.', 'takes him on again': 'He goes at his man again, also after losing the ball.',
  'tries tricks': 'Step-overs, feints and turns to get past his man.', 'crosses early': 'He puts the ball in before the defence is set.', 'looks for the killer pass': 'He looks for the pass that sends somebody through.', 'plays one-twos': 'He plays it and goes, and wants it back.', 'avoids his weaker foot': 'He turns back onto his good foot, or uses the outside of it.',
  'throws it quickly': 'As soon as he has caught it he looks for a man to send away.', 'punches it': 'In a crowd he goes with his fists, also when he could catch it.', 'stays on his feet': 'He runs along with his man and hardly ever slides.', 'steps into passes': 'He goes for the ball in front of his man. If he guesses wrong, his man is free.', 'changes sides': 'He looks for the long ball to the far side.', 'stays standing': 'Alone against a striker he stays on his feet and makes himself big.',
};
/** How good his other foot is, by dots */
export const WEAK_SAYS = ['Only when he has to', 'He would rather not', 'It does the job', 'He trusts it', 'As good as the other one'];
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const STYLE_NAME: Record<string, string> = { possession: 'Possession', 'counter-attack': 'Counter-attack', 'high press': 'High press', balanced: 'Balanced', 'low block': 'Low block', gegenpress: 'Gegenpress' };
/** Where men of the world market play */
const COUNTRY: Record<string, string> = { BRA: 'Brazil', ARG: 'Argentina', NGA: 'Nigeria', GHA: 'Ghana', FRA: 'France', ESP: 'Spain', POR: 'Portugal', NED: 'the Netherlands', GER: 'Germany', ITA: 'Italy' };
export const countryOf = (code: string): string => COUNTRY[code] ?? code;
/** For a list: "Netherlands" */
export const landOf = (code: string): string => countryOf(code).replace(/^the /, '');
