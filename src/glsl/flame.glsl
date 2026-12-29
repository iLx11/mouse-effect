void main(){
 vec2 p=vUv*size;
 vec4 state=texture2D(field,vUv);
 if(state.r+state.a<.001){gl_FragColor=vec4(0);return;}
 vec2 f=(p-vec2(0,clock*178.))*vec2(.033,.017);
 float n=fbm(f+vec2(fbm(f*.67+clock*1.4)*3.,clock*.7));
 float grain=fbm(f*2.2+vec2(n*4.,clock*2.));
 vec4 a=texture2D(field,vUv+vec2(n-.5,grain-.5)*24.*thickness/size);
 float burn=max(0.,mix(a.r,state.r,.22)*(1.36-grain*.69)+(.52-n)*.86-.072);
 float soot=state.a*pow(grain,2.)*.64;
 float edge=smoothstep(.0,.08,state.r);
 vec3 coal=tint*tint*tint*vec3(1.,2.,2.);
 vec3 rgb=mix(coal,tint*1.8,smoothstep(.14,.64,burn))*burn*2.1;
 rgb+=vec3(1.,.81,.16)*pow(burn,3.)*1.12+vec3(1.,1.,.63)*pow(burn,6.)*.115;
 float curl=abs(n-grain*.54-.22);
 rgb+=tint*pow(max(0.,1.-curl*8.),4.)*burn*.6;
 rgb=rgb*edge+soot*vec3(.78,.72,.69);
 gl_FragColor=vec4(rgb,sat(state.r+state.a*.84)*(n+.52));
}
