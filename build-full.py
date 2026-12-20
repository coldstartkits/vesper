import pathlib, re, sys

# --deck2 builds the root page with the end of setting one open on to deck two. Deck two was
# held back while its rooms were half-built and its plates did not exist; it is finished and
# player-confirmed, so the shipped page now carries it and the flag is the only difference.
DECK2 = '--deck2' in sys.argv

root = pathlib.Path(__file__).resolve().parent
g = root / 'game'
html = (g / 'index.html').read_text()
data = (g / 'data.js').read_text()
eng = (g / 'engine.js').read_text()

anchor = "  var pos = {x:0}, target = null, walking = false, anim = 0;"
eng = eng.replace(anchor, anchor + """
  function measure(){
    var r = el.stage.getBoundingClientRect();
    var nw = Math.round(r.width), nh = Math.round(r.height);
    if(!nw || !nh) return;
    var k = nw / W; pos.x *= k; if(target) target.x *= k;
    W = nw; H = nh;
  }
  window.addEventListener('resize', function(){ measure(); place(pos.x, walking); });""", 1)
b = eng.index("  function boot(){")
eng = eng[:b] + "  function boot(){ measure();" + eng[b + len("  function boot(){"):]
eng = eng.replace("enterRoom(state.room, {at:0.22});", "enterRoom(state.room);")
eng = eng.replace("""    el.plate.style.backgroundImage = 'url("' + r.plate + '")';""",
                  """    el.plate.style.backgroundImage = r.placeholder ? 'none' : 'url("' + r.plate + '")';""")

# A shipped page carries no debug surface: the unpainted-room placeholder and its
# PLATE NOT PAINTED title stay in staging, where an unpainted room is useful to see.
eng = eng.replace("    el.plate.classList.toggle('placeholder', !!r.placeholder);\n    el.plate.setAttribute('data-title', r.placeholder || '');", "    el.plate.classList.remove('placeholder');\n    el.plate.removeAttribute('data-title');")

# the shipped page refuses to enter a room that has no plate; staging may, to see it
eng = eng.replace("  var SHIPPED = false;", "  var SHIPPED = true;", 1)

if DECK2:
    eng = eng.replace('  var SETTING2_OPEN = false;', '  var SETTING2_OPEN = true;', 1)
    assert 'var SETTING2_OPEN = true;' in eng, 'deck2 switch not found in the engine'

# and it carries no trace hook: the trace is a diagnostic a query string can switch on, and
# a page a stranger opens should have nothing of the sort in it. Staging keeps it.
_trace = '''  /* ?trace=1 keeps a record of what each tap resolved to and which branch it took. A tap
     that does nothing leaves no trace anywhere else, and two of tonight's faults were
     silent in exactly that way. Off unless the flag is in the URL. */
  var TRACE = /(?:^|[?&])trace=1(?:&|$)/.test(location.search);'''
assert eng.count(_trace) == 1, 'trace hook not found where expected'
eng = eng.replace(_trace, '  var TRACE = false;')
assert 'trace=1' not in eng, 'a query string can still switch the trace on'

# the plates are served as WebP at the same pixel size: 9.6 MB of PNG became 0.9 MB, which is
# the difference between a room that opens and a room that is black for five seconds
data = re.sub(r"'\.\./([a-z0-9\-]+)\.png'", lambda m: "'assets/%s.webp'" % m.group(1), data)

# Without --deck2 the page is setting one only: r5 leaves setting one through VESPER.exit,
# which falls back to the end card when the next room is absent, so stripping the deck-two
# rooms is all that is needed. With --deck2 they stay, every one of them painted.
import re as _re
if DECK2:
    assert len(_re.findall(r"ROOMS\.r(?:6|7|8|9|10) = \{", data)) == 5, 'deck-two rooms missing from data.js'
    assert 'placeholder:' not in data, 'a deck-two room is still a placeholder; SHIPPED would refuse it'
else:
    data, stripped = _re.subn(r"ROOMS\.r(?:6|7|8|9|10) = \{.*?\n\};\n\n?", "", data, flags=_re.S)
    assert stripped == 5, 'expected to strip five setting-two rooms, stripped %d' % stripped

old_stage = ".stage{position:relative;width:100vw;height:100vh;max-width:520px;margin:0 auto;overflow:hidden;background:#04080a;font-family:\"DejaVu Serif\",Georgia,serif}"
html = html.replace(old_stage, ".stage{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);height:100vh;height:100dvh;height:min(100dvh,216.3vw);aspect-ratio:773/1672;width:auto;overflow:hidden;background:#04080a;font-family:\"DejaVu Serif\",Georgia,serif}")
html = html.replace(".loc{position:absolute;top:16px;left:18px;", ".loc{position:absolute;top:calc(16px + env(safe-area-inset-top));left:18px;")
html = html.replace(".topright{position:absolute;top:12px;right:12px;", ".topright{position:absolute;top:calc(12px + env(safe-area-inset-top));right:12px;")
# every plate the shipped build uses, preloaded: a room that opens black reads as a broken
# game, and 600 KB of WebP is cheaper than that impression
_PLATES = ['room-pump', 'room-toolstore', 'room-r3', 'room-r4', 'room-r5']
_pre = ''.join('<link rel="preload" as="image" href="assets/%s.webp">\n' % p for p in _PLATES)
if DECK2:
    # deck two's five plates are 808 KB together: too much to block the first paint with, and
    # too much to leave cold, because a room that opens black reads as a broken game
    _pre += ''.join('<link rel="prefetch" as="image" href="assets/%s.webp">\n' % p
                    for p in ['room-r6', 'room-r7', 'room-r8', 'room-r9', 'room-r10'])
html = html.replace('</head>', _pre + '<link rel="preload" as="image" href="assets/idle.webp">\n</head>')
html = html.replace('<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
 '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
 '<meta name="theme-color" content="#04080a">\n<meta name="apple-mobile-web-app-capable" content="yes">\n'
 '<meta name="description" content="Vesper: a short game about a flooded station and the record it kept.">')

# the placeholder styling is a staging surface too: strip the rule so a shipped page has
# neither the class nor the rule that paints it
html, _n = re.subn(r"\s*\.plate\.placeholder(?::after)?\{[^}]*\}", "", html)
assert _n == 2, 'expected two placeholder css rules, removed %d' % _n

html = html.replace('<script src="data.js"></script>\n<script src="engine.js"></script>',
  '<script>\n' + data + '\n</script>\n<script>\n' + eng + '\n</script>\n'
  '<script data-goatcounter="https://coldstartkits.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>')
assert 'trace=1' not in html, 'shipped page still parses a trace flag'
assert '.plate.placeholder' not in html, 'shipped page still carries placeholder styling'
assert "setAttribute('data-title'" not in html, 'shipped page still sets the unpainted title'
(root / 'index.html').write_text(html)
print('rebuilt full', len(html) // 1024, 'KB', 'deck2' if DECK2 else 'setting one only',
      'has idle 404 path:', '../idle.png' in html)
