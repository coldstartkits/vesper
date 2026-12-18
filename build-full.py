import pathlib, re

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

# the plates are served as WebP at the same pixel size: 9.6 MB of PNG became 0.9 MB, which is
# the difference between a room that opens and a room that is black for five seconds
data = re.sub(r"'\.\./([a-z0-9\-]+)\.png'", lambda m: "'assets/%s.webp'" % m.group(1), data)

# Live serves setting one. Setting two's rooms live in the sources and in the staging build,
# but three of their plates do not exist yet, so they must not reach the public URL as empty
# screens. r5 leaves setting one through VESPER.exit, which falls back to the end card when
# the next room is absent, so stripping them is all that is needed.
import re as _re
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
html = html.replace('</head>', _pre + '<link rel="preload" as="image" href="assets/idle.webp">\n</head>')
html = html.replace('<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
 '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
 '<meta name="theme-color" content="#04080a">\n<meta name="apple-mobile-web-app-capable" content="yes">\n'
 '<meta name="description" content="Vesper: a short game about a flooded station and the record it kept.">')
html = html.replace('<script src="data.js"></script>\n<script src="engine.js"></script>',
  '<script>\n' + data + '\n</script>\n<script>\n' + eng + '\n</script>\n'
  '<script data-goatcounter="https://coldstartkits.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>')
(root / 'index.html').write_text(html)
print('rebuilt full', len(html) // 1024, 'KB', 'has idle 404 path:', '../idle.png' in html)
