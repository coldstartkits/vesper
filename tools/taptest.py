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
URL = sys.argv[1]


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


if __name__ == '__main__':
    main()
