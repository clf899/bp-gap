"""Package the UI with local portraits. No runtime network dependency."""
import json,base64,sys
from pathlib import Path
p=Path(__file__).resolve().parents[1]/'web'
html=(p/'index.html').read_text()
icons={f.stem:'data:image/png;base64,'+base64.b64encode(f.read_bytes()).decode() for f in sorted((p/'icons').glob('*.png'))}
assert len(icons)==173
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+(p/'style.css').read_text()+'</style>')
for name in ('catalog','engine','app','vision'):
    data='const EMBEDDED='+json.dumps(icons)+';\n' if name=='catalog' else ''
    html=html.replace(f'<script src="{name}.js"></script>','<script>'+data+(p/f'{name}.js').read_text()+'</script>')
Path(sys.argv[1]).write_text(html)
