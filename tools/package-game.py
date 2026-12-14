"""Produce a local, portable chapter and verify its asset hashes after compression."""
import hashlib
import json
from pathlib import Path
import zipfile

manifest = Path('.cache/manifest.json')
assets = json.loads(manifest.read_text())['assets']
output = Path('evidence/journey/Child-of-the-Wind.zip')
output.parent.mkdir(exist_ok=True, parents=True)
temp = output.with_suffix('.partial.zip')
files = {'dist/' + name:info['sha256'] for name, info in assets.items()}
assert {str(path) for path in Path('dist').rglob('*') if path.is_file()} == set(files)
assert {'dist/CREDITS.md','dist/index.html','dist/art/licences/three.txt'} <= set(files)
slug='Child-of-the-Wind/'
def digest(data):
    return hashlib.sha256(data).hexdigest()

with zipfile.ZipFile(temp,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=5) as archive:
    for name in files:
        archive.write(name, slug + name)
    archive.write(manifest, slug + 'manifest.json')
    archive.write('tools/server.mjs', slug + 'tools/server.mjs')
    archive.writestr(slug + 'Play.txt', '''HANUMAN  /  Child of the Wind

Unzip this folder. With Node 24 installed, open a terminal here and run

    node tools/server.mjs dist

Open http://127.0.0.1:4466/ in a browser with WebGL 2 and graphics
acceleration. Select Begin to start the story and sound. Press Escape
to pause. English subtitles and sound levels are in Settings.

If port 4466 is already in use for this build, open the existing
address. Stop your local server with Control-C when done.

For a different static HTTP server, serve just the dist folder.
The chapter and recordings are local. Keep all files together.
See dist/CREDITS.md for the credits and licence notices.

''' + Path('README.md').read_text().split('### Moving through the forest\n')[1].split('## Build and test')[0])

with zipfile.ZipFile(temp) as archive:
    entries=set(archive.namelist())
    assert len(entries)==len(files)+3
    for name,sha in files.items():
        assert digest(archive.read(slug+name)) == sha, name
    assert archive.read(slug+'manifest.json') == manifest.read_bytes()
    assert archive.read(slug+'tools/server.mjs') == Path('tools/server.mjs').read_bytes()

temp.replace(output)
print(output, len(files), 'verified game files', output.stat().st_size, 'archive bytes', digest(output.read_bytes()))

