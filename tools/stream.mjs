import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {unpackCurrent,Stream} from '../src/play/current.js'
export function stream(land){
 if(!land.stream)land.stream=new Stream(unpackCurrent(gunzipSync(readFileSync('art/light/stream.silk'))))
 return land.stream
}
