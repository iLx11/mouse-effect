attribute vec4 ends,energy;
uniform vec2 size;
varying vec2 vUv;
varying vec4 arc;
void main(){vec2 line=ends.zw-ends.xy;float len=max(.001,length(line));vec2 u=line/len;
  vec2 v=vec2(-u.y,u.x);float r=energy.x*6.+2.;vec2 d=vec2(position.x*(len*.5+r),position.y*r);
  vec2 p=(ends.xy+ends.zw)*.5+u*d.x+v*d.y;
  vUv=d;arc=vec4(len*.5,energy.xyz);gl_Position=vec4((p/size*2.-1.)*vec2(1,-1),0,1);}
