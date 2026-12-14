import {Vector4} from 'three'

// A strand of hair can be a fraction of a pixel wide. Expand
// just enough to intersect that pixel's footprint. Both sides share the
// centre's depth and normal, including while the head is turning.
export function ribbonVertex(source,width='.0012*accent.y*length(mat3(modelMatrix)*mat3(skin)*normal)'){
 return `
 uniform float filmHeight;
 varying vec2 thread;
`+source.replace('gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);',`
 vec4 eye=viewMatrix*vec4(vP,1.);
 vec3 along=mat3(viewMatrix)*vLine;
 vec2 slant=along.xy*eye.z-eye.xy*along.z;
 vec2 across=vec2(-slant.y,slant.x)/max(.000001,length(slant));
 gl_Position=projectionMatrix*eye;
 float focal=projectionMatrix[1][1];
 float zoom=filmHeight*focal*.5/max(.01,gl_Position.w);
 float w=zoom*(${width});
 float edge=(uv.x-.5)*(1.12+w);
 thread=vec2(edge,w);
 gl_Position.xy+=across*vec2(projectionMatrix[0][0]/focal,1.)*edge*2.*gl_Position.w/filmHeight;
`)
}
export const coverage=`
 float coverage=clamp(min(thread.y,.5*(1.12+thread.y)-abs(thread.x))/1.12,0.,1.);
`

export function followViewport(object){
 const viewport=new Vector4(),filmHeight=object.material.uniforms.filmHeight
 object.onBeforeRender=gl=>{filmHeight.value=gl.getCurrentViewport(viewport).w}
 return object
}
