// One unit = one metre. Cast measurements are taken from the deformed
// sole, cornea and crown at rest (tools/stature.mjs). No distance scaling.
export const castScale={
 bal:   {rig:.682,height:1.248,eye:.979,shoulder:.801,radius:.181},
 anjana:{rig:.988,height:1.765,eye:1.542,shoulder:1.297,radius:.246},
 kesari:{rig:.989,height:2.001,eye:1.716,shoulder:1.44,radius:.344},
 troop: {rig:.487,height:.853,eye:.697,shoulder:.577,radius:.137,stature:[.853,.785,.764]},
 rakshasa:{rig:1,height:1.846,eye:1.639,shoulder:1.348,radius:.291,build:[1.024,1.121,1.326]}
}
// Measured from the posed bodies (stature.mjs, forest-size.mjs).
// Keep the lens, eye lines, movement and clearances in the same space.
// The two forward extents differ because the snout can pass over a child.
export const forestBodies=[
 {crown:1.899,eye:1.584,shoulder:1.283,hip:.412,neck:.582,low:.446,bowed:.882,face:.479,step:.941,lead:.136,flight:.846,aim:.092},
 {crown:2.224,eye:1.772,shoulder:1.424,hip:.478,neck:.607,low:.451,bowed:.997,face:.514,step:.987,lead:.14,flight:.899,aim:.147},
 {crown:2.42,eye:1.98,shoulder:1.606,hip:.557,neck:.831,low:.598,bowed:1.167,face:.543,step:1.112,lead:.186,flight:.961,aim:.222}
]
// x, z, azimuth in turns, half-width, half-depth, lime tint, roofing.
// The two verandas keep the positions of their front edges in the court.
const plans=[
 [-6.31,1.66,.25,3.23,3.18,0xf6cb92,'clay'],
 [7.54,4.51,-.25,3.36,3.31,0xf2bc82,'palm'],
 [-19.96,.68,.357,3.39,3.02,0xdd8851,'palm'],
 [18.68,6.52,-.41,3.61,3.48,0xeee0bf,'clay'],
 [-15.48,10.62,.455,3.87,3.28,0xe2be7e,'clay']
]
export const cottages=plans.map(([x,z,turns,w,d,wall,kind],i)=>{
 const angle=turns*2*Math.PI
 const eaves=kind==='palm'?3.137:3.34
 const ridge=eaves+(kind==='palm'?1.81:1.56)
 return {x,z,angle,nx:Math.sin(angle),nz:Math.cos(angle),w,d,wall,kind,eaves,ridge,detail:i<2}
})
export const porch={
 floor:.339,depth:1.277,lip:.199,door:2.327,half:.746,
 // Height of the tread, centre beyond the veranda edge, width and run
 stair:[[.113,.694,2.25,.354],[.226,.359,2.104,.354]]
}
// Angle around the left hip shared by the brass loops, reach and theft.
export const pannierAngle=2.576
export const cameraDistances=[1,1.235,1.505]
export const defaultCameraDistance=cameraDistances[1]

