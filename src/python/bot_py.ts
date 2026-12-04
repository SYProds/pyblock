import { BLOCKS, PLACEABLE } from '../shared/blocks';

/** Python side of the robot API. Kept as a string so Vite and Bun load it the same way. */
export const BOT_PY = String.raw`
import sys, time, _bot

class BotArgError(Exception):
    pass

class TooManyActions(Exception):
    pass

_cur = [0]
_top = [0]  # the line the module itself runs: the call when _cur is inside a function
_last = [0]
_allowed = []

_calls = []
_placeable = ${JSON.stringify(PLACEABLE)}
_names = ${JSON.stringify(BLOCKS.map((b) => b.name))}

def _tr(frame, ev, arg):
    if frame.f_code.co_filename != "user.py":
        return None
    if ev == "call":
        _calls.append(_cur[0])  # the caller's line, restored when this frame returns
    elif ev == "return":
        if _calls:
            _cur[0] = _calls.pop()
        return _tr
    _cur[0] = frame.f_lineno
    if frame.f_code.co_name == "<module>":
        _top[0] = _cur[0]
    now = time.ticks_ms()
    if time.ticks_diff(now, _last[0]) > 100:
        _last[0] = now
        _bot.beat(_cur[0])
    return _tr

def _check(name):
    if name not in _allowed:
        raise BotArgError("locked|" + name + "|" + ",".join(_allowed))

def _done(n):
    if n < 0:
        raise TooManyActions()
    return n

def _where(where):
    if where not in ("forward", "up", "down"):
        raise BotArgError("where|" + repr(where) + "|forward,up,down")

def _block(name, options):
    if type(name) is not str or name not in options:
        raise BotArgError("block|" + repr(name) + "|" + ",".join(options))

class Bot:
    def move(self, direction="forward", steps=1):
        _check("move")
        if direction not in ("forward", "back"):
            raise BotArgError("direction|" + repr(direction) + "|forward,back")
        if type(steps) is not int or steps < 1:
            raise BotArgError("steps|" + repr(steps) + "|")
        return _done(_bot.move(direction, steps, _cur[0], _top[0]))

    def turn(self, side):
        _check("turn")
        if side not in ("left", "right"):
            raise BotArgError("side|" + repr(side) + "|left,right")
        _done(_bot.turn(side, _cur[0], _top[0]))

    def say(self, text):
        _check("say")
        _done(_bot.say(str(text), _cur[0], _top[0]))

    def place(self, block, where="forward"):
        _check("place")
        _block(block, _placeable)
        _where(where)
        return _done(_bot.place(block, where, _cur[0], _top[0])) == 1

    def dig(self, where="forward"):
        _check("dig")
        _where(where)
        r = _bot.dig(where, _cur[0], _top[0])
        if r == -1:  # event cap (a block name is never the number -1)
            raise TooManyActions()
        return r or None

    def look(self, where="forward"):
        _check("look")
        _where(where)
        r = _bot.look(where, _cur[0], _top[0])
        if r == -1:
            raise TooManyActions()
        return r

    def count(self, block):
        _check("count")
        _block(block, _names)
        return _bot.count(block)

def _print(*args, sep=" ", end="\n"):
    _done(_bot.out(sep.join([str(a) for a in args]), _cur[0], _top[0]))

def _input(*args):
    # stdin would block the worker until the watchdog fires
    raise BotArgError("input||")

def _run(src, allowed):
    _allowed[:] = allowed.split(",")
    _cur[0] = 0
    _top[0] = 0
    _calls.clear()
    g = {"bot": Bot(), "print": _print, "input": _input, "__name__": "__main__"}  # fresh each run: edits to bot must not leak
    sys.settrace(_tr)
    try:
        exec(compile(src, "user.py", "exec"), g)
    finally:
        sys.settrace(None)
`;
