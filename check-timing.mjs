import assert from 'node:assert/strict'
import {randomMix} from './mix.mjs'
import { sequencePlan, splitClip, segmentOf } from './trim.mjs'
for(let seconds=1;seconds<=120;seconds++){
 for(const pace of [37.5,75,120]){
  for(const spans of [[8,15,30,8,18,20],[150,60,450,120,900,200]]){
   const {cuts}=randomMix(seconds*30,pace,spans,0)
   let offset=0,previous=0
   for(const cut of cuts){
    assert.notEqual(cut.i,previous)
    assert.equal(cut.offset,offset)
    assert(cut.frames>0&&cut.from>=0&&cut.from+cut.frames<=cut.span)
    previous=cut.i
    offset+=cut.frames
   }
   assert.equal(offset,seconds*30)
  }
 }
}
console.log('720 timelines passed')

const original = { start: 1.5, seconds: 4, frames: 120, span: 120, from: 0, i: 2 }
assert.equal(sequencePlan([]), null)
for (const edge of [0,120]) assert.deepEqual(splitClip(original,edge),[original])
for (let frame=1; frame<120; frame++) {
  const parts=splitClip(original, frame)
  const { cuts,total }=sequencePlan(parts)
  assert.equal(total,120)
  assert.equal(cuts[1].offset,frame)
  assert.equal(cuts[1].from,frame)
  assert.equal(cuts[1].span,120)
  assert.equal(parts[1].start, original.start+frame/30)
  assert.ok(Math.abs(parts[1].seconds-(120-frame)/30)<1e-10)
}
const trimmed=segmentOf(original,15,90)
const [first,last]=splitClip(trimmed,30)
assert.equal(first.start,2)
assert.equal(last.start,3)
assert.equal(last.from,45)
assert.equal(last.frames,45)
assert.equal(sequencePlan([last,first]).total,75)
console.log('Clip cuts and camera continuity passed')
