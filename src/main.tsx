import React, {useEffect,useMemo,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {W,H,SHAPES,MONO,SEASONS,clamp,mod,isClosed,isEllipse,personal,preset,validate,geometry,moveBoundary,positionAtBoundary,symmetrize,monthLabel,encode,decode,svgMarkup,equalBoundaries,type Design,type Point,type Shape} from './geometry'
import './style.css'

const STORAGE='sss-generator-v1'
const tr=(lang:'ja'|'en',ja:string,en:string)=>lang==='ja'?ja:en
const initial=()=>{
  try{
    const hash=location.hash.match(/^#d=(.+)$/)
    if(hash){const s=decode(hash[1]);if(s)return s}
    const s=validate(JSON.parse(localStorage.getItem(STORAGE)||'null'));if(s)return s
  }catch{}
  return personal()
}
const names:Record<Shape,[string,string]>={ellipse:['楕円','Ellipse'],circle:['円','Circle'],rectangle:['四角','Rectangle'],line:['直線','Line'],u:['U字','U-shape'],stair:['階段','Stairs'],free:['自由曲線','Freeform']}
const thumbnail:Record<Shape,string>={ellipse:'M8 25 A32 15 0 1 1 72 25 A32 15 0 1 1 8 25',circle:'M20 25 A20 20 0 1 1 60 25 A20 20 0 1 1 20 25',rectangle:'M12 9 H68 Q73 9 73 14 V36 Q73 41 68 41 H12 Q7 41 7 36 V14 Q7 9 12 9 Z',line:'M8 25 H72',u:'M12 8 V30 Q12 42 24 42 H56 Q68 42 68 30 V8',stair:'M7 40 H29 V26 H49 V10 H73',free:'M8 39 C17 0 27 7 42 26 S65 45 72 9'}
const ICONS:Record<string,string>={undo:'M3 9h11a6 6 0 0 1 0 12M3 9l5-5M3 9l5 5',redo:'M21 9H10a6 6 0 0 0 0 12M21 9l-5-5M21 9l-5 5',download:'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',link:'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',share:'M12 15V3m-5 5 5-5 5 5M5 12v9h14v-9',reset:'M3 12a9 9 0 1 0 3-7M3 3v6h6',check:'M4 12l5 5L20 6',edit:'M4 20l4-1L20 7l-4-4L4 15zM13 6l5 5',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6'}
function Icon({name,size=18}:{name:string,size?:number}){return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[name]}/></svg>}
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
async function png(s:Design){
  const blob=new Blob([svgMarkup(s)],{type:'image/svg+xml;charset=utf-8'}),url=URL.createObjectURL(blob)
  try{
    const img=new Image();await new Promise<void>((res,rej)=>{img.onload=()=>res();img.onerror=rej;img.src=url})
    const canvas=document.createElement('canvas');canvas.width=W*3;canvas.height=H*3;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable')
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    return await new Promise<Blob>((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error('PNG failed')),'image/png'))
  }finally{URL.revokeObjectURL(url)}
}
function App(){
  const [lang,setLang]=useState<'ja'|'en'>(()=>{try{return localStorage.getItem('sss-lang')==='en'?'en':'ja'}catch{return 'ja'}})
  const t=(ja:string,en:string)=>tr(lang,ja,en)
  const [design,setDesign]=useState<Design>(initial)
  const current=useRef(design);current.current=design
  const [past,setPast]=useState<Design[]>([]),[future,setFuture]=useState<Design[]>([])
  const [selected,setSelected]=useState(7),[mode,setMode]=useState<'boundary'|'shape'|'preview'>('boundary')
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  const [shareOpen,setShareOpen]=useState(false)
  const [modalURL,setModalURL]=useState('')
  const svg=useRef<SVGSVGElement>(null)
  const drag=useRef<{before:Design,kind:'boundary'|'node',index:number,pointer:number}|null>(null)
  const g=useMemo(()=>geometry(design),[design])
  useEffect(()=>{try{localStorage.setItem(STORAGE,JSON.stringify(design))}catch{}},[design])
  useEffect(()=>{document.documentElement.lang=lang;try{localStorage.setItem('sss-lang',lang)}catch{}},[lang])
  useEffect(()=>{if(!message)return;const id=window.setTimeout(()=>setMessage(''),3500);return()=>clearTimeout(id)},[message])
  const commit=(next:Design)=>{const before=current.current;if(JSON.stringify(before)===JSON.stringify(next))return;setPast(p=>[...p.slice(-49),before]);setFuture([]);current.current=next;setDesign(next)}
  const patch=(p:Partial<Design>)=>commit({...current.current,...p})
  const undo=()=>{if(!past.length)return;const d=past[past.length-1];setFuture(f=>[current.current,...f]);setPast(p=>p.slice(0,-1));current.current=d;setDesign(d)}
  const redo=()=>{if(!future.length)return;const d=future[0];setPast(p=>[...p,current.current]);setFuture(f=>f.slice(1));current.current=d;setDesign(d)}
  useEffect(()=>{const listener=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!(e.target instanceof HTMLInputElement)){e.preventDefault();e.shiftKey?redo():undo()}};window.addEventListener('keydown',listener);return()=>window.removeEventListener('keydown',listener)},[past,future])
  const localPoint=(event:React.PointerEvent):Point=>{const p=svg.current!.createSVGPoint();p.x=event.clientX;p.y=event.clientY;const m=svg.current!.getScreenCTM();const q=m?p.matrixTransform(m.inverse()):p;return {x:q.x,y:q.y}}
  function begin(event:React.PointerEvent,kind:'boundary'|'node',index:number){
    if(event.button!==0||drag.current)return
    event.preventDefault();event.stopPropagation();if(kind==='boundary')setSelected(index%12)
    drag.current={before:current.current,kind,index,pointer:event.pointerId};svg.current?.setPointerCapture(event.pointerId)
  }
  function moving(event:React.PointerEvent){
    const d=drag.current;if(!d||d.pointer!==event.pointerId)return
    const p=localPoint(event)
    const base=d.before
    const next=d.kind==='boundary'?moveBoundary(base,d.index,geometry(base).nearest(p)):{...base,nodes:base.nodes.map((n,i)=>i===d.index?{x:clamp(p.x,55,W-55),y:clamp(p.y,55,H-55)}:n)}
    current.current=next;setDesign(next)
  }
  function end(event:React.PointerEvent){
    const d=drag.current;if(!d||d.pointer!==event.pointerId)return
    drag.current=null
    if(JSON.stringify(current.current)!==JSON.stringify(d.before)){setPast(p=>[...p.slice(-49),d.before]);setFuture([])}
    if(svg.current?.hasPointerCapture(event.pointerId))svg.current.releasePointerCapture(event.pointerId)
  }
  const nudge=(i:number,delta:number)=>commit(moveBoundary(current.current,i,positionAtBoundary(current.current,i)+delta))
  const closed=isClosed(design),ell=isEllipse(design)
  const angle=(x:number)=>mod(x+.5)-.5
  const unit=ell?'°':'%'
  const fieldValue=(i:number)=>ell?Number((angle(positionAtBoundary(design,i))*360).toFixed(1)):Number((positionAtBoundary(design,i)*100).toFixed(1))
  const setField=(i:number,v:number)=>commit(moveBoundary(current.current,i,v/(ell?360:100)))
  const locked=(i:number)=>!closed&&(i===0||i===12)
  const exportPNG=async()=>{setBusy(true);try{download(await png(current.current),'my-year.png');setMessage(t('PNGを保存しました','PNG downloaded'))}catch{setMessage(t('画像の生成に失敗しました','Could not export PNG'))}finally{setBusy(false)}}
  const shareURL=()=>{const url=new URL(location.href);url.hash='d='+encode(current.current);return url.toString()}
  const copyURL=async()=>{if(location.protocol==='file:'){setMessage(t('URL共有はWeb公開後に利用できます','Link sharing is available when hosted on the web'));return}const url=shareURL();try{await navigator.clipboard.writeText(url);setMessage(t('共有リンクをコピーしました','Link copied'))}catch{setModalURL(url)}}
  const postX=()=>{const text=t('私の頭の中の一年はこんな形。あなたは？ #空間系列共感覚','This is what a year looks like in my mind. What about yours? #SpatialSequenceSynesthesia');window.open('https://twitter.com/intent/tweet?text='+encodeURIComponent(text+(location.protocol==='file:'?'':'\n'+shareURL())),'_blank','noopener,noreferrer');setShareOpen(false)}
  const shareImage=async()=>{setBusy(true);try{const file=new File([await png(current.current)],'my-year.png',{type:'image/png'});if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:t('私の頭の中の一年','A year in my mind'),text:t('あなたの頭の中で、一年はどんな形？','What does a year look like in your mind?'),...(location.protocol==='file:'?{}:{url:shareURL()})})}else{download(file,file.name);setMessage(t('画像を保存しました。Xに添付できます。','Image saved. Attach it to your post.'))}}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setMessage(t('共有できませんでした','Sharing was unavailable'))}finally{setBusy(false);setShareOpen(false)}}
  const chooseShape=(shape:Shape)=>{commit(preset(shape,current.current));setMode(shape==='free'?'shape':'boundary')}
  const applyPersonal=()=>{commit({...personal(),labels:design.labels});setMode('boundary');setSelected(7)}
  return <div className="app">
    <header className="masthead">
      <div className="brand"><span className="mark" aria-hidden="true"><svg viewBox="0 0 32 32" width="32" height="32"><ellipse cx="16" cy="16" rx="13" ry="8" fill="none" stroke="currentColor" strokeWidth="3"/><path d="M16 7.8v5.4m0 5.6v5.4M3 16h5m16 0h5" stroke="currentColor" strokeWidth="1.8"/></svg></span><div><div className="brand-name">Spatial Sequence<br className="brand-break"/> Synesthesia Generator</div><div className="brand-sub">A YEAR IN YOUR MIND</div></div></div>
      <button className="language" onClick={()=>setLang(lang==='ja'?'en':'ja')} aria-label={t('Switch to English','日本語に切り替え')}><span className={lang==='ja'?'active-lang':''}>日本語</span><span className="lang-divider">/</span><span className={lang==='en'?'active-lang':''}>EN</span></button>
    </header>
    <main>
      <section className="intro"><div><h1>{t('あなたの頭の中で、一年はどんな形？','What does a year look like in your mind?')}</h1><p>{t('月の並びや大きさを動かして、頭の中の一年を描いてみよう。','Move and resize the months to map the year as you picture it.')}</p></div><div className="global-actions"><button className="secondary icon-btn" disabled={!past.length} onClick={undo} title={t('元に戻す','Undo')} aria-label={t('元に戻す','Undo')}><Icon name="undo"/></button><button className="secondary icon-btn" disabled={!future.length} onClick={redo} title={t('やり直す','Redo')} aria-label={t('やり直す','Redo')}><Icon name="redo"/></button><button className="primary" onClick={exportPNG} disabled={busy}><Icon name="download"/>{busy?t('処理中…','Working…'):t('PNGを保存','Save PNG')}</button></div></section>
      <div className="workspace">
        <section className="canvas-card">
          <div className="canvas-top"><div className="canvas-title">{t('一年の形','My year')}</div><div className="mode-group" role="group" aria-label={t('編集モード','Edit mode')}><button className={mode==='boundary'?'active':''} onClick={()=>setMode('boundary')}>{t('月の位置','Months')}</button>{design.shape==='free'&&<button className={mode==='shape'?'active':''} onClick={()=>setMode('shape')}>{t('曲線','Curve')}</button>}<button className={mode==='preview'?'active':''} onClick={()=>setMode('preview')}><Icon name="eye" size={16}/>{t('プレビュー','Preview')}</button></div></div>
          <div className={'drawing '+(mode==='preview'?'clean-preview':'')}>
            <svg ref={svg} viewBox={'0 0 '+W+' '+H} role="img" aria-label={t('12か月の空間配置。編集モードでは境界をドラッグできます。','A spatial calendar. Drag boundaries in edit mode.')} onPointerMove={moving} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} style={{touchAction:'none'}}>
              {g.segments.map((v,i)=><path key={i} d={v.path} fill={design.colors[i]} stroke="#707974" strokeWidth="1.3" strokeLinejoin="round" onClick={()=>setSelected(i)} className={mode!=='preview'&&selected===i?'selected-segment':''}/>)}
              {g.segments.map((v,i)=><text key={i} x={v.label.x} y={v.label.y} className={'month-text '+(mode!=='preview'&&selected===i?'selected-text':'')} textAnchor="middle" dominantBaseline="central" onClick={()=>setSelected(i)}>{monthLabel(i,design.labels)}</text>)}
              {mode==='boundary'&&g.segments.map((v,i)=>(closed||i!==0)&&<g key={i} className={'handle '+(selected===i?'chosen-handle':'')} role="button" tabIndex={0} aria-label={t((i+1)+'月の始点','Start of '+monthLabel(i,'en'))} onPointerDown={e=>begin(e,'boundary',i)} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();nudge(i,(e.key==='ArrowRight'?1:-1)/360)}}}>
                <circle cx={v.handle.outer.x} cy={v.handle.outer.y} r="17" fill="transparent"/>
                <circle cx={v.handle.outer.x} cy={v.handle.outer.y} r={selected===i?6.8:5.3} fill={selected===i?'#376e60':'white'} stroke="#376e60" strokeWidth="2"/>
              </g>)}
              {mode==='shape'&&design.shape==='free'&&design.nodes.map((p,i)=><g className="handle" key={i} onPointerDown={e=>begin(e,'node',i)}><circle cx={p.x} cy={p.y} r="19" fill="transparent"/><circle cx={p.x} cy={p.y} r="7" fill="#fff" stroke="#376e60" strokeWidth="2.5"/></g>)}
            </svg>
          </div>
          <div className="canvas-footer"><p><span className="small-dot"/>{mode==='preview'?t('書き出し用の表示','Export view'):mode==='shape'?t('曲線上の点をドラッグして形を変えられます','Drag curve points to change the shape'):t('緑の点をドラッグして月の境界を調整','Drag the green handles to adjust month boundaries')}</p><button className="text-button" onClick={()=>setShareOpen(v=>!v)} aria-expanded={shareOpen}><Icon name="share"/>{t('共有','Share')}</button></div>
          {shareOpen&&<div className="share-panel"><strong>{t('あなたの一年を共有','Share your year')}</strong><p>{t('画像はXに手動で添付するか、端末の共有メニューを使ってください。','Attach the image to X manually, or use your device’s share menu.')}</p><div className="share-actions"><button className="secondary" onClick={shareImage}><Icon name="share"/>{t('画像を共有','Share image')}</button><button className="secondary" onClick={copyURL}><Icon name="link"/>{t('リンクをコピー','Copy link')}</button><button className="secondary" onClick={postX}>𝕏 {t('投稿する','Post')}</button><button className="secondary" onClick={()=>download(new Blob([svgMarkup(design)],{type:'image/svg+xml'}),'my-year.svg')}>SVG</button><button className="secondary" onClick={()=>download(new Blob([JSON.stringify(design,null,2)],{type:'application/json'}),'my-year.json')}>JSON</button></div></div>}
        </section>
        <aside className="settings">
          <section className="panel shape-panel"><div className="section-head"><h2>{t('形状','Shape')}</h2><button className="text-button" onClick={applyPersonal} title={t('作者の月配置を復元','Restore author’s calendar')}><Icon name="reset" size={15}/>{t('作者の配置','Author’s year')}</button></div>
            <div className="shape-grid">{SHAPES.map(s=><button key={s} onClick={()=>chooseShape(s)} className={'shape-btn '+(design.shape===s?'is-active':'')} aria-pressed={design.shape===s}><svg viewBox="0 0 80 50" aria-hidden="true"><path d={thumbnail[s]} fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/></svg><span>{t(...names[s])}</span></button>)}</div>
            {design.shape==='ellipse'&&<label className="range-row"><span>{t('縦横比','Aspect ratio')} <b>{design.aspect.toFixed(2)} : 1</b></span><input aria-label={t('縦横比','Aspect ratio')} type="range" min=".8" max="3.8" step=".02" value={design.aspect} onChange={e=>patch({aspect:+e.target.value})}/></label>}
            <label className="range-row"><span>{t('帯の太さ','Band width')} <b>{Math.round(design.width)}</b></span><input aria-label={t('帯の太さ','Band width')} type="range" min="14" max={ell?'114':'100'} value={design.width} onChange={e=>patch({width:+e.target.value})}/></label>
            {design.shape==='free'&&<><label className="toggle"><input type="checkbox" checked={design.freeClosed} onChange={e=>{patch({freeClosed:e.target.checked,phase:0,symmetry:false});setMode('shape')}}/>{t('輪を閉じる','Closed loop')}</label><div className="shape-controls"><button className="secondary" onClick={()=>{if(design.nodes.length<16){const n=design.nodes;let k=0,d=0;for(let i=0;i<n.length-(design.freeClosed?0:1);i++){const v=n[(i+1)%n.length],l=Math.hypot(n[i].x-v.x,n[i].y-v.y);if(l>d){d=l;k=i}}const v=n[(k+1)%n.length];patch({nodes:[...n.slice(0,k+1),{x:(n[k].x+v.x)/2,y:(n[k].y+v.y)/2},...n.slice(k+1)]});setMode('shape')}}} disabled={design.nodes.length>=16}>{t('制御点を追加','Add point')}</button><button className="secondary" disabled={design.nodes.length<=3} onClick={()=>{patch({nodes:design.nodes.slice(0,-1)});setMode('shape')}}>{t('末尾の点を削除','Remove last point')}</button></div></>}
            <div className="direction"><span>{t('進行方向','Direction')}</span><div className="small-segment"><button className={design.direction===1?'active':''} onClick={()=>patch({direction:1,symmetry:false})}>{closed?t('⟳ 時計回り','⟳ CW'):t('順方向','Forward')}</button><button className={design.direction===-1?'active':''} onClick={()=>patch({direction:-1,symmetry:false})}>{closed?t('⟲ 反時計回り','⟲ CCW'):t('逆方向','Reverse')}</button></div></div>
            {closed&&<label className="range-row"><span>{t('全体の回転','Rotate')} <b>{Math.round(design.phase*360)}°</b></span><input aria-label={t('全体の回転','Rotate')} type="range" min="0" max="359" step="1" value={mod(design.phase)*360} onChange={e=>patch({phase:+e.target.value/360,symmetry:false})}/></label>}
            {ell&&<label className="toggle"><input type="checkbox" checked={design.symmetry} onChange={e=>commit(e.target.checked?symmetrize(design):{...design,symmetry:false})}/>{t('上下対称（2月・8月が左右端）','Mirror top & bottom (Feb / Aug at sides)')}</label>}
          </section>
          <section className="panel month-panel"><div className="section-head"><h2>{t('月の配置','Month positions')}</h2><button className="text-button" onClick={()=>patch({boundaries:equalBoundaries(),symmetry:false})}>{t('等間隔','Even spacing')}</button></div>
          <div className="month-grid">{Array.from({length:12},(_,i)=><button key={i} className={selected===i?'selected':''} onClick={()=>{setSelected(i);setMode('boundary')}}><i style={{background:design.colors[i]}}/>{monthLabel(i,design.labels)}</button>)}</div>
          <div className="detail-head"><strong>{monthLabel(selected,design.labels)}</strong><span>{t('区間','Span')} {ell?((design.boundaries[selected+1]-design.boundaries[selected])*360).toFixed(1)+'°':((design.boundaries[selected+1]-design.boundaries[selected])*100).toFixed(1)+'%'}</span></div>
          <div className="boundary-fields">{[selected,selected+1].map((i,j)=><label key={i}><span>{j?t('終点','End'):t('始点','Start')}</span><div className="number-wrap"><button aria-label={t('反時計回り／減少','Decrease')} disabled={locked(i)} onClick={()=>nudge(i,-(ell?2/360:.01))}>−</button><input key={design.shape+'-'+i+'-'+fieldValue(i)} aria-label={j?t('終点','End'):t('始点','Start')} type="number" step={ell?2:1} defaultValue={fieldValue(i)} disabled={locked(i)} onBlur={e=>{if(e.target.value!==''&&Math.abs(+e.target.value-fieldValue(i))>1e-8)setField(i,+e.target.value)}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/><span>{unit}</span><button aria-label={t('時計回り／増加','Increase')} disabled={locked(i)} onClick={()=>nudge(i,ell?2/360:.01)}>+</button></div></label>)}</div>
          <label className="color-label"><span>{t('選択月の色','Month color')}</span><input type="color" value={design.colors[selected]} aria-label={t('選択月の色','Month color')} onChange={e=>patch({colors:design.colors.map((c,i)=>i===selected?e.target.value:c)})}/></label>
          </section>
          <section className="panel appearance"><div className="section-head"><h2>{t('見た目','Appearance')}</h2></div><div className="palette-row"><span>{t('色','Colors')}</span><button className="secondary" onClick={()=>patch({colors:Array(12).fill(MONO)})}>{t('無彩色','Monochrome')}</button><button className="secondary" onClick={()=>patch({colors:[...SEASONS]})}>{t('季節色','Seasons')}</button></div><label className="label-row"><span>{t('月の表記','Labels')}</span><select value={design.labels} onChange={e=>patch({labels:e.target.value as Design['labels']})}><option value="ja">1月–12月</option><option value="en">Jan–Dec</option><option value="number">1–12</option></select></label></section>
        </aside>
      </div>
      <footer>{t('空間系列共感覚の可視化ツール。共感覚の有無を判定するものではありません。','A visualization tool for spatial sequences, not a synesthesia assessment.')} <span>{t('編集内容はこの端末内に保存されます。','Your design is saved on this device.')}</span></footer>
    </main>
    {message&&<div className="toast" role="status"><Icon name="check"/>{message}</div>}
    {modalURL&&<div className="modal-backdrop" onClick={()=>setModalURL('')}><section className="modal" onClick={e=>e.stopPropagation()}><h2>{t('共有リンク','Share link')}</h2><input readOnly value={modalURL} onFocus={e=>e.currentTarget.select()} autoFocus/><button className="primary" onClick={()=>setModalURL('')}>{t('閉じる','Close')}</button></section></div>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
