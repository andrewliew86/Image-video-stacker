import {outline,shift,project} from './align.js'
import {Input,BlobSource,ALL_FORMATS,CanvasSink,CanvasSource,Output,BufferTarget,Mp4OutputFormat,WebMOutputFormat,getFirstEncodableVideoCodec,QUALITY_HIGH} from 'mediabunny';
import {zipSync,strToU8} from 'fflate';
const $=id=>document.getElementById(id)
let frames=[],chosen=new Set(),at=1,w,h,output,busy=false
const msg=t=>$('msg').textContent=t, sorted=()=>[...chosen].sort((a,b)=>a-b)
const png=c=>new Promise((ok,no)=>{if(c.convertToBlob)c.convertToBlob().then(ok,no);else c.toBlob(v=>v?ok(v):no(Error('PNG export failed')))})
const make=(x,y)=>Object.assign(document.createElement('canvas'),{width:x,height:y})
const url=b=>URL.createObjectURL(b)
const save=(u,name)=>{let a=document.createElement('a');a.href=u;a.download=name;a.click()}

let dismiss,lastPaint=0
function progress(action,done=0,total=0){
 clearTimeout(dismiss)
 const known=total>0&&done<=total, meter=$('meter')
 $('progress').hidden=false
 $('phase').textContent=action+(known?' '+done+' of '+total+' frames':done?' '+done+' frames':'…')
 $('percent').textContent=known?Math.floor(100*done/total)+'%':''
 if(known){meter.max=total;meter.value=done}
 else meter.removeAttribute('value')
}
async function update(action,done,total){
 progress(action,done,total)
 // Give the browser time to paint even when processing cached frames.
 if(performance.now()-lastPaint>70){
  await new Promise(resolve=>setTimeout(resolve,0))
  lastPaint=performance.now()
 }
}
function complete(action,total){
 progress(action,total,total)
 dismiss=setTimeout(()=>{$('progress').hidden=true},1700)
}
async function run(fn){
 if(busy)return
 clearTimeout(dismiss);$('progress').hidden=true;busy=true; $('hero').inert=$('work').inert=true;msg('')
 try{await fn()}catch(e){$('progress').hidden=true;msg(e.message||String(e));$('msg').scrollIntoView({block:'nearest'})}
 finally{busy=false;$('hero').inert=$('work').inert=false}
}
function invalidate(){
 resetMovie()
 if(output)URL.revokeObjectURL(output)
 $('report').textContent='';$('details').hidden=true;offsets.clear();output=null;$('png').disabled=true;$('tif').hidden=true
}
function togglePick(i){
 at=i
 if(chosen.has(i))chosen.delete(i)
 else chosen.add(i)
 refresh(true)
}
function show(n,keepStrip=false){
 at=Math.min(Math.max(Math.round(n)||1,1),frames.length)
 $('range').value=$('num').value=at
 $('position').textContent='/ '+frames.length+('  ·  '+frames[at-1].time.toFixed(3)+' s')
 composite=false;position();$('view').src=frames[at-1].src;$('label').textContent='FRAME PREVIEW'
 $('pick').textContent=chosen.has(at)?'− Remove':'+ Keep'
 $('prev').disabled=at===1;$('next').disabled=at===frames.length
 // Keep thumbnails under the pointer while selecting several non-adjacent frames.
 if(keepStrip){
  for(const button of $('tray').children)paintThumb(button,+button.dataset.frame)
  return
 }
 $('tray').replaceChildren()
 let start=Math.max(1,Math.min(at-6,frames.length-12))
 for(let i=start;i<=Math.min(start+12,frames.length);i++){
  let b=document.createElement('button'),im=new Image();im.src=frames[i-1].thumb
  b.append(im,document.createTextNode(''))
  b.dataset.frame=i
  b.title='Frame '+i+' · Ctrl / ⌘ + click to select or remove'
  b.onclick=e=>{if(e.ctrlKey||e.metaKey)togglePick(i);else show(i)}
  paintThumb(b,i);$('tray').append(b)
 }
 let t=$('tray');t.scrollLeft=t.querySelector('.on').offsetLeft-t.firstChild.offsetLeft-t.clientWidth/2+40
}
function paintThumb(b,i){
 const picked=chosen.has(i)
 b.lastChild.textContent=(picked?'✓ ':'')+i
 b.className=(i===at?'on ':'')+(picked?'picked':'')
 b.setAttribute('aria-label','Frame '+i)
 b.setAttribute('aria-pressed',String(picked))
}
function refresh(keepStrip=false){
 invalidate();msg('');$('chips').replaceChildren()
 $('count').textContent=chosen.size+' selected'
 $('stack').disabled=chosen.size<2;$('zip').disabled=!chosen.size
 for(let i of sorted()){
  let b=document.createElement('button');b.textContent=i+' ×';if(marks.has(i)&&$('align').value==='manual')b.className='located';b.onclick=()=>{chosen.delete(i);marks.delete(i);refresh()};$('chips').append(b)
 }
 show(at,keepStrip)
}
async function load(file,moon=false){
 marks.clear();focus=[.5,.5];$('align').value='auto';$('projection').value='dark';hint()
 $('work').hidden=true;$('hero').hidden=false
 frames.forEach(f=>URL.revokeObjectURL(f.src));frames=[];chosen.clear();invalidate();at=1
 progress('Reading video')
 let input,bytes=0,total=file?0:25
 async function append(c,time){
  if(!frames.length){w=c.width;h=c.height}
  if(w!==c.width||h!==c.height)throw Error('Frame dimensions changed. Use a constant-resolution clip.')
  let blob=await png(c);bytes+=blob.size
  if(bytes>350e6||frames.length>=3000)throw Error('This clip is too large. Trim it to the transit and reopen.')
  let thumb=make(140,140),s=Math.max(w,h),x=w/2,y=h/2
  // Locate the bright target at low resolution for the filmstrip only.
  const tg=thumb.getContext('2d',{willReadFrequently:true}),scale=140/s
  const tw=Math.max(1,Math.round(w*scale)),th=Math.max(1,Math.round(h*scale))
  tg.drawImage(c,0,0,tw,th)
  try{
   const obj=outline(tg.getImageData(0,0,tw,th),frames.length+1)
   x=obj.x/scale;y=obj.y/scale
   s=Math.min(s,Math.max(obj.rows[1].filter(v=>v>=0).length,obj.cols[1].filter(v=>v>=0).length)*1.65/scale)
  }catch{} // Show the entire frame if the outline is ambiguous.
  tg.fillStyle='black';tg.fillRect(0,0,140,140)
  tg.drawImage(c,x-s/2,y-s/2,s,s,0,0,140,140)
  frames.push({src:url(blob),thumb:thumb.toDataURL('image/jpeg',.87),time})
  await update('Extracting',frames.length,total)
 }
 if(!file){
  for(let i=0;i<25;i++){
   let c=make(800,600),g=c.getContext('2d');g.fillRect(0,0,800,600)
   g.translate(-94+i*6,-36+i*3)
   let grad=g.createRadialGradient(395,290,10,400,300,246);grad.addColorStop(0,moon?'#e4ecfa':'#ffbd62');grad.addColorStop(1,moon?'#8f9eb2':'#ed5517')
   g.fillStyle=grad;g.beginPath();g.arc(400,300,246,0,Math.PI*2);g.fill()
   if(moon){
    g.fillStyle='#677589'
    for(let [x,y,r] of [[473,141,32],[509,360,52],[343,202,13],[388,432,24]]){
     g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
    }
    g.fillStyle='black';g.beginPath();g.ellipse(135,300,180,300,0,0,Math.PI*2);g.fill()
   }
   g.translate(moon?336+i*10:190+i*17.5,390-i*7.5);g.rotate(-.35);g.fillStyle='#161616'
   g.fillRect(-6,-9,12,18);g.fillRect(-30,-5,23,10);g.fillRect(7,-5,23,10);g.fillRect(-11,-1,22,2)
   await append(c,i/25)
  }
  chosen=new Set([3,9,15,21]);at=9
 }else{
  try{
   input=new Input({source:new BlobSource(file),formats:ALL_FORMATS})
   let track=await input.getPrimaryVideoTrack()
   if(!track||!(await track.canDecode()))throw Error('Cannot decode this clip. Try an H.264 MP4 in current Chrome or Edge.')
   progress('Counting video frames')
   // Most video tracks have one coded packet per displayed frame.
   try{total=(await track.computePacketStats()).packetCount}catch{total=0}
   progress('Extracting',0,total)
   for await(let v of new CanvasSink(track,{poolSize:2}).canvases())await append(v.canvas,v.timestamp)
  }finally{input?.dispose()}
 }
 if(!frames.length)throw Error('No video frames found.')
 $('hero').hidden=true;$('work').hidden=false;$('zoom').value=1;$('zoom').onchange()
 $('nums').value='';$('name').textContent=file?.name||(moon?'Moon':'Sun')+' · simulated drifting transit'
 $('meta').textContent=w+' × '+h+' px  ·  '+frames.length+' frames  ·  '+'Browser'
 $('range').max=$('num').max=frames.length;refresh();complete('Extracted',frames.length)
}
$('open').onclick=$('replace').onclick=()=>$('file').click()
$('file').onchange=e=>{let f=e.target.files[0];e.target.value='';if(f)run(()=>load(f))}
document.ondragover=e=>e.preventDefault();document.ondrop=e=>{e.preventDefault();let f=e.dataTransfer.files[0];if(f)run(()=>load(f))}
$('demo').onclick=()=>run(()=>load(null))
$('moon').onclick=()=>run(()=>load(null,true))
$('prev').onclick=()=>show(at-1);$('next').onclick=()=>show(at+1)
$('range').oninput=$('num').onchange=e=>show(+e.target.value)
$('pick').onclick=()=>togglePick(at)
$('clear').onclick=()=>{chosen.clear();marks.clear();refresh()}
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
 if(busy||$('work').hidden||e.target.closest('#movie'))return
 if(e.target===$('nums')&&e.key==='Enter')$('add').click()
 if(e.target.matches('input,select'))return
 if(['ArrowLeft','ArrowRight',' '].includes(e.key)){e.preventDefault();$(e.key===' '?'pick':e.key==='ArrowLeft'?'prev':'next').click()}
}
const get=async i=>(await fetch(frames[i-1].src)).blob()
let marks=new Map(),focus=[.5,.5],composite=false,offsets=new Map()
function geometry(){
 const rect=$('stage').getBoundingClientRect(),z=+$('zoom').value
 const scale=Math.min(rect.width/w,rect.height/h)
 return {rect,z,scale,x:rect.width/2,y:rect.height/2,fx:z===1?.5:focus[0],fy:z===1?.5:focus[1]}
}
function position(){
 if(!w||$('work').hidden)return
 const {rect,z,scale,x,y,fx,fy}=geometry()
 $('view').style.transformOrigin=x+'px '+y+'px'
 $('view').style.transform='translate('+((.5-fx)*w*scale*z)+'px,'+((.5-fy)*h*scale*z)+'px) scale('+z+')'
 const point=marks.get(at),manual=$('align').value==='manual'&&!composite
 $('mark').hidden=!manual||!point
 if(manual&&point){
  $('mark').style.left=x+z*(rect.width/2+(point[0]-w*fx)*scale-x)+'px'
  $('mark').style.top=y+z*(rect.height/2+(point[1]-h*fy)*scale-y)+'px'
 }
 $('tip').textContent=manual?'Tap the same feature on each selected frame. A green ring marks your point.':'Tap the target to focus preview zoom. Exports keep the full frame.'
}
window.addEventListener('resize',position)
$('zoom').onchange=position
$('stage').onclick=e=>{
 if(e.ctrlKey||e.metaKey){if(!composite)togglePick(at);return}
 const {rect,z,scale,x,y,fx,fy}=geometry()
 let u=((e.clientX-rect.left-x)/z+x-rect.width/2)/scale+w*fx
 let v=((e.clientY-rect.top-y)/z+y-rect.height/2)/scale+h*fy
 if(u<0||v<0||u>=w||v>=h)return
 if($('align').value==='manual'&&!composite){
  marks.set(at,[u,v]);focus=[u/w,v/h];chosen.add(at);refresh()
 }else{
  focus=[u/w,v/h]
  if(z===1)$('zoom').value='2'
  position()
 }
}
function hint(){
 $('hint').textContent={
  auto:'Match the bright outline to the first pick. Keep the whole illuminated shape in view, anywhere in the frame.',
  manual:'Tap the same crater, sunspot or landmark in each frame. Use Fit if it moves out of view. Tapping also keeps the frame. Never mark the moving object.',
  off:'Use for steady footage or to compare against the uncorrected stack.'
 }[$('align').value]
}
$('align').onchange=$('projection').onchange=()=>{hint();refresh()}
$('stack').onclick=()=>run(async()=>{
 invalidate();show(at)
 const method=$('align').value,light=$('projection').value==='light',ids=sorted(),first=ids[0]
 const locate=registration(method,ids)
 let c=make(w,h),g=c.getContext('2d',{willReadFrequently:true}),best,max=0
 progress('Stacking',0,ids.length)
 for(let i of ids){
  let im=await createImageBitmap(await get(i));g.drawImage(im,0,0);im.close()
  let frame=g.getImageData(0,0,w,h),d=locate(frame,i)
  offsets.set(i,d);max=Math.max(max,Math.hypot(...d))
  if(!best)best=frame
  else project(best,frame,...d,light)
  await update('Stacking',offsets.size,ids.length)
 }
 progress('Encoding composite')
 g.putImageData(best,0,0);output=url(await png(c));composite=true
 $('view').src=output;$('label').textContent='COMPOSITE · '+chosen.size+' FRAMES';$('png').disabled=false;msg('')
 $('report').textContent=method==='off'?'Original positions retained.':'Aligned to frame '+first+' · largest shift '+max.toFixed(1)+' px'
 $('details').hidden=method==='off'
 $('shifts').textContent='Frame     X     Y (px)\n'+ids.map(i=>String(i).padEnd(6)+offsets.get(i).map(v=>String(v).padStart(6)).join('')).join('\n')
 position();complete('Stacked',ids.length)
})
$('png').onclick=()=>save(output,'Transit.png')
$('tif').onclick=()=>save('Selected.tif','Selected.tif')
$('zip').onclick=()=>run(async()=>{
 let packed=0;progress('Packing',0,chosen.size)
 let files={},csv='frame_1_based,index_0_based,time_seconds,applied_x_px,applied_y_px\n'
 for(let i of sorted()){
  files['frame-'+String(i).padStart(6,'0')+'.png']=new Uint8Array(await (await get(i)).arrayBuffer())
  await update('Packing',++packed,chosen.size)
  csv+=i+','+(i-1)+','+(frames[i-1].time??'')+','+(output?offsets.get(i).join(','):',')+'\n'
 }
 progress('Creating ZIP')
 await new Promise(resolve=>setTimeout(resolve,20))
 files['Selection.csv']=strToU8(csv)
 let link=url(new Blob([zipSync(files,{level:0})],{type:'application/zip'}))
 save(link,'Transit-frames.zip');complete('Packed',chosen.size);setTimeout(()=>URL.revokeObjectURL(link),60000)
})

function registration(method,ids){
 const first=ids[0]
 let ref
 if(method==='manual'){
  let missing=ids.find(i=>!marks.has(i))
  if(missing){show(missing);throw Error('Tap the landmark on frame '+missing+' before continuing.')}
 }

 return (frame,i)=>{
  let d=[0,0]
  if(method==='auto'){
   let cur=outline(frame,i)
   if(i===first)ref=cur
   else d=shift(ref,cur,i)
  }else if(method==='manual'){
   d=marks.get(first).map((val,k)=>Math.round(val-marks.get(i)[k]))
  }

  return d
 }
}

const rates=[0.5,1,2,3,4,5,6,8,10,12,15,20,24,25,30,50,60]
const speed=()=>rates[+$('speed').value]
let movieURL
function resetMovie(){
 const rate=speed(),count=chosen.size
 $('fps').textContent=rate+' fps'
 $('speed').setAttribute('aria-valuetext',rate+' frames per second')
 $('timing').textContent=(rate<=1?(1/rate)+' s':+(1000/rate).toFixed(1)+' ms')+' per frame · '+count+' selected · '+(count/rate).toFixed(2)+' s total'
 $('encode').disabled=count<2
 $('stabilize').disabled=$('align').value==='off'
 if($('stabilize').disabled)$('stabilize').checked=false
 $('player').hidden=true
 if(movieURL){
  $('clip').pause();$('clip').removeAttribute('src');$('clip').load()
  $('download').removeAttribute('href')
  URL.revokeObjectURL(movieURL);movieURL=null
 }
}
$('speed').oninput=$('stabilize').onchange=resetMovie
$('encode').onclick=()=>run(async()=>{
 resetMovie()
 const rate=speed(),ids=sorted(),method=$('stabilize').checked?$('align').value:'off'
 const locate=registration(method,ids)
 progress('Preparing video')
 // H.264 requires even dimensions. Pad odd edges without resizing the image.
 const c=make(w+w%2,h+h%2),g=c.getContext('2d',{willReadFrequently:method==='auto'})
 const quality=QUALITY_HIGH
 const codec=await getFirstEncodableVideoCodec(['avc','vp9','vp8'],{width:c.width,height:c.height,quality,frameRate:rate})
 if(!codec)throw Error('No supported video encoder for this resolution. Try the latest Chrome or Edge on desktop.')
 const mp4=codec==='avc',ext=mp4?'mp4':'webm'
 const target=new BufferTarget(),out=new Output({format:mp4?new Mp4OutputFormat():new WebMOutputFormat(),target})
 const source=new CanvasSource(c,{codec,bitrate:quality})
 out.addVideoTrack(source)
 await out.start()
 try{
  for(let j=0;j<ids.length;j++){
   const i=ids[j],im=await createImageBitmap(await get(i))
   try{
    g.fillStyle='black';g.fillRect(0,0,c.width,c.height)
    let dx=0,dy=0
    if(method==='auto'){
     g.drawImage(im,0,0)
     ;[dx,dy]=locate(g.getImageData(0,0,w,h),i)
    }else if(method==='manual'){
     ;[dx,dy]=locate(null,i)
    }
    if(method!=='auto'||dx||dy){
     g.fillRect(0,0,c.width,c.height)
     g.drawImage(im,dx,dy)
    }
    await source.add(j/rate,1/rate)
   }finally{im.close()}
   await update('Encoding',j+1,ids.length)
  }
  progress('Finishing video')
  await out.finalize()
 }catch(e){try{await out.cancel()}catch{}throw e}
 movieURL=url(new Blob([target.buffer],{type:'video/'+ext}))
 $('clip').src=movieURL
 $('download').href=movieURL
 $('download').download='Transit-'+rate+'fps.'+ext
 $('download').textContent='Save '+ext.toUpperCase()+' · '+(ids.length/rate).toFixed(2)+' s'
 $('player').hidden=false
 $('clip').play().catch(()=>{})
 $('player').scrollIntoView({block:'nearest'})
 complete('Encoded',ids.length)
})
