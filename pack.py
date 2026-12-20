"""Build offline HTML and Bilibili Toy ZIP from the playable game directory."""
from pathlib import Path
import zipfile,hashlib,base64,json
root=Path('game')
index=(root/'index.html').read_text('utf8')
js=(root/'game.js').read_text('utf8')
css=(root/'style.css').read_text('utf8')
assets={}
audio={p.stem:base64.b64encode(p.read_bytes()).decode() for p in sorted(root.glob('audio/*.mp3'))}
credits=(root/'CREDITS.txt').read_text('utf8')
sound='/* '+credits+' */\nconst clips='+json.dumps(audio)+';'
(root/'sound.js').write_text(sound,'utf8')
with zipfile.ZipFile('wankunjie-toy.zip','w',zipfile.ZIP_DEFLATED) as z:
    entry=index
    z.write(root/'CREDITS.txt','CREDITS.txt')
    for path in sorted(root.glob('assets/*.webp')):
        z.write(path,path.relative_to(root).as_posix())
        assets[path.stem]='data:image/webp;base64,'+base64.b64encode(path.read_bytes()).decode()
    for path in [root/'game.js',root/'style.css',root/'sound.js']:
        digest=hashlib.sha256(path.read_bytes()).hexdigest()[:12]
        name=path.stem+'-'+digest+path.suffix
        entry=entry.replace(path.name,name)
        z.write(path,name)
    z.writestr('index.html',entry.encode())
for k,v in assets.items():
    css=css.replace('assets/'+k+'.webp',v)
index=index.replace('<script src="sound.js"></script>','<script>'+sound+'</script>')
js=js.replace("a.src='assets/'+n+'.webp'","a.src=embedded[n]").replace("'url(assets/h'+p.s+'.webp)'","'url('+art['h'+p.s].src+')'").replace("assets/'+(p.bag[i]>=3?'r':'o')+i+'.webp","'+art[(p.bag[i]>=3?'r':'o')+i].src+'")
offline=index.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>').replace('<script src="game.js"></script>','<script>const embedded='+json.dumps(assets)+';\n'+js+'</script>')
assert 'assets/' not in offline
Path('万鲲劫.html').write_text(offline,'utf8')

