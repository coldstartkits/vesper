"""Build the staging page: the same game as the root build, served from /staging/.

A review build that differs from the shipping build is not a review build, so this script
produces the same page as build-full.py with three differences and no others: it is written
to staging/index.html, its asset URLs are one level up, and it carries a noindex meta.

It used to base64-embed JPEG plates and WebP sprites, which meant the page could only be
built on a box that still had the source PNGs - and those were deleted when the plates became
WebP. So staging could not be rebuilt from a clone at all. It now references the WebP assets
the same way the root build does.
"""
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

# The exit instrument lives in the engine behind DEBUG, and only the staging build turns it on:
# a tap that resolves to an exit and neither moves the room nor speaks a refusal says so out loud
# after 900 ms. The shipping page keeps DEBUG false, so a player never sees the machinery.
assert 'var DEBUG = false;' in eng, 'engine DEBUG line changed'
eng = eng.replace('var DEBUG = false;', 'var DEBUG = true;', 1)

# Staging carries its own save key and opens deck two, so a test save cannot be read by the
# live page and the route under test is reachable. Both are asserted, not hoped for: if the
# engine's own lines change, this build stops rather than shipping a staging page that quietly
# shares the live save or hides the route.
assert "var SAVE_KEY = 'vesper.save.v1';" in eng, 'engine save-key line changed'
eng = eng.replace("var SAVE_KEY = 'vesper.save.v1';", "var SAVE_KEY = 'vesper.stage.v1';", 1)
assert 'var SETTING2_OPEN = false;' in eng, 'engine deck-two switch line changed'
eng = eng.replace('var SETTING2_OPEN = false;', 'var SETTING2_OPEN = true;', 1)

# plates are WebP at the same pixel size, one level up from /staging/
data = re.sub(r"'\.\./([a-z0-9\-]+)\.png'", lambda m: "'../assets/%s.webp'" % m.group(1), data)

old_stage = ".stage{position:relative;width:100vw;height:100vh;max-width:520px;margin:0 auto;overflow:hidden;background:#04080a;font-family:\"DejaVu Serif\",Georgia,serif}"
html = html.replace(old_stage, ".stage{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);height:100vh;height:100dvh;height:min(100dvh,216.3vw);aspect-ratio:773/1672;width:auto;overflow:hidden;background:#04080a;font-family:\"DejaVu Serif\",Georgia,serif}")
html = html.replace('<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
 '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
 '<meta name="robots" content="noindex,nofollow">\n<meta name="theme-color" content="#04080a">')
html = html.replace('<script src="data.js"></script>\n<script src="engine.js"></script>',
  '<script>\n' + data + '\n</script>\n<script>\n' + eng + '\n</script>')

# The staging build starts where the game starts. It once opened in the recorder room so a
# walk test was one tap away, and that made staging a different game from the one being
# shipped: on 16 Dec that build reached the repo root and the public page opened on deck two.
# Assert the start room instead of moving it.
assert "var state = { room:'r1'" in eng, 'staging build does not start in r1; the engine initial-state line changed'

out = root / 'staging' / 'index.html'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html)
print('stage build', len(html), 'bytes', round(len(html) / 1024), 'KB')
