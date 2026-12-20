const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=vm.runInNewContext(['catalog','engine'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n')+'\n;({rank,session,roles,keys,blank,loadout,Items,Runes,C})')
const {rank,session,roles,keys,blank,loadout,Items,Runes,C}=core;
for(const role of roles){
  const d={...blank(),role};
  const candidates=rank(d);
  assert(candidates.length>=5);
  for(const {k} of candidates)for(const enemies of [[],['Ashe','Vi','Leona'],['Vi'],['Ashe']]){
    const b=loadout(k,{...d,enemies});
    assert.equal(new Set(b.items).size,3,k);
    assert.equal(new Set(b.runes).size,6,k);
    assert(b.runes.every(x=>Runes[x]?.[1]),k);
    assert(b.items.every(x=>Items[x]?.[1]),k);
    assert(b.skill&&b.spell,k);
  }
}
let d=blank();
const pool={BOTTOM:{Jhin:{games:2,wins:0},Ashe:{level:1},Ezreal:{level:2},Jinx:{level:2},Kaisa:{level:2},Vayne:{level:1}}};
assert(rank(d,pool).slice(0,5).every(x=>x.played));
d.bans=['Jhin','Ashe'];d.enemies=['Ezreal'];d.allies=[{k:'Jinx',hover:false}];
const r=rank(d,pool);assert.equal(r.filter(x=>x.played).length,2);
assert(r.slice(0,2).every(x=>x.played));assert(!r.some(x=>['Jhin','Ezreal','Ashe','Jinx'].includes(x.k)));
const s=session({myTeam:[{cellId:0,assignedPosition:'bottom',championPickIntent:22},{cellId:1,championPickIntent:89}],localPlayerCellId:0,theirTeam:[{cellId:5,championId:21},{cellId:6,championId:222}],bans:{myTeamBans:[81]},actions:[[{type:'pick',actorCellId:5,completed:true}]]});
assert.equal(s.allies[0].hover,true);assert.equal(s.enemies.join(),'MissFortune');assert.equal(s.bans[0],'Ezreal');assert.equal(s.self,null);
const stats={'BOTTOM|Jhin!BOTTOM|MissFortune':[80,100]};
assert(rank(s,pool,stats).find(x=>x.k==='Jhin').score>rank(s,pool).find(x=>x.k==='Jhin').score)
console.log(keys.length,'champions, distribution and recommendations checked');
