"""Turn NA ranked Match-V5 data into a local, ID-free BP Gap import."""
import argparse, collections, getpass, json, os, time
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from icons import catalog
patch='16.24'
valid_ids={v['id'] for v in catalog.values()}
roles={'TOP','JUNGLE','MIDDLE','BOTTOM','UTILITY'}

def aggregate(matches,puuid,queue=420):
    seen=set()
    personal,stats=collections.defaultdict(lambda:[0,0]),collections.defaultdict(lambda:[0,0])
    def record(store,key,win):
        store[key][0]+=int(win)
        store[key][1]+=1
    for match in matches:
        meta,info=match['metadata'],match['info']
        mid=meta['matchId']
        if mid in seen or info['queueId']!=queue or info['gameDuration']<300:continue
        seen.add(mid)
        ps=info['participants']
        if any(p.get('gameEndedInEarlySurrender') for p in ps):continue
        people=[p for p in ps if p.get('teamPosition') in roles and p.get('championId') in valid_ids]
        for p in people:
            pos,cid,win=p['teamPosition'],p['championId'],p['win']
            if puuid and p.get('puuid')==puuid:record(personal,(pos,cid),win)
            if not info['gameVersion'].startswith(patch+'.') or len(people)!=10:continue
            record(stats,(pos,cid,'','',0),win)
            for other in people:
                if other is p:continue
                same=p['teamId']==other['teamId']
                if same or pos==other['teamPosition']:
                    record(stats,(pos,cid,'+' if same else '!',other['teamPosition'],other['championId']),win)
    def rows(s):return [list(k)+v for k,v in sorted(s.items())]
    return dict(version=1,patch=patch,queue=queue,personal=rows(personal),pairs=rows(stats))

def download(riot_id,queue,limit):
    name,tag=riot_id.rsplit('#',1)
    token=os.environ.get('RIOT_API_KEY') or getpass.getpass('Personal Riot API key (hidden): ')
    def get(path):
        req=Request('https://americas.api.riotgames.com'+path,headers={'X-Riot-Token':token})
        for attempt in range(3):
            time.sleep(1.25)
            try:
                with urlopen(req,timeout=18) as r:return json.load(r)
            except HTTPError as e:
                if e.code==429 and attempt<2:
                    time.sleep(int(e.headers.get('Retry-After',60)));continue
                raise SystemExit('Riot HTTP '+str(e.code)+' — check your key and Riot ID.') from None
    uid=get('/riot/account/v1/accounts/by-riot-id/'+quote(name,safe='')+'/'+quote(tag,safe=''))['puuid']
    ids=get('/lol/match/v5/matches/by-puuid/'+quote(uid,safe='')+'/ids?queue='+str(queue)+'&count='+str(limit))
    return uid,(get('/lol/match/v5/matches/'+quote(mid,safe='')) for mid in ids if mid.startswith('NA1_'))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('riot_id',help='NA game name#tag')
    parser.add_argument('--queue',type=int,choices=[420,440],default=420)
    parser.add_argument('--count',type=int,default=50)
    parser.add_argument('--matches',type=Path,help='Optional folder of authorized Match-V5 JSON samples (one match per file)')
    args=parser.parse_args()
    if not 1<=args.count<=100:parser.error('count must be between 1 and 100')
    uid,own=download(args.riot_id,args.queue,args.count)
    import itertools
    extras=(json.loads(p.read_text()) for p in args.matches.glob('NA1_*.json')) if args.matches else ()
    data=aggregate(itertools.chain(own,extras),uid,args.queue)
    if not data['personal']:raise SystemExit('No eligible NA games for this queue. No file written.')
    output=Path(__file__).resolve().parents[1]/'local-data'/'stats.json'
    output.parent.mkdir(exist_ok=True)
    output.write_text(json.dumps(data,separators=(',',':')))
    print(output)
