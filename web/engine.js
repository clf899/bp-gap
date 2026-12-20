"use strict";
const roles=['TOP','JUNGLE','MIDDLE','BOTTOM','UTILITY'];
const keys=Object.keys(C), byId=Object.fromEntries(keys.map(k=>[C[k].id,k]));
const has=(k,t)=>C[k]?.t.includes(t);
const blank=()=>({role:'BOTTOM',allies:[],enemies:[],bans:[],self:null,available:null});
function session(data) {
  const d=blank(), me=data.myTeam.find(x=>x.cellId===data.localPlayerCellId);
  if(!me)throw Error('No player slot');
  d.role=roles.includes(me.assignedPosition?.toUpperCase())?me.assignedPosition.toUpperCase():null;
  const done=new Set((data.actions||[]).flat().filter(a=>a.type==='pick'&&a.completed).map(a=>a.actorCellId));
  for(const p of data.myTeam){
    const k=byId[p.championId]||byId[p.championPickIntent];
    if(!k)continue;
    if(p===me){if(done.has(p.cellId)&&p.championId)d.self=k;continue}
    d.allies.push({k,hover:!done.has(p.cellId),role:p.assignedPosition?.toUpperCase()});
  }
  for(const p of data.theirTeam||[])if(done.has(p.cellId)&&byId[p.championId])d.enemies.push(byId[p.championId]);
  d.bans=[...new Set([...(data.bans?.myTeamBans||[]),...(data.bans?.theirTeamBans||[])].map(id=>byId[id]).filter(Boolean))];
  return d;
}
function rank(d,profile={},stats={}) {
  const blocked=new Set([...d.bans,...d.enemies,...d.allies.filter(a=>!a.hover).map(a=>a.k)]);
  const ally=t=>Math.min(1,d.allies.reduce((n,a)=>n+(has(a.k,t)?a.hover?.45:1:0),0));
  const foe=t=>d.enemies.filter(k=>has(k,t)).length;
  const seen=profile[d.role]||{}, rows=[];
  const lane=d.lane||d.enemies.find(k=>C[k].roles.length===1&&C[k].roles[0]===d.role);
  const weight=a=>a.hover?.45:1;
  for(const k of keys){
    const p=seen[k]||{}, played=!!(p.games||p.level);
    if(blocked.has(k)||(!C[k].roles.includes(d.role)&&!played)||(d.available&&!d.available.includes(k)&&k!==d.self))continue;
    const reasons=[];
    const add=(v,en,zh)=>{if(v)reasons.push({v,label:[en,zh]});return v};
    const g=p.games||0;
    const personal=played?Math.min(40,(p.level||3)*5+Math.min(9,Math.log2(g+1)*2)+3+((p.wins||0)-g/2)*24/(g+20)):0;
    let comp=9,match=10,sync=6;
    if(d.allies.length){
      if(has(k,'frontline'))comp+=add(6*(1-ally('frontline')),'Adds a frontline','补前排');
      if(has(k,'engage'))comp+=add(5*(1-ally('engage')),'Adds engage','补先手');
      if(has(k,'peel'))comp+=add(5*ally('carry'),'Protects a carry','保护输出位');
      if(d.allies.filter(a=>!a.hover&&C[a.k].ap!==C[k].ap).length>=2&&!d.allies.some(a=>C[a.k].ap===C[k].ap)&&d.role!=='UTILITY')
        comp+=add(5,'Balances damage types','平衡伤害类型');
      if(has(k,'carry')&&!ally('carry'))comp+=add(4,'Adds sustained damage','补持续输出');
    }
    if(foe('dive')&&(has(k,'antidive')||has(k,'peel')||['Xayah','Ezreal','Tristana'].includes(k)))
      match+=add(6,'Can answer dives','有手段应对突进');
    if(foe('frontline')>=2&&['Vayne','KogMaw','Gwen','Fiora','Varus'].includes(k))
      match+=add(6,'Cuts through tanks','擅长处理前排');
    if(foe('poke')&&has(k,'sustain'))match+=add(5,'Sustain against poke','续航应对消耗');
    if(foe('antidive')&&has(k,'dive'))match-=4;
    if(has(k,'aoe'))sync+=add(7*ally('engage'),'Follow up team engage','范围技能接开团');
    if(has(k,'carry'))sync+=add(4*ally('peel'),'Plays well with peel','队友能保护你输出');
    if(k==='Yasuo')sync+=add(7*ally('knockup'),'Knock-up setup for R','击飞接大招');
    if(d.role==='BOTTOM'&&['Jhin','MissFortune','Samira','Kaisa'].includes(k)){
      const a=d.allies.find(a=>a.role==='UTILITY'&&has(a.k,'engage'));
      if(a)sync+=add(7*weight(a),'Chains support CC','衔接辅助控制');
    }
    if(d.allies.some(a=>a.hover&&a.k===k))sync-=5;
    const evidence=[];
    // Compare observed pair rates to a baseline from both champions. Shrink sparse samples.
    const base=key=>{const [w,n]=stats[key]||[0,0];return (w+20)/(n+40)};
    const mine=d.role+'|'+k;
    const delta=(target,opposed,w)=>{
      const [wins,n]=stats[mine+(opposed?'!':'+')+target]||[0,0];
      if(!n)return 0;
      evidence.push({target,opposed,wins,n});
      const expected=Math.max(.1,Math.min(.9,base(mine)+(opposed?-1:1)*(base(target)-.5)));
      return Math.max(-7,Math.min(7,80*w*(wins-expected*n)/(n+50)));
    };
    if(lane)match+=delta(d.role+'|'+lane,true,1);
    for(const a of d.allies)if(a.role)sync+=delta(a.role+'|'+a.k,false,weight(a));
    const parts=[personal,match,comp,sync].map((n,i)=>Math.round(Math.max(0,Math.min(n,[40,20,25,15][i]))));
    rows.push({k,played,g,wins:p.wins||0,parts,score:parts.reduce((a,b)=>a+b,0),reason:reasons.sort((a,b)=>b.v-a.v)[0]?.label,evidence});
  }
  return rows.sort((a,b)=>Number(b.played)-Number(a.played)||b.score-a.score||b.g-a.g||a.k.localeCompare(b.k));
}
const presets={
 ad:[[8008,8009,9103,8014,8304,8345],[3032,3031,3046]],
 onhit:[[8008,9111,9104,8017,8304,8345],[3153,3124,3302]],
 fighter:[[8010,9111,9105,8299,8473,8451],[3078,6610,3053]],
 melee:[[8008,9111,9104,8299,8444,8451],[3153,6673,3031]],
 mage:[[8229,8226,8210,8237,8304,8347],[6655,4645,3089]],
 mana:[[8230,8226,8210,8236,8009,9105],[6657,3003,3089]],
 dot:[[8992,8226,8210,8237,8009,9105],[2503,6653,3116]],
 apburst:[[8112,8143,8140,8106,8210,8236],[3152,4645,3089]],
 apbruiser:[[8010,9111,9105,8299,8444,8451],[4633,6653,3157]],
 assassin:[[8112,8143,8140,8106,8210,8236],[3142,3814,6694]],
 tank:[[8437,8446,8444,8451,8304,8347],[3068,2504,6665]],
 support:[[8214,8226,8210,8237,8463,8453],[6617,3107,6616]],
 engage:[[8439,8463,8473,8242,8306,8347],[3190,3050,3109]]
};
const custom={
 MissFortune:[[8005,8009,9103,8014,8345,8304],[3072,6676,3031]],
 Jhin:[[8021,8009,9103,8014,8234,8236],[6676,3031,3094]],
 Ezreal:[[8010,8009,9105,8014,8304,8345],[3078,3004,3161]],
 Ashe:[[8008,8009,9104,8017,8345,8410],[6672,3046,3031]],
 Galio:[[8439,8401,8473,8451,8226,8210],[3152,6664,3157]],
 Ahri:[[8112,8139,8140,8106,8226,8210],[3118,4628,3157]],
 Pyke:[[9923,8126,8140,8106,8473,8242],[3179,3142,3814]],
 Smolder:[[8021,8009,9105,8017,8304,8345],[3508,3161,3036]],
 Jinx:[[8008,8009,9103,8014,8233,8236],[3032,3085,3031]],
 Kaisa:[[8005,8009,9104,8014,8304,8345],[6672,3124,3115]],
 Jax:[[8437,8446,8444,8451,8304,8345],[3078,6610,3157]]
};
function loadout(k,d){
  const dive=d.enemies.some(x=>has(x,'dive')), poke=d.enemies.some(x=>has(x,'poke'));
  const tanks=d.enemies.filter(x=>has(x,'frontline')).length>=2, sup=d.role==='UTILITY';
  let type=C[k].type;
  if(type==='tank'&&sup)type='engage';
  let [runes,items]=(custom[k]||presets[type]).map(a=>a.slice());
  let spell=({TOP:12,JUNGLE:11,MIDDLE:12,BOTTOM:21,UTILITY:14})[d.role];
  if(d.role==='MIDDLE'&&['apburst','assassin'].includes(type))spell=14;
  if(sup&&dive)spell=3;
  if(sup&&type==='support'&&!dive)spell=7;
  if(d.role==='BOTTOM'&&d.enemies.some(x=>['Ashe','Leona','Varus','TwistedFate'].includes(x)))spell=1;
  if(tanks&&type==='ad'&&k!=='Ezreal'){items[2]=3036;runes[3]=8017}
  if(tanks&&['mage','mana','apburst'].includes(type))items[2]=3135;
  if(dive&&['mage','dot','mana','apburst'].includes(type))items[2]=3157;
  if(poke&&runes.includes(8473))runes[runes.indexOf(8473)]=8444;
  if(dive&&type==='ad'&&k!=='Ezreal'&&!tanks)runes.splice(4,2,8473,8451);
  if(k==='Aphelios')return {skill:'AD → AS → Lethality',runes,items,spell,custom:false};
  return {skill:C[k].skill.split('').join(' → '),runes,items,spell,custom:!!custom[k]};
}
