import * as THREE from '../vendor/three/three.module.min.js';
import { Batch, noise } from './geometry.js';
import { hazardRadius } from './flight-camera.js?v=46';

const TAU = Math.PI*2;
const sides = [-1,1];

// Solids use local lighting. The emissive bands and sparks keep their
// colour against the different skies.
function solid(parent,geometry,color,x,y,z,emissive=false) {
    const material = emissive ? new THREE.MeshBasicMaterial({color}) :
        new THREE.MeshPhongMaterial({color,flatShading:true,shininess:34});
    const mesh = new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
}

export function flare(parent,texture,color,x,y,z,width,height=width,opacity=1) {
    const mesh = new THREE.Sprite(new THREE.SpriteMaterial({
        map:texture, color, blending:THREE.AdditiveBlending, transparent:true,
        depthWrite:false, opacity, fog:false
    }));
    mesh.position.set(x,y,z);
    mesh.scale.set(width,height,1);
    parent.add(mesh);
    return mesh;
}

export function booster() {
    const group = new THREE.Group(), frame = new Batch();
    const tube = (front,rear,length,z,color,lit=false) => {
        const mesh = solid(group,new THREE.CylinderGeometry(front,rear,length,32),color,0,0,z,lit);
        mesh.rotation.x=-Math.PI/2;
    };
    tube(.04,.44,.75,-1.12,0xff3e24);
    tube(.44,.45,1.65,.055,0xa4afd1);
    for (const z of [-.69,-.27,.2,.72]) {
        tube(.483,.483,.115,z,0x33264e);
        tube(.49,.49,.048,z,0xc842ff,true);
    }
    for(const z of [-.55,.55]) tube(.475,.475,.114,z,0xff9a0a);
    tube(.42,.51,.47,1.05,0x3e4374);
    tube(.53,.53,.109,1.27,0xa8c4ee);
    tube(.454,.454,.02,1.333,0x081326,true);
    solid(group,new THREE.TorusGeometry(.392,.032,8,36),0x4afaff,0,0,1.35,true);
    solid(group,new THREE.TorusGeometry(.285,.018,8,36),0xa778ff,0,0,1.351,true);
    for (let i=0;i<16;i++) {
        const a=TAU*i/16;
        frame.box(.485*Math.cos(a),.485*Math.sin(a),1.34,.04,.04,.025,0x303750);
    }
    for(const d of sides) {
        frame.box(.52*d,-.42,0,.11,.36,1.33,0x403653);
        frame.box(.52*d,-.38,.56,.142,.116,.23,0x57eaff);
        frame.triangle([d*.31,.15,.23],[d*.87,.69,.94],[d*.39,.1,1.11],0xe62242);
        frame.triangle([d*.34,.17,.44],[d*.775,.592,.94],[d*.4,.2,.88],0xff8629);
    }
    frame.triangle([0,.379,-.41],[0,.86,.66],[0,.37,.82],0xff4125);
    group.add(frame.mesh());
    return group;
}

function coach(parent) {
    const b=new Batch(), panels=new Batch();
    const gold=0xffba43, trim=0x4a1b15;
    panels.box(0,2.48,0,4.08,2.55,2.4,0x999999);
    panels.box(0,2.52,1.24,3.74,1.99,.13,0x62627a);
    b.box(0,3.83,0,4.5,.27,2.69,trim);
    panels.box(0,4.04,0,4.03,.21,2.46,0xcccccc);
    b.box(0,4.23,0,3.28,.23,2.24,trim);
    for (const y of [1.29,1.52,3.54,3.74,4.16]) b.box(0,y,0,4.32,.086,2.72,gold);
    for (const d of sides) {
        for (const x of [1.05,1.91]) b.box(x*d,2.53,1.39,.1,2.33,.117,gold);
        b.box(1.478*d,2.72,1.326,.68,1.19,.066,0xff6b18);
        b.box(1.478*d,2.72,1.385,.078,1.37,.077,trim);
        b.box(1.478*d,2.72,1.385,.72,.09,.077,trim);
        b.box(2.21*d,3.07,1.137,.346,.55,.366,0xffed99);
        b.box(2.21*d,3.41,1.137,.43,.12,.45,trim);
        panels.triangle([.998*d,3.52,1.425],[0,3.52,1.425],[d*.958,2.05,1.425],0xdcdcdc);
        panels.triangle([.739*d,3.52,1.43],[0,3.52,1.43],[d*.71,2.426,1.43],0xffffff);
    }
    b.quad([-.53,2.12,1.47],[0,2.69,1.47],[.53,2.12,1.47],[0,1.66,1.47],gold);
    panels.quad([-.329,2.12,1.48],[0,2.46,1.48],[.329,2.12,1.48],[0,1.84,1.48],0xececec);
    const cabin=b.mesh(), paint=panels.mesh();
    cabin.add(paint);
    parent.add(cabin);

    // Axles span the road. Rotate one shared ring-and-spoke mesh about X.
    const wheel=new Batch(), wheels=[];
    const rim=(x,a,r)=>[x,r*Math.cos(a),r*Math.sin(a)];
    for(let j=0;j<24;j++) {
        const a=j*TAU/24, end=(j+1)*TAU/24;
        wheel.quad(rim(-.17,a,1),rim(.17,a,1),rim(.17,end,1),rim(-.17,end,1),0x382022);
        for(const d of sides) {
            const p=(t,r)=>rim(d*.17,t,r);
            wheel.quad(p(a,1),p(end,1),p(end,.84),p(a,.84),gold);
            if(j%2) wheel.quad(p(a-.2,.11),p(a+.2,.11),p(a+.06,.85),p(a-.06,.85),0xca6d24);
        }
    }
    wheel.box(0,0,0,.54,.39,.39,gold);
    const template=wheel.mesh();
    for(const z of [-1.17,1.22]) for(const d of sides) {
        const rolling=template.clone();
        rolling.position.set(d*2.18,1,z);
        wheels.push(rolling);
        parent.add(rolling);
    }
    return (t,obj,travel)=>{
        for(const wheel of wheels) wheel.rotation.x=-travel;
        cabin.position.y=t ? Math.abs(Math.sin(travel*.77))*.095 : 0;
        cabin.rotation.z=t ? Math.sin(travel*.5)*.018 : 0;
        paint.material.color.setHex(obj.burning ? 0xf43238 : 0x199aff);
    };
}

function protostar(parent,map) {
    const core=solid(parent,new THREE.SphereGeometry(1.27,30,18),0xfff8c5,0,2.76,0,true);
    const disk=new THREE.Group();
    disk.position.y=2.76;
    for (let i=0;i<15;i++) {
        const orbit=solid(disk,new THREE.TorusGeometry(1.42+i*.094,.028,4,66,1.9+i%4),
            [0xff4143,0xffcd64,0xff7d28][i%3],0,0,.11*Math.sin(i),true);
        orbit.rotation.z=i*2.4;
    }
    parent.add(disk);
    flare(parent,map,0xff5d1a,0,2.76,1.28,8);
    flare(parent,map,0xffd043,0,2.76,1.37,5.4);
    flare(parent,map,0xffffff,0,2.76,1.41,7,.25);
    return t=>{
        disk.rotation.set(1.23,.23,2*t);
        core.scale.setScalar(1+.07*Math.cos(9*t));
    };
}

export function hazard(kind,map) {
    const group=new THREE.Group();
    const body=new THREE.Group();
    group.add(body);
    flare(group,map,0xff132b,0,.26,1.84,hazardRadius*3.25,2.43,.9);
    if(kind==='star') {
        group.animate=protostar(body,map);
        return group;
    }
    const roll=coach(body);
    const fire=new Batch(), rand=noise(29);
    for(let i=0;i<55;i++) {
        const x=(rand()-.5)*4.3, y=rand()*.46;
        const h=.29+rand()*1.24;
        fire.triangle([x-.211,y,0],[x+.185,y,0],[x+.34,y+h,0],0xff4111);
        fire.triangle([x-.162,y,.01],[x+.125,y,.01],[x+.13,y+h*.76,.01],0xffcf39);
    }
    const flames=fire.mesh();
    flames.position.set(0,3.86,.6);
    group.add(flames);
    const halo=flare(group,map,0xff360b,0,3.8,-1,9,8,.97);
    group.animate=(t,obj,travel)=>{
        roll(t,obj,travel);
        flames.visible=halo.visible=obj.burning;
        flames.scale.y=.92+.125*Math.sin(21*t+obj.lane);
    };
    return group;
}
