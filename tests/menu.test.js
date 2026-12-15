import assert from 'node:assert/strict'
import test from 'node:test'
import {leftMenu} from '../src/controls.js'

test('only an exposed left Quest menu input opens pause',()=>{
 const buttons=Array.from({length:8},()=>({pressed:false}))
 const source={handedness:'left',profiles:['oculus-touch-v3'],gamepad:{buttons}}
 assert.equal(leftMenu({handedness:'left'}),false)
 buttons[6].pressed=true
 assert.equal(leftMenu(source),false)
 buttons[7].pressed=true
 assert.ok(leftMenu(source))
 assert.ok(leftMenu({...source,profiles:['meta-quest-touch-plus']}))
 assert.equal(leftMenu({...source,handedness:'right'}),false)
 assert.equal(leftMenu({...source,profiles:['meta-quest-touch-pro','oculus-touch-v3']}),false)
 assert.equal(leftMenu({...source,profiles:['generic-trigger']}),false)
})
