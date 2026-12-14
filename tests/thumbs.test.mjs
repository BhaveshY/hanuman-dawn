import test from 'node:test'
import assert from 'node:assert/strict'
import {deflect,Controller} from '../src/play/pad.js'

test('Thumb deflection has circular idle and saturation radii and preserves direction',()=>{
 for(let i=0;i<180;i++){
  const a=i/180*Math.PI*2,x=Math.cos(a),y=Math.sin(a)
  let last=0
  for(let n=0;n<122;n++){
   const r=n/100,s=deflect(x*r,y*r)
   assert(s.push>=last&&s.push<=1)
   if(r<=.14)assert.equal(s.push,0)
   if(r>=.98)assert.equal(s.push,1)
   assert(Math.abs(s.x*y-s.y*x)<1e-10)
   assert(Math.abs(Math.hypot(s.x,s.y)-s.push)<1e-10)
   last=s.push
  }
 }
 assert(!deflect(NaN,1).push)
})

test('Choosing an active controller with more than one device connected',()=>{
 const keys=()=>Array.from({length:18},()=>({pressed:false}))
 const one={index:0,connected:true,axes:[.02,.08,.04,.021],buttons:keys()}
 const two={...one,index:1,buttons:keys()}
 const pad=new Controller()
 two.buttons[5].pressed=true
 const pick=()=>pad.choose([one,null,two])
 assert.equal(pick().g,two)
 pad.index=1
 two.buttons[5].pressed=false
 assert.equal(pick().g,two)
 one.axes[1]=.196
 assert.equal(pick().g,one)
 one.connected=false;two.connected=false
 assert.equal(pick(),null)
})
