// Use the illuminated shape, without assuming a circular or centred disc.
// Work in source pixels. A separate bright watermark is ignored.
export function outline({data,width:w,height:h},id){
 const n=w*h, mask=new Uint8Array(n),hist=new Uint32Array(256)
 const fail=()=>{throw Error('No reliable Sun or Moon outline in frame '+id+'. Try manual landmarks or turn off alignment.')}
 for(let k=0;k<n;k++){
  const y=(data[k*4]*3+data[k*4+1]*4+data[k*4+2])>>3
  hist[y]++;mask[k]=y
 }
 function percentile(p){let count=0;for(let i=0;i<256;i++)if((count+=hist[i])>=n*p)return i}
 const low=percentile(.12),high=percentile(.998)
 if(high-low<18)fail()
 const cut=low+.32*(high-low)
 for(let i=0;i<n;i++)mask[i]=mask[i]>=cut?1:0
 // Flood fill and retain the largest contiguous bright region.
 const queue=new Int32Array(n)
 let largest=0,second=0,points
 for(let k=0;k<n;k++){
  if(!mask[k])continue
  let tail=1;queue[0]=k;mask[k]=0
  function add(j){if(mask[j]){mask[j]=0;queue[tail++]=j}}
  for(let head=0;head<tail;head++){
   const j=queue[head],x=j%w
   if(x>0)add(j-1)
   if(x<w-1)add(j+1)
   if(j>=w)add(j-w)
   if(j<n-w)add(j+w)
  }
  if(tail>largest){second=largest;largest=tail;points=queue.slice(0,tail)}
  else second=Math.max(second,tail)
 }
 if(largest<Math.max(80,n*.001)||largest>n*.92||second>largest*.55)fail()
 const left=new Int32Array(h).fill(w),right=new Int32Array(h).fill(-1)
 const top=new Int32Array(w).fill(h),bottom=new Int32Array(w).fill(-1)
 let sx=0,sy=0
 for(const k of points){
  const x=k%w,y=Math.floor(k/w)
  left[y]=Math.min(left[y],x);right[y]=Math.max(right[y],x)
  top[x]=Math.min(top[x],y);bottom[x]=Math.max(bottom[x],y)
  sx+=x;sy+=y
 }
 if(left.includes(0)||right.includes(w-1)||top.includes(0)||bottom.includes(h-1))
  throw Error('Frame '+id+' touches the image edge. Use Manual and mark a shared feature, or switch alignment off.')
 return {x:sx/largest,y:sy/largest,area:largest,rows:[left,right],cols:[top,bottom]}
}
// Median offsets of corresponding limb samples resist small silhouettes.
// Alternate horizontal and vertical estimates, then check the residuals.
export function shift(ref,cur,id){
 const fail=()=>{throw Error('Outline changed too much in frame '+id+'. Check the selection or use manual landmarks.')}
 if(Math.abs(cur.area/ref.area-1)>.28)fail()
 const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)]
 function diff(a,b,delta){
  const d=[]
  for(let i=0;i<a[0].length;i++){
   const j=i-delta
   if(a[1][i]>=0&&b[1][j]>=0)d.push(a[0][i]-b[0][j],a[1][i]-b[1][j])
  }
  if(d.length<12)fail()
  return d
 }
 let dx=Math.round(ref.x-cur.x),dy=Math.round(ref.y-cur.y)
 for(let i=0;i<5;i++){
  const x=median(diff(ref.rows,cur.rows,dy)),y=median(diff(ref.cols,cur.cols,x))
  if(dx===x&&dy===y)break
  dx=x;dy=y
 }
 for(const [a,b,d,s] of [[ref.rows,cur.rows,dy,dx],[ref.cols,cur.cols,dx,dy]]){
  const errors=diff(a,b,d).map(v=>Math.abs(v-s)).sort((x,y)=>x-y)
  if(errors[Math.floor(errors.length*.75)]>Math.max(3,.035*Math.sqrt(ref.area)))fail()
 }
 return [dx,dy]
}
// Only use pixels that actually overlap. Blank padding would darken the borders.
export function project(best,frame,dx,dy,light){
 const {width:w,height:h,data:dst}=best,src=frame.data
 for(let y=Math.max(0,dy);y<Math.min(h,h+dy);y++){
  let k=(y*w+Math.max(0,dx))*4,end=(y*w+Math.min(w,w+dx))*4
  for(let j=k-4*(dy*w+dx);k<end;k++,j++){
   if(light?src[j]>dst[k]:src[j]<dst[k])dst[k]=src[j]
  }
 }
}
