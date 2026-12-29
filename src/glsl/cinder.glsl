
varying vec3 motif;
void main(){
  if(motif.z>.5){
    float x=.5+.5*vUv.x;
    float w=.2+.76*sin(3.14159*x);
    float y=(vUv.y-.18*sin(5.*x+motif.y*16.))/w;
    gl_FragColor=fault(x*280.+726.*motif.y,y,.1+.52*x,motif.x*smoothstep(.0,.21,x)*(1.-smoothstep(.57,1.,x)));
  }else{
    float d=abs(vUv.y)+abs(vUv.x)*.75;
    float emission=(1.-smoothstep(.24,.86,d))*motif.x;
    gl_FragColor=vec4((tint*1.9+vec3(1.,.65,.36)*motif.y)*emission,emission*.13);
  }
}
