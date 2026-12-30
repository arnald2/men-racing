import * as THREE from '../vendor/three/three.module.min.js';
import { galaxyTexture } from '../wormhole.js?v=42';
import { tunnelTravel, tunnelBend } from '../tunnel-motion.js';
import { noise } from './geometry.js';
import { flare } from './flight-models.js?v=46';

const palettes = [
    [0x3610b0,0x4edfff,0xff46d6],
    [0x580d90,0xff9c37,0xff3473],
    [0x11168c,0x57ecff,0xb560ff]
];

// A twisting open tube surrounds the camera. The current and streaks move
// along its axis, with the exit straightening out before the next obstacle.
export class TimeTunnel {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(76,16/9,.1,161);
    galaxies = [];

    constructor(map) {
        const random=noise(211);
        this.scene.background=new THREE.Color(0x060523);
        this.uniforms={
            run:{value:0}, bend:{value:new THREE.Vector2()},
            base:{value:new THREE.Color()}, ice:{value:new THREE.Color()}, fire:{value:new THREE.Color()}
        };
        const wall=new THREE.ShaderMaterial({
            side:THREE.DoubleSide, uniforms:this.uniforms,
            vertexShader:`
                varying vec2 flow;
                uniform vec2 bend;
                uniform float run;
                void main(){
                    vec3 p=position;
                    float t=uv.y;
                    float angle=uv.x*6.2831853;
                    float twist=angle*5.+t*12.+run*3.;
                    p.xz*=1.+.073*sin(twist)+.058*sin(3.*angle-21.*t-run*5.);
                    p.xz+=bend*t*t;
                    flow=vec2(angle,t);
                    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
                }`,
            fragmentShader:`
                varying vec2 flow;
                uniform float run;
                uniform vec3 base,ice,fire;
                void main(){
                    float t=flow.y;
                    float a=flow.x+3.2*t-run*.78;
                    float swirl=a+.11*sin(5.*a+17.*t+run)+.049*cos(9.*a-13.*t-run);
                    float d=t*23.+run*4.+.29*sin(4.*a-3.*t);
                    float band=pow(.5+.5*cos(swirl*9.),4.);
                    float thread=pow(.5+.5*cos(swirl*41.+d),20.);
                    float hoop=pow(.5+.5*cos(d*6.2831853),32.);
                    vec3 tint=mix(ice,fire,.5+.5*sin(swirl*3.+run));
                    vec3 c=base*(.24+band*.72+.17*sin(d*5.));
                    c+=tint*(.13*band+.47*thread*band+.45*hoop*(.2+.8*band));
                    c=mix(c,ice,.76*smoothstep(.46,.9,t));
                    gl_FragColor=vec4(c,1.);
                    #include <colorspace_fragment>
                }`
        });
        const tube=new THREE.Mesh(new THREE.CylinderGeometry(12,12,146,80,92,true),wall);
        tube.rotation.x=-Math.PI/2;
        tube.position.z=-71;
        this.scene.add(tube);
        const coords=[], colors=[];
        for(let i=0;i<645;i++) {
            const a=i*2.4,r=3+random()*7.9,z=-random()*124;
            const x=r*Math.cos(a),y=r*Math.sin(a);
            coords.push(x,y,z,x,y,z-1.2-random()*4.8);
            colors.push(.86,.88,1,.072,.084,.35);
        }
        const streaks=new THREE.BufferGeometry();
        streaks.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
        streaks.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
        this.stars=new THREE.Group();
        for (let i=0;i<2;i++) {
            const rays=new THREE.LineSegments(streaks,new THREE.LineBasicMaterial({
                vertexColors:true,transparent:true,opacity:.76,blending:THREE.AdditiveBlending,depthWrite:false
            }));
            rays.position.z=-124*i;
            this.stars.add(rays);
        }
        this.scene.add(this.stars);
        const texture=new THREE.CanvasTexture(galaxyTexture());
        texture.colorSpace=THREE.SRGBColorSpace;
        for(let i=0;i<11;i++) {
            const disk=new THREE.Mesh(new THREE.PlaneGeometry(8.3,8.3),
                new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,
                    blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
            this.scene.add(disk);
            this.galaxies.push(disk);
        }
        this.exit=new THREE.Group();
        this.scene.add(this.exit);
        flare(this.exit,map,0x40a0ff,0,0,0,59);
        flare(this.exit,map,0x47ffff,0,0,0,29);
        flare(this.exit,map,0xffffff,0,0,0,12);
        flare(this.exit,map,0x80fcff,0,0,0,74,1.2);
    }

    update(phase,stage,steer,reduced) {
        const u=this.uniforms;
        const travel=tunnelTravel(phase,stage,reduced);
        const wave=tunnelBend(phase,reduced);
        const [base,ice,fire]=palettes[stage];
        u.base.value.set(base);
        u.ice.value.set(ice);
        u.fire.value.set(fire);
        u.run.value=travel;
        u.bend.value.set(7*wave*Math.sin(travel*3),-6*wave);
        this.stars.position.z=(travel*81)%124;
        this.stars.rotation.z=travel*.42;
        this.exit.position.set(u.bend.value.x,u.bend.value.y,-132);
        this.camera.position.x=wave*steer*.014;
        this.camera.rotation.set(-.28+.16*wave,wave*.074*Math.sin(travel*2),wave*.093);
        this.galaxies.forEach((disk,i)=>{
            const a=i*2.4+travel*.61;
            disk.position.set(Math.cos(a)*7.6,Math.sin(a)*7.6,3-((i*11.3+123-travel*33%118)%118));
            disk.rotation.set(.58*Math.sin(i),.53*Math.cos(i),travel+i);
        });
    }
}
