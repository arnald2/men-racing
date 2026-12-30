import * as THREE from '../vendor/three/three.module.min.js';
import { Batch, noise, paintTexture, sign } from './geometry.js';
import { banner, palm, stripes } from './boulevard.js?v=46';
import { GATEWAY, LAMP_SPACING } from '../okeechobee.js';
import { flare } from './flight-models.js?v=46';
import { flightZ } from './flight-camera.js?v=46';

const sides=[-1,1];
// The verge shares one repeating detail map for leaves, the shaded hedge
// face and the cast concrete panels. All of the strips are drawn in one pass.
function verges() {
    const rand=noise(305);
    const map=paintTexture(512,256,(c,w,h)=>{
        c.fillStyle='#233b22';
        c.fillRect(0,0,w,h/2);
        c.fillStyle='#ac9787';
        c.fillRect(0,h/2,w,h/2);
        for(let i=0;i<11000;i++) {
            c.fillStyle=['#556921','#14281f','#93a13c','#24442b','#425b2d'][i%5];
            c.fillRect(rand()*w,rand()*124,2+rand()*5,1+rand()*4);
            c.fillStyle=i%2?'#fffbd635':'#38263c35';
            c.fillRect(rand()*w,128+rand()*128,1+rand()*2,1+rand()*4);
        }
        c.fillStyle='#48393b';
        c.fillRect(0,128,4,128);
        c.fillStyle='#ebceaa';
        c.fillRect(4,128,2,128);
    });
    map.wrapS=THREE.RepeatWrapping;
    const b=new Batch();
    // Each profile runs from the bottom of its road face to the far lip.
    function strip(x,y,u,v,low,high,concrete=false) {
        const a=concrete ? .02 : .52, t=a+.46;
        b.fade([u,v,16],[u,v,-464],[x,y,-464],[x,y,16],high,low);
        b.uv.push(0,t,80,t,80,a,0,t,80,a,0,a);
    }
    // Tile across the planting bed as well as along it to keep leaf size
    // consistent all the way from the curb to the back of the monument.
    for(let x=-19;x>-43;x-=2) strip(x,.18,x-2,.18,0x686546,0x686546);
    strip(-19.3,.18,-19.4,.68,0x383643,0xb49764);
    strip(-19.4,.68,-20.2,.68,0xe7ce72,0x7f7357);
    strip(-42,.18,-42,1.3,0x33364b,0xb9ab6b);
    strip(-9.03,.16,-9.08,.84,0x444457,0xd8b987);
    strip(-9.08,.84,-10.65,.84,0xffedac,0x89705d);
    strip(8.73,0,8.89,.28,0x403a49,0x786878,true);
    strip(8.89,.28,8.96,1.03,0xa094a1,0xf5c491,true);
    strip(8.96,1.03,9.41,1.03,0xfff3d1,0xe2b586,true);
    strip(9.41,.88,10.58,.94,0x99965c,0x52634a);
    return b.mesh(new THREE.MeshBasicMaterial({map,vertexColors:true,side:THREE.DoubleSide}));
}

function canalLamp(b,z) {
    // Silver pole with an upswept arm and a diagonal brace.
    b.box(9.23,1.19,z,.32,.37,.32,0x4c4550);
    b.box(9.23,5.67,z,.143,8.98,.143,0x565267);
    b.box(9.16,5.67,z+.064,.039,8.98,.032,0xffd4a3);
    const arm=(x,y,u,v,h,color)=>b.quad([x,y,z],[u,v,z],[u,v+h,z],[x,y+h,z],color);
    arm(9.23,9.86,7.36,10.83,.085,0xe7b993);
    arm(9.23,9.06,7.36,10.83,.05,0x978182);
    arm(7.36,10.83,6.44,10.94,.085,0xffdea3);
    b.box(6.23,10.94,z,.94,.15,.39,0x696378);
    b.box(6.23,10.84,z,.79,.08,.32,0xfff6d6);
}

export function canal(map,gateway) {
    const city=new THREE.Group(), b=new Batch(), paint=new Batch();
    city.add(verges());
    // A separate carriageway runs behind the low central hedge.
    b.box(-9.8,.085,-224,2.02,.19,480,0x83685c);
    b.box(-19,.09,-224,.32,.21,480,0xa78874);
    b.box(-18.48,.008,-224,.14,.018,480,0xd1baa0);
    const rand=noise(27);
    for(let z=-17;z>-440;z-=16+rand()*9) {
        if(Math.abs(-z-GATEWAY.ahead)<27) continue;
        palm(b,-21-rand()*2,z,9+rand()*5,rand);
    }
    for(let z=12;z>-456;z-=8) {
        b.box(-14.8,.01,z,.12,.022,3.2,0xd9c5ad);
        b.box(8.87,.81,z,.094,.135,.18,0xffdd91);
    }
    for(let z=8;z>-456;z-=LAMP_SPACING) {
        canalLamp(b,z);
        flare(city,map,0xffa048,6.23,10.79,z+.27,5.1,3.8,.86);
    }
    const {x,ahead,width,height}=GATEWAY;
    const arch=sign(gateway,x,.18+height/2,-ahead,width,height,true);
    arch.rotation.y=.24;
    arch.material.fog=false;
    city.add(arch);
    const pool=sign(map,x,.21,-ahead+1,width*1.6,19,true);
    pool.rotation.x=-Math.PI/2;
    pool.material.color.setHex(0xffac3c);
    pool.material.blending=THREE.AdditiveBlending;
    pool.material.opacity=.52;
    city.add(pool);
    const roadName=banner('OKEECHOBEE RD');
    for(const z of [-54,-183]) {
        b.box(-9.85,2.52,z,.14,5,.14,0x807474);
        city.add(sign(roadName,-9.85,5.1,z+.1,5.12,1.02));
    }
    stripes(paint,0,true);
    const start=paint.mesh();
    start.layers.set(1);
    city.add(b.mesh(),start);
    return city;
}

function battlements(group,b,map,side) {
    const x=side*9.14;
    for(let i=0;i<6;i++) {
        const z=i*2-5;
        b.box(x,.48,z,1.16,1.04,1.975,0x3b475f);
        b.box(x,1.07,z,1.28,.16,1.975,0x8490a7);
        b.box(x,-2.54,z,1.06,5.09,2,0x121731);
        if(i%2) b.box(x,1.4,z,1.07,.61,1.36,0x525878);
    }
    b.box(x,1.37,0,1.47,2.8,1.37,0x353459);
    for(const y of [1.69,2.76]) b.box(x,y,0,1.59,.2,1.48,0x95808f);
    b.box(x,2.99,0,1.27,.39,1.28,0x482230);
    b.box(x,3.16,0,1.39,.095,1.34,0xff9531);
    for(let i=0;i<9;i++) {
        const dx=.45*Math.sin(i*7.4),z=.48*Math.cos(i*7.4);
        b.triangle([x+dx-.25,3.22,z],[x+dx+.16,3.22,z],
            [x+dx-.26,4.53+.46*Math.sin(i*17.2),z+.27],i%2 ? 0xff6014 : 0xffe180);
    }
    flare(group,map,0xff6c1f,x,3.85,.8,6.4,7);
    flare(group,map,0xffbf56,x,3.61,.81,2.5,3.2);
    // Lantern light on the inner face of the parapet.
    flare(group,map,0xff6b21,side*8.32,.68,0,3.95,2.86,.62);
}

function jungle(b,side,rand) {
    for(let j=0;j<6;j++) {
        const x=side*(10.25+rand()*5.4), z=rand()*12-6;
        const scale=.58+rand()**2*1.74;
        const peak=[x+rand()-.5,scale,z+rand()-.5];
        for(let i=0;i<7;i++) {
            const p=a=>[x+scale*Math.cos(a),-.18,z+scale*Math.sin(a)];
            b.triangle(peak,p(i*.9),p((i+1)*.9),[0x5a3737,0x342130,0x261929][i%3],.68+rand()*.75);
        }
        if(rand()<.22) continue;
        const warm=rand()<.28;
        for(let i=0;i<15;i++) {
            const a=i*2.4+j, l=scale*(.81+rand()*1.25);
            const p=(r,y,w)=>[x+l*r*Math.cos(a)-w*Math.sin(a),y,z+l*r*Math.sin(a)+w*Math.cos(a)];
            const root=p(0,.48*scale,0), tip=p(1,scale*(.73+rand()),0);
            const mid=p(.43,l*.7+scale,0);
            for(const d of sides) {
                const edge=p(.51,l*.65+scale,.29*d);
                b.triangle(root,mid,edge,d<0?0x455421:0x1a3327);
                b.triangle(mid,tip,edge,d<0?(warm?0xc28228:0x778634):0x415121);
            }
        }
    }
}

function stardust(group,side,rand) {
    const b=new Batch();
    for(let i=0;i<42;i++) {
        const x=side*(9+rand()*18),y=rand()*22-8,z=rand()*12-6;
        const r=.034+rand()**5*.48;
        const a=[x-r,y,z],c=[x+r,y,z],d=[x,y,z+r],t=[x,y+r*1.92,z],u=[x,y-r*1.92,z];
        b.triangle(a,d,t,0x7637db);
        b.triangle(a,d,u,0x562592);
        b.triangle(d,c,t,0xffb0ff);
        b.triangle(d,c,u,0x6fc6ff);
    }
    group.add(b.mesh());
}

function edges(stage,map) {
    const group=new THREE.Group(), rand=noise(stage+17);
    const sections=[];
    for(let i=0;i<3;i++) {
        const section=new THREE.Group(), b=new Batch();
        for(const side of sides) {
            if(stage===1) battlements(section,b,map,side);
            if(stage===2) jungle(b,side,rand);
            if(stage===3) stardust(section,side,rand);
        }
        if(b.xyz.length) section.add(b.mesh());
        sections.push(section);
    }
    for(let i=0;i<12;i++) group.add(sections[i%3].clone());
    return group;
}

// The bridge, trail and light grid all share the same ground plane and
// perspective. Only UVs and a small pool of scenery sections move.
export function timeRoad(stage,terrain,map) {
    const group=new THREE.Group(), scenery=edges(stage,map);
    const uniforms={
        travel:{value:0}, stage:{value:stage}, atlas:{value:terrain},
        carX:{value:0}, loaded:{value:false}
    };
    const surface=new THREE.ShaderMaterial({
        uniforms, transparent:true, depthWrite:false,
        vertexShader:`
            varying vec3 p;
            void main(){
                p=(modelMatrix*vec4(position,1.)).xyz;
                gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
            }`,
        fragmentShader:`
            varying vec3 p;
            uniform sampler2D atlas;
            uniform int stage;
            uniform bool loaded;
            uniform float travel,carX;
            float line(float x,float w){
                float aa=clamp(fwidth(x),.003,.35);
                return 1.-smoothstep(w-aa,w+aa,abs(x));
            }
            void main(){
                float z=p.z-travel;
                float x=abs(p.x);
                float alpha=1.-smoothstep(55.,119.,-p.z);
                float lamp=mod(z+6.,12.)-6.;
                float edge=line(x-8.39,.052);
                float lane=line(abs(mod(p.x+2.125,4.25)-2.125),.034);
                vec3 color;
                if(stage==3){
                    float stripe=line(mod(z+1.5,3.)-1.5,.029);
                    float glow=exp(-abs(x-8.31)*2.);
                    color=vec3(.029,.012,.091)+vec3(.31,.075,.72)*(stripe*.5+glow);
                    color+=vec3(.14,.59,1.)*(lane*.9+edge);
                    alpha*=.48+.45*max(edge,lane);
                }else{
                    bool forest=stage==1;
                    float u=forest ? p.x/17.2+.5 : p.x/29.+.5;
                    color=texture2D(atlas,vec2(.5*clamp(u,.005,.995)+(forest?0.:.5),-z/(forest?20.:31.))).rgb;
                    if(!loaded) color=forest?vec3(.1,.13,.17):vec3(.31,.085,.04);
                    float track=abs(abs(mod(p.x,4.25)-2.125)-1.17);
                    color*=1.-.28*exp(-track*track*3.);
                    if(forest){
                        color*=vec3(.66,.85,1.24);
                        color+=vec3(.94,.27,.039)*exp(-.123*lamp*lamp-.88*(9.-x));
                        color+=vec3(.81,.72,.38)*edge;
                    }else{
                        alpha*=1.-smoothstep(11.4,14.5,x);
                        color*=vec3(1.06,.85,.73);
                    }
                    color+=vec3(.42,.31,.16)*lane*.34*step(3.4,mod(z,5.));
                    color=mix(color,forest?vec3(.081,.24,.39):vec3(.52,.18,.072),.6*smoothstep(20.,93.,-p.z));
                }
                vec2 under=p.xz-vec2(carX,2.45);
                color*=1.-.81*exp(-dot(under*vec2(.48,.26),under*vec2(.48,.26)));
                color+=vec3(.035,.25,.86)*exp(-.33*under.x*under.x-.18*(under.y-2.6)*(under.y-2.6));
                gl_FragColor=vec4(color,alpha);
                #include <colorspace_fragment>
            }`
    });
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(stage===2?29:17.2,138),surface);
    plane.rotation.x=-Math.PI/2;
    plane.position.z=-56;
    plane.renderOrder=-2;
    group.add(plane,scenery);
    group.update=(meters,x)=>{
        const travel=-flightZ(meters);
        uniforms.travel.value=travel;
        uniforms.carX.value=x;
        uniforms.loaded.value=!!terrain.image?.naturalWidth;
        for(let i=0;i<scenery.children.length;i++)
            scenery.children[i].position.z=15-((i*12+159-travel%144)%144);
    };
    return group;
}
