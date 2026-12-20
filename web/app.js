"use strict";
const $=id=>document.getElementById(id);
const native=window.BP_NATIVE===true;
function read(key,fallback){try{return JSON.parse(localStorage.getItem('bp.'+key))??fallback}catch{return fallback}}
function save(key,v){try{localStorage.setItem('bp.'+key,JSON.stringify(v))}catch{}}
let lang=read('lang',0), mode=native?'live':'demo', stage=2, selected=null, msg='', status='idle', live=null;
const L=(en,zh)=>lang?zh:en;
const nameOf=k=>C[k]?.n[lang]||'—';
const roleName=r=>[['Top','Jungle','Mid','ADC','Support'],['上单','打野','中单','下路','辅助']][lang][roles.indexOf(r)];
const pictures=typeof EMBEDDED==='undefined'?{}:EMBEDDED;
function imageURL(k){return pictures[k]||'icons/'+k+'.png'}
const icon=k=>'<img alt="'+nameOf(k)+'" title="'+nameOf(k)+'" src="'+imageURL(k)+'">';
let profile=read('pool',{}),stats=read('stats',{}),manual=blank();
const sample={BOTTOM:{MissFortune:{games:27,wins:15,level:4},Jhin:{games:45,wins:24,level:5},Ashe:{games:11,wins:6,level:3},Ezreal:{games:7,wins:3,level:2}}};
function demo(){
 const d=blank();d.bans=['Draven','Blitzcrank','Zed','Shaco','Lucian'];
 d.allies=[{k:'Malphite',role:'TOP'}];
 if(stage>0)d.allies.push({k:'Leona',role:'UTILITY',hover:stage===1});
 if(stage>1)d.enemies.push('Vi');
 if(stage>2)d.enemies.push('MissFortune');
 if(stage>3)d.allies.push({k:'Ahri',role:'MIDDLE'});
 return d;
}
let d=mode==='demo'?demo():blank();
function change(m){mode=m;selected=null;msg='';d=m==='demo'?demo():m==='live'?(live||blank()):manual;render()}
function edit(){if(mode!=='manual'){manual=JSON.parse(JSON.stringify(d));manual.self=null;manual.available=null;d=manual;mode='manual'}msg=''}
function setRole(r){edit();d.role=r;d.lane=null;selected=null;render()}
function onLCU(state,data,available){
 let next=null;
 if(state==='active'){
   try{next=session(data);next.role=next.role||d.role;if(Array.isArray(available)&&available.length)next.available=available.map(id=>byId[id]).filter(Boolean)}
   catch{state='error'}
 }
 if(state===status&&JSON.stringify(next)===JSON.stringify(live))return;
 live=next;status=state;
 if(mode==='live'){d=live||blank();if(!live)selected=null;render()}
}
const spells={1:['Cleanse','净化'],3:['Exhaust','虚弱'],7:['Heal','治疗'],11:['Smite','惩戒'],12:['Teleport','传送'],14:['Ignite','引燃'],21:['Barrier','屏障']};
function details(x){
 const b=loadout(x.k,d);
 const rn=b.runes.map(id=>Runes[id][lang]);
 return '<article><div class="line row"><b>'+L('Max','主升')+'　'+(lang&&x.k==='Aphelios'?'攻击力 → 攻速 → 穿甲':b.skill)+'</b><span>'+L('Flash','闪现')+' + '+spells[b.spell][lang]+'</span></div>'+
 '<p><span class="bright">'+rn[0]+'</span> · '+rn.slice(1,4).join(' · ')+'<br><span class="muted">'+rn.slice(4).join(' · ')+'</span></p>'+
 '<div class="items">'+b.items.map((id,i)=>'<div><i>'+(i+1)+'</i>'+Items[id][lang]+'</div>').join('')+'</div>'+
 '<div class="note">'+L('Comfort / match / comp / duo','熟练 / 对位 / 阵容 / 配合')+'　'+x.parts.join(' / ')+'</div>'+
 '<div class="note">'+(x.g?x.wins+'/'+x.g+L(' wins · ',' 胜场 · '):'')+
 (b.custom?L('Champion preset','英雄预设'):L('Class preset','类型预设'))+L(' · 3 core items, excluding boots',' · 前三件不含鞋')+'</div>'+
 x.evidence.map(e=>'<div class="note">'+(e.opposed?L('Against ','对阵 '):L('With ','搭配 '))+nameOf(e.target.split('|')[1])+' '+e.wins+'/'+e.n+L(' wins in sample',' 样本胜场')+'</div>').join('')+'</article>';
}
function card(x){
 const open=selected===x.k, reason=x.reason?.[lang]||(x.played?L('In your pool','你的英雄池'):L('Role fit','位置适配'));
 return '<section class="'+(open?'open':'')+'"><button class="pick" aria-expanded="'+open+'" onclick="selected=\''+x.k+'\';render()">'+icon(x.k)+'<span><b>'+nameOf(x.k)+'</b>'+(!x.played?'<u>'+L('NEW','未记录')+'</u>':'')+'<small>'+reason+'</small></span><em>'+x.score+'</em>'+(open?'⌃':'⌄')+'</button>'+(open?details(x):'')+'</section>';
}
function team(key,label,list,limit){
 const mini=key==='bans';
 return '<div class="team '+(mini?'bans':key==='enemies'?'red':'')+'"><b>'+label+'</b>'+Array.from({length:limit},(_,i)=>{
  const obj=list[i],k=obj?.k||obj;
  return '<button class="slot '+(mini?'mini ':'')+(obj?.hover?'hov':'')+'" aria-label="'+label+' '+(i+1)+'" onclick="choose(\''+key+'\','+i+')">'+(k?icon(k):'+')+'</button>';
 }).join('')+(key==='allies'&&d.allies.some(a=>a.hover)?'<small>'+L('╌ hover','╌ 预选')+'</small>':'')+'</div>';
}
function render(){
 document.documentElement.lang=lang?'zh-CN':'en';
 const demoing=mode==='demo';
 const ranked=rank(d,demoing?sample:profile,demoing?{}:stats);
 const list=ranked.slice(0,5);
 if(d.self){const x=ranked.find(r=>r.k===d.self)||rank({...d,role:C[d.self].roles[0]}).find(r=>r.k===d.self);if(x){list.splice(0,5,x)}}
 if(!list.some(x=>x.k===selected))selected=list[0]?.k;
 const state=demoing?L('DEMO','演示'):mode==='manual'?L('MANUAL','手动'):status==='active'?L('LIVE','实时'):status==='idle'?L('WAITING','等待选人'):L('OFFLINE','已断开');
 $('app').innerHTML='<header><strong><i>⫽</i> BP GAP</strong><div class="group"><span class="status '+(mode==='live'&&live?'live':'')+'">● '+state+'</span><button id="lang" onclick="switchLanguage()">'+L('中文','EN')+'</button></div></header>'+
 '<div class="row"><div class="group">'+(native?modeBtn('live',L('Live','实时')):'')+modeBtn('demo',L('Replay','回放'))+modeBtn('manual',L('Manual','手动'))+'</div><button onclick="choose(\'pool\')">'+L('My pool','英雄池')+'</button></div>'+
 (demoing?'<div class="replay"><div class="row"><small>'+L('Sample data','示例数据')+'</small><select aria-label="Replay" onchange="stage=+this.value;change(\'demo\')">'+[L('Blind pick','盲选'),L('Leona hovers','预选蕾欧娜'),L('Vi locked','蔚已锁定'),L('Enemy takes MF','对面抢女枪'),L('Ahri joins','阿狸加入')].map((v,i)=>'<option value="'+i+'" '+(stage===i?'selected':'')+'>'+(i+1)+' · '+v+'</option>').join('')+'</select></div><small>'+L('ADC example. Edits switch to your manual pool.','下路示例。编辑后切换到你自己的手动英雄池。')+'</small></div>':'')+
 '<div class="roles">'+roles.map(r=>'<button class="'+(r===d.role?'active':'')+'" onclick="setRole(\''+r+'\')">'+roleName(r)+'</button>').join('')+'</div>'+
 team('allies',L('Allies','队友'),d.allies,4)+team('enemies',L('Foes','对方'),d.enemies,5)+team('bans',L('Bans','禁用'),d.bans,10)+
 (d.enemies.length?'<div class="row"><small>'+L('Lane opponent','对位英雄')+'</small><select onchange="edit();d.lane=this.value;selected=null;render()"><option value="">'+L('Auto / unknown','自动 / 未知')+'</option>'+d.enemies.map(k=>'<option value="'+k+'" '+(d.lane===k?'selected':'')+'>'+nameOf(k)+'</option>').join('')+'</select></div>':'')+
 (msg?'<div class="notice">'+msg+'</div>':'')+
 '<div class="title"><strong>'+(d.self?L('Locked pick','已锁英雄'):L('Your picks','英雄推荐'))+'</strong><small>'+L('Fit score · not win %','适配分 · 非胜率')+'</small></div>'+
 (!list.some(x=>x.played)&&!demoing?'<div class="notice">'+L('No games marked for this role. Set My pool or import history.','此位置暂无记录，先编辑英雄池或导入战绩。')+'</div>':'')+
 (list.map(card).join('')||L('No eligible champions.','没有可用英雄。'))+
 '<div class="actions"><button onclick="$(\'shot\').click()">'+L('Screenshot','本地截图')+'</button><button onclick="$(\'history\').click()">'+L('Import stats','导入战绩')+'</button><button onclick="manual=blank();change(\'manual\')">'+L('Reset BP','清空 BP')+'</button></div>'+
 '<footer>'+PATCH+' · '+(demoing?L('Illustrative data','模拟数据'):Object.keys(stats).length?L('Imported sample + rules','导入样本与规则'):L('Kit rules · no matchup sample','技能规则 · 无对位样本'))+'<br>'+L('Tap any slot to edit. New means no games recorded in this role. Builds are starting points.','点头像可编辑。未记录指该位置没有记录。出装仅供参考。')+'<details><summary>'+L('About','说明')+'</summary>BP Gap is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</details></footer>';
}
function modeBtn(m,label){return '<button class="'+(mode===m?'active':'')+'" onclick="change(\''+m+'\')">'+label+'</button>'}
function choose(key,i){
 const modal=$('dialog'),pool=key==='pool',a=key==='allies',role=d.role;
 modal.innerHTML='<div class="row"><strong>'+(pool?roleName(role)+L(' · Played',' · 玩过的英雄'):L('Edit in manual mode','手动调整'))+'</strong><button id="close">'+L('Done','完成')+'</button></div>'+
 (pool?'<p>'+L('Set comfort 1–5. Imported games count automatically.','设置 1–5 级熟练度。已导入的战绩自动算作玩过。')+'</p>':'<button id="remove">'+L('Clear slot','清除')+'</button>')+
 (a?'<select id="allyRole"><option value="">'+L('Unknown','未知')+'</option>'+roles.filter(r=>r!==role).map(r=>'<option value="'+r+'">'+roleName(r)+'</option>').join('')+'</select><label><input style="width:auto" type="checkbox" id="hover">'+L('Hover','预选')+'</label>':'')+
 '<input type="search" placeholder="'+L('Search champions…','搜索英雄或简称…')+'" id="search"><div class="list" id="options"></div>';
 function close(){modal.close();render()}
 $('close').onclick=close;
 if(!pool)$('remove').onclick=()=>{edit();d[key].splice(i,1);d.lane=null;selected=null;close()};
 if(a){$('allyRole').value=d.allies[i]?.role||'';$('hover').checked=!!d.allies[i]?.hover}
 const order=keys.slice().sort((x,y)=>Number(C[y].roles.includes(role))-Number(C[x].roles.includes(role)));
 function options(){
  const q=$('search').value.trim().toLowerCase();
  $('options').replaceChildren();
  for(const k of order.filter(k=>[k,...C[k].n,C[k].alias].join(' ').toLowerCase().includes(q))){
   const row=document.createElement(pool?'div':'button');row.className='choice';row.innerHTML=icon(k)+'<b>'+nameOf(k)+'</b>';
   if(pool){
    const p=profile[role]?.[k]||{};
    row.innerHTML+='<small>'+(p.games||0)+L(' games',' 局')+'</small><select aria-label="'+nameOf(k)+'">'+[0,1,2,3,4,5].map(n=>'<option value="'+n+'" '+((p.level||0)===n?'selected':'')+'>'+(n||L('Auto','自动'))+'</option>').join('')+'</select>';
    row.querySelector('select').onchange=e=>{profile[role]??={};profile[role][k]={...p,level:+e.target.value};save('pool',profile);if(mode==='demo')edit();selected=null;render()};
   }else{
    row.disabled=['bans','enemies','allies'].some(t=>d[t].some((v,j)=>(v.k||v)===k&&(t!==key||i!==j)));
    row.onclick=()=>{edit();d[key][Math.min(d[key].length,i)]=a?{k,role:$('allyRole').value,hover:$('hover').checked}:k;d.lane=null;selected=null;close()};
   }
   $('options').append(row);
  }
 }
 $('search').oninput=options;options();modal.showModal();$('search').focus();
}
$('history').onchange=async e=>{
 try{
  const f=e.target.files[0];if(!f)return;
  if(f.size>8e6)throw Error();
  const raw=JSON.parse(await f.text());
  if(raw.version!==1||!Array.isArray(raw.personal)||!Array.isArray(raw.pairs)||raw.patch!==PATCH.split('.').slice(0,2).join('.'))throw Error();
  const pool={},pairs={};
  function valid(w,g){return Number.isSafeInteger(g)&&Number.isSafeInteger(w)&&w>=0&&w<=g&&g<=1e8}
  for(const r of roles)for(const k of keys)if(profile[r]?.[k]?.level)(pool[r]??={})[k]={level:profile[r][k].level};
  for(const [r,id,w,g] of raw.personal){const k=byId[id];if(!roles.includes(r)||!k||!valid(w,g))throw Error();pool[r]??={};pool[r][k]={...pool[r][k],games:g,wins:w}}
  for(const [r,id,op,s,other,w,g] of raw.pairs){
   if(!roles.includes(r)||!byId[id]||!valid(w,g)||!['','!','+'].includes(op)||(op&&(!roles.includes(s)||!byId[other])))throw Error();
   pairs[r+'|'+byId[id]+(op?op+s+'|'+byId[other]:'')]=[w,g]
  }
  profile=pool;stats=pairs;save('pool',pool);save('stats',stats);if(mode==='demo')edit();selected=null;msg=L('Stats imported.','导入成功。');
 }catch{msg=L('Use a BP Gap stats JSON for this patch.','请使用对应版本的 BP Gap 战绩 JSON。')}
 e.target.value='';render()
};
render();
function switchLanguage(){lang=1-lang;save('lang',lang);render()}
