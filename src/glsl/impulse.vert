attribute vec4 impulse,velocity;
uniform vec2 size;
varying vec2 vUv;
varying vec4 drive;
void main(){vUv=position.xy;drive=velocity;gl_Position=vec4(2.*(impulse.xy+vUv*impulse.z)/size-1.,0.,1.);}
