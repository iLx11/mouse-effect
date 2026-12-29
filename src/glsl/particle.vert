attribute vec4 birth,travel;
uniform vec2 size;
uniform float clock,life;
uniform int mode;
varying vec2 vUv;
varying vec3 spark;
void main(){
 float t=max(0.,clock-birth.z);float u=t/(travel.w*life);
 if(u>1.){gl_Position=vec4(-3,-3,0,1);return;}
 vec2 vel=travel.xy;float drag=mode==2?1.2:2.7;
 float gravity=mode==0?-105.:mode==2?820.:mode==4?0.:208.;
 vec2 p=birth.xy+vel*(1.-exp(-drag*t))/drag+vec2(sin(t*12.+birth.w*78.)*t*16.,.5*gravity*t*t);
 vec2 dir=normalize(vel*exp(-drag*t)+vec2(.0001,gravity*t));
 if(mode==5){float theta=birth.w*6.283+t*(8.+birth.w*23.);dir=vec2(cos(theta),sin(theta));}
 float r=travel.z*(1.-u*u);
 if(mode==1)r*=1.62;
 float h=mode==2?r*1.35:(mode==5?6.5:3.)*r+length(vel)*.009;
 p+=dir*position.x*h+vec2(-dir.y,dir.x)*position.y*r;
 vUv=position.xy;spark=vec3(1.-u,birth.w,r);gl_Position=vec4((2.*p/size-1.)*vec2(1,-1),0.,1.);
}
