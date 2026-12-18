export type Point = {x:number,y:number}
export type Shape = 'ellipse'|'circle'|'rectangle'|'line'|'u'|'stair'|'free'
export type LabelMode = 'ja'|'en'|'number'
export type Design = {
  version:1; shape:Shape; aspect:number; width:number; phase:number; direction:1|-1;
  boundaries:number[]; nodes:Point[]; freeClosed:boolean; colors:string[];
  labels:LabelMode; symmetry:boolean;
}
export const W=760,H=480,CX=W/2,CY=H/2
export const SHAPES:Shape[]=['ellipse','circle','rectangle','line','u','stair','free']
export const MONO='#eeefed'
export const SEASONS=['#d8e8f5','#d8e8f5','#e0edce','#e0edce','#e0edce','#f4e6b7','#f4e6b7','#f4e6b7','#f1cfb9','#f1cfb9','#f1cfb9','#d8e8f5']
export const PAIRS=[[7,8],[6,9],[5,10],[4,11],[3,0],[2,1]] as const
const ANGLES=[-228,-198,-162,-132,-108,-84,-58,-28,28,58,84,108,132]
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
export const mod=(n:number,m=1)=>{const r=n%m;return r<0?r+m:r}
export const isClosed=(s:Design)=>['ellipse','circle','rectangle'].includes(s.shape)||(s.shape==='free'&&s.freeClosed)
export const isEllipse=(s:Design)=>s.shape==='ellipse'||s.shape==='circle'
export const initialNodes=():Point[]=>[{x:115,y:320},{x:170,y:150},{x:300,y:105},{x:435,y:205},{x:540,y:350},{x:650,y:205}]
export const equalBoundaries=()=>Array.from({length:13},(_,i)=>i/12)
export function personal():Design {
  return {version:1,shape:'ellipse',aspect:289/145,width:98,phase:132/360,direction:1,boundaries:ANGLES.map(a=>(a-ANGLES[0])/360),nodes:initialNodes(),freeClosed:false,colors:Array(12).fill(MONO),labels:'ja',symmetry:false}
}
export const clone=(s:Design):Design=>JSON.parse(JSON.stringify(s))
export function preset(shape:Shape,prior:Design):Design {
  const s={...clone(prior),shape,phase:isClosed({...prior,shape})?132/360:0,boundaries:equalBoundaries(),aspect:shape==='circle'?1:1.99,width:shape==='ellipse'||shape==='circle'?78:40,direction:1 as const,symmetry:false,nodes:initialNodes(),freeClosed:false}
  if(shape==='free')s.phase=0
  return s
}
export function validate(input:unknown):Design|null {
  if(!input||typeof input!=='object')return null
  const s=input as Design
  if(s.version!==1||!SHAPES.includes(s.shape)||!['ja','en','number'].includes(s.labels)||![1,-1].includes(s.direction)||typeof s.freeClosed!=='boolean'||typeof s.symmetry!=='boolean')return null
  if(!Number.isFinite(s.aspect)||s.aspect<0.75||s.aspect>3.8||!Number.isFinite(s.width)||s.width<14||s.width>114||!Number.isFinite(s.phase))return null
  if(!Array.isArray(s.boundaries)||s.boundaries.length!==13||s.boundaries[0]!==0||Math.abs(s.boundaries[12]-1)>1e-8||s.boundaries.some((v,i)=>!Number.isFinite(v)||(i>0&&v-s.boundaries[i-1]<.005)))return null
  if(!Array.isArray(s.colors)||s.colors.length!==12||s.colors.some(c=>typeof c!=='string'||!/^#[0-9a-f]{6}$/i.test(c)))return null
  if(!Array.isArray(s.nodes)||s.nodes.length<3||s.nodes.length>16||s.nodes.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<30||p.x>W-30||p.y<30||p.y>H-30))return null
  return {...clone(s),phase:mod(s.phase),symmetry:s.symmetry&&isEllipse(s)&&s.direction===1}
}
export function ellipseRadii(s:Design){
  const a=s.shape==='circle'?1:s.aspect
  const rx=Math.min(289,172*a),ry=rx/a
  return {rx,ry,hx:s.width*51/98,hy:s.width*43/98}
}
const add=(a:Point,b:Point):Point=>({x:a.x+b.x,y:a.y+b.y})
const sub=(a:Point,b:Point):Point=>({x:a.x-b.x,y:a.y-b.y})
const mul=(a:Point,k:number):Point=>({x:a.x*k,y:a.y*k})
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
const lerp=(a:Point,b:Point,t:number)=>add(a,mul(sub(b,a),t))
function rounded(points:Point[],closed:boolean,r=28):Point[]{
  const out:Point[]=[]
  for(let i=0;i<points.length;i++){
    const p=points[i]
    if(!closed&&(i===0||i===points.length-1)){out.push(p);continue}
    const prev=points[(i-1+points.length)%points.length],next=points[(i+1)%points.length]
    const a=lerp(p,prev,Math.min(.42,r/Math.max(1,dist(p,prev))))
    const b=lerp(p,next,Math.min(.42,r/Math.max(1,dist(p,next))))
    for(let j=0;j<=18;j++){
      const t=j/18;out.push(add(add(mul(a,(1-t)**2),mul(p,2*t*(1-t))),mul(b,t*t)))
    }
  }
  if(closed)out.push(out[0])
  return out
}
function catmull(points:Point[],closed:boolean):Point[]{
  const get=(i:number)=>closed?points[mod(i,points.length)]:points[clamp(i,0,points.length-1)]
  const out:Point[]=[]
  const n=closed?points.length:points.length-1
  for(let i=0;i<n;i++){
    const a=get(i-1),b=get(i),c=get(i+1),d=get(i+2)
    for(let k=0;k<40;k++){const t=k/40,t2=t*t,t3=t2*t
      const coord=(key:'x'|'y')=>.5*((2*b[key])+(-a[key]+c[key])*t+(2*a[key]-5*b[key]+4*c[key]-d[key])*t2+(-a[key]+3*b[key]-3*c[key]+d[key])*t3)
      out.push({x:coord('x'),y:coord('y')})
    }
  }
  out.push(closed?points[0]:points[points.length-1]);return out
}
function shapePoints(s:Design):Point[]{
  if(s.shape==='line')return [{x:80,y:CY},{x:680,y:CY}]
  if(s.shape==='rectangle')return rounded([{x:650,y:CY},{x:650,y:80},{x:110,y:80},{x:110,y:400},{x:650,y:400}],true,53).reverse()
  if(s.shape==='u')return rounded([{x:125,y:100},{x:125,y:380},{x:635,y:380},{x:635,y:100}],false,80)
  if(s.shape==='stair')return rounded([{x:75,y:370},{x:265,y:370},{x:265,y:245},{x:470,y:245},{x:470,y:115},{x:685,y:115}],false,32)
  return catmull(s.nodes,s.freeClosed)
}
type Edge={center:Point,outer:Point,inner:Point}
export function geometry(s:Design){
  const closed=isClosed(s)
  const r=ellipseRadii(s)
  const raw=isEllipse(s)?[]:shapePoints(s)
  const lens=raw.map(()=>0)
  for(let i=1;i<raw.length;i++)lens[i]=lens[i-1]+dist(raw[i],raw[i-1])
  const total=lens.at(-1)||1
  const at=(t:number):Point=>{
    t=closed?mod(t):clamp(t,0,1)
    if(isEllipse(s)){const a=t*Math.PI*2;return {x:CX+r.rx*Math.cos(a),y:CY+r.ry*Math.sin(a)}}
    const v=t*total
    let lo=0,hi=raw.length-1
    while(hi-lo>1){const mid=(lo+hi)>>1;if(lens[mid]<v)lo=mid;else hi=mid}
    return lerp(raw[lo],raw[hi],clamp((v-lens[lo])/Math.max(1e-9,lens[hi]-lens[lo]),0,1))
  }
  const position=(u:number)=>closed?mod(s.phase+s.direction*u):s.direction===1?u:1-u
  const edge=(u:number):Edge=>{
    const t=position(u),center=at(t)
    if(isEllipse(s)){
      const a=t*Math.PI*2,cos=Math.cos(a),sin=Math.sin(a)
      return {center,outer:{x:CX+(r.rx+r.hx)*cos,y:CY+(r.ry+r.hy)*sin},inner:{x:CX+(r.rx-r.hx)*cos,y:CY+(r.ry-r.hy)*sin}}
    }
    const tangent=sub(at(t+.0007),at(t-.0007)),len=Math.hypot(tangent.x,tangent.y)||1
    const normal={x:tangent.y/len,y:-tangent.x/len}
    return {center,outer:add(center,mul(normal,s.width/2)),inner:add(center,mul(normal,-s.width/2))}
  }
  function nearest(p:Point):number {
    if(isEllipse(s))return mod(Math.atan2((p.y-CY)/r.ry,(p.x-CX)/r.rx)/(Math.PI*2))
    let best=Infinity,result=0
    for(let i=0;i<raw.length-1;i++){
      const a=raw[i],v=sub(raw[i+1],a),l2=v.x*v.x+v.y*v.y
      const t=clamp(((p.x-a.x)*v.x+(p.y-a.y)*v.y)/Math.max(1e-9,l2),0,1)
      const d=dist(p,add(a,mul(v,t)))
      if(d<best){best=d;result=(lens[i]+Math.sqrt(l2)*t)/total}
    }
    return result
  }
  const fmt=(p:Point)=>p.x.toFixed(3)+' '+p.y.toFixed(3)
  const segments=s.boundaries.slice(0,12).map((a,i)=>{
    const b=s.boundaries[i+1],n=Math.max(6,Math.ceil((b-a)*640))
    const edges=Array.from({length:n+1},(_,j)=>edge(a+(b-a)*j/n))
    const outline=edges.map(e=>e.outer).concat(edges.slice().reverse().map(e=>e.inner))
    return {path:'M '+outline.map(fmt).join(' L ')+' Z',label:edge((a+b)/2).center,handle:edge(a),end:edge(b),fraction:b-a}
  })
  return {segments,edge,nearest,position}
}
const nearestTurn=(v:number,ref:number)=>v+Math.round(ref-v)
export function positionAtBoundary(s:Design,index:number):number{
  return isClosed(s)?mod(s.phase+s.direction*s.boundaries[index]):s.direction===1?s.boundaries[index]:1-s.boundaries[index]
}
const MIN=.008
// Move just one physical boundary; neighboring regions share the boundary.
export function moveBoundary(s:Design,index:number,physical:number):Design{
  if(!Number.isFinite(physical)||index<0||index>12)return s
  const closed=isClosed(s)
  if(closed&&index===12)index=0
  if(!closed&&(index===0||index===12))return s
  const t=closed?nearestTurn(s.direction*(mod(physical)-s.phase),s.boundaries[index]):s.direction===1?physical:1-physical
  let b=s.boundaries.slice(),phase=s.phase
  if(index===0){
    const shift=clamp(t,b[11]-1+MIN,b[1]-MIN)
    phase=mod(phase+s.direction*shift)
    b=b.map((v,i)=>i===0?0:i===12?1:v-shift)
  }else b[index]=clamp(t,b[index-1]+MIN,b[index+1]-MIN)
  const next={...s,phase,boundaries:b}
  return s.symmetry&&isEllipse(s)?symmetrize(next,index):next
}
// Pairs are the calendar pattern with February and August on the horizontal axis.
export function symmetrize(s:Design,changed?:number):Design{
  if(!isEllipse(s))return s
  const canonical=[28,58,84,108,132,162]
  const signed=(i:number,sign:number,ref:number)=>nearestTurn(positionAtBoundary(s,i),sign*ref/360)*360
  const angles=PAIRS.map(([up,down],k)=>{
    const x=-signed(up,-1,canonical[k]),y=signed(down,1,canonical[k])
    return changed===up?x:changed===down?y:(x+y)/2
  })
  for(let k=0;k<6;k++)angles[k]=clamp(angles[k],k===0?5:angles[k-1]+5,180-(6-k)*5)
  const [a,b,c,d,e,f]=angles
  const seq=[e,f,360-f,360-e,360-d,360-c,360-b,360-a,360+a,360+b,360+c,360+d,360+e]
  return {...s,direction:1,phase:e/360,boundaries:seq.map((v)=>(v-e)/360),symmetry:true}
}
export function monthLabel(index:number,mode:LabelMode):string{
  if(mode==='ja')return (index+1)+'月'
  if(mode==='number')return String(index+1)
  return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][index]
}
export function encode(s:Design){return btoa(JSON.stringify(s)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
export function decode(value:string){try{return validate(JSON.parse(atob(value.replace(/-/g,'+').replace(/_/g,'/'))))}catch{return null}}
export function svgMarkup(s:Design){
  const {segments}=geometry(s)
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'"><rect width="100%" height="100%" fill="white"/>'+segments.map((v,i)=>'<path d="'+v.path+'" fill="'+s.colors[i]+'" stroke="#6b706e" stroke-width="1.4" stroke-linejoin="round"/>').join('')+segments.map((v,i)=>'<text x="'+v.label.x+'" y="'+v.label.y+'" font-family="system-ui, sans-serif" font-size="20" text-anchor="middle" dominant-baseline="central" fill="#202826">'+monthLabel(i,s.labels)+'</text>').join('')+'</svg>'
}
