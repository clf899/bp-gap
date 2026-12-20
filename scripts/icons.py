"""Cache static portraits for offline use at app build time."""
import concurrent.futures,json,urllib.request,time
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'web'
(root/'icons').mkdir(exist_ok=True)
catalog=json.loads((root/'catalog.js').read_text().split('const C=')[1].split(';\n')[0])
def fetch(key):
    target=root/'icons'/(key+'.png')
    if target.exists() and target.read_bytes().startswith(b'\x89PNG'): return
    for i in range(3):
        try:
            with urllib.request.urlopen(f'https://ddragon.leagueoflegends.com/cdn/16.24.1/img/champion/{key}.png',timeout=20) as r:
                data=r.read()
            if not data.startswith(b'\x89PNG'): raise ValueError(key)
            target.write_bytes(data)
            return
        except (OSError,ValueError):
            if i==2:raise
            time.sleep(2)
if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(6) as pool:list(pool.map(fetch,catalog))
