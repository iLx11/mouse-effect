varying vec3 spark;
void main(){
 float d=length(vUv);float alpha=spark.x*(1.-smoothstep(.44,1.,d));
 vec3 c=(tint*1.7+vec3(1.,.72,.28)*spark.x*spark.y)*1.47;
 if(mode==1){c=spark.y>.26?vec3(3.61,1.61,.49):tint*2.15;alpha*=1.-.74*abs(vUv.y);}
 if(mode==2||mode==3)c=tint*.65+pow(sat(1.-length(vUv+vec2(.21,.2))),5.)*vec3(2.8)+vec3(.29)*smoothstep(.48,.75,d);
 if(mode==4)c=tint*.56+vec3(.25);
 if(mode==5)alpha*=step(abs(vUv.y),1.-abs(vUv.x));
 gl_FragColor=vec4(c*alpha,alpha*.45);}
