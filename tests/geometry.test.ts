import {test} from 'node:test'
import assert from 'node:assert/strict'
import {personal,validate,positionAtBoundary,moveBoundary,geometry,preset,SHAPES,symmetrize,encode,decode,isClosed,svgMarkup} from '../src/geometry.ts'
const close=(x:number,y:number)=>assert.ok(Math.abs(x-y)<1e-7,`${x} != ${y}`)
test('author preset exactly preserves agreed month angles',()=>{
  const expected=[132,162,198,228,252,276,302,332,28,58,84,108]
  expected.forEach((a,i)=>close(positionAtBoundary(personal(),i)*360,a))
  assert.ok(validate(personal()))
})
test('moving January start keeps all other boundaries fixed',()=>{
  const base=personal(),next=moveBoundary(base,0,134/360)
  close(positionAtBoundary(next,0)*360,134)
  for(let i=1;i<12;i++)close(positionAtBoundary(next,i),positionAtBoundary(base,i))
  assert.ok(validate(next))
})
test('mirror constraints preserve correct pairs while dragging',()=>{
  let s=symmetrize(personal());s=moveBoundary(s,5,275/360)
  close(positionAtBoundary(s,10)*360,85)
  for(const [a,b] of [[7,8],[6,9],[5,10],[4,11],[3,0],[2,1]])close(positionAtBoundary(s,a)+positionAtBoundary(s,b),1)
  assert.ok(validate(s))
})
test('all shapes contain twelve finite independent segments',()=>{
  for(const shape of SHAPES){
    const d=preset(shape,personal()),g=geometry(d)
    assert.equal(g.segments.length,12)
    for(const p of g.segments){assert.ok(!p.path.includes('NaN'));assert.ok(Number.isFinite(p.label.x));assert.ok(p.fraction>0)}
    if(!isClosed(d))assert.deepEqual(moveBoundary(d,0,.4),d)
    assert.ok(validate(d),shape)
  }
})
test('share URL round trip and rejection of invalid input',()=>{
  assert.deepEqual(decode(encode(personal())),personal())
  assert.equal(decode('invalid'),null)
  assert.equal(validate({...personal(),colors:Array(12).fill('bad')}),null)
})
test('SVG contains every month, white background and no editor handles',()=>{
  const svg=svgMarkup(personal())
  assert.equal((svg.match(/<path /g)||[]).length,12)
  assert.equal((svg.match(/<text /g)||[]).length,12)
  assert.ok(svg.includes('>8月</text>'))
  assert.ok(svg.includes('fill="white"'))
  assert.ok(!svg.includes('<circle'))
})
