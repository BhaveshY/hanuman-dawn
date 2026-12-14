// Use the very same skin weights, skeletons, face and hands as the game.
// No renderer, proxy body or lower-detail skeleton is used here.
import {stream} from './stream.mjs'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {chapter} from '../src/play/story.js'
import {Ensemble} from '../src/cast/ensemble.js'
import {Actor} from '../src/cast/actor.js'
import {Light} from '../src/film/light.js'
import {SetBuilder} from '../src/world/set.js'

export async function platform(land=chapter()){
 stream(land)
 globalThis.fetch=async p=>new Response(readFileSync(p))
 const film={light:new Light(),scene:new T.Scene()}
 const set=new SetBuilder(film,land)
 for(const name of ['brass','newLeaf','root','bindings','lattice','paint'])set.material[name]=new T.MeshBasicMaterial()
 const log=[]
 const cast=new Ensemble(set,(...event)=>log.push(event))
 const make=(r,i)=>Actor.make(r,film.light,film.scene,i)
 cast.hero=await make('bal');cast.ma=await make('anjana');cast.father=await make('kesari')
 for(let i=0;i<3;i++)cast.troop.push(await make('troop',i))
 cast.butterfly={update(){}}
 cast.life={fawn:{root:{visible:false}},doe:{root:{visible:false}},graze:[],peacocks:[],update(){}}
 return {cast,log,film,set,land}
}

