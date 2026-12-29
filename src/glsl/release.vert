uniform vec3 releaseMark;
uniform vec2 size;
varying vec2 vUv;
void main(){
  vUv=position.xy;
  vec2 p=releaseMark.xy+position.xy*64.;
  gl_Position=vec4((p/size*2.-1.)*vec2(1,-1),0.,1.);
}
