import pathlib, base64, re
from PIL import Image
import io, os

root = pathlib.Path('/downloads/vesper')
out = root / 'deploy' / 'stage'
out.mkdir(parents=True, exist_ok=True)

def plate(src, w=210, q=40):
    if not os.path.exists(src):
        # a room with no painted plate yet renders as the engine's placeholder
        return ''
    im = Image.open(src).convert('RGB')
    h = round(im.height * w / im.width)
    im = im.resize((w, h), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True, progressive=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()

def sprite(src, h=200, q=55):
    im = Image.open(src).convert('RGBA')
    w = round(im.width * h / im.height)
    im = im.resize((w, h), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()

names = {'room-pump': 'pump', 'room-toolstore': 'toolstore', 'room-r3': 'r3',
         'room-r4': 'r4', 'room-r5': 'r5', 'room-r9': 'r9', 'room-r10': 'r10', 'idle': 'idle',
         'walk1': 'walk1', 'walk2': 'walk2', 'walk3': 'walk3', 'walk4': 'walk4',
         'room-r6': 'r6', 'room-r7': 'r7', 'room-r8': 'r8'}

defs = []
for stem, var in names.items():
    src = root / (stem + '.png')
    uri = plate(src) if stem.startswith('room-') else sprite(src)
    defs.append('var IMG_%s = "%s";' % (var, uri))

data = (root / 'game' / 'data.js').read_text()
eng = (root / 'game' / 'engine.js').read_text()
html = (root / 'game' / 'index.html').read_text()

data = re.sub(r"'\.\./([a-z0-9\-]+)\.png'", lambda m: 'IMG_' + names[m.group(1)], data)
data = '\n'.join(defs) + '\n' + data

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

old_stage = ".stage{position:relative;width:100vw;height:100vh;max-width:520px;margin:0 auto;overflow:hidden;background:#04080a;font-family:\"DejaVu Serif\",Georgia,serif}"
html = html.replace(old_stage, ".stage{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);height:100vh;height:100dvh;height:min(100dvh,216.3vw);aspect-ratio:773/1672;width:auto;overflow:hidden;background:#04080a;font-family:\"DejaVu Serif\",Georgia,serif}")
html = html.replace('<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
 '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
 '<meta name="robots" content="noindex,nofollow">\n<meta name="theme-color" content="#04080a">')
html = html.replace('<script src="data.js"></script>\n<script src="engine.js"></script>',
  '<script>\n' + data + '\n</script>\n<script>\n' + eng + '\n</script>')

# The staging build starts where the game starts. It used to open in the recorder room
# so a walk test was one tap away, and that made staging a different game from the one
# being shipped: on 16 Dec that build was committed to the repo root and the public page
# opened on deck two. A review build that differs from the shipping build is not a review
# build. Assert the start room instead of moving it.
assert "var state = { room:'r1'" in html, 'staging build does not start in r1; the engine initial-state line changed'

(out / 'index.html').write_text(html)
size = (out / 'index.html').stat().st_size
print('stage build', size, 'bytes', round(size / 1024), 'KB')
