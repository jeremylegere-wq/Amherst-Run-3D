import * as T from 'three'
import {chooseSamples,type RenderQuality} from './quality.ts'

export type VisualStyle='fidelity'|'natural'|'cinematic'|'retro'
export const visualStyle=(value:unknown):VisualStyle=>value==='fidelity'||value==='natural'||value==='retro'||value==='cinematic'?value:'fidelity'
/** Dimensions are in drawing-buffer pixels, not CSS pixels. Never upscale small displays. */
export function presentationSize(width:number,height:number,style:VisualStyle):[number,number]{
 const w=Math.max(1,Math.floor(width)),h=Math.max(1,Math.floor(height))
 const scale=style==='natural'?1:style==='retro'?Math.min(1,800/w,360/h):style==='fidelity'?Math.min(1,2560/w,1440/h):Math.min(1,1600/w,900/h)
 return [Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale))]
}
const vertex=`
 varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const fragment=`
 uniform sampler2D worldColor,worldDepth;
 uniform vec2 resolution;
 uniform mat4 inverseProjection;
 uniform float projectionScale,retro,fidelity;
 varying vec2 vUv;
 vec2 safeUV(vec2 uv){return clamp(uv,.5/resolution,1.-.5/resolution);}
 float depthAt(vec2 uv){return texture2D(worldDepth,safeUV(uv)).r;}
 vec3 positionAt(vec2 uv,float depth){
  vec4 p=inverseProjection*vec4(safeUV(uv)*2.-1.,depth*2.-1.,1.);
  return p.xyz/p.w;
 }
 vec3 colorAt(vec2 uv){return texture2D(worldColor,safeUV(uv)).rgb;}
 float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 vec3 neighbor(vec2 uv){return positionAt(uv,depthAt(uv));}
 vec2 direction(int i){
  float a=float(i)*.78539816339;return vec2(cos(a),sin(a));
 }
 // Ordered 4x4 threshold: fixed in source-pixel coordinates, not time or camera pose.
 float bayer(vec2 pixel){
  vec2 p=mod(floor(pixel),4.);
  vec2 lo=mod(p,2.),hi=floor(p*.5);
  float a=2.*lo.x+3.*lo.y-4.*lo.x*lo.y;
  float b=2.*hi.x+3.*hi.y-4.*hi.x*hi.y;
  return (4.*a+b+.5)/16.-.5;
 }
 void main(){
  vec2 uv=retro>.5?(floor(vUv*resolution)+.5)/resolution:vUv,px=1./resolution;
  vec3 c=colorAt(uv);
  float d=depthAt(uv);
  if(d<.999999){
   vec3 p=positionAt(uv,d);
   float distanceToCamera=max(1.,-p.z);
   // Select the closer of each pair to avoid constructing normals across silhouettes.
   vec3 left=p-neighbor(uv-vec2(px.x,0.)),right=neighbor(uv+vec2(px.x,0.))-p;
   vec3 down=p-neighbor(uv-vec2(0.,px.y)),up=neighbor(uv+vec2(0.,px.y))-p;
   vec3 tx=dot(left,left)<dot(right,right)?left:right;
   vec3 ty=dot(down,down)<dot(up,up)?down:up;
   vec3 n=cross(tx,ty);n/=max(length(n),.00001);
   if(dot(n,-p)<0.)n=-n;
   float sum=0.;
   float radius=clamp(1.55*resolution.y*projectionScale/distanceToCamera,2.,17.);
   for(int i=0;i<16;i++){
    if(i>=8&&fidelity<.5)break;
    float angle=float(i)*.78539816339+(i>=8?.392699:0.);
    vec2 dir=vec2(cos(angle),sin(angle));
    vec2 suv=uv+dir*radius*px*(i>=8?.38:(mod(float(i),2.)<.5?.58:1.));
    float sd=depthAt(suv);
    if(sd<.999999){
     vec3 delta=positionAt(suv,sd)-p;
     float len=length(delta);
     sum+=max(dot(n,delta/max(len,.0001))-.13,0.)*(1.-smoothstep(.45,1.9,len))*smoothstep(.04,.18,len);
    }
   }
   float fade=1.-smoothstep(55.,105.,distanceToCamera);
   c*=1.-clamp(sum*(fidelity>.5?.25:.31),0.,fidelity>.5?.48:retro>.5?.30:.37)*fade;
   if(retro>.5){
    // Restrained foreground contour; distance gate prevents outlining the entire horizon.
    float edge=max(max(left.z,-right.z),max(down.z,-up.z));
    c*=1.-.13*smoothstep(.35,1.5,edge)*fade;
   }
  }
  if(retro<.5){
   vec3 a=colorAt(uv+vec2(px.x,0.)),b=colorAt(uv-vec2(px.x,0.));
   vec3 e=colorAt(uv+vec2(0.,px.y)),f=colorAt(uv-vec2(0.,px.y));
   float range=max(max(luma(a),luma(b)),max(luma(e),luma(f)))-min(min(luma(a),luma(b)),min(luma(e),luma(f)));
   // Very small edge softening, not a blur of the whole frame.
   c=mix(c,(a+b+e+f)*.25,.13*smoothstep(.18,.65,range));
   if(fidelity>.5)c=max(vec3(0.),c+(c-(a+b+e+f)*.25)*.105*(1.-smoothstep(.12,.48,range)));
   vec3 glow=vec3(0.);
   for(int i=0;i<4;i++){
    vec3 s=colorAt(uv+direction(i*2)*px*4.);
    glow+=s*clamp((luma(s)-.78)*.45,0.,.25);
   }
   c+=glow*(fidelity>.5?.21:.15);
   float light=1.-exp(-max(luma(c),0.));
   c*=mix(vec3(.94,.99,1.055),vec3(1.05,1.015,.96),light);
   c*=1.-(fidelity>.5?.075:.15)*smoothstep(.21,.68,length(vUv-.5));
   if(fidelity>.5){float y=luma(c);c=mix(vec3(y),c,1.045);c*=mix(.86,1.07,smoothstep(.04,.72,y));}
  }else{
   c=mix(vec3(luma(c)),c,1.11)*vec3(1.025,1.,.965);
  }
  gl_FragColor=vec4(max(c,0.),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  if(retro>.5){
   vec3 rgb=clamp(gl_FragColor.rgb,0.,1.);
   gl_FragColor.rgb=floor(rgb*31.+.5+bayer(uv*resolution))/31.;
  }
 }
`
export type RenderMetrics={width:number;height:number;triangles:number;calls:number;postprocess:boolean;hdr:boolean;samples:number}
/** A single reusable, depth-aware offscreen pass; the DOM HUD is always native resolution. */
export class Presentation {
 private target?:T.WebGLRenderTarget
 private filterStyle?:VisualStyle
 private buffer=new T.Vector2()
 private screen=new T.Scene()
 private camera=new T.Camera()
 private material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,depthWrite:false,depthTest:false,toneMapped:true,uniforms:{worldColor:{value:null},worldDepth:{value:null},resolution:{value:new T.Vector2()},inverseProjection:{value:new T.Matrix4()},projectionScale:{value:1},retro:{value:0},fidelity:{value:0}}})
 private mesh=new T.Mesh(new T.PlaneGeometry(2,2),this.material)
 readonly hdr:boolean
 private supportedSamples:number[]
 private quality:RenderQuality='high'
 get samples(){return chooseSamples(this.supportedSamples,this.quality)}
  private renderer:T.WebGLRenderer
 constructor(renderer:T.WebGLRenderer){this.renderer=renderer;this.hdr=renderer.extensions.has('EXT_color_buffer_float')
  const gl=renderer.getContext() as WebGL2RenderingContext,counts=(format:number):number[]=>Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)??[])
  const colorCounts=counts(this.hdr?gl.RGBA16F:gl.RGBA8),depthCounts=counts(gl.DEPTH_COMPONENT24)
  this.supportedSamples=colorCounts.filter(n=>depthCounts.includes(n))
  this.mesh.frustumCulled=false;this.screen.add(this.mesh)}
 setQuality(q:RenderQuality){if(this.quality!==q){this.quality=q;this.release()}}
 private release(){this.target?.dispose();this.target=undefined;this.filterStyle=undefined}
 render(scene:T.Scene,camera:T.PerspectiveCamera,style:VisualStyle):RenderMetrics{
  const r=this.renderer; r.getDrawingBufferSize(this.buffer)
  const [width,height]=presentationSize(this.buffer.x,this.buffer.y,style)
  if(style==='natural'){this.release();r.setRenderTarget(null);r.render(scene,camera);return {width,height,triangles:r.info.render.triangles,calls:r.info.render.calls,postprocess:false,hdr:false,samples:0}}
  if(!this.target||this.filterStyle!==style){
   this.release()
   const filter=style==='retro'?T.NearestFilter:T.LinearFilter
   this.target=new T.WebGLRenderTarget(width,height,{minFilter:filter,magFilter:filter,type:this.hdr?T.HalfFloatType:T.UnsignedByteType,colorSpace:T.LinearSRGBColorSpace,generateMipmaps:false,depthBuffer:true,stencilBuffer:false,samples:style==='cinematic'||style==='fidelity'?this.samples:0,depthTexture:new T.DepthTexture(width,height,T.UnsignedIntType)})
   this.filterStyle=style
  }else if(this.target.width!==width||this.target.height!==height)this.target.setSize(width,height)
  const u=this.material.uniforms;u.worldColor.value=this.target.texture;u.worldDepth.value=this.target.depthTexture;u.resolution.value.set(width,height);u.inverseProjection.value.copy(camera.projectionMatrixInverse);u.projectionScale.value=camera.projectionMatrix.elements[5]*.5;u.retro.value=style==='retro'?1:0;u.fidelity.value=style==='fidelity'?1:0
  r.setRenderTarget(this.target);r.render(scene,camera)
  const {triangles,calls}=r.info.render
  r.setRenderTarget(null);r.render(this.screen,this.camera)
  return {width,height,triangles:triangles+r.info.render.triangles,calls:calls+r.info.render.calls,postprocess:true,hdr:this.hdr,samples:this.target.samples}
 }
 dispose(){this.release();this.mesh.geometry.dispose();this.material.dispose()}
}

