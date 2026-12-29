uniform sampler2D emission,bloomTex;
uniform vec2 texel,pointer;
uniform bool overlay,hasBloom,emptyFrame;
uniform int background;
vec3 ground(vec2 uv){
  vec2 p=(uv-.5)*size;float falloff=exp(-3.*dot(uv-.5,uv-.5));
  if(background==1)return vec3(0.);
  if(background==2){
    vec2 q=p/42.;float stripe=.5+.5*cos(6.283*(q.y+.3*sin(q.x*.67+q.y*.36)+.45*sin(q.x*.45+q.y*.86)));
    return mix(vec3(.027,.08,.135),vec3(.21,.45,.61),stripe*.44+.3*falloff)+.16*pow(stripe,16.);
  }
  vec2 d=mod(p+13.,26.)-13.; float dotGrid=1.-smoothstep(.38,1.24,length(d));
  vec2 crossP=abs(mod(p+104.,208.)-104.);
  float crossMark=(1.-smoothstep(.25,.85,min(crossP.x,crossP.y)))*(1.-smoothstep(3.,4.,max(crossP.x,crossP.y)));
  return vec3(.024,.029,.04)+vec3(.029,.034,.046)*falloff+(.055+.054*falloff)*dotGrid+crossMark*.077;
}
void main(){
  if(emptyFrame){gl_FragColor=overlay?vec4(0.):vec4(ground(vUv),1.);return;}
  vec4 src=texture2D(emission,vUv);vec3 blur=hasBloom?texture2D(bloomTex,vUv).rgb:vec3(0);
  vec2 delta=vec2(0.);
  if(!overlay && warp>0. && src.a!=0. && abs(src.a-((mode==2||mode==3)?1.:0.))>.00001){vec2 d=texel*2.;
    delta=vec2(texture2D(emission,vUv+vec2(d.x,0)).a-texture2D(emission,vUv-vec2(d.x,0)).a,texture2D(emission,vUv+vec2(0,d.y)).a-texture2D(emission,vUv-vec2(0,d.y)).a);
    if(mode==0||mode==4)delta+=src.a*(noise(vUv*size*.081-clock*2.)-.5)*.6;
    delta=clamp(delta,-1.5,1.5)*warp*16./size;
  }
  vec3 hdr=max(vec3(0.),src.rgb*amount+glow*amount*blur*(mode==0?.66:.51));
  vec3 light=1.-exp(-hdr);
  float a=max(light.r,max(light.g,light.b));
  if(overlay){
    vec2 pt=vec2(vUv.x,1.-vUv.y)*size-pointer;
    // Optical clearance only; Windows input does not depend on alpha.
    gl_FragColor=vec4(light,a)*smoothstep(8.,22.,length(pt));return;
  }
  vec3 bg=ground(vUv+delta);
  gl_FragColor=vec4(light+bg*(1.-light),1.);
}
