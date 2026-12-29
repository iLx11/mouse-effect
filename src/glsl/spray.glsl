
varying vec3 motif;
void main(){
  vec2 p=vUv;
  float k=motif.x,u=motif.y;
  if(motif.z<.5){
    float r=length(p*vec2(1.,1.19-.41*p.x));
    float a=(1.-smoothstep(.74,.99,r))*k;
    float lit=1.-smoothstep(.07,.63,length(p-vec2(.35,-.24)));
    gl_FragColor=vec4(a*(tint*.31+vec3(.72,.83,1.1)*smoothstep(.32,.71,r)+lit*2.24),a*.45);
  }else if(motif.z<1.5){
    // A spray of tiny torn droplets. Distort and advect in the local jet.
    float r=length(p);
    vec2 q=p*vec2(5.,4.)+u*vec2(-.9,.4);
    float n=noise(q+noise(q*2.)*.8);
    float bubble=lace(n-.69,.09)*smoothstep(.45,.83,n)+smoothstep(.64,.8,n);
    float v=k*(1.-smoothstep(.16,1.,r));
    gl_FragColor=vec4((tint+.6)*bubble*v,bubble*v*.47);
  }else{
    float a=atan(p.y,p.x)+3.141593;
    float t=fract((a+u*2.6)*.159155);
    float width=sin(3.14159*t);
    float z=(.796-length(p)-.103*cos(t*5.5))/(.14+width*.36)+.49;
    gl_FragColor=surge(t*1110.,z,u,k*smoothstep(.0,.24,width)*(1.-smoothstep(.94,1.,length(p))));
  }
}
