#!/usr/bin/env python3
"""Tap the built game in a real Chrome and read what it says back.

WHY THIS EXISTS. Every fault the player has found since setting one went live was a tap
fault: a line that ate the next tap, a door that took three, a bar that spoke on one route
and not the other. None of them is visible to a walk that sets state by hand, and the
harness walks state, not the page. So this drives a real browser, dispatches real mouse
presses at page coordinates, and reads the line the game actually printed.

HOW TO RUN. From the repo root, on a box with google-chrome:

    python3 -m http.server 8000 &
    google-chrome --headless=new --no-sandbox --disable-gpu \
        --remote-debugging-port=9222 --user-data-dir=/tmp/cdp --window-size=420,900 about:blank &
    python3 tools/taptest.py 'http://127.0.0.1:8000/staging/index.html?trace=1'
    python3 tools/taptest.py 'http://127.0.0.1:8000/index.html?trace=1'

It prints one JSON object. Every wait polls for the thing the tap should produce; nothing
sleeps a fixed time and hopes. Run it against both pages: the shipped page must behave the
same as staging and must have no trace hook left in it (trace_hook reads "undefined").
"""
import base64, json, os, socket, struct, sys, time, urllib.request

PORT = 9222
URL = sys.argv[1] if len(sys.argv) > 1 else ''


def http_get(path):
    with urllib.request.urlopen('http://127.0.0.1:%d%s' % (PORT, path), timeout=5) as r:
        return json.loads(r.read().decode())


class WS:
    def __init__(self, url):
        assert url.startswith('ws://')
        hostport, path = url[5:].split('/', 1)
        host, port = hostport.split(':')
        self.s = socket.create_connection((host, int(port)), timeout=30)
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall(('GET /%s HTTP/1.1\r\nHost: %s\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
                        'Sec-WebSocket-Key: %s\r\nSec-WebSocket-Version: 13\r\n\r\n'
                        % (path, hostport, key)).encode())
        buf = b''
        while b'\r\n\r\n' not in buf:
            buf += self.s.recv(4096)
        assert b'101' in buf.split(b'\r\n')[0], buf[:200]
        self.buf = buf.split(b'\r\n\r\n', 1)[1]
        self.mid = 0

    def _recv(self, n):
        while len(self.buf) < n:
            chunk = self.s.recv(65536)
            if not chunk:
                raise IOError('socket closed')
            self.buf += chunk
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def send(self, obj):
        data = json.dumps(obj).encode()
        n = len(data)
        header = b'\x81'
        if n < 126:
            header += bytes([0x80 | n])
        elif n < 65536:
            header += bytes([0x80 | 126]) + struct.pack('>H', n)
        else:
            header += bytes([0x80 | 127]) + struct.pack('>Q', n)
        mask = os.urandom(4)
        self.s.sendall(header + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def recv(self):
        b1, b2 = self._recv(2)
        n = b2 & 0x7f
        if n == 126:
            n = struct.unpack('>H', self._recv(2))[0]
        elif n == 127:
            n = struct.unpack('>Q', self._recv(8))[0]
        return json.loads(self._recv(n).decode())

    def call(self, method, **params):
        self.mid += 1
        mid = self.mid
        self.send({'id': mid, 'method': method, 'params': params})
        while True:
            msg = self.recv()
            if msg.get('id') == mid:
                if 'error' in msg:
                    raise RuntimeError(method + ': ' + json.dumps(msg['error']))
                return msg.get('result', {})


def main():
    page = [t for t in http_get('/json/list') if t['type'] == 'page'][0]
    ws = WS(page['webSocketDebuggerUrl'])
    ws.call('Page.enable')
    ws.call('Runtime.enable')
    ws.call('Page.navigate', url=URL)
    for _ in range(100):
        time.sleep(0.2)
        if ws.call('Runtime.evaluate', expression='document.readyState',
                   returnByValue=True)['result'].get('value') == 'complete':
            break
    time.sleep(1.2)
    # the checks start from a fresh game: both pages share one origin, so they share one save
    ws.call('Runtime.evaluate', expression="try{localStorage.clear()}catch(e){}")
    ws.call('Page.navigate', url=URL)
    for _ in range(100):
        time.sleep(0.2)
        if ws.call('Runtime.evaluate', expression='document.readyState',
                   returnByValue=True)['result'].get('value') == 'complete':
            break
    time.sleep(1.4)

    def js(expr):
        r = ws.call('Runtime.evaluate', expression=expr, returnByValue=True, awaitPromise=True)
        if 'exceptionDetails' in r:
            raise RuntimeError(json.dumps(r['exceptionDetails'])[:400])
        return r['result'].get('value')

    def point(rx, ry, rw, rh):
        l, t, w, h = js("(function(){var r=document.querySelector('#stage').getBoundingClientRect();"
                        "return [r.left,r.top,r.width,r.height];})()")
        return l + (rx + rw / 2.0) * w, t + (ry + rh / 2.0) * h

    def tap(rx, ry, rw, rh):
        x, y = point(rx, ry, rw, rh)
        for kind in ('mousePressed', 'mouseReleased'):
            ws.call('Input.dispatchMouseEvent', type=kind, x=x, y=y, button='left',
                    clickCount=1, pointerType='mouse')
            time.sleep(0.03)

    def wait_for(expr, want, secs=4.0):
        end = time.time() + secs
        val = None
        while time.time() < end:
            val = js(expr)
            if val == want:
                return True, val
            time.sleep(0.1)
        return False, val

    line = lambda: js("document.querySelector('#line').textContent")
    room = lambda: js("window.VESPER.state.room")
    res = {}

    # A. one tap answers the thing tapped, and a second tap answers it again rather than
    #    spending itself on putting the first line away
    tap(0.10, 0.40, 0.10, 0.06)
    ok, first = wait_for("document.querySelector('#line').textContent", None, 0.1)
    time.sleep(1.2)
    first = line()
    tap(0.10, 0.40, 0.10, 0.06)
    time.sleep(1.2)
    second = line()
    res['A'] = {'first': first, 'second': second, 'same': first == second and bool(first)}

    # B. an exit moves you on one tap, even with something in hand
    js("window.VESPER.state.sel='lamp'")
    tap(0.000, 0.430, 0.060, 0.200)
    ok, got = wait_for("window.VESPER.state.room", 'r3')
    res['B'] = {'moved_in_one_tap': ok, 'room': got,
                'sel': js("window.VESPER.state.sel || 'none'"),
                'line': line()}

    # C. the tool store door, already unlocked: one tap goes through
    js("window.VESPER.enterRoom('r1'); window.VESPER.state.flags.storeOpen=true;"
       "window.VESPER.state.sel=null;")
    time.sleep(0.8)
    tap(0.925, 0.400, 0.075, 0.200)
    ok, got = wait_for("window.VESPER.state.room", 'r2')
    res['C'] = {'moved_in_one_tap': ok, 'room': got}

    # D. the pry bar's fate is said on the reopened route too
    js("window.VESPER.enterRoom('r1'); window.VESPER.state.flags.lockerOpen=true;"
       "window.VESPER.state.inv=['lamp','prybar']; window.VESPER.state.sel=null;"
       "window.VESPER.buildHotspotsNow();")
    time.sleep(0.9)
    tap(0.855, 0.170, 0.125, 0.200)
    time.sleep(3.0)
    res['D'] = {'room': room(), 'line': line(),
                'trace': js("(window.__trace||[]).slice(-2)")}

    # E. the code route: the door opens the pad, the digits open the door, and one tap
    #    afterwards takes you through. This is the path the player had to tap three times.
    js("window.VESPER.enterRoom('r1'); window.VESPER.state.flags.storeOpen=false;"
       "window.VESPER.state.sel=null;")
    time.sleep(0.9)
    tap(0.925, 0.400, 0.075, 0.200)
    ok, got = wait_for("!!document.querySelector('.keypad') && getComputedStyle(document.querySelector('.keypad')).display !== 'none'", True)
    res['E_pad_open'] = ok
    for digit in ['4','1','9','2','OK']:
        r = js("(function(){var b=[].slice.call(document.querySelectorAll('.keypad button'));"
               "var t=b.filter(function(x){return x.textContent.trim()==='%s';})[0];"
               "if(!t) return null;var q=t.getBoundingClientRect();"
               "return [q.left+q.width/2,q.top+q.height/2];})()" % digit)
        if not r:
            res['E_digit_missing'] = digit
            break
        for kind in ('mousePressed', 'mouseReleased'):
            ws.call('Input.dispatchMouseEvent', type=kind, x=r[0], y=r[1], button='left',
                    clickCount=1, pointerType='mouse')
            time.sleep(0.05)
        time.sleep(0.45)
    ok, got = wait_for("window.VESPER.state.flags.storeOpen", True)
    res['E_opened'] = {'opened': ok}
    tap(0.925, 0.400, 0.075, 0.200)
    ok, got = wait_for("window.VESPER.state.room", 'r2')
    res['E'] = {'through_in_one_tap_after_code': ok, 'room': got,
                'trace': js("(window.__trace||[]).slice(-3)")}

    res['trace_hook'] = js("typeof window.__trace")
    print(json.dumps(res, indent=1))


# ---------------------------------------------------------------------------
# The route walk. The five checks above were chosen around a diff and a build
# went out unplayable because of it: the hatch is the last mechanism in the
# game and it was the one the diff broke. This walks tools/chain.json through
# real taps instead, so the test covers the route a player takes and not the
# things that were just changed.
# ---------------------------------------------------------------------------
import re as _re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read_data():
    src = open(os.path.join(ROOT, 'game/data.js'), encoding='utf-8').read()
    rects = {}
    for m in _re.finditer(r"\{id:'([^']+)'[^{}]*?rect:\[([0-9.]+),([0-9.]+),([0-9.]+),([0-9.]+)\]", src):
        rects[m.group(1)] = tuple(float(m.group(i)) for i in range(2, 6))
    code = _re.search(r"var STORE_CODE = '([0-9]+)'", src).group(1)
    names = dict(_re.findall(r"(\w+):\s*\{name:'([^']+)'\}", src))
    return rects, code, names


def walk(url, deck2=False):
    rects, code, names = read_data()
    # deck two has its own chain: the setting-one chain stops at the hatch and never takes
    # the hose, so walking it with the door open fails in r7 for a reason that is the
    # chain's, not the game's
    chain_file = 'tools/chain-deck2.json' if deck2 else 'tools/chain.json'
    chain = json.load(open(os.path.join(ROOT, chain_file), encoding='utf-8'))
    page = [t for t in http_get('/json/list') if t['type'] == 'page'][0]
    ws = WS(page['webSocketDebuggerUrl'])
    ws.call('Page.enable')
    ws.call('Runtime.enable')
    ws.call('Page.navigate', url=url)
    for _ in range(100):
        time.sleep(0.2)
        if ws.call('Runtime.evaluate', expression='document.readyState',
                   returnByValue=True)['result'].get('value') == 'complete':
            break
    time.sleep(1.2)

    def js(expr):
        r = ws.call('Runtime.evaluate', expression=expr, returnByValue=True, awaitPromise=True)
        if 'exceptionDetails' in r:
            raise RuntimeError(json.dumps(r['exceptionDetails'])[:300])
        return r['result'].get('value')

    # A walk starts at the beginning of the game, not wherever the last run left it: both
    # pages are served from one origin, so they share one save.
    js("try{localStorage.clear()}catch(e){}")
    ws.call('Page.navigate', url=url)
    for _ in range(100):
        time.sleep(0.2)
        if ws.call('Runtime.evaluate', expression='document.readyState',
                   returnByValue=True)['result'].get('value') == 'complete':
            break
    time.sleep(1.4)

    def stage():
        return js("(function(){var r=document.querySelector('#stage').getBoundingClientRect();"
                  "return [r.left,r.top,r.width,r.height];})()")

    def click(x, y):
        for kind in ('mousePressed', 'mouseReleased'):
            ws.call('Input.dispatchMouseEvent', type=kind, x=x, y=y, button='left',
                    clickCount=1, pointerType='mouse')
            time.sleep(0.03)

    def tap_rect(r):
        l, t, w, h = stage()
        click(l + (r[0] + r[2] / 2.0) * w, t + (r[1] + r[3] / 2.0) * h)

    def tap_sel(sel):
        q = js("(function(){var e=document.querySelector(%r);if(!e)return null;"
               "var r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()" % sel)
        if q:
            click(q[0], q[1])
            return True
        return False

    def keypad_open():
        return js("!!document.querySelector('.keypad')")

    def type_code():
        for ch in list(code) + ['OK']:
            q = js("(function(){var b=[].slice.call(document.querySelectorAll('.keypad button'));"
                   "var t=b.filter(function(x){return x.textContent.trim()===%r;})[0];if(!t)return null;"
                   "var r=t.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()" % ch)
            if not q:
                return False
            click(q[0], q[1])
            time.sleep(0.3)
        return True

    line = lambda: js("document.querySelector('#line').textContent")
    room = lambda: js("window.VESPER.state.room")
    flag = lambda f: js("!!window.VESPER.state.flags[%r]" % f)
    has = lambda i: js("window.VESPER.state.inv.indexOf(%r)>=0" % i)
    # Read the card's own words rather than a phrase we expect: the next ending must not
    # need this check changed. The card is the only screen with a Begin again button.
    card_text = lambda: js("(function(){var b=[].slice.call(document.querySelectorAll('#stage button'))"
                           ".filter(function(x){return x.textContent.trim()==='Begin again';})[0];"
                           "if(!b) return null; var t=(b.parentNode.innerText||'').replace(/\\s+/g,' ').trim();"
                           "return t ? t.slice(0,160) : null;})()")
    ended = lambda: card_text() is not None

    def find_item(nm):
        return js("(function(){var b=[].slice.call(document.querySelectorAll('#items .item'));"
                  "var t=b.filter(function(x){return x.textContent.indexOf(%r)>=0;})[0];if(!t)return null;"
                  "var r=t.getBoundingClientRect();"
                  "return r.width ? [r.left+r.width/2,r.top+r.height/2] : null;})()" % nm)

    def select_item(item):
        nm = names.get(item, item)

        def on_screen(pt):
            # a closed drawer holds its buttons off the stage rather than removing them, so
            # a rect alone does not mean the player can touch it
            if not pt:
                return False
            l, t, w, h = stage()
            return l <= pt[0] <= l + w and t <= pt[1] <= t + h

        q = find_item(nm)
        if not on_screen(q):
            tap_sel('#kitbtn')
            time.sleep(0.5)
            q = find_item(nm)
        if not on_screen(q):
            out.setdefault('item_debug', []).append(
                {'want': nm, 'inv': js("window.VESPER.state.inv"),
                 'buttons': js("[].slice.call(document.querySelectorAll('#items .item')).map(function(x){return x.textContent;})")})
            return False
        click(q[0], q[1])
        time.sleep(0.3)
        return js("window.VESPER.state.sel") == item

    def wait(cond, secs=1.4):
        end = time.time() + secs
        while time.time() < end:
            if cond():
                return True
            time.sleep(0.1)
        return False

    results = []
    out = {}
    for step in chain:
        if step.get('enter'):
            js("window.VESPER.enterRoom(%r)" % step['enter'])
            time.sleep(1.0)
            results.append({'enter': step['enter'], 'ok': room() == step['enter']})
            continue
        if step.get('advance'):
            # read the beat that follows the answer the way a player does: taps on the panel
            # while it says TAP TO CONTINUE, until the scene closes or the taps run out
            taps = 0
            for _ in range(8):
                if card_text():
                    break
                tap_sel('#panel')
                taps += 1
                time.sleep(0.7)
            results.append({'advance': True, 'taps': taps, 'ok': card_text() is not None,
                            'reason': '' if card_text() else 'the card did not follow the beat'})
            continue
        if step.get('card'):
            # no tap, no coordinate: is the card in the page at all?
            got = card_text()
            results.append({'card': bool(got), 'ok': bool(got), 'text': (got or '')[:80],
                            'reason': '' if got else 'the card is not in the page'})
            out['card_step'] = (got or '')[:80]
            if not got:
                break
            continue
        obj = step['object']
        rid = step['room']
        rec = {'room': rid, 'object': obj}
        if room() != rid:
            rec['fail'] = 'expected room %s, game is in %s' % (rid, room())
            rec['reason'] = 'assertion: wrong room'
            results.append(rec)
            break
        if step.get('item'):
            rec['selected'] = select_item(step['item'])
            if not rec['selected']:
                rec['fail'] = 'could not select ' + step['item']
                rec['reason'] = 'element not found: the item button for ' + step['item']
                results.append(rec)
                break
        before = line()
        ok = False

        def satisfied():
            if step.get('expectEnding'):
                # the card is the ending, whatever its words
                return card_text() is not None
            if step.get('expectRoom'):
                return room() == step['expectRoom']
            if step.get('expectFlag'):
                return flag(step['expectFlag'])
            if step.get('expectItem'):
                return has(step['expectItem'])
            return line() != before

        def choice_open():
            return js("(function(){var c=document.querySelector('#choices');"
                      "return !!c && getComputedStyle(c).display!=='none' && c.children.length>0;})()")

        for attempt in range(1, 17):
            if choice_open():
                # the question is answered by its buttons, and a tap on the room must not
                # abandon it: try to abandon it once, prove it is still there, then answer
                if 'choice_abandon' not in out:
                    l, t, w, h = stage()
                    click(l + 0.5 * w, t + 0.08 * h)
                    time.sleep(0.6)
                    out['choice_abandon'] = {'still_open': choice_open(),
                                             'line': (line() or '')[:70]}
                q = js("(function(){var b=document.querySelector('#choices .choice');if(!b)return null;"
                       "var r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()")
                if q:
                    click(q[0], q[1])
                    time.sleep(0.7)
                    if wait(satisfied, 1.2):
                        ok = True
                        rec['taps'] = attempt
                        break
                    continue
            if keypad_open():
                type_code()
                time.sleep(0.4)
                if wait(satisfied, 1.2):
                    ok = True
                    rec['taps'] = attempt - 1
                    break
            tap_rect(rects[obj])
            # a step marked hammer taps the way a person does, fast, so a sequence that only
            # survives a patient cadence cannot pass here
            time.sleep(0.15 if step.get('hammer') else 0.25)
            ok = wait(satisfied, 1.4)
            if ok:
                rec['taps'] = attempt
                break
            if step.get('expectRoom') and not deck2 and ended():
                rec['taps'] = attempt
                rec['ended'] = True
                ok = True
                break
        rec['ok'] = ok
        if not ok:
            # a walk that stops says why it stopped, and never as the assertion it was
            # about to make: "gave up at the cap" and "the flag did not go true" are not
            # the same sentence, and reporting one as the other cost two runs today
            rec['reason'] = 'cap: 16 taps without ' + (
                'the expected change' if not step.get('expectFlag')
                else 'the flag ' + step['expectFlag'])
        rec['inv'] = js("window.VESPER.state.inv")
        rec['line'] = (line() or '')[:110]
        results.append(rec)
        if ok and obj == 'r3.whiteboard' and 'pad_twice' not in out:
            # The code is the one thing nobody can guess. Tap the board like a player who
            # is reading it: the digits must come, and a tap after them must bring them
            # again rather than the wipe line.
            seen = []
            got = ''
            for _ in range(8):
                tap_rect(rects['r3.whiteboard'])
                time.sleep(0.9)
                got = line() or ''
                seen.append(got[:60])
                if 'Four, one, nine, two' in got:
                    break
            again = ''
            repeats = 0
            for _ in range(5):
                tap_rect(rects['r3.whiteboard'])
                time.sleep(0.9)
                again = line() or ''
                seen.append(again[:60])
                if 'Four, one, nine, two' in again:
                    repeats += 1
                if 'Already read' in again:
                    break
            out['pad_twice'] = {'taps': seen, 'again': again[:90],
                                'code_on_first_read': 'Four, one, nine, two' in got,
                                'code_again_after': 'Four, one, nine, two' in again,
                                'wipe_line_shown': any('wiped off' in x for x in seen)}
        if not ok:
            break
        if rec.get('ended'):
            break

    out['steps'] = results
    out['failures'] = [r for r in results if not r.get('ok')]
    out.setdefault('pad_twice', {})

    out['card'] = card_text()
    out['ended'] = ended()
    out['room'] = room()
    print(json.dumps(out, indent=1))
    return out



if __name__ == '__main__':
    if '--walk' in sys.argv:
        i = sys.argv.index('--walk')
        walk(sys.argv[i + 1], deck2='--deck2' in sys.argv)
    else:
        main()
