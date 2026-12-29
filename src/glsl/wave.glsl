vec2 slope(){return vec2(texture2D(field,vUv+vec2(cell.x,0)).r-texture2D(field,vUv-vec2(cell.x,0)).r,texture2D(field,vUv+vec2(0,cell.y)).r-texture2D(field,vUv-vec2(0,cell.y)).r);}
void main(){
 vec4 a=texture2D(field,vUv);vec2 g=slope();float wave=length(g);
 if(wave+abs(a.r)+a.b<.001){gl_FragColor=vec4(0.,0.,0.,1.);return;}
 vec2 p=vUv*size;
 float n=fbm(p*.078+g*2.-clock*1.52);
 vec3 N=normalize(vec3(g*2.4+(.48-n)*a.b,1.));
 vec3 R=reflect(vec3(0,0,-1),N);
 float shine=pow(sat(dot(R,normalize(vec3(-.47,.57,.86)))),26.);
 float sky=smoothstep(.12,.9,R.y)*.43+smoothstep(.72,1.,R.x)*.32;
 sky*=.66+.55*n;
 float fres=pow(1.-N.z,1.7);
 float foam=smoothstep(.39,.8,n+abs(a.a)*.8)*a.b;
 vec3 rgb=(tint*1.6+vec3(.015,.056,.072))*(sat(wave)*.51+sky+fres*.3+a.b*.28);
 rgb+=vec3(.68,.94,1.)*(shine*1.75+foam*.93+fres*.2+abs(a.a)*.46);
 gl_FragColor=vec4(rgb*sat(wave*37.+a.b*6.),1.+a.r);
}
