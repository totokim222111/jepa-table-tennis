import assert from 'node:assert/strict'
import test from 'node:test'
import {probe} from '../tools/variation-study.mjs'
import {incoming} from '../tools/drills.js'
import {variation} from '../src/tactics.js'
import {moveAthlete} from '../src/athlete.js'
import {STEP} from '../src/physics.js'

test('a checked swing and a surprise drive change the actual flight on both wings',()=>{
 let doubled=0
 for(const i of [0,1,2])for(const x of [-.28,.27])for(const speed of [4.2,5.4,6.3]){
  const [a,b,c]=['drop','burst','normal'].map(tag=>probe(i,x,speed,tag))
  assert.ok(a&&b&&c)
  assert.ok(!a.net&&a.bounce[0]>.15&&a.bounce[0]<.52&&a.spin<0)
  assert.ok(!b.net&&b.bounce[0]>.92&&b.bounce[0]<1.37&&b.spin>0)
  assert.equal(a.sfx,'touch')
  assert.equal(b.sfx,'drive')
  assert.ok(a.kmh<c.kmh&&b.kmh>c.kmh)
  if(a.bounce.length===2)doubled++
 }
 assert.ok(doubled>0)
})

test('a trick needs time, a live return and a gap before the next one',()=>{
 const g=incoming(0,-.28,5.4),p=g.plan
 g.rand=()=>.01
 assert.equal(variation(g,p,1.53),'drop')
 for(const stop of ['exercise','tutorial','serve']){
  g[stop]=true;assert.equal(variation(g,p,1.53),undefined);g[stop]=false
 }
 g.practice=true;g.s.drill=3
 assert.equal(variation(g,p,1.53),undefined)
 g.practice=false
 assert.equal(variation(g,{...p,go:p.at-.15},1.53),undefined)
 g.aiStrike(false)
 const original=incoming(0,-.28,5.4)
 original.rand=()=>.01
 original.plan.variation='drop';original.plan.kind='touch'
 original.aiStrike(false)
 original.returns++
 assert.equal(variation(original,p,1.53),undefined)
})

test('difficulty scales the first reaction and acceleration for every athlete',()=>{
 for(let i=0;i<3;i++){
  const samples=[.1,.43,.72,.95].map(skill=>{
   const g=incoming(i,.53,5.4)
   g.skill=skill;g.planAI()
   const wait=g.plan.go-g.clock
   g.clock=g.plan.go+STEP
   moveAthlete(g,STEP)
   return {wait,accel:g.moving/STEP}
  })
  for(let n=1;n<4;n++){
   assert.ok(samples[n].wait<samples[n-1].wait)
   assert.ok(samples[n].accel>samples[n-1].accel)
  }
 }
})
