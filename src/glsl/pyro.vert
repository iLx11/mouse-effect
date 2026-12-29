attribute vec4 launch,burn,style;
uniform vec2 size;
varying vec2 vUv;
varying vec4 fuse;
void main(){
  float age=burn.x, gravity=burn.y;
  float portion=position.x*.5+.5;
  float t=max(0.,age-burn.z)*(1.-portion)+age*portion;
  float loss=exp(-3.7*t);
  vec2 p=launch.xy+launch.zw*(1.-loss)+vec2(0.,gravity*t*t);
  vec2 tangent=normalize(launch.zw*(3.7*loss)+vec2(.0001,2.*gravity*t));
  p+=tangent*(portion*portion*burn.w*1.54);
  p+=vec2(-tangent.y,tangent.x)*position.y*burn.w*2.91;
  vUv=vec2(portion,position.y);
  fuse=vec4(style.xyz,t);
  gl_Position=vec4((p/size*2.-1.)*vec2(1.,-1.),0.,1.);
}
