// An optional route for keyboard testing. All decisions use the same read-only
// trace as the direct walker. No writes to the journey, camera or player pose.
import {Walker} from './travel.mjs'
import {Keys} from './keys.mjs'
import {V,flat,forward,direction} from '../src/math.js'
import {blank} from '../src/play/motor.js'

const walks={
 8:[[1.7,-33.95],[.34,-35.52],[.79,-37.4,.51,'note'],[.34,-35.52],[1.7,-33.95]],
 13:[[-11,-43.47,.73,'run'],[-12,-47,.69,'run'],[-14,-52.4,.62,'run'],[-14.5,-54.7,.74,'run'],[-18.62,-57.7,.69,'leap'],[-20.14,-58.56],[-24.34,-60.45,.68,'run'],[-26.68,-64.7,.68,'run'],[-31,-69,.78,'run']],
 19:[[29,-40.3,.99,'run'],[22.5,-35,.66,'run'],[25,-30,.94,'run']],
 34:[[84,6.78,.74,'leap'],[85.84,3.54,.56,'leap']],
 59:[[197.76,-5.50,.56,'run'],[202.8,-1.87,.9,'tree'],[200.16,-1.83,.69,'run'],[195.8,-6.72,.91,'leap']],
 87:[[244.96,-34.2,.78],[245.754,-37.203,.59,'bells'],[244.25,-31.58,.72]],
 94:[[298.1,19.1,.81,'run'],[304,19,.78,'run'],[305.3,24,.75,'run'],[304,19,.82,'run']],
 111:[[349.53,7.51],[345.39,6.7,.53,'note'],[349.53,7.51]]
}

export class Discover extends Walker {
 intent(s,dt){
  const u=blank(),p=V(...s.p),{motion,ground,i,chapterTime:time}=s
  if(!walks[i])return super.intent(s,dt)
  if(i!==this.memory){
   if(i===13&&!(p.x< -9.39&&p.y<2.5))return super.intent(s,dt)
   if(i===111&&s.canopy?.active)return super.intent(s,dt)
   this.memory=i;this.leg=0;this.entered=time;this.arrived=-1;this.launched=-1
  }
  // After a miss, let the wind finish the recovery and take the run-up
  // again. The earlier jump press belongs to the lost attempt.
  if(motion==='back'){
   this.leg=0;this.entered=time;this.arrived=-1;this.launched=-1
   return u
  }
  u.detour=true
  const advance=()=>{this.leg++;this.entered=time;this.arrived=-1;this.launched=-1}
  for(;;){
   const next=walks[i][this.leg]
   if(!next)return super.intent(s,dt)
   const [x,z,r=.396,how='walk']=next,to=V(x,0,z),gap=flat(p,to)
   const settled=ground&&motion==='free'
   u.run=how==='run'||how==='leap'||how==='tree'
   u.move=forward(direction(p,to))
   if(how==='tree'){
    if(motion==='tree'){
     u.move=forward(s.heading);u.grab=true
     if(s.fork!=null)u.jump=true
     this.arrived=time
     return u
    }
    if(this.arrived>0){
     if(!settled||time-this.arrived<1.01)return blank()
     advance();continue
    }
    u.grab=gap<1.56
    if(!settled)return u
   }
   if((how==='leap'||how==='tree')&&this.launched<0&&settled&&gap>r){
    u.jump=true;this.launched=time
    return u
   }
   if(how==='bells'&&(this.arrived>=0||gap<.824&&s.tip?.text==='Stir the bells'||s.stars.includes(7))){
    if(this.arrived<0)this.arrived=time
    if(time-this.arrived<3.86){
     u.move=V()
     u.call=!s.stars.includes(7)&&!this.previous.call
     return u
    }
    advance();continue
   }
   if(gap>r&&this.arrived<0)return u
   if(!settled)return blank()
   if(how==='note'||how==='leap'){
    if(this.arrived<0)this.arrived=time
    if(time-this.arrived<.62)return blank()
   }
   advance()
  }
 }
}
export function readFeathers(opts={}){
 const keys=new Keys(opts)
 keys.pilot=new Discover(opts)
 return keys
}

