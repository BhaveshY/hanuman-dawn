import {PI,TAU,rand,sin,cos} from '../math.js'
import {shrine} from '../play/court.js'
import {offset} from '../play/land.js'
import {box,band,turned,beam} from './set.js'
import {worship} from './puja.js'
import {mountRoom} from './masonry.js'
import {doorway} from './torana.js'
import {garland,flagline} from './house.js'
import {spot,relic,clayLamp} from './offerings.js'

const {at,yaw,floor,front,awning}=shrine
const ochre=0xc48242,shade=0x76513c,ivory=0xd9b684,glaze=0x9b472c,amber=0xebad50

import {hanging} from './temple-bells.js'
export {toll,clearChimes} from './temple-bells.js'

function offering(set,r,{p,h,scale}){
 const surface=offset(p,0,h,0)
 const f=set.form('clay',p,49,true)
 const w=scale
 turned(f,p,[[0,.369],[.113,.369],[.147,.318],[.197,.371],[.23,.292],[.26,.263],[.297,.254],[h*.52,.184],[h*.72,.177],[h*.77,.267],[h*.846,.251],[h-.078,.357],[h-.038,.355],[h,.395],[h,0]].map(([h,x])=>[h,x*w]),ivory,18,(u,y)=>1-.033*cos(8*u*TAU))
 const g=set.form('brass',p,48,true)
 for(const [y,x] of [[h*.72,.19],[h-.092,.35]])band(g,offset(p,0,y,0),x*w,.014,amber)
 clayLamp(set,surface,yaw-PI/2,scale*.984)
 for(let i=0;i<5;i++){
  const a=i*1.081+r(-.15,.15)+.25
  const q=offset(surface,.276*w*cos(a-yaw),.035*w,-.276*w*sin(a-yaw))
  relic(set,'Flower',q,r(0,6),w*r(.56,.747),i%3?0xffc054:0xd75435,26,false)
 }
}
function mandir(set,r){
 const p=at(0,floor,1.9)
 const f=set.form('clay',p,95,true),cut=set.form('terrace',p,92,true)
 const g=set.form('brass',p,57,true)
 const ashlar=(x,y,z,w,h,d,c,mat=f)=>box(mat,at(x,y,z),w,h,d,c,yaw)
 // Eleven shallow steps, with a projecting bullnose and a worn tread.
 for(const {v,h,w,d} of shrine.treads){
  ashlar(0,h*.5-.057,v,w-.04,h+.011,d,shade)
  ashlar(0,h-.053,v,w,.086,d+.0021,0xbb9268,cut)
  ashlar(0,h-.076,v+d*.5,w+.018,.025,.023,ivory)
  const inset=h===floor?.00075:0
  ashlar(0,h-.009,v+inset,w+.002,.018,d+.003-2*inset,0xecc69a,cut)
 }
 // The footing ends inside the capstone. With both top surfaces at
 // floor height, the darker core showed through in blocks at grazing angles.
 const foundation=floor-.197
 ashlar(0,(foundation-.06)*.5,-.724,6.41,foundation+.06,8.739,shade)
 ashlar(0,floor-.195,-.688,6.635,.091,8.731,ivory)
 ashlar(0,floor-.077,-.69,6.69,.154,2*(front+.69),0xc7a779,cut)
 for(const s of [-1,1]){
  for(let j=0;j<4;j++)ashlar(s*(1.863+j*.365),.92,3.664,.339,.582,.076,j%2?shade:glaze)
  const q=at(s*2.568,floor,2.797)
  spot(set,q,.694,1.2,.317)
  relic(set,'Urn',at(s*2.114,floor,1.754),yaw,.936,0xffe6c6,39)
  spot(set,at(s*2.114,floor,1.754),.411,1,1)
  garland(set,at(0,floor+awning,3.26),at(s*2.568,floor+awning,3.26),.71,r,.967)
  garland(set,at(s*2.58,floor+awning,2.797),at(s*2.58,floor+awning,.68),.479,r,.812)
 }
 const pole=at(0,floor+12.9,-1.99)
 beam(g,offset(pole,0,-.116,0),offset(pole,0,1.456,0),.037,amber)
 const flag=set.form('cotton',p,122,false)
 flag.grid(12,6,(u,v)=>({p:offset(pole,(1.82-.24*sin(PI*v))*u,1.411-(1.-u*.81)*.941*v+.072*sin(u*8.46),.39*u+.159*sin(u*11.52)),c:v>.8?ochre:0xf25212,a:[u,0,0,0]}))
 for(const s of [-1,1]){
  const p=at(s*.832,floor+awning,2.117)
  hanging(set,p,yaw,s<0?.683:.638,s<0?233.19:311.03,s<0?4.521:1.824,s<0?0:.317)
  if(s>0)set.votive=set.chimes.at(-1)
 }
 for(const s of [-1,1]){
  for(let i=0;i<2;i++)clayLamp(set,at(s*(1.972+i*.449),floor,3.377),yaw-PI/2,.647)
  flagline(set,at(s*2.84,floor+4.112,3.135),set.land.court.arches[2].project(s*2.35,4.512),.506,10,r,.446)
 }
}
export function temple(set){
 set.chimes=[]
 const court=set.land.court
 if(!court)return
 const r=rand(26744)
 mountRoom(set)
 mandir(set,r)
 worship(set)
 for(const o of court.holders)offering(set,r,o)
 for(const [i,arc] of court.arches.entries())doorway(set,arc,r,i,hanging)
}
