void main(){
 vec4 a=texture2D(field,vUv);
 if(a.r<.008){gl_FragColor=vec4(0.);return;}
 vec2 p=vUv*size;
 float n=noise((p-a.gb*.09)*.021+clock*.73);
 float f=a.r*(.87+.22*n)+.19*a.a;
 float grad=max(fwidth(f),.004);
 float filaments=0.;
 for(int i=0;i<6;i++){
   float l=float(i);float target=.13+l*.218+.11*sin(l*61.+2.*clock+n*5.);
   float v=abs(f-target)/grad;
   filaments+=exp(-v*v*.56)*smoothstep(.22,.78,noise(p*.012+l*73.-clock));
 }
 float shock=pow(sat(f),3.)*.23;
 vec3 col=mix(tint,vec3(.93,1.,1.),.39)*(filaments*.82+shock*.48+f*.076);
 gl_FragColor=vec4(col*smoothstep(.01,.16,f),a.r*.95+filaments*.41);
}
