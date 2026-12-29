varying vec4 drive;
void main(){
 float r=dot(vUv,vUv);if(r>1.)discard;
 float k=exp(-4.5*r)*drive.z;
 if(mode==4){
   vec2 side=vec2(-drive.y,drive.x);float lateral=dot(side,vUv);
   vec2 roll=side*lateral*(.93+drive.w*1.2);
   gl_FragColor=vec4(k,(drive.xy-roll)*k,abs(lateral)*k+drive.w*k);
 }else if(mode==2||mode==3){gl_FragColor=vec4((1.-4.5*r)*k,k,drive.w*k,k);}
 else gl_FragColor=vec4(k,drive.x*k,drive.y*k,drive.w*k);
}
