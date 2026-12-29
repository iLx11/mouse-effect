attribute vec4 trail;
varying vec2 vUv;
varying vec2 strike;
uniform vec2 size;
void main(){vUv=trail.xy;strike=trail.zw;gl_Position=vec4((position.xy/size*2.-1.)*vec2(1,-1),0.,1.);}
