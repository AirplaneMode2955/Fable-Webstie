/* Retro Open scenery. Paints the world behind the pixel golfer with WebGL2: real cliffs, light, haze, moving water.
   It shares the game's camera exactly, so a spot on the ground here is the same spot the ball lands on.
   Scenic.make(canvas) returns null when the browser cannot do it, and the game draws its own pixel world instead. */
(function(){
"use strict";
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;

/* one palette per theme. liq: 0 water, 1 lava, 2 swamp, 3 clouds, 4 river gorge, 5 city, 6 ocean. land: what stands on the horizon. */
const base={top:'#3d7fcc',hor:'#cbe2ef',haze:'#c4dbe6',sun:[1.25,1.18,1.02],amb:[.42,.47,.6],L:[.55,.35,.55],rough:['#2f4d1e','#5a7030'],deep:'#22391a',fw:'#3f8224',green:'#5cab36',sand:'#eed7a4',rock:['#57442f','#b59a70','#d6bf94'],liq:0,deepc:'#0b3a5c',shal:'#2c8590',land:0,lc:['#3f5f3a','#6f7f86'],snow:0,cloud:.75,fog:.0013,depth:1.6,level:.7,scrub:0};
const red={top:'#3f74b8',hor:'#f6cda4',haze:'#e8bd98',sun:[1.42,1.14,.84],rough:['#845940','#b28462'],deep:'#7c4d36',scrub:.8,rock:['#74290f','#dc7540','#edb37c'],land:2,lc:['#a64a28','#d98a58'],fog:.0012,shal:'#3b8c86',deepc:'#15535c'};
const P=[
  {},
  {...red},
  {top:'#31295f',hor:'#ffb27c',haze:'#b98391',sun:[1.35,.86,.62],amb:[.42,.38,.58],L:[.7,.55,.24],rough:['#2c4a2c','#56683a'],deep:'#1f3828',fw:'#3a7338',green:'#569a48',land:1,lc:['#4a3a60','#8a5c78'],snow:.55,stars:.5,deepc:'#2a2f5c',shal:'#7a5c80',cloud:.9},
  {land:1,lc:['#4f6249','#7d8794'],snow:1,rough:['#3f5a26','#7c8a3a'],deep:'#2f4a22',top:'#2f74c8'},
  {top:'#4c8cd8',hor:'#f2f1ec',haze:'#e4e8ec',rough:['#e6e0d4','#f7f3ea'],deep:'#ddd6ca',land:1,lc:['#7d7fa0','#a3a3bd'],snow:.25,deepc:'#b0647c',shal:'#e39ab0',sun:[1.12,1.08,1],amb:[.5,.52,.6],fog:.0010,crack:1},
  {...red,rough:['#7d4a34','#aa7050'],lc:['#8c3219','#cf6a3c'],land:3},
  {top:'#4c86c4',hor:'#e6f0f6',haze:'#d8e5ee',rough:['#dfe9f3','#fbfdff'],deep:'#c9d8e8',land:1,lc:['#7e8fa8','#a9b6c8'],snow:1.4,sun:[1.12,1.08,1.02],amb:[.5,.55,.66],sand:'#cdbb92'},
  {top:'#170a18',hor:'#d2521f',haze:'#7c3222',sun:[1.3,.72,.42],amb:[.5,.3,.32],L:[.5,.6,.3],rough:['#2c2328','#4b3e42'],deep:'#241c20',rock:['#1c1418','#473840','#6b5458'],fw:'#4f8a2e',land:4,lc:['#241a20','#4c3438'],liq:1,depth:18,level:16,deepc:'#8a1c06',shal:'#ff9a2c',cloud:1.1,fog:.0022,sand:'#8c7f78'},
  {top:'#2f6c66',hor:'#e2e4ae',haze:'#a9c39a',sun:[1.2,1.15,.86],rough:['#1c4a20','#3c7a30'],deep:'#133a1a',fw:'#3f8f2c',rock:['#3d4634','#8a9270','#a9b284'],land:5,lc:['#1f4c30','#3c6c44'],liq:2,depth:2,level:1,deepc:'#2c3f1c',shal:'#6d7f35',fog:.0026},
  {top:'#4a70d4',hor:'#ffe9dc',haze:'#f4eefa',rough:['#357f38','#5da548'],deep:'#2f7434',rock:['#6d5480','#b79ac4','#e0c8e4'],liq:3,depth:46,level:40,deepc:'#9fabdf',shal:'#f3f1fa',land:6,lc:['#cdd2f2','#ffffff'],fog:.0010},
  {top:'#020208',hor:'#07070f',haze:'#0c0c16',sun:[1.35,1.33,1.28],amb:[.10,.11,.15],L:[.75,.25,.34],rough:['#6c6c72','#a2a2a8'],deep:'#5c5c63',sand:'#55555c',fw:'#4a9a6a',green:'#62bd80',land:7,lc:['#6a6a72','#9a9aa2'],cloud:0,stars:1,fog:.0002,earth:1},
  {...red,rough:['#80513a','#ad7a58'],liq:4,deepc:'#1d5c60',shal:'#4f8f86',land:3,lc:['#99401f','#d67c4c'],top:'#3a62b0',hor:'#ffd2a0',haze:'#e2ad88',fog:.0006},
  {top:'#080620',hor:'#a8327c',haze:'#3c1850',sun:[.75,.6,1.1],amb:[.42,.36,.7],rough:['#34344a','#50526a'],deep:'#2a2a40',fw:'#2f8c6c',green:'#48cc92',rock:['#14122c','#2b2850','#5a54a0'],liq:5,depth:150,level:150,deepc:'#0a0820',shal:'#ffb84c',land:8,lc:['#12102a','#2b2658'],stars:.6,cloud:.5,fog:.0024},
  {top:'#48667f',hor:'#d5dfdc',haze:'#b4c4c8',sun:[.92,.93,.92],amb:[.5,.55,.62],rough:['#3c5730','#69794a'],deep:'#33502f',rock:['#33363c','#7b8080','#a2a69f'],liq:6,depth:30,level:28,deepc:'#123c52',shal:'#2e7f86',land:9,cloud:1.2,fog:.0024},
  {liq:6,depth:30,level:28,land:9,deepc:'#08406a',shal:'#1f9a9c',top:'#3a80d0',hor:'#d3e8f2',haze:'#c9dfe9',rough:['#33531f','#667a34']},
  {top:'#38548f',hor:'#ffc68c',haze:'#e9b394',sun:[1.5,1.02,.66],amb:[.44,.42,.58],L:[.35,.75,.26],rough:['#3c5220','#7c7a36'],deep:'#33481f',fw:'#4c8428',liq:6,depth:30,level:28,land:9,deepc:'#17395f',shal:'#3f8c92',cloud:1}
].map(p=>({...base,...p}));

const VS=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const HEAD=`#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D NT;uniform vec3 TOP,HOR,HAZE,SUN,AMB,L,LC0,LC1;uniform float CLOUD,STARS,SNOW,EARTH;uniform int LAND;
vec4 N(vec2 p){return texture(NT,p);}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
`;
/* the far world, painted once per hole into a strip that wraps around the horizon */
const PANO=HEAD+`uniform vec2 R;uniform float SEED;out vec4 o;
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fb(vec2 p){float a=0.,k=.5;for(int i=0;i<6;i++){a+=k*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;k*=.5;}return a;}
float rg(vec2 p){float a=0.,k=.5,w=1.;for(int i=0;i<6;i++){float v=1.-abs(n(p)*2.-1.);v*=v*w;w=clamp(v*1.6,0.,1.);a+=k*v;p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;k*=.5;}return a;}
float H(vec2 p){vec2 q=p/1000.+SEED;float d=length(p),e=smoothstep(900.,2600.,d);
 if(LAND==0)return e*(fb(q*.7)*620.+rg(q*.5+4.)*smoothstep(2600.,6000.,d)*1200.-120.);
 if(LAND==1)return e*(rg(q*.42)*2300.*(.45+.55*smoothstep(1500.,5200.,d))-260.);
 if(LAND==2||LAND==3){float m=fb(q*(LAND==2?.55:.6)),lo=LAND==2?.52:.49,v=smoothstep(lo,lo+.03,m)*.5+smoothstep(lo+.06,lo+.08,m)*.3+smoothstep(lo+.12,lo+.135,m)*.2;return smoothstep(1500.,3000.,d)*v*(LAND==2?900.:1250.)+e*(fb(q*4.)*90.-50.);}
 if(LAND==4){float a=length(p-vec2(1400.,5200.))/3600.;float c=max(0.,1.-a);return e*(rg(q*.6)*800.-200.)+c*c*2900.*step(.12,a)+(a<.12?2200.:0.);}
 if(LAND==5)return e*(fb(q*1.1)*1500.*smoothstep(.35,.6,fb(q*.5+7.))+fb(q*9.)*110.-60.);
 if(LAND==6)return e*(pow(fb(q*.9),1.5)*1700.-260.);
 if(LAND==7)return e*(fb(q*.7)*760.+rg(q*1.6)*120.-260.);
 if(LAND==9)return smoothstep(-.12,-.55,p.x/d)*e*(fb(q*.8)*900.+60.)*smoothstep(.9,-.4,p.y/d+.1)-20.;
 return -20.;}
vec3 sky(vec3 r){float t=clamp(r.z*2.1,0.,1.);vec3 c=mix(HOR,TOP,1.-pow(1.-t,1.7));float s=max(dot(r,normalize(L)),0.);
 if(STARS>0.){vec2 g=vec2(atan(r.x,r.y)*190.,r.z*230.);vec2 i=floor(g);float k=h1(i);c+=step(.985,k)*smoothstep(.42,.05,length(fract(g)-.5))*STARS*smoothstep(.02,.3,r.z)*(.4+k*.0+.6*h1(i+9.));}
 if(EARTH>0.){vec3 e=normalize(vec3(.25,1.,.36));float a=acos(clamp(dot(r,e),-1.,1.))/.085;if(a<1.){vec3 q=vec3((r.xy-e.xy)/.085,0.);float z=sqrt(1.-a*a);vec3 nn=normalize(vec3((r.x-e.x)/.085,(r.z-e.z)/.085,z));float ld=smoothstep(.48,.56,fb(nn.xy*2.4+3.)),cl=smoothstep(.5,.7,fb(nn.xy*vec2(2.,4.)+9.));vec3 b=mix(vec3(.05,.2,.55),vec3(.2,.42,.16),ld);b=mix(b,vec3(1.),cl*.85);c=b*(.06+1.1*max(dot(nn,normalize(vec3(.8,.3,.45))),0.))+vec3(.2,.45,1.)*pow(a,6.)*.35;}else c+=vec3(.15,.35,.9)*exp(-(a-1.)*9.)*.5;}
 c+=SUN*(pow(s,10.)*.16+pow(s,120.)*.25+smoothstep(.99935,.9996,s)*1.4)*(EARTH>0.?.7:1.);
 if(CLOUD>0.&&r.z>.004){vec2 q=r.xy/(r.z+.10)*.8+SEED;float a=fb(q*1.3),b=fb(q*1.3+normalize(L).xy*.09),m=smoothstep(.50,.78,a)*smoothstep(.0,.13,r.z);vec3 w=mix(HOR*.92+.03,vec3(1.),.55)*(1.+clamp((a-b)*2.4,-.32,.28));w=mix(w,w*SUN/1.2,.5);c=mix(c,w,clamp(m*CLOUD,0.,.95));}
 return c;}
void main(){vec2 u=gl_FragCoord.xy/R;float a=(u.x-.5)*6.2831853;vec3 r=normalize(vec3(sin(a),cos(a),u.y*.72-.03));vec3 c=sky(r);
 if(LAND==8){float g=900.;for(int k=0;k<4;k++){float f=float(k),w=.05-.009*f,i=floor(a/w+f*.37),q=h1(vec2(i,f*7.+SEED)),hh=(.05+.42*q*q)*(1.-f*.13);if(r.z/length(r.xy)<hh){float x=fract(a/w+f*.37),y=r.z/length(r.xy);if(x>.06){vec3 b=mix(LC0,HOR,.10+.16*(3.-f)*.6);vec2 cell=vec2(floor(x*9.),floor(y*170.));float on=step(.58,h1(cell+i*13.+f))*step(.25,fract(x*9.))*step(.3,fract(y*170.));b+=on*mix(vec3(1.,.72,.35),mix(vec3(.3,.8,1.),vec3(1.,.35,.75),h1(vec2(i,3.))),h1(vec2(i,f+1.)))*.75;b+=smoothstep(.006,0.,abs(y-hh+.004))*vec3(.4,.8,1.)*step(.6,q);if(f>=0.)c=b;}}}
 }
 else if(r.z<.62){float t=900.,pt=t;bool hit=false;for(int i=0;i<150;i++){vec3 p=r*t;p.z+=12.;float g=p.z-H(p.xy);if(g<0.){hit=true;break;}pt=t;t+=max(g*.42,t*.007);if(t>15000.||p.z>2700.)break;}
  if(hit){for(int i=0;i<7;i++){float m=(t+pt)*.5;if(m*r.z+12.<H(r.xy*m))t=m;else pt=m;}
   vec2 p=r.xy*t;float e=t*.0022+1.5,h=H(p);vec3 nn=normalize(vec3(H(p-vec2(e,0))-H(p+vec2(e,0)),H(p-vec2(0,e))-H(p+vec2(0,e)),2.*e));float st=nn.z,k=fb(p*.012),z=h;
   vec3 m=mix(LC0,LC1,smoothstep(.75,.35,st)*.8+(k-.5)*.6);
   if(LAND==2||LAND==3){float b=fb(vec2(z*.02,p.x*.0004+3.));m=mix(LC0,LC1,smoothstep(.3,.7,b))*(.72+.5*fb(vec2(z*.05,(p.x-p.y)*.006)));m=mix(m,vec3(.36,.36,.22),smoothstep(.8,.95,st)*.45);}
   if(LAND==1||LAND==0){m=mix(m,vec3(.13,.24,.13),smoothstep(.55,.8,st)*(1.-smoothstep(500.,900.,z))*.7);float s=smoothstep(1050.-420.*SNOW,1350.-420.*SNOW,z+(k-.5)*700.)*smoothstep(.42,.62,st+.12*SNOW)*min(SNOW,1.);m=mix(m,vec3(.95,.97,1.),s);}
   if(LAND==5||LAND==9)m*=.6+.9*fb(p*.05);
   if(LAND==4)m+=vec3(1.4,.35,.05)*smoothstep(.62,.72,fb(vec2(atan(p.x-1400.,p.y-5200.)*9.,z*.0016)))*smoothstep(700.,2300.,z)*.9;
   if(LAND==6)m=vec3(1.);
   float d=max(dot(nn,normalize(L)),0.);vec3 q=m*(AMB*(LAND==6?1.35:1.)*(.7+.3*st)+SUN*d);float fg=1.-exp(-t*(EARTH>0.?0.:LAND==1?.00011:.00016)*(1.+EARTH));c=mix(q,mix(HOR,HAZE,.5),clamp(fg,0.,.92));}}
 c=mix(mix(HAZE,HOR,.35),c,smoothstep(-.004,LAND==8?.02:LAND==9?.008:.05,r.z/length(r.xy))*.75+.25*smoothstep(-.002,.002,r.z));
 o=vec4(pow(clamp(c,0.,1.),vec3(.95)),1.);}`;

const MAIN=HEAD+`uniform vec2 V;uniform float F,HZ,CA,SA,TM,FOG,DEPTH,LEVEL,DROP,PUTT,SCRUB,CRACK,NEAR;uniform vec2 RES;uniform vec3 CAM;uniform vec4 BOX,GBOX,PG;uniform sampler2D D0,D1,GH,PAN;uniform int LIQ;
uniform vec3 RO0,RO1,DP,FW,GR,SD,K0,K1,K2,WD,WS;uniform vec2 GC;out vec4 o;
vec4 sd(vec2 p){return texture(D0,(p-BOX.xy)*BOX.zw);}
vec3 pan(vec3 r){return texture(PAN,vec2(atan(r.x,r.y)/6.2831853+.5,(r.z/length(r.xy)/sqrt(1.+0.)+.03)/.72)).rgb;}
vec3 panl(vec3 r,float l){return textureLod(PAN,vec2(atan(r.x,r.y)/6.2831853+.5,clamp((r.z/length(r.xy)+.03)/.72,.045,.97)),l).rgb;}
/* how far the wall has crept out by depth z below the rim, and how rough it is there */
float ledge(float z){float t=clamp(z/DEPTH,0.,1.);
 if(LIQ==4){float k=t*5.;return DEPTH*(floor(k)*.034+smoothstep(.72,1.,fract(k))*.034+t*.03);}
 if(LIQ==3)return -DEPTH*.38*t*t;if(LIQ==5)return 0.;if(LIQ==1)return DEPTH*.35*t;
 return DEPTH*(.05*t+.20*t*t*t);}
float wall(vec3 p){float z=max(-p.z,0.);if(LIQ==5)return -sd(p.xy).x;float a=min(1.,z*.35),n1=N(vec2(p.x-p.y,p.x+p.y)*.012+vec2(z*.0009,0.)).r-.5,n2=N(vec2((p.x+p.y*.7)*.05,z*.014)).g-.5;
 return -sd(p.xy).x-ledge(z)+a*(n1*DEPTH*(LIQ==4?.10:.16)+n2*DEPTH*.05);}
/* the overlook: a finger of rock at DROP yards up */
float tee(vec2 p){vec2 a=vec2(0,-1.5),b=vec2(0,-90.);float h=clamp(dot(p-a,b-a)/dot(b-a,b-a),0.,1.);return length(p-a-(b-a)*h)-7.6-h*26.+(N(p*.02).r-.5)*3.;}
float spur(vec3 p){float z=DROP-p.z;return tee(p.xy)-z*.16-(N(vec2((p.x+p.y)*.03,z*.012)).g-.5)*3.*min(1.,z*.4)+(N(p.xy*.03).r-.5)*2.*min(1.,z*.4);}
vec3 rock(vec3 p,float z){float s=N(vec2(z*.021,(p.x+p.y)*.0012)).r,v=N(vec2((p.x-p.y)*.035,z*.010)).g,f=N(vec2((p.x+p.y)*.11,z*.09)).b;
 if(LIQ==5){vec2 q=vec2((p.x+p.y)*.5,z*.32);float on=step(.45,h1(floor(q)))*step(.2,fract(q.x))*step(.35,fract(q.y));return K0+on*mix(vec3(1.,.75,.4),vec3(.4,.8,1.),step(.8,h1(floor(q)+4.)))*1.3;}
 vec3 c=mix(K0,K1,smoothstep(.28,.72,s*.55+v*.55));c=mix(c,K2,smoothstep(.60,.72,N(vec2(z*.0095+.3,.2)).r)*.8);return c*(.62+.55*v+.25*f);}
vec3 liquid(vec2 p,vec3 r,float d,float dist,out float gl){gl=0.;float far=1./(1.+dist*.004);
 if(LIQ==1){float a=N(p*.011+vec2(TM*.004,0.)).a,b=N(p*.031-vec2(0.,TM*.006)).r,k=smoothstep(.30,.62,a*.6+b*.5);gl=1.;vec3 c=mix(vec3(1.9,.95,.18),vec3(.95,.20,.03),k);c=mix(c,vec3(.10,.03,.03),smoothstep(.55,.70,b*.6+a*.45));return c*(.85+.15*sin(TM*.8+b*9.));}
 if(LIQ==3){float a=N(p*.0035+vec2(TM*.0012,0.)).r,b=N(p*.0035+L.xy*.012+vec2(TM*.0012,0.)).r,c=N(p*.013+TM*.0015).g;return mix(WD,WS,smoothstep(.25,.7,a*.8+c*.25+(a-b)*3.))*1.02;}
 if(LIQ==5){vec2 q=p/26.,i=floor(q),f=fract(q);float road=max(smoothstep(.10,.06,abs(f.x-.5)),smoothstep(.10,.06,abs(f.y-.5)));vec2 w=floor(p/2.2);float on=step(.72,h1(w));vec3 c=WD*1.4+on*vec3(.5,.38,.2)*(1.-road);float car=step(.93,h1(vec2(floor(p.y/3.-TM*2.),i.x)))*smoothstep(.10,.06,abs(f.x-.5));c+=road*vec3(1.,.62,.25)*.55+car*vec3(1.2,.3,.3);c=mix(c,vec3(.9,.25,.7),.12*N(p*.004).r);gl=1.;return c;}
 if(LIQ==4&&d+N(p*.012).r*22.>-40.){float k=N(p*.03).r;return mix(K0,K1,k)*.62*(AMB+SUN*.45);}
 float tm=TM*.02;vec2 w=LIQ==6?p*.011:p*.03;vec4 a=N(w+vec2(tm*.5,tm*.3)),b=N(w*2.7-vec2(tm*.8,tm*.2)),e=N(w*.31+vec2(.3,tm*.1));
 vec2 g=(vec2(a.r-e.r,b.r-a.g)+vec2(b.g-.5,a.b-.5)*.35)*(LIQ==6?.55:LIQ==2?.12:.22)*far;vec3 nn=normalize(vec3(g,1.));
 float sh=LIQ==6?smoothstep(-95.,-6.,d):LIQ==4?.5:smoothstep(-9.,0.,d);vec3 c=mix(WD,WS,sh*sh+(e.r-.5)*.22);
 vec3 q=reflect(r,nn);q.z=abs(q.z);float fr=.05+.72*pow(1.-max(-r.z,0.),4.);if(LIQ==2)fr*=.5;c=mix(c*(AMB*.6+SUN*.55),panl(q,2.5),clamp(fr,0.,.8));
 c+=SUN*pow(max(dot(q,normalize(L)),0.),90.)*.9;
 if(LIQ==2){float al=smoothstep(.5,.62,N(p*.02).r*.7+N(p*.09).g*.35);c=mix(c,vec3(.30,.42,.12)*(.7+.5*b.g),al*.85);}
 if(LIQ==6||LIQ==4){float k=N(p*.02+tm).g,br=sin(d*.34+TM*.7+k*7.+e.r*6.),fo=smoothstep(.45,.95,br*.5+k*.75)*smoothstep(-52.,-12.,d)*smoothstep(.42,.6,b.r*.5+k*.6);fo=max(fo,smoothstep(-15.,-7.,d+k*9.-4.+sin(TM*.6+k*5.)*1.5)*(.45+.75*b.g));if(LIQ==4)fo=smoothstep(.60,.80,N(p*.008+tm*.6).r)*smoothstep(.5,.7,b.g)*.7;
  fo+=smoothstep(.70,.80,a.r*.55+b.g*.55)*.35*(LIQ==6?1.:0.);c=mix(c,vec3(.93,.97,1.)*(AMB+SUN*.6),clamp(fo,0.,1.)*.93);}
 return c;}
float gtop(vec2 p,float t,out vec3 nn){nn=vec3(0,0,1);return 0.;}
vec3 turf(vec2 p,float t,vec4 s,bool top){vec4 a=N(p*.013),b=N(p*.071+.3),e=N(p*.37),x=t<60.?N(p*1.7):vec4(.5);float aa=.12+t*.0022,fine=1./(1.+t*.012);vec2 q1=texture(D1,(p-BOX.xy)*BOX.zw).rg;float pd=q1.x;
 float bl=(e.b-.5)*.5*fine+(x.b-.5)*.55*smoothstep(60.,8.,t);
 vec3 c=mix(RO0,RO1,smoothstep(.22,.78,a.r*.55+b.r*.45));c=mix(c,DP*(.8+.5*b.g),smoothstep(28.,44.,pd+(b.r-.5)*14.)*.8);c*=.93+.32*(b.g-.5)+bl;
 if(SCRUB>0.)c=mix(c,vec3(.30,.33,.17)*(.7+.7*e.g),smoothstep(.60,.68,N(p*.045+.7).r*.55+N(p*.19).g*.5)*SCRUB);
 if(CRACK>0.)c*=1.-.35*smoothstep(.10,.0,abs(N(p*.05).a-.62))*fine;
 vec3 nn=normalize(vec3((N(p*.071+.3+vec2(.012,0)).r-b.r)*-1.3,(N(p*.071+.3+vec2(0,.012)).r-b.r)*-1.3,1.));
 if(!top){
  float f=s.y;c=mix(c,FW*1.02*(.9+.3*(b.g-.5)),smoothstep(2.4+aa,1.6-aa,f)*.55);
  float m=step(.5,fract((p.x-p.y*.35)/18.))*.5+step(.5,fract((p.x*.35+p.y)/32.))*.5;m=mix(m,.5,smoothstep(150.,420.,t));float fm=smoothstep(aa,-aa,f);c=mix(c,FW*(.86+.26*m)*(1.+bl*.55+.12*(b.g-.5)),fm);nn=mix(nn,vec3(0,0,1),fm);
  float sn=s.w+(e.r-.5)*.5;c=mix(c,c*.72,smoothstep(1.1,.1,sn)*.6);float sm=smoothstep(aa,-aa,sn);vec3 sc=SD*(.93+.16*(b.g-.5)+bl*.5+.04*sin(p.x*3.+b.r*9.)*fine)*(1.-.30*smoothstep(-1.5,0.,sn)*smoothstep(-.6,.6,dot(normalize(vec2(dFdx(sn),dFdy(sn))+1e-5),vec2(0.,1.))));c=mix(c,sc,sm);
  float fr=s.z;c=mix(c,mix(FW,GR,.4)*(1.+bl*.35),smoothstep(1.6+aa,1.6-aa,fr));
  float gm=smoothstep(aa,-aa,fr);vec4 gh=texture(GH,(p-GBOX.xy)*GBOX.zw);vec3 gn=normalize(vec3(-gh.yz*2.6,1.));vec3 gc=GR*(1.+.05*(step(.5,fract((p.x+p.y*.5)/6.))-.5)+bl*.16);
  gc*=1.+clamp(dot(gn.xy,normalize(L.xy))*.9,-.22,.22);
  if(PUTT>.5){gc=mix(gc,mix(vec3(.06,.42,.42),vec3(.98,.93,.55),gh.x),.50*abs(gh.x-.5)*2.+.12);float k=gh.x*8.,kw=max(fwidth(k),.001);gc=mix(gc,vec3(1.,1.,.92),smoothstep(kw*1.3,0.,abs(fract(k-.5)-.5))*.34);
   vec2 d=p-PG.xy;vec2 g=vec2(d.x*PG.w-d.y*PG.z,d.x*PG.z+d.y*PG.w)/(5./3.);g.x+=.5;vec2 gw=max(fwidth(g),.001),l=smoothstep(gw*1.1,vec2(0.),abs(fract(g-.5)-.5));gc=mix(gc,vec3(.05,.22,.18),max(l.x,l.y)*.26);}
  c=mix(c,gc,gm);nn=mix(nn,vec3(0,0,1),max(gm,smoothstep(1.6,1.,fr)));nn=mix(nn,vec3(0,0,1),sm);
  if(DROP<=0.){vec2 q=abs(p-vec2(0.,-1.));c=mix(c,FW*1.12*(1.+bl*.4),smoothstep(.12,0.,max(q.x-4.,q.y-4.)));}
  float w=s.x;if(LIQ==0||LIQ==2)c=mix(c,vec3(.33,.27,.17),smoothstep(1.3,.2,w+(e.r-.5)*.8)*.75*(1.-smoothstep(1.6,.8,fr)));else{float lip=smoothstep(2.6,.3,w+(b.g-.5)*3.)*(1.-smoothstep(1.4,.4,fr));c=mix(c,mix(K1,K2,.3)*(.75+.5*e.g),lip*(LIQ==5?0.:.85));if(LIQ==5)c+=vec3(.2,.8,1.)*smoothstep(.55,.25,abs(w-.6));}
 }else{vec2 q=abs(p-vec2(0.,-1.));c=mix(c,FW*1.12*(1.+bl*.4),smoothstep(.12,0.,max(q.x-4.,q.y-4.)));float w=-tee(p);c=mix(c,mix(K1,K2,.3)*(.75+.5*e.g),smoothstep(1.7,.2,w+(b.g-.5)*2.5)*.85);}
 float sh=top?1.:q1.y;vec3 l=normalize(L);float d=clamp(dot(nn,l)/max(l.z,.25)*.72,0.,1.6);return c*(AMB*.92+SUN*d*(1.-.72*(1.-sh))*.92);}
void main(){vec2 sp=vec2(gl_FragCoord.x/RES.x*V.x-V.x*.5,(1.-gl_FragCoord.y/RES.y)*V.y);vec3 rd=vec3(SA*F+CA*sp.x,CA*F-SA*sp.x,HZ-sp.y),r=normalize(rd);float pf=F/length(rd);
 vec3 c;float t=1e9,em=0.;bool hit=false;vec3 l=normalize(L);
 /* the overlook first */
 if(NEAR>.5){float t0=CAM.z>DROP?(r.z<0.?(DROP-CAM.z)/r.z:1e9):0.,t1=r.z<0.?-CAM.z/r.z:120.;if(t0<140.){vec3 p=CAM+r*t0;if(CAM.z>DROP&&tee(p.xy)<0.){t=t0;hit=true;c=turf(p.xy,t,vec4(9.),true);}
   else{float q=t0;for(int i=0;i<26;i++){p=CAM+r*q;if(p.z>DROP+.01){q+=.5;continue;}float g=spur(p);if(g<.05){hit=true;break;}q+=max(g*.75,.12)/max(length(r.xy),.35);if(q>t1||q>140.)break;}
    if(hit){t=q;vec2 e=vec2(.35,0.);vec3 nn=normalize(vec3(spur(p+e.xyy)-spur(p-e.xyy),spur(p+e.yxy)-spur(p-e.yxy),.22));c=rock(p,DROP-p.z)*(AMB+SUN*max(dot(nn,l),0.));}}}}
 if(!hit&&r.z<-.0004){float tg=-CAM.z/r.z;vec3 p=CAM+r*tg;vec4 s=sd(p.xy);
  if(s.x>0.||s.z<1.5){t=tg;hit=true;c=turf(p.xy,t,s,false);}
  else{hit=true;float te=-(CAM.z+LEVEL)/r.z,q=tg,hl=max(length(r.xy),.12);bool w=false;
   for(int i=0;i<60;i++){p=CAM+r*q;float g=wall(p);if(g<.02+q*.0004){w=true;break;}q+=max(g*.72,.03+q*.0006)/hl;if(q>te)break;}
   if(w&&q<=te){t=q;float z=-p.z,e=.3+t*.0012;vec2 d=vec2(e,0.);vec3 nn=normalize(vec3(wall(p+d.xyy)-wall(p-d.xyy),wall(p+d.yxy)-wall(p-d.yxy),wall(p+d.yyx)-wall(p-d.yyx)));
     float sh=1.;if(LIQ!=5){float k=1.5;for(int i=0;i<14;i++){vec3 u=p+nn*.6+l*k;if(u.z>0.)break;float g=wall(u);sh=min(sh,.5+g*2.2/k*3.);if(sh<.02)break;k+=clamp(g,1.2,18.);}sh=clamp(sh,0.,1.);}
     float ao=mix(1.,.55,clamp(z/DEPTH,0.,1.));c=rock(p,z);if(LIQ!=5){c*=AMB*ao*1.05+SUN*max(dot(nn,l),0.)*sh;if(LIQ==6||LIQ==0||LIQ==2)c*=mix(.42,1.,smoothstep(LEVEL,LEVEL-4.,z));if(LIQ==1)c+=vec3(1.,.28,.05)*K1*4.*smoothstep(0.,LEVEL,z);if(LIQ==3)c=mix(c,WS,smoothstep(LEVEL-16.,LEVEL,z+N(p.xy*.03).r*8.));
      if(nn.z>.55&&LIQ!=1)c=mix(c,mix(RO0,RO1,.4)*(AMB*ao+SUN*l.z*sh),.45*smoothstep(.55,.8,nn.z));}}
   else{t=te;p=CAM+r*te;float d=sd(p.xy).x;c=liquid(p.xy,r,d,te,em);
     if(LIQ==4||LIQ==6){float sh=1.;float k=3.;if(LIQ==4)for(int i=0;i<12;i++){vec3 u=p+l*k;if(u.z>0.)break;sh=min(sh,wall(u)/k*6.);k+=9.;}c*=mix(.42,1.,clamp(sh,0.,1.));}}}
 }
 if(!hit){c=pan(r);t=1e9;}
 else{float fg=1.-exp(-t*FOG*(em>0.?.5:1.));vec3 hz=pow(mix(HAZE,HOR,.35),vec3(.95));c=mix(pow(clamp(c,0.,1.6),vec3(.95)),hz,fg);c=mix(c,hz,smoothstep(900.,3200.,t)*.97);}
 c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.42);o=vec4(c,1.);float f=t*pf;gl_FragDepth=t>1e8?1.:f/(f+80.);}`;
const SV=`#version 300 es
in vec3 a;in vec4 b;out vec4 u;void main(){gl_Position=vec4(a.xy,a.z*2.-1.,1.);u=b;}`;
const SF=`#version 300 es
precision highp float;in vec4 u;uniform sampler2D AT;uniform vec3 HZC;out vec4 o;void main(){vec4 c=texture(AT,u.xy);if(c.a<.02)discard;o=vec4(mix(c.rgb,HZC*c.a,u.z)*u.w,c.a*u.w);}`;

/* ---------- things that stand up, painted once with a soft brush ---------- */
const css=(c,a)=>'rgba('+c.map(v=>Math.round(clamp(v,0,1)*255)).join()+','+(a==null?1:a)+')',mul=(c,k)=>c.map(v=>v*k),mixc=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function rnd(s){return()=>{s=s+0x6d2b79f5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const LEAF={pine:['#16301c','#3c6a34'],oak:['#1c3a16','#5c8a34'],juniper:['#26361c','#6f8444'],aspen:['#a86c10','#ffd04a'],snow:['#1c3430','#4c6c60'],jungle:['#0c2e16','#4c9434'],cypress:['#15291a','#46683a'],alien:['#2a7a5a','#8affc0']};
function treePaint(q,kind,S,seed,sun){
  const r=rnd(seed*911+7),[d,l]=(LEAF[kind]||LEAF.oak).map(rgb),lx=.55,ly=-.65;q.save();q.lineCap='round';
  const trunk=(pts,w,c)=>{for(let i=1;i<pts.length;i++){const k=1-(i-1)/pts.length*.6;q.strokeStyle=css(mul(c,.55));q.lineWidth=w*k*S;q.beginPath();q.moveTo(pts[i-1][0]*S,pts[i-1][1]*S);q.lineTo(pts[i][0]*S,pts[i][1]*S);q.stroke();q.strokeStyle=css(c,.75);q.lineWidth=w*k*S*.4;q.beginPath();q.moveTo((pts[i-1][0]+w*.18*k)*S,pts[i-1][1]*S);q.lineTo((pts[i][0]+w*.18*k)*S,pts[i][1]*S);q.stroke()}};
  const dab=(x,y,s,lit,a,fl)=>{const c=mixc(mixc(d,l,clamp(lit,0,1)),sun,clamp(lit-.75,0,.5)*.6);q.fillStyle=css(c,a);q.beginPath();q.ellipse(x*S,y*S,s*S,s*S*(fl||.62),r()*3,0,7);q.fill()};
  if(kind==='pine'||kind==='snow'){
    trunk([[.5,.995],[.5,.6]],.035,[.32,.22,.15]);const n=15+(r()*4|0);
    for(let i=0;i<n;i++){const t=i/(n-1),y=.86-t*.82,w=(1-t)**.85*.27+.012,sag=.05*(1-t)+.012;for(let k=0;k<70*(1-t*.6);k++){const u=r()*2-1,x=.5+u*w,yy=y+Math.abs(u)*sag+(r()-.6)*.03,lit=.30+u*.34+(r()-.5)*.4+(.6-Math.abs(u))*.12+t*.12;dab(x,yy,.008+r()*.012,lit,.92,.5);if(kind==='snow'&&r()<.42&&yy<y+Math.abs(u)*sag-.002){q.fillStyle=css(mixc([.72,.80,.92],[1,1,1],clamp(.5+u*.6,0,1)),.95);q.beginPath();q.ellipse(x*S,(yy-.006)*S,.016*S,.007*S,0,0,7);q.fill()}}}
  }else{
    const cy=kind==='cypress',asp=kind==='aspen',jun=kind==='juniper',blobs=[];
    if(cy){const s=seed&1?1:-1;trunk([[.5-.06*s,.995],[.5-.02*s,.75],[.5+.05*s,.5],[.5+.16*s,.36]],.045,[.42,.36,.30]);trunk([[.5,.7],[.5-.13*s,.46]],.028,[.42,.36,.30]);for(let i=0;i<9;i++)blobs.push([.5+s*(-.2+i*.07)+(r()-.5)*.05,.40-i*.018+(r()-.5)*.06,.11+r()*.05,.045+r()*.02])}
    else if(asp){trunk([[.5,.995],[.49,.6],[.505,.2]],.035,[.95,.93,.88]);q.fillStyle='rgba(40,36,34,.7)';for(let i=0;i<11;i++)q.fillRect((.485+r()*.015)*S,(.55+r()*.42)*S,.018*S,.004*S);for(let i=0;i<9;i++)blobs.push([.5+(r()-.5)*.2,.12+i*.055,.10+Math.sin(i/8*3)*.07,.075])}
    else{trunk([[.5,.995],[.49,.8],[.5,.55]],jun?.05:.06,[.36,.27,.2]);trunk([[.5,.8],[.36,.55]],.03,[.36,.27,.2]);trunk([[.5,.75],[.64,.52]],.03,[.36,.27,.2]);const n=jun?9:13;for(let i=0;i<n;i++){const a=i/n*TAU,k=i%3?1:.35;blobs.push([.5+Math.cos(a)*.23*k,(jun?.52:.36)+Math.sin(a)*.19*k,.13+r()*.05,.115+r()*.04])}}
    blobs.sort((a,b)=>a[1]-b[1]);for(const pass of [0,1])for(const [bx,by,rx,ry] of blobs){const n=pass?150:90;for(let i=0;i<n;i++){const a=r()*TAU,k=Math.sqrt(r())*(pass?1:.95),u=Math.cos(a)*k,v=Math.sin(a)*k;const lit=pass?.40+(u*lx+v*ly)*.42+(r()-.5)*.36-(by-.25)*.25:.12+r()*.12;if(pass&&r()<.18)continue;dab(bx+u*rx,by+v*ry,pass?.009+r()*.012:.022,lit,pass?.9:1,.7)}}
  }
  q.restore();
}
function rockPaint(q,x0,y0,w,h,rk,pal,seed,kind){
  const im=q.createImageData(w,h),a=im.data,K=pal.rock.map(rgb),arch=rk.k==='arch',nz=noiseAt,neon=pal.liq===5,th=(rk.h+(rk.b||0));
  for(let y=0;y<h;y++){const v=(h-y)/h,Y=v*th;for(let x=0;x<w;x++){const u=(x+.5)/w*2-1;let d,nx,ny=0;const wob=(nz(seed*.13+Y*.03,u*.15+seed*.7,0)-.5)*.34+(nz(Y*.09+seed,u*.4,1)-.5)*.12;
      if(arch){const X=u*1.02,o=Math.sqrt(X*X+v*v*1.03),inn=Math.hypot(X/.6,v/.8);const e=neon?0:wob*.35;d=Math.min(1-o-Math.abs(e)*.3,(inn-1)*.62+(neon?0:e*.3+.02));if(d<=0)continue;const mid=clamp((1-o)/((1-o)+(inn-1)*.62+1e-4),0,1);nx=(X>0?1:-1)*(1-mid*2)*(inn<1.4?.8:.6);ny=.2}
      else{const fat=rk.r>5.5,prof=fat?(v>.965?.72+(1-v)*4:.84+.14*(1-v)+(nz(Y*.045+seed*3,.3,0)-.5)*.22):(v>.80?.80-.25*Math.abs(v-.89)/.1*.6:v>.70?.52:.60+.36*(1-v))+(nz(Y*.09+seed*3,.3,0)-.5)*.30;const W=clamp(prof,.2,1)*(1+wob*.10);d=(W-Math.abs(u))*.5;if(d<=0)continue;nx=clamp(u/W,-1,1)}
      const nzv=Math.sqrt(Math.max(0,1-nx*nx)),cr=(nz(u*1.3+seed,Y*.012,1)-.5)*1.5,lit=clamp(nx*.72+nzv*.36+cr*.55+ny,0,1.15);
      let c;if(neon){const e=d<.03?1:0;c=mixc(K[1],[.35,.9,1],e);c=c.map((q,i)=>q*(.5+.5*lit)+(e?[.2,.7,.9][i]:0))}
      else{const st=nz(Y*.022+seed*.2,.1+u*.02,0),b=nz(Y*.05+.4,.7,0);c=mixc(K[0],K[1],clamp(st*1.7-.35+cr*.25,0,1));c=mixc(c,K[2],clamp((b-.58)*7,0,1)*.75);const g=.74+.5*nz(u*2.2+seed,Y*.06,2);c=c.map((q,i)=>q*g*(pal.amb[i]+pal.sun[i]*lit)*(.72+.28*clamp(v*5,0,1)))}
      const o=((y0*0+y)*w+x)*4,al=clamp(d*w*.5,0,1);for(let i=0;i<3;i++)a[o+i]=clamp(Math.pow(clamp(c[i],0,1),.95),0,1)*255;a[o+3]=al*255}}
  q.putImageData(im,x0,y0);
}

/* tiling noise, shared by the shaders and the rock painter: smooth, medium, grain, ridges */
const NS=256;let NB=null;
function noiseTex(){
  const r=rnd(77),lay=(f,s)=>{const g=new Float32Array(f*f);const q=rnd(s);for(let i=0;i<f*f;i++)g[i]=q();return (x,y)=>{const X=x*f/NS,Y=y*f/NS,i=Math.floor(X),j=Math.floor(Y);let u=X-i,v=Y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);const A=(a,b)=>g[((b%f+f)%f)*f+((a%f+f)%f)];return (A(i,j)*(1-u)+A(i+1,j)*u)*(1-v)+(A(i,j+1)*(1-u)+A(i+1,j+1)*u)*v}};
  const mk=(f0,n,s,ridge)=>{const ls=[];for(let i=0;i<n;i++)ls.push(lay(Math.min(NS,f0<<i),s+i));const o=new Float32Array(NS*NS);let lo=9,hi=-9;for(let y=0;y<NS;y++)for(let x=0;x<NS;x++){let v=0,k=.5;for(const L of ls){let q=L(x,y);if(ridge)q=1-Math.abs(q*2-1);v+=q*k;k*=.5}o[y*NS+x]=v;lo=Math.min(lo,v);hi=Math.max(hi,v)}for(let i=0;i<o.length;i++)o[i]=(o[i]-lo)/(hi-lo);return o};
  const C=[mk(4,6,11),mk(16,4,31),mk(64,3,51),mk(6,5,71,1)],a=new Uint8Array(NS*NS*4);for(let i=0;i<NS*NS;i++)for(let c=0;c<4;c++)a[i*4+c]=C[c][i]*255;return a;
}
const noiseAt=(u,v,c)=>{const x=((u%1+1)%1)*NS,y=((v%1+1)%1)*NS,i=x|0,j=y|0,f=x-i,g=y-j,A=(a,b)=>NB[((b&255)*NS+(a&255))*4+c]/255;return (A(i,j)*(1-f)+A(i+1,j)*f)*(1-g)+(A(i,j+1)*(1-f)+A(i+1,j+1)*f)*g};

/* no graphics card means every pixel lands on the processor, so say no and let the pixel world play. force skips that check, for testing. */
function make(cv,force){
  const g=cv.getContext('webgl2',{alpha:false,antialias:false,failIfMajorPerformanceCaveat:!force,powerPreference:'high-performance'});if(!g)return null;
  if(!force){const x=g.getExtension('WEBGL_debug_renderer_info'),n=String(g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER));if(/swiftshader|llvmpipe|softpipe|software|basic render/i.test(n))return null}
  const prog=(v,f)=>{const p=g.createProgram();for(const [t,s] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS)&&!g.isContextLost())throw Error(g.getShaderInfoLog(x));g.attachShader(p,x)}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));const c={};return {p,u:n=>n in c?c[n]:(c[n]=g.getUniformLocation(p,n))}};
  let A,B,C;try{A=prog(VS,PANO);B=prog(VS,MAIN);C=prog(SV,SF)}catch(e){console.warn('Retro Open scenery is off:',e.message);return null}
  NB=NB||noiseTex();
  const tex=(unit,min,mag,wrap)=>{const t=g.createTexture();g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,t);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,min);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,mag);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,wrap);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,wrap);return t},on=(u,t)=>{g.activeTexture(g.TEXTURE0+u);g.bindTexture(g.TEXTURE_2D,t)};
  const tN=tex(0,g.LINEAR_MIPMAP_LINEAR,g.LINEAR,g.REPEAT);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,NS,NS,0,g.RGBA,g.UNSIGNED_BYTE,NB);g.generateMipmap(g.TEXTURE_2D);
  const t0=tex(1,g.LINEAR,g.LINEAR,g.CLAMP_TO_EDGE),t1=tex(2,g.LINEAR,g.LINEAR,g.CLAMP_TO_EDGE),tG=tex(3,g.LINEAR,g.LINEAR,g.CLAMP_TO_EDGE),tP=tex(4,g.LINEAR_MIPMAP_LINEAR,g.LINEAR,g.CLAMP_TO_EDGE),tA=tex(5,g.LINEAR_MIPMAP_LINEAR,g.LINEAR,g.CLAMP_TO_EDGE);
  g.activeTexture(g.TEXTURE4);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.REPEAT);
  const tri=g.createBuffer(),quad=g.createBuffer(),va=g.createVertexArray(),vs=g.createVertexArray(),fb=g.createFramebuffer();
  g.bindVertexArray(va);g.bindBuffer(g.ARRAY_BUFFER,tri);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);for(const q of [A,B]){const l=g.getAttribLocation(q.p,'p');g.enableVertexAttribArray(l);g.vertexAttribPointer(l,2,g.FLOAT,false,0,0)}
  g.bindVertexArray(vs);g.bindBuffer(g.ARRAY_BUFFER,quad);{const a=g.getAttribLocation(C.p,'a'),b=g.getAttribLocation(C.p,'b');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,3,g.FLOAT,false,28,0);g.enableVertexAttribArray(b);g.vertexAttribPointer(b,4,g.FLOAT,false,28,12)}
  const maxT=g.getParameter(g.MAX_TEXTURE_SIZE);
  let H=null,pal=P[0],box=null,gbox=null,uv=null,lit={},panKey='',atKey='',W=0,Hh=0,scale=1,slow=0,frames=0,lost=false,lastKey='',lastT=-9;
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true});
  const setPal=q=>{const u=q.u,c=(n,h)=>g.uniform3fv(u(n),typeof h==='string'?rgb(h):h);g.useProgram(q.p);g.uniform1i(u('NT'),0);c('TOP',pal.top);c('HOR',pal.hor);c('HAZE',pal.haze);c('SUN',pal.sun);c('AMB',pal.amb);c('L',pal.L);c('LC0',pal.lc[0]);c('LC1',pal.lc[1]);g.uniform1f(u('CLOUD'),pal.cloud);g.uniform1f(u('STARS'),pal.stars||0);g.uniform1f(u('SNOW'),pal.snow);g.uniform1f(u('EARTH'),pal.earth||0);g.uniform1i(u('LAND'),pal.land)};
  function load(hole,E,VWpx){
    H=hole;pal=P[H.theme]||P[0];if(H.cliff)pal={...pal,depth:H.cliff,level:H.cliff*(pal.liq===4?.97:.93)};lastKey='';
    /* distances to every edge, one texel per 1.2 yards */
    const c=1.2,xs=H.path.map(p=>p[0]),gr=H.green,x0=Math.min(...xs)-170,x1=Math.max(...xs)+170,y0=-70,y1=gr[1]+210,nx=Math.ceil((x1-x0)/c),ny=Math.ceil((y1-y0)/c),a=new Float32Array(nx*ny*4),sh=new Float32Array(nx*ny).fill(1);
    const pd=new Float32Array(nx*ny*2);for(let j=0,i=0;j<ny;j++)for(let k=0;k<nx;k++,i++){const f=E.fields(H,x0+(k+.5)*c,y0+(j+.5)*c);a[i*4]=f[0];a[i*4+1]=f[1];a[i*4+2]=f[2];a[i*4+3]=f[3];pd[i*2]=f[4]}
    /* soft shadows thrown away from the sun */
    const l=pal.L,ll=Math.hypot(l[0],l[1]),sx=-l[0]/ll,sy=-l[1]/ll,len=clamp(ll/l[2],.4,2.2);
    const cast=(x,y,h,w)=>{const n=Math.max(3,Math.ceil(h*len/2.5));for(let s=0;s<=n;s++){const t=s/n,cx=x+sx*h*len*t*.8,cy=y+sy*h*len*t*.8,rr=w*(1-t*.45),R=rr+2.5;for(let j=Math.floor((cy-R-y0)/c);j<=(cy+R-y0)/c;j++)for(let k=Math.floor((cx-R-x0)/c);k<=(cx+R-x0)/c;k++){if(j<0||k<0||j>=ny||k>=nx)continue;const d=Math.hypot(x0+(k+.5)*c-cx,y0+(j+.5)*c-cy),v=clamp((d-rr+1.6)/3.6,0,1),q=j*nx+k;sh[q]=Math.min(sh[q],.12+.88*v)}}};
    for(const t of H.trees2)cast(t.x,t.y,t.h*.8,t.h*.19);for(const q of H.rocks||[])if(q.k==='arch'){for(const m of [-.8,.8])cast(q.x+m*q.w,q.y,q.h*.7,q.w*.2)}else cast(q.x,q.y,Math.min(q.h,30),q.r*.9);
    for(let i=0;i<nx*ny;i++)pd[i*2+1]=sh[i];
    on(1,t0);g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,nx,ny,0,g.RGBA,g.FLOAT,a);on(2,t1);g.texImage2D(g.TEXTURE_2D,0,g.RG16F,nx,ny,0,g.RG,g.FLOAT,pd);box=[x0,y0,1/(nx*c),1/(ny*c)];
    /* the green's hills, with their steepness, so light catches them */
    {const n=96,s=52,b=new Float32Array(n*n*4),hv=new Float32Array(n*n);let lo=1e9,hi=-1e9;for(let j=0,i=0;j<n;j++)for(let k=0;k<n;k++,i++){const x=gr[0]-26+(k+.5)*s/n,y=gr[1]-26+(j+.5)*s/n,v=hv[i]=E.heightAt(H,x,y);if(E.greenD(H,x,y)<.6){lo=Math.min(lo,v);hi=Math.max(hi,v)}}
      for(let j=0,i=0;j<n;j++)for(let k=0;k<n;k++,i++){const X=(a,b)=>hv[clamp(b,0,n-1)*n+clamp(a,0,n-1)],k2=1/(hi-lo+1e-6);b[i*4]=clamp((hv[i]-lo)*k2,0,1);b[i*4+1]=(X(k+1,j)-X(k-1,j))*k2;b[i*4+2]=(X(k,j+1)-X(k,j-1))*k2}
      on(3,tG);g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,n,n,0,g.RGBA,g.FLOAT,b);gbox=[gr[0]-26,gr[1]-26,1/s,1/s]}
    atlas();panorama(VWpx);
  }
  function atlas(){
    const key=H.theme+'/'+(H.rocks?H.n:''),jun=H.theme,kinds={0:['pine','oak'],1:['juniper','juniper'],2:['pine','oak'],3:['pine','aspen'],4:['juniper','juniper'],5:['juniper','juniper'],6:['snow','snow'],7:['juniper','juniper'],8:['jungle','jungle'],9:['pine','oak'],10:['pine','pine'],11:['juniper','juniper'],12:['alien','alien'],13:['cypress','cypress'],14:['cypress','cypress'],15:['cypress','cypress']}[jun]||['pine','oak'];
    if(key===atKey)return;atKey=key;const S=2048,c=document.createElement('canvas');c.width=c.height=S;const q=c.getContext('2d');uv={t:[],r:[]};const small=innerWidth<700?.5:1;
    if(H.trees2.length)for(let i=0;i<8;i++){const x=i%4*512,y=(i>>2)*512;q.save();q.translate(x,y);q.beginPath();q.rect(2,2,508,508);q.clip();treePaint(q,kinds[i>>2],512,i+1+H.theme*8,pal.sun.map(v=>v/1.45));q.restore();uv.t.push([(x+2)/S,(y+2)/S,(x+510)/S,(y+510)/S])}
    let cx=0;(H.rocks||[]).forEach((r,i)=>{const w=r.k==='arch'?512:256,k=512;const t=document.createElement('canvas');t.width=w*.5;t.height=k;rockPaint(t.getContext('2d'),0,0,t.width,t.height,r,pal,i+2+H.theme,0);q.imageSmoothingQuality='high';q.drawImage(t,cx+3,1027,w-6,1018);uv.r.push([(cx+2)/S,1026/S,(cx+w-2)/S,2045/S]);cx+=w});
    on(5,tA);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,c);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);g.generateMipmap(g.TEXTURE_2D);
  }
  function panorama(px){
    const w=clamp(Math.round((px||4096)/1024)*1024,2048,Math.min(maxT,6144)),h=w>4096?768:512,key=H.theme+'/'+H.n%10+'/'+w;if(key===panKey)return;panKey=key;
    on(4,tP);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tP,0);
    setPal(A);on(4,null);g.viewport(0,0,w,h);g.disable(g.DEPTH_TEST);g.disable(g.BLEND);g.uniform2f(A.u('R'),w,h);g.uniform1f(A.u('SEED'),H.theme*3.7+(H.n%10)*1.9);g.bindVertexArray(va);g.enable(g.SCISSOR_TEST);
    for(let i=0;i<16;i++){g.scissor(Math.floor(i*w/16),0,Math.ceil(w/16)+1,h);g.drawArrays(g.TRIANGLES,0,3);g.flush()}
    g.disable(g.SCISSOR_TEST);g.bindFramebuffer(g.FRAMEBUFFER,null);on(4,tP);g.generateMipmap(g.TEXTURE_2D);
  }
  /* f: the frame, in the game's own low-res screen units. up: trees and rocks, far to near. */
  function draw(f){
    if(lost||!H)return false;
    const want=Math.min(devicePixelRatio||1,2)*innerWidth*innerHeight,cap=(innerWidth<700?900000:1700000)*scale,k=Math.sqrt(Math.min(1,cap/want))*Math.min(devicePixelRatio||1,2),w=Math.max(2,Math.round(innerWidth*k)),h=Math.max(2,Math.round(innerHeight*k));
    if(w!==W||h!==Hh){W=cv.width=w;Hh=cv.height=h;lastKey=''}
    /* standing still only the water moves, so half the frames can rest */
    const c=f.cam,key=[c.x.toFixed(3),c.y.toFixed(3),c.h.toFixed(3),c.a.toFixed(5),f.HZ,f.putt,f.fade].join();if(key===lastKey&&(f.still||f.clock-lastT<.045))return true;lastKey=key;lastT=f.clock;
    setPal(B);const u=B.u,c3=(n,x)=>g.uniform3fv(u(n),rgb(x));on(0,tN);on(1,t0);on(2,t1);on(3,tG);on(4,tP);
    [['D0',1],['D1',2],['GH',3],['PAN',4]].forEach(([n,i])=>g.uniform1i(u(n),i));g.uniform2f(u('V'),f.VW,f.VH);g.uniform2f(u('RES'),W,Hh);g.uniform3f(u('CAM'),c.x,c.y,c.h);
    for(const [n,v] of [['F',f.F],['HZ',f.HZ],['CA',Math.cos(c.a)],['SA',Math.sin(c.a)],['TM',f.still?3:f.clock%900],['FOG',pal.fog],['DEPTH',pal.depth],['LEVEL',pal.level],['DROP',H.drop||0],['PUTT',f.putt?1:0],['SCRUB',pal.scrub],['CRACK',pal.crack||0],['NEAR',f.up?1:0]])g.uniform1f(u(n),v);
    g.uniform4fv(u('BOX'),box);g.uniform4fv(u('GBOX'),gbox);g.uniform4f(u('PG'),...(f.grid||[0,0,0,1]));g.uniform2f(u('GC'),H.green[0],H.green[1]);g.uniform1i(u('LIQ'),pal.liq);
    c3('RO0',pal.rough[0]);c3('RO1',pal.rough[1]);c3('DP',pal.deep);c3('FW',pal.fw);c3('GR',pal.green);c3('SD',pal.sand);c3('K0',pal.rock[0]);c3('K1',pal.rock[1]);c3('K2',pal.rock[2]);c3('WD',pal.deepc);c3('WS',pal.shal);
    g.viewport(0,0,W,Hh);g.enable(g.DEPTH_TEST);g.depthFunc(g.ALWAYS);g.depthMask(true);g.disable(g.BLEND);g.clear(g.DEPTH_BUFFER_BIT);g.bindVertexArray(va);g.drawArrays(g.TRIANGLES,0,3);
    if(f.sprites.length&&uv){const v=[];for(const s of f.sprites){const m=s.rock!=null?uv.r[s.rock]:uv.t[s.v%4+(s.k?4:0)];if(!m)continue;const hw=s.w/2,x0=(s.x-hw)/f.VW*2-1,x1=(s.x+hw)/f.VW*2-1,y0=1-(s.y-s.h)/f.VH*2,y1=1-s.y/f.VH*2,z=s.f/(s.f+80)-.0006,fg=1-Math.exp(-s.f*pal.fog),al=s.a;const V=(x,y,a,b)=>v.push(x,y,z,a,b,fg,al),fl=s.flip,u0=fl?m[2]:m[0],u1=fl?m[0]:m[2];V(x0,y0,u0,m[1]);V(x1,y0,u1,m[1]);V(x0,y1,u0,m[3]);V(x1,y0,u1,m[1]);V(x1,y1,u1,m[3]);V(x0,y1,u0,m[3])}
      g.useProgram(C.p);on(5,tA);g.uniform1i(C.u('AT'),5);g.uniform3fv(C.u('HZC'),rgb(pal.haze));g.bindVertexArray(vs);g.bindBuffer(g.ARRAY_BUFFER,quad);g.bufferData(g.ARRAY_BUFFER,new Float32Array(v),g.STREAM_DRAW);g.depthFunc(g.LEQUAL);g.depthMask(false);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.drawArrays(g.TRIANGLES,0,v.length/7);g.depthMask(true)}
    return true;
  }
  /* a device that cannot keep up gets fewer pixels, not fewer frames. If even that is not enough, the pixel world takes over. */
  let held=0;
  function pace(ms){if(ms>1500||lost)return;frames++;held+=ms;slow+=ms>27?1:0;if(frames>=45||held>2500){if(slow>frames*.4){if(scale>.2)scale*=ms>80?.45:.7;else if(held/frames>70)lost=true}frames=slow=held=0}}
  return {load,draw,pace,get ok(){return !lost},get scale(){return scale},get gl(){return g}};
}
window.Scenic={make};
})();
