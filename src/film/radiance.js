import * as T from 'three'

// Every brick includes its one-texel neighbours, so the two sides of a
// cell boundary sample the same eight points. The empty parts of the sky
// and the volume under the earth cost one byte of address space per axis.
function texture(bytes,w,h,d,nearest=false){
 const t=d?new T.Data3DTexture(bytes,w,h,d):new T.DataTexture(bytes,w,h)
 t.minFilter=t.magFilter=nearest?T.NearestFilter:T.LinearFilter
 t.format=T.RGBAFormat;t.generateMipmaps=false;t.unpackAlignment=1
 t.needsUpdate=true
 return t
}
export function darkRoom(){
 const data=new Uint8Array(4),volume=texture(data,1,1,1)
 return {gi:0,rooms:volume,skylightMap:volume,diffuseMap:volume,sunMap:volume,
  floorLight:texture(data,1,1,0),lowerCorner:new T.Vector4(),groundUV:new T.Vector4()}
}
export function unpack(bytes){
 const eol=bytes.indexOf(10)
 if(eol<0||eol>2048)throw Error('Missing light field header')
 const spec=JSON.parse(new TextDecoder().decode(bytes.subarray(0,eol)))
 const {format,bricks,sites,block,min,size,width,depth,texel,left,near,step}=spec
 const start=eol+1+bricks*3
 if(format!==1||block!==4||bytes.length!==start+sites*12+width*depth*4)throw Error('Incorrect light field format')
 const [nx,ny,nz]=size
 const row=nx*block+1,pitch=row*(1+ny*block)
 const slots=new Uint32Array(pitch*(nz*block+1))
 const address=new Uint8Array(4*nx*ny*nz)
 const side=block+1,cols=Math.ceil(Math.cbrt(bricks)),rows=cols,layers=Math.ceil(bricks/(cols*rows))
 const W=cols*side,H=rows*side,D=layers*side
 if(Math.max(W,H,D)>255)throw Error('Light field too large')
 const sky=new Uint8Array(W*H*D*4),bounce=new Uint8Array(sky.length),sun=new Uint8Array(sky.length)
 const plan=eol+1
 let counter=0
 for(let b=0;b<bricks;b++){
  const i=plan+3*b,x=bytes[i],y=bytes[i+1],z=bytes[i+2]
  const ox=b%cols*side,oy=(Math.floor(b/cols)%rows)*side,oz=Math.floor(b/(rows*cols))*side
  const p=4*(x+nx*(y+ny*z))
  address[p]=ox;address[p+1]=oy;address[p+2]=oz;address[p+3]=64
  const offset=block*(x+row*y+pitch*z)
  for(let k=0;k<side;k++)for(let j=0;j<side;j++){
   let target=4*(ox+W*(oy+j+H*(oz+k)))
   for(let h=0;h<side;h++,target+=4){
    const s=offset+h+row*j+pitch*k
    if(!slots[s])slots[s]=++counter
    const a=slots[s]+start-1
    for(let n=0;n<4;n++){
     sky[target+n]=bytes[a+n*sites]
     bounce[target+n]=bytes[a+(n+4)*sites]
     sun[target+n]=bytes[a+(n+8)*sites]
    }
   }
  }
 }
 if(counter!==sites)throw Error('Incorrect light field layout')
 // Encode exposed sides of the sparse field. Approach the analytic sky
 // continuously on the way out, also when the player leaves the path.
 for(let b=0;b<bricks;b++){
  const i=plan+3*b,x=bytes[i],y=bytes[i+1],z=bytes[i+2]
  const p=4*(x+nx*(y+ny*z))+3
  address[p]|=+(x===0||!address[p-4])|+(x===nx-1||!address[p+4])<<1|
   +(y===0||!address[p-4*nx])<<2|+(y===ny-1||!address[p+4*nx])<<3|
   +(z===0||!address[p-4*nx*ny])<<4|+(z===nz-1||!address[p+4*nx*ny])<<5
 }
 const offset=start+12*sites,n=width*depth,g=new Uint8Array(n*4)
 for(let i=0;i<n;i++)for(let k=0;k<4;k++)g[4*i+k]=bytes[offset+i+k*n]
 return {
  rooms:texture(address,nx,ny,nz,true),
  skylightMap:texture(sky,W,H,D),diffuseMap:texture(bounce,W,H,D),sunMap:texture(sun,W,H,D),
  lowerCorner:new T.Vector4(...min,1/(step*block)),
  floorLight:texture(g,width,depth,0),groundUV:new T.Vector4(left,near,1/(texel*width),1/(texel*depth))
 }
}
export async function relight(film){
 const source=await fetch('art/light/valley.silk')
 if(!source.ok)throw Error('Missing baked light')
 const blob=await new Response(source.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const field=unpack(new Uint8Array(blob)),light=film.light
 for(const [key,value] of Object.entries(field)){
  light.u[key].value=value
  if(value.isTexture)film.gl.initTexture(value)
 }
 light.u.gi.value=1
}


// Separated transfers allow live weather, storm flashes and the colour
// shift at sunrise without blending whole sets of atmosphere-specific maps.
export const probeLight=`
 uniform float gi;
 uniform highp sampler3D rooms,skylightMap,diffuseMap,sunMap;
 uniform vec4 lowerCorner;
 #ifdef EARTH_RECEIVER
  uniform sampler2D floorLight;
  uniform vec4 groundUV;
 #endif
 vec3 irradiance(vec3 p,vec3 N,float d,float performer,inout vec3 ambient,inout vec3 returned){
  if(gi<=0.||d>=62.)return vec3(1.);
  vec3 coord=(p+N*mix(.36,.119,performer))*lowerCorner.w-lowerCorner.xyz;
  ivec3 cell=ivec3(floor(coord));
  ivec3 dims=textureSize(rooms,0);
  if(any(lessThan(cell,ivec3(0)))||any(greaterThanEqual(cell,dims)))return vec3(1.);
  ivec4 address=ivec4(texelFetch(rooms,cell,0)*255.+.5);
  int bits=address.a;
  if(bits==0)return vec3(1.);
  float weight=gi*(1.-smoothstep(41.,62.,d));
  vec3 part=fract(coord);
  if(bits!=64){
   vec3 nearSide=vec3(bits&1,(bits>>2)&1,(bits>>4)&1);
   vec3 backSide=vec3((bits>>1)&1,(bits>>3)&1,(bits>>5)&1);
   vec3 edge=nearSide*(1.-part)+backSide*part;
   weight*=1.-smoothstep(.36,1.,max(edge.x,max(edge.y,edge.z)));
  }
  vec3 sampleAt=(vec3(address.xyz)+part*4.+.5)/vec3(textureSize(skylightMap,0));
  vec4 a=textureLod(skylightMap,sampleAt,0.);
  vec4 b=textureLod(diffuseMap,sampleAt,0.);
  vec4 c=textureLod(sunMap,sampleAt,0.);
  // First directional moment of open sky, cosine-convolved.
  vec3 bent=(a.gba-.49804)*1.11421;
  float dome=satur(a.r*.5+dot(N,bent));
  vec3 indirect=b.rgb*b.rgb*.442;
  vec3 groundSun=c.rgb*c.rgb*.133;
  float vertical=b.a*2.024-1.;
  float ao=c.a;
  float incoming=clamp(1.+1.47*N.y*vertical-.78*dot(N.xz,bent.xz),.18,1.81);
  #ifdef EARTH_RECEIVER
   vec2 tc=(p.xz-groundUV.xy)*groundUV.zw;
   if(min(tc.x,tc.y)>0.&&max(tc.x,tc.y)<1.){
    vec4 carpet=textureLod(floorLight,tc,0.);
    float f=smoothstep(.02,.36,carpet.a);
    dome=mix(dome,carpet.r,.89*f);
    ao=mix(ao,carpet.a,f);
    vec3 neutral=vec3(.27,.63,.1);
    vec3 skyColour=(indirect+.021)/(.021+dot(indirect,neutral));
    vec3 sunColour=(groundSun+.0031)/(.0031+dot(groundSun,neutral));
    indirect=mix(indirect,skyColour*sq(carpet.g)*.261,.81*f);
    groundSun=mix(groundSun,sunColour*sq(carpet.b)*.09,.85*f);
    incoming=mix(incoming,1.,f);
   }
  #endif
  float access=.47+.53*smoothstep(.09,.85,ao);
  vec3 inSky=skyLight*(.86*dome+.39*sqrt(dome));
  vec3 inSurface=(indirect*skyLight*3.54+groundSun*noon*4.49)*incoming;
  vec3 haze=mix(earthLight,skyLight,.41+.37*N.y);
  vec3 indirectLight=inSky+(.287+.551*night)*haze*access;
  ambient=mix(ambient,indirectLight,weight);
  returned=mix(returned,inSurface+.089*earthLight*access,weight);
  return mix(vec3(1.),vec3(access,.45+.55*sqrt(a.x),dome),weight);
 }
`

