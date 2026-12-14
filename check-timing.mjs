import assert from 'node:assert/strict'
import {randomMix} from './mix.mjs'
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
