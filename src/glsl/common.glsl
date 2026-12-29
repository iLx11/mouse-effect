varying vec2 vUv;
uniform float clock,stepTime,life,span,amount,thickness,glow,warp;
uniform vec3 tint;
uniform int mode,detail;
uniform vec2 size,cell;
uniform sampler2D field;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){mat2 m=mat2(1.62,1.23,-1.23,1.62);float a=noise(p);p=m*p+23.4;a+=.51*noise(p);p=m*p+51.;a+=.255*noise(p);if(detail>0)a+=.125*noise(m*p);return a*.535;}
