varying vec3 normalView;
varying vec4 materialInfo;

void main(){
  float s=vUv.x,t=vUv.y,tier=materialInfo.x,seed=materialInfo.y;
  float alpha=materialInfo.z;
  float small=1.-smoothstep(55.,110.,materialInfo.w);
  vec3 ice=vec3(.31,1.24,1.93);
  vec3 n=normalize(normalView);
  float underside=1.-step(0.,n.z);
  n*=1.-2.*underside;
  float fresnel=sq(1.-n.z);
  vec3 key=vec3(-.53,.72,.448);
  float diffuse=sat(dot(n,key));
  float spec=pow(sat(dot(n,normalize(key+vec3(0.,0.,1.)))),24.);
  vec3 color;
  if(tier>3.5){
    float head=length(vec2(s,(t-.875)*8.));
    float bead=1.-smoothstep(.6,1.,head);
    float wire=(1.-smoothstep(.36,1.,abs(s)))*(1.-smoothstep(.68,.83,t));
    alpha*=max(bead,wire);
    color=mix(ice*1.26,vec3(4.,1.58,.32)+vec3(2.1)*exp(-head*head*5.),bead);
  }else if(tier>2.5){
    vec2 grains=vec2(s*10.,t*7.);
    float pearl=exp(-dot(fract(grains)-.5,fract(grains)-.5)*18.);
    color=mix(vec3(.16,1.32,1.42),vec3(.014,.11,.42),t*t)*(1.+pearl*1.7);
    color+=ice*(.54*diffuse+spec);
  }else if(tier<-.5){
    float mid=exp(-abs(s)*15.);
    float rim=smoothstep(.77,1.,abs(s));
    color=mix(vec3(.008,.058,.108),vec3(.03,.72,.74),t*t);
    color*=.35+diffuse+.39*step(0.,s);
    color+=ice*(.22*mid+.31*rim+.38*spec)*t;
  }else{
    float vein=s*(.57+.43*t)+.072*sin(3.8*t+seed*12.);
    float flutes=noise(vec2(vein*8.+seed*53.,t*1.97));
    float fibre=noise(vec2(vein*38.+flutes,t*3.));
    float sheen=sq(.5+.5*sin(vein*19.+flutes*3.+1.6*t));
    float margin=min(1.-abs(s),1.-t);
    float aa=clamp(fwidth(margin),.002,.08);
    float rim=exp(-margin/(.01+.48*aa));
    float contact=smoothstep(.02,.55,t);
    vec3 root=mix(vec3(.006,.02,.082),tint*.085,.38);
    vec3 silk=mix(tint,vec3(.024,.208,.96),.18);
    vec3 tip=mix(vec3(.28,.84,1.56),tint,.29);
    color=mix(root,silk,smoothstep(.16,.79,t));
    color=mix(color,tip,.85*smoothstep(.74,1.,t));
    float shade=.43+.134*tier+.23*seed+.27*contact;
    shade*=.14+.76*diffuse+.235*sheen+.23*flutes+.13*fibre;
    shade*=.4+.6*smoothstep(.38-.12*tier,.83-.08*tier,t);
    color*=shade*(1.-.56*underside);
    color+=ice*(spec*(.19+.4*flutes)+.092*fresnel+.075*sheen*fibre)*contact;
    color+=mix(ice,tint,.22)*(.32+.91*sheen)*exp(-sq((t-.24)*5.1))*(.18+.44*tier);
    color*=.38+.62*smoothstep(.0,.13,margin);
    color+=ice*rim*(.52+1.83*flutes)*(.22+.78*t);
    // Pinpricks fixed to the moving flutes. Thin them out on trail blooms.
    vec2 grid=vec2(vein*18.+seed*42.,t*20.)*(1.-.59*small);
    float star=hash(floor(grid));
    vec2 spot=fract(grid)-vec2(.35+.30*hash(floor(grid)+3.),.21+.57*hash(floor(grid)+7.));
    float dust=exp(-dot(spot,spot)*34.)*smoothstep(.63,.97,star)*smoothstep(.36,.91,t);
    vec3 glint=mix(vec3(.93,1.47,2.52),vec3(3.4,1.5,.34),step(.914,star));
    color+=glint*dust*(1.47+.67*sin(243.*star+clock*4.1));
    alpha*=smoothstep(0.,aa*.63,margin);
  }
  if(alpha<.01) discard;
  gl_FragColor=vec4(color*alpha,alpha);
}
