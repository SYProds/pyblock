import { BLOCKS, Block, isSolid } from '../shared/blocks';
import { buildWorld, DIRS, isGoalMet, targetCell } from '../shared/rules';
import type { BotState, Facing, Goal, Inventory, Level, RunEvent, RunResult, Vec3 } from '../shared/types';
import type { World } from '../shared/world';
import { S, type Strings } from '../ui/strings';

/**
 * One thing to tell the kid after a run: a key of S.ui, the arguments of its text in order, and the code line it is about
 * (top: the top-level line that called the function that line is in).
 */
export type Msg = { key: keyof Strings['ui']; params: Record<string, string | number>; line: number | null; top?: number };

const msg = (key: Msg['key'], params: Msg['params'] = {}, line: number | null = null): Msg => ({ key, params, line });

/** The message in the current language. */
export function text(m: Msg): string {
  const t = S.ui[m.key];
  return typeof t === 'function' ? (t as (...a: (string | number)[]) => string)(...Object.values(m.params)) : String(t);
}

/** A text led by the line of code it is about and, inside a function, by the top-level line of code that called it. */
export function atLine(code: string, line: number | null, top: number | undefined, t: string) {
  return !line ? t : top ? S.ui.atCall(line, top, code.split('\n')[top - 1]?.trim() ?? '', t) : S.ui.atLine(line, t);
}

type Move = Extract<RunEvent, { kind: 'move' }>;
const same = (a: Vec3, b: Vec3) => a.x === b.x && a.y === b.y && a.z === b.z;
const dist = (a: Vec3, b: Vec3) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
const moves = (r: RunResult) => r.events.filter((e): e is Move => e.kind === 'move' && e.ok);

/** Where p is as the robot sees it: cells ahead (negative: behind) and cells to its right (negative: left). */
function offset(bot: BotState, p: Vec3) {
  const [fx, fz] = DIRS[bot.facing], [rx, rz] = DIRS[(bot.facing + 1) % 4], dx = p.x - bot.pos.x, dz = p.z - bot.pos.z;
  return { ahead: dx * fx + dz * fz || 0, right: dx * rx + dz * rz || 0 }; // || 0: no -0
}

const BOT_CMD = /\bbot\.(move|turn|say|place|dig|look|count)\b(?!\s*\()/;

/** Mistakes Python runs without a word: a command or function named without brackets, a function never called. */
function codeHints(code: string): Msg[] {
  const lines = code.split('\n').map((l) => l.replace(/'[^']*'|"[^"]*"/g, '""').split('#')[0]);
  const out: Msg[] = [];
  const cmd = lines.findIndex((l) => BOT_CMD.test(l));
  if (cmd >= 0) out.push(msg('botParens', { name: lines[cmd].match(BOT_CMD)![1] }, cmd + 1));
  lines.forEach((l, d) => {
    const name = l.match(/^\s*def (\w+)\s*\(/)?.[1];
    if (!name) return;
    const bare = lines.findIndex((x) => x.trim() === name);
    if (bare >= 0) out.push(msg('callParens', { name }, bare + 1));
    else if (!lines.some((x, i) => i !== d && new RegExp(`(?<![.\\w])${name}\\s*\\(`).test(x))) out.push(msg('neverCalled', { name }, d + 1)); // bot.move() calls no def move
  });
  return out;
}

const PLACE_FAIL = { full: 'placeFull', none: 'placeNone', edge: 'outside' } as const;
const DIG_FAIL = { empty: 'digEmpty', hard: 'digHard', edge: 'outside' } as const;

/** Nothing solid under p down to water or the bottom of the map: a block put there was meant to fill a gap. */
function overGap(w: World, p: Vec3) {
  for (let y = p.y - 1; y >= 0; y--) {
    const b = w.get(p.x, y, p.z);
    if (b === Block.Water) return true;
    if (isSolid(b)) return false;
  }
  return true;
}

/** Why the robot could not climb the block in front of it. */
function wall(level: Level, w: World, bot: BotState, placed: { at: Vec3; block: string }[], line: number): Msg {
  const a = targetCell(bot, 'forward'), b = w.get(a.x, a.y, a.z);
  if (!isSolid(b)) return msg('wall', {}, line); // it stepped back into something, or the block is gone by the end
  const mine = placed.find((p) => p.at.x === a.x && p.at.z === a.z && (p.at.y === a.y || p.at.y === a.y + 1));
  if (mine) return overGap(buildWorld(level), mine.at) ? msg('wallPlacedDown', { block: mine.block }, line) : msg('wallPlaced', {}, line);
  if (b === Block.Ore && level.api.includes('look')) return msg('wallOre', {}, line);
  if (b !== Block.Goal && level.api.includes('dig') && isSolid(w.get(a.x, a.y + 1, a.z))) return msg('wallDig', {}, line);
  return msg('wall', {}, line);
}

/** Every failed move, place or dig of the run in order, each explained with what the robot faced and carried right then. */
function failures(level: Level, r: RunResult): Msg[] {
  let bot = level.bot;
  const inv: Inventory = { ...level.inventory }, placed: { at: Vec3; block: string }[] = [], out: Msg[] = [];
  for (const e of r.events) {
    if (e.kind === 'turn') bot = { ...bot, facing: e.facing };
    if (!('ok' in e)) continue;
    const add = (m: Msg) => out.push(e.top ? { ...m, top: e.top } : m);
    if (e.ok) {
      if (e.kind === 'move') bot = { ...bot, pos: e.to };
      if (e.kind === 'place') {
        inv[e.block]--; // Infinity stays Infinity
        placed.push(e);
      }
      if (e.kind === 'dig') inv[e.block] = (inv[e.block] ?? 0) + 1;
    } else if (e.kind === 'place') {
      const bag = Object.entries(inv).map(([k, n]) => (n === Infinity ? k : `${k} ${n}`)).join(', ') || S.ui.nothing;
      add(e.reason === 'full' && placed.some((p) => same(p.at, e.at)) ? msg('placeAgain', {}, e.line)
        : e.reason === 'none' ? msg('placeNone', { block: e.block, bag }, e.line) : msg(PLACE_FAIL[e.reason!], {}, e.line));
    } else if (e.kind === 'dig') add(msg(DIG_FAIL[e.reason!], {}, e.line));
    else if (e.back) add(msg(e.reason === 'edge' ? 'edge' : `${e.reason!}Back`, {}, e.line)); // a step backwards: what is behind
    else if (e.reason === 'wall') add(wall(level, r.world, bot, placed, e.line));
    else if (e.reason === 'water' || e.reason === 'hole') {
      // Where the kid carries blocks, water and holes are there to be filled; otherwise the flag may be round a corner.
      const fill = level.api.includes('place') && Object.keys(level.inventory ?? {})[0];
      const right = level.goal.reach && level.api.includes('turn') ? offset(bot, level.goal.reach).right : 0;
      const side = right > 0 ? 'right' : 'left';
      add(fill ? msg(`${e.reason}Place`, { block: fill }, e.line) : right ? msg(`${e.reason}Turn`, { dir: S.ui.dirs[side], side }, e.line) : msg(e.reason, {}, e.line));
    } else add(msg(e.reason!, {}, e.line));
  }
  return out;
}

/** The robot climbed onto a brick after it had stood on the flag: it walked over the wall it should have stopped at. */
function overWall(goal: Vec3, r: RunResult) {
  const m = moves(r), i = m.findIndex((e) => same(e.to, goal));
  return i >= 0 && m.slice(i).some((e) => e.to.y > e.from.y && r.world.get(e.to.x, e.to.y - 1, e.to.z) === Block.Brick);
}

function reach(level: Level, code: string, r: RunResult, g: Vec3): Msg | null {
  const m = moves(r);
  if (overWall(g, r)) return msg('overWall');
  if (m.some((e) => same(e.to, g))) return msg('passedBy', { n: dist(r.final.pos, g) });
  // Every step it tried failed: the first failed action already says why.
  if (!m.length) return r.events.some((e) => e.kind === 'move') ? null : msg(/^\s*while\b/m.test(code) ? 'whileFalse' : 'notMoved');
  if (dist(r.final.pos, g) > dist(level.bot.pos, g)) return msg('reachAway');
  const o = offset(r.final, g);
  // With random variants the distance is the puzzle: only say how far when the run itself showed it.
  if (o.ahead > 0 && !o.right && !level.variants) return msg('reachAhead', { n: o.ahead });
  if (!o.ahead && !o.right) return msg('notYet');
  if (Math.abs(o.ahead) + Math.abs(o.right) === 1) return o.ahead > 0 ? msg('reachAhead', { n: 1 }) : msg('reachNext', { side: o.ahead < 0 ? 'back' : o.right > 0 ? 'right' : 'left' });
  if (!level.variants) return msg('reachLeft', { ahead: o.ahead, right: o.right });
  return msg('reachDir', { side: Math.abs(o.right) > Math.abs(o.ahead) ? (o.right > 0 ? 'right' : 'left') : o.ahead > 0 ? 'ahead' : 'back' });
}

/** The first goal cell (in goal order) that is not right yet. */
function blocks(goal: NonNullable<Goal['blocks']>, w: World): Msg {
  const at = (c: Vec3) => w.get(c.x, c.y, c.z), name = (b: Block) => BLOCKS[b].name;
  const i = goal.findIndex((c) => at(c.at) !== c.block), c = goal[i];
  if (isSolid(at(c.at))) return msg('blockWrong', { i: i + 1, want: name(c.block), got: name(at(c.at)) });
  const below = goal.find((d) => d.at.x === c.at.x && d.at.z === c.at.z && d.at.y === c.at.y - 1);
  if (below && at(below.at) === below.block) return msg('pillarTop', { block: name(c.block) });
  const empty = goal.filter((d) => !isSolid(at(d.at))), names = [...new Set(empty.map((d) => name(d.block)))].join(', ');
  // Level 11's spots are pillars, cells stacked in a column: also say how many pillars are not finished.
  const col = (c: Vec3) => `${c.x},${c.z}`, cols = new Set(goal.map((d) => col(d.at)));
  if (cols.size * 2 <= goal.length) return msg('pillarsEmpty', { n: empty.length, p: new Set(empty.map((d) => col(d.at))).size, names });
  return msg('blocksEmpty', { n: empty.length, names });
}

function goal(level: Level, code: string, r: RunResult): Msg | null {
  const g = level.goal, met = (goal: Goal) => isGoalMet({ ...level, goal }, r.final, r.world, r.said);
  if (g.reach && !met({ reach: g.reach })) return reach(level, code, r, g.reach);
  if (g.blocks && !met({ blocks: g.blocks })) return blocks(g.blocks, r.world);
  if (r.said === null) return msg(/\bprint\s*\(/.test(code) ? 'sayPrint' : 'sayNothing');
  return msg('sayWrong', { said: r.said, n: r.events.filter((e) => e.kind === 'dig' && e.ok && e.block === 'ore').length });
}

/**
 * The first block placed off every see-through spot: how far the robot must go from where it stood to put it on the nearest spot
 * still empty (columns only), as it faced when the top-level line that placed it began (level 11's pillar() turns right first).
 */
function offBy(spots: NonNullable<Goal['blocks']>, facing: Facing, r: RunResult): Msg | null {
  let start = facing, line = 0;
  for (const e of r.events) {
    if ((e.top ?? e.line) !== line) [line, start] = [e.top ?? e.line, facing];
    if (e.kind === 'turn') facing = e.facing;
    if (e.kind !== 'place' || !e.ok || spots.some((c) => same(c.at, e.at))) continue;
    const empty = spots.filter((c) => !isSolid(r.world.get(c.at.x, c.at.y, c.at.z))).map((c) => c.at);
    const g = empty.reduce<Vec3 | null>((a, c) => (!a || dist(c, e.at) < dist(a, e.at) ? c : a), null);
    const o = g && offset({ pos: e.at, facing: start }, g);
    return o && (o.ahead || o.right) ? msg('offBy', { line, ahead: o.ahead, right: o.right }) : null;
  }
  return null;
}

/**
 * A command that failed again and again as the last line of a loop, right after the same command:
 * the extra line went into the loop by mistake (Enter after a loop line indents the next one).
 */
function loopRepeat(code: string, r: RunResult): Msg[] {
  const lines = code.split('\n'), ind = (l: string) => l.length - l.trimStart().length, fails = new Map<number, number>();
  for (const e of r.events) if ('ok' in e && !e.ok) fails.set(e.line, (fails.get(e.line) ?? 0) + 1);
  for (const [n, k] of fails) {
    const l = lines[n - 1] ?? '', cmd = /^\s*(bot\.\w+)/.exec(l)?.[1];
    let h = n - 2; // the line that opens this line's block
    while (h >= 0 && (!lines[h].trim() || ind(lines[h]) >= ind(l))) h--;
    const after = lines.slice(n).find((x) => x.trim()), before = lines.slice(h + 1, n - 1).filter((x) => x.trim()).at(-1);
    if (k >= 2 && cmd && h >= 0 && /^\s*(for|while)\b/.test(lines[h]) && (after === undefined || ind(after) <= ind(lines[h]))
      && before?.trim().startsWith(cmd)) return [msg('loopRepeat', { cmd: l.trim() }, n)];
  }
  return [];
}

/**
 * What to tell the kid after a run on the concrete level it ran on, most important first.
 * A success lists its failed actions (they cost the third star); a failure gives what Python missed, the first failed action and what the goal still lacks.
 * A Python error's own text is r.error; this only adds what the code and the events show.
 */
export function explain(level: Level, code: string, r: RunResult): Msg[] {
  const loop = loopRepeat(code, r);
  if (r.success) return [...loop, ...failures(level, r)];
  const out = [...loop, ...codeHints(code)];
  if (r.error?.type === 'TooManyActions') {
    if (!moves(r).length && r.events.some((e) => e.kind === 'look')) out.push(msg('loopNoMove'));
    else if (level.goal.reach && overWall(level.goal.reach, r)) out.push(msg('overWall'));
  }
  const first = failures(level, r)[0];
  let left = r.error ? null : goal(level, code, r);
  // One flag direction per run: a failed step that already says where the flag is wins over where the robot ended.
  if (/Turn$/.test(first?.key ?? '') && /^reach(Ahead|Left|Next|Dir)$/.test(left?.key ?? '')) left = null;
  // Blocks off the see-through spots, when those spots are what is missing (level 7's planks fill holes, off its one spot).
  const spots = level.goal.blocks, off = spots ? r.events.filter((e) => e.kind === 'place' && e.ok && !spots.some((c) => same(c.at, e.at))).length : 0;
  const offSpot = off && /^(blocksEmpty|pillarsEmpty|blockWrong|pillarTop)$/.test(left?.key ?? '') ? [offBy(spots!, level.bot.facing, r) ?? msg('offSpot', { n: off })] : [];
  return [...out, ...(first ? [first] : []), ...offSpot, ...(left ? [left] : [])];
}
