// Local-only matching of small portrait crops. Keep every match subject to review.
let cache;
function signature(ctx,x,y,r){
 const s=16,c=document.createElement('canvas');c.width=c.height=s;
 const p=c.getContext('2d',{willReadFrequently:true});p.drawImage(ctx,x-r,y-r,2*r,2*r,0,0,s,s);
 const bytes=p.getImageData(0,0,s,s).data,v=[];
 let sum=0;
 for(let i=0;i<s*s;i++){
  if((i%s-7.5)**2+(Math.floor(i/s)-7.5)**2>55)continue;
  for(let j=0;j<3;j++){v.push(bytes[i*4+j]);sum+=v[v.length-1]}
 }
 const mean=sum/v.length;
 let norm=0;
 for(let i=0;i<v.length;i++){v[i]-=mean;norm+=v[i]*v[i]}
 if(norm<v.length*75)return null;
 return Float32Array.from(v,x=>x/Math.sqrt(norm));
}
async function templates(){
 if(!cache)cache=Promise.all(keys.map(async k=>{
  const image=new Image();image.src=imageURL(k);
  try{await image.decode();return [k,signature(image,image.width/2,image.height/2,image.width*.44)]}catch{return null}
 })).then(x=>x.filter(v=>v&&v[1]));
 return cache;
}
function match(image,x,y,r,refs){
 const scores={};
 for(const zoom of [.72,.88,1,1.14]){
  const v=signature(image,x,y,r*zoom);if(!v)continue;
  for(const [k,t] of refs){
   let score=0;for(let j=0;j<t.length;j++)score+=t[j]*v[j];
   scores[k]=Math.max(scores[k]||0,score);
  }
 }
 const top=Object.entries(scores).sort((a,b)=>b[1]-a[1]);
 return top.length>1&&top[0][1]>.56&&top[0][1]-top[1][1]>.045?top[0][0]:null;
}
async function screenshot(file){
 const modal=$('dialog'),url=URL.createObjectURL(file);
 try{
  if(file.size>20e6)throw Error();
  const img=new Image();img.src=url;await img.decode();
  if(img.width*img.height>24000000)throw Error();
  modal.innerHTML='<div class="row"><strong>'+L('Check portraits','确认头像')+'</strong><button id="cancel">'+L('Cancel','取消')+'</button></div><p>'+L('Full client window only. Drag a box around a missed portrait to add it. Confirmed picks enter manual mode.','请用完整客户端截图。可框选漏掉的头像，确认后进入手动模式。')+'</p><canvas></canvas><div class="row"><select id="side"><option value="allies">'+L('Ally','队友')+'</option><option value="enemies">'+L('Enemy','敌方')+'</option><option value="bans">'+L('Ban','禁用')+'</option></select><small id="hint">'+L('Loading…','读取中…')+'</small></div><div id="matches"></div><button class="active" id="apply" disabled>'+L('Apply checked picks','应用勾选项')+'</button>';
  const cv=modal.querySelector('canvas');cv.width=img.width;cv.height=img.height;
  const ctx=cv.getContext('2d');ctx.drawImage(img,0,0);
  modal.onclose=()=>{modal.replaceChildren();modal.onclose=null};
  $('cancel').onclick=()=>modal.close();modal.showModal();
  const refs=await templates();if(!cv.isConnected)return;
  const found=[];
  function add(side,k){
   if(!k||found.some(v=>v.k===k&&v.side===side))return;
   const label=document.createElement('label');label.className='choice';
   label.innerHTML='<input type="checkbox" style="width:auto">'+icon(k)+' '+nameOf(k)+' · '+({allies:L('Ally','队友'),enemies:L('Enemy','敌方'),bans:L('Ban','禁用')})[side];
   $('matches').append(label);found.push({k,side,box:label.querySelector('input')});$('apply').disabled=false;
  }
  const w=img.width,h=img.height;
  for(const right of [false,true])for(let i=0;i<5;i++){
   const x=right?.957:.043;
   add(right?'enemies':'allies',match(img,w*x,h*(.202+i*.15),h*.046,refs));
   add('bans',match(img,w*(right?.948-i*.026:.052+i*.026),h*.053,h*.02,refs));
  }
  $('hint').textContent=found.length+L(' candidates',' 个候选');
  let start;
  function xy(e){const box=cv.getBoundingClientRect();return [(e.clientX-box.left)*w/box.width,(e.clientY-box.top)*h/box.height]}
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);start=xy(e)};
  cv.onpointermove=e=>{if(!start)return;const [x,y]=xy(e);ctx.drawImage(img,0,0);ctx.strokeStyle='#66ffdd';ctx.lineWidth=4;ctx.strokeRect(...start,x-start[0],y-start[1])};
  cv.onpointerup=e=>{
   if(!start)return;const [x,y]=xy(e),[a,b]=start;start=null;
   const k=match(img,(x+a)/2,(y+b)/2,Math.min(Math.abs(x-a),Math.abs(y-b))/2,refs);
   $('hint').textContent=k?nameOf(k):L('Uncertain · try again','不确定，请重新框选');add($('side').value,k);
  };
  $('apply').onclick=()=>{
   const rows=found.filter(v=>v.box.checked);if(!rows.length)return;
   edit();
   const used=new Set([...d.bans,...d.enemies,...d.allies.map(a=>a.k)]);
   for(const {side,k} of rows)if(!used.has(k)&&d[side].length<({allies:4,enemies:5,bans:10})[side]){
     d[side].push(side==='allies'?{k}:k);used.add(k);
   }
   selected=null;modal.close();render();
  };
 }catch{if(modal.open)modal.close();msg=L('Could not read image. Try PNG or JPEG.','无法读取，请使用 PNG 或 JPEG。');render()}
 finally{URL.revokeObjectURL(url)}
}
$('shot').onchange=e=>{if(e.target.files[0])screenshot(e.target.files[0]);e.target.value=''};
document.addEventListener('paste',e=>{const f=e.clipboardData?.files[0];if(f?.type.startsWith('image/')&&!$('dialog').open)screenshot(f)});
