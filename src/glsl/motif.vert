attribute vec4 place,style;
uniform vec2 size;
varying vec2 vUv;
varying vec3 motif;
void main(){
  float c=cos(style.x),s=sin(style.x);
  vec2 p=place.xy+mat2(c,s,-s,c)*(position.xy*place.zw);
  gl_Position=vec4((p/size*2.-1.)*vec2(1.,-1.),0.,1.);
  vUv=position.xy;
  motif=style.yzw;
}
