import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from stats import aggregate
roles=['TOP','JUNGLE','MIDDLE','BOTTOM','UTILITY']
ps=[dict(teamPosition=roles[i%5],teamId=i//5,championId=c,win=i<5,puuid='sample-'+str(i)) for i,c in enumerate([86,254,103,22,89,54,64,3,21,111])]
def game(mid,version='16.24.1'):
    return {'metadata':{'matchId':mid},'info':dict(gameDuration=1111,queueId=420,gameVersion=version,participants=ps)}
d=aggregate([game('one'),game('one'),game('two','16.21.1')],'sample-3')
assert d['personal']==[['BOTTOM',22,2,2]]
assert ['BOTTOM',22,'!','BOTTOM',21,1,1] in d['pairs']
assert ['BOTTOM',22,'+','UTILITY',89,1,1] in d['pairs']
assert len(d['pairs'])==60 and 'sample' not in str(d)
print('Personal records, current patch pairs, queue and deduplication passed.')
