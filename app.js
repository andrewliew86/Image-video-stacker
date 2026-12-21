import {Input,BlobSource,ALL_FORMATS,CanvasSink} from 'mediabunny';
import {zipSync,strToU8} from 'fflate';
const $=id=>document.getElementById(id), local=document.documentElement.hasAttribute('data-imagej')
let frames=[],chosen=new Set(),at=1,w,h,output,busy=false,java=false
const msg=t=>$('msg').textContent=t, sorted=()=>[...chosen].sort((a,b)=>a-b)
const png=c=>new Promise((ok,no)=>{if(c.convertToBlob)c.convertToBlob().then(ok,no);else c.toBlob(v=>v?ok(v):no(Error('PNG export failed')))})
const make=(x,y)=>Object.assign(document.createElement('canvas'),{width:x,height:y})
const url=b=>URL.createObjectURL(b)
const save=(u,name)=>{let a=document.createElement('a');a.href=u;a.download=name;a.click()}
if(local)$('mode').textContent='●  ImageJ 1.54p · Local mode'
async function run(fn){
 if(busy)return
 busy=true; $('hero').inert=$('work').inert=true;msg('')
 try{await fn()}catch(e){msg(e.message||String(e))}
 finally{busy=false;$('hero').inert=$('work').inert=false}
}
function invalidate(){
 if(output)URL.revokeObjectURL(output)
 output=null;$('png').disabled=true;$('tif').hidden=true
}
function show(n){
 at=Math.min(Math.max(Math.round(n)||1,1),frames.length)
 $('range').value=$('num').value=at
 $('position').textContent='/ '+frames.length+(java?'':'  ·  '+frames[at-1].time.toFixed(3)+' s')
 $('view').src=frames[at-1].src;$('label').textContent='FRAME PREVIEW'
 $('pick').textContent=chosen.has(at)?'− Remove':'+ Keep'
 $('prev').disabled=at===1;$('next').disabled=at===frames.length
 $('tray').replaceChildren()
 let start=Math.max(1,Math.min(at-6,frames.length-12))
 for(let i=start;i<=Math.min(start+12,frames.length);i++){
  let b=document.createElement('button'),im=new Image();im.src=frames[i-1].thumb
  b.append(im,(chosen.has(i)?'✓ ':'')+i);b.onclick=()=>show(i)
  b.className=(i===at?'on ':'')+(chosen.has(i)?'picked':'');$('tray').append(b)
 }
 let t=$('tray');t.scrollLeft=t.querySelector('.on').offsetLeft-t.firstChild.offsetLeft-t.clientWidth/2+40
}
function refresh(){
 invalidate();msg('');$('chips').replaceChildren()
 $('count').textContent=chosen.size+' selected'
 $('stack').disabled=chosen.size<2;$('zip').disabled=!chosen.size
 for(let i of sorted()){
  let b=document.createElement('button');b.textContent=i+' ×';b.onclick=()=>{chosen.delete(i);refresh()};$('chips').append(b)
 }
 show(at)
}
async function api(path,body){
 let r=await fetch(path,{method:'POST',headers:{'X-Transit':'1'},body})
 if(!r.ok)throw Error(await r.text());return r
}
async function load(file){
 $('work').hidden=true;$('hero').hidden=false
 frames.forEach(f=>URL.revokeObjectURL(f.src));frames=[];chosen.clear();invalidate();at=1
 java=local&&!!file;msg('Reading frames…')
 let input,bytes=0
 async function append(c,time){
  if(!frames.length){w=c.width;h=c.height}
  if(w!==c.width||h!==c.height)throw Error('Frame dimensions changed. Use a constant-resolution clip.')
  let blob=await png(c);bytes+=blob.size
  if(bytes>350e6||frames.length>=3000)throw Error('This clip is too large. Trim it to the transit and reopen.')
  let thumb=make(140,140),s=Math.min(w,h)
  thumb.getContext('2d').drawImage(c,(w-s)/2,(h-s)/2,s,s,0,0,140,140)
  frames.push({src:url(blob),thumb:thumb.toDataURL('image/jpeg',.87),time})
  msg('Extracted '+frames.length+' frames…')
 }
 if(!file){
  for(let i=0;i<25;i++){
   let c=make(800,600),g=c.getContext('2d');g.fillRect(0,0,800,600)
   let grad=g.createRadialGradient(395,290,10,400,300,246);grad.addColorStop(0,'#ffbd62');grad.addColorStop(1,'#ed5517')
   g.fillStyle=grad;g.beginPath();g.arc(400,300,246,0,Math.PI*2);g.fill()
   g.translate(190+i*17.5,390-i*7.5);g.rotate(-.35);g.fillStyle='#161616'
   g.fillRect(-6,-9,12,18);g.fillRect(-30,-5,23,10);g.fillRect(7,-5,23,10);g.fillRect(-11,-1,22,2)
   await append(c,i/25)
  }
  chosen=new Set([3,9,15,21]);at=9
 }else if(java){
  msg('ImageJ is extracting full-resolution frames…')
  let info=await (await api('extract',file)).json();w=info.w;h=info.h
  frames=Array.from({length:info.n},(_,i)=>({src:info.id+'/'+(i+1)+'.png',thumb:info.id+'/'+(i+1)+'.jpg'}))
 }else{
  try{
   input=new Input({source:new BlobSource(file),formats:ALL_FORMATS})
   let track=await input.getPrimaryVideoTrack()
   if(!track||!(await track.canDecode()))throw Error('Cannot decode this clip. Try an H.264 MP4 in current Chrome or Edge.')
   for await(let v of new CanvasSink(track,{poolSize:2}).canvases())await append(v.canvas,v.timestamp)
  }finally{input?.dispose()}
 }
 if(!frames.length)throw Error('No video frames found.')
 $('hero').hidden=true;$('work').hidden=false;$('zoom').value=1;$('zoom').onchange()
 $('nums').value='';$('name').textContent=file?.name||'Satellite transit · simulated demo'
 $('meta').textContent=w+' × '+h+' px  ·  '+frames.length+' frames  ·  '+(java?'ImageJ':'Browser')
 $('range').max=$('num').max=frames.length;refresh()
}
$('open').onclick=$('replace').onclick=()=>$('file').click()
$('file').onchange=e=>{let f=e.target.files[0];e.target.value='';if(f)run(()=>load(f))}
document.ondragover=e=>e.preventDefault();document.ondrop=e=>{e.preventDefault();let f=e.dataTransfer.files[0];if(f)run(()=>load(f))}
$('demo').onclick=()=>run(()=>load(null))
$('zoom').onchange=()=>{$('view').style.transform='scale('+$('zoom').value+')'}
$('prev').onclick=()=>show(at-1);$('next').onclick=()=>show(at+1)
$('range').oninput=$('num').onchange=e=>show(+e.target.value)
$('pick').onclick=()=>{chosen.has(at)?chosen.delete(at):chosen.add(at);refresh()}
$('clear').onclick=()=>{chosen.clear();refresh()}
$('add').onclick=()=>{
 let ids=[]
 for(let s of $('nums').value.trim().replace(/\s*[-–]\s*/g,'-').split(/[,\s]+/)){
  let [a,b=a]=s.split('-').map(Number)
  if(!/^\d+(-\d+)?$/.test(s)||a<1||b<a||b>frames.length)return msg('Enter numbers between 1 and '+frames.length+'.')
  for(let j=a;j<=b;j++)ids.push(j)
 }
 ids.forEach(i=>chosen.add(i));at=ids[0];$('nums').value='';refresh()
}
document.onkeydown=e=>{
 if(busy||$('work').hidden)return
 if(e.target===$('nums')&&e.key==='Enter')$('add').click()
 if(e.target.matches('input,select'))return
 if(['ArrowLeft','ArrowRight',' '].includes(e.key)){e.preventDefault();$(e.key===' '?'pick':e.key==='ArrowLeft'?'prev':'next').click()}
}
const get=async i=>(await fetch(frames[i-1].src)).blob()
$('stack').onclick=()=>run(async()=>{
 msg('Stacking frames…');invalidate()
 if(java){
  let r=await api('stack',sorted().join(','));output=url(await r.blob());$('tif').hidden=false
 }else{
  let c=make(w,h),g=c.getContext('2d',{willReadFrequently:true}),best
  for(let i of sorted()){
   let im=await createImageBitmap(await get(i));g.drawImage(im,0,0);im.close()
   let frame=g.getImageData(0,0,w,h)
   if(!best)best=frame
   else for(let k=0;k<frame.data.length;k++)if(frame.data[k]<best.data[k])best.data[k]=frame.data[k]
  }
  g.putImageData(best,0,0);output=url(await png(c))
 }
 $('view').src=output;$('label').textContent='COMPOSITE · '+chosen.size+' FRAMES';$('png').disabled=false;msg('')
})
$('png').onclick=()=>save(output,'Transit.png')
$('tif').onclick=()=>save('Selected.tif','Selected.tif')
$('zip').onclick=()=>run(async()=>{
 let files={},csv='frame_1_based,index_0_based,time_seconds\n'
 for(let i of sorted()){
  files['frame-'+String(i).padStart(6,'0')+'.png']=new Uint8Array(await (await get(i)).arrayBuffer())
  csv+=i+','+(i-1)+','+(frames[i-1].time??'')+'\n'
 }
 files['Selection.csv']=strToU8(csv)
 let link=url(new Blob([zipSync(files,{level:0})],{type:'application/zip'}))
 save(link,'Transit-frames.zip');setTimeout(()=>URL.revokeObjectURL(link),60000)
})
