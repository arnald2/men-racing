import * as THREE from './vendor/three/three.module.min.js';
import { drawStreetHUD, drawHotFender } from './street-run.js?v=47';
import { engineHeat } from './heat.js';
import { drawSurge } from './surge.js?v=42';
import { driverTag } from './time-art.js?v=46';
import { glow, haloSprite } from './lighting.js?v=10';
import { CAR_TYPES, clamp } from './utils.js?v=7';
import { RaceView } from './three/race-view.js';
import { ChaseRig, centerX, centerZ, roadX, roadZ } from './three/camera.js?v=46';
import { vehicle, shadowTexture, groundShadow } from './three/cars.js?v=47';
import { exhaust } from './three/exhaust.js?v=47';
import { loadCoupe } from './three/coupe.js?v=47';
import { skyline, boulevard } from './three/boulevard.js?v=46';
import { Asphalt } from './three/asphalt.js?v=44';

const cyan='#64f6ff', pink='#ff567d';
const local=new THREE.Vector3();
const hotReflection=new THREE.Color(6,.085,.008);
await loadCoupe();

function release(group,keep=[]) {
    group.traverse(item=>{
        if(item.isInstancedMesh) item.dispose();
        item.geometry?.dispose();
        if(item.material?.map && !keep.includes(item.material.map)) item.material.map.dispose();
        item.material?.dispose();
    });
    group.clear();
}

function trails(c,boost,distance) {
    if (boost<.05) return;
    c.save();
    c.globalCompositeOperation='lighter';
    c.globalAlpha=boost*.58;
    for (const d of [-1,1]) glow(c,640+d*673,462,247,511,'#174dff',.82);
    for(let i=0;i<85;i++) {
        const r=((distance*1.7+i*71.73)%695)+240;
        const a=i*2.41;
        const x=r*Math.cos(a), y=.69*r*Math.sin(a);
        c.strokeStyle=i%3?'#68cfff91':'#ffffffb9';
        c.lineWidth=r/464;
        c.beginPath();
        c.moveTo(640+x,244+y);
        c.lineTo(640+x*1.23,244+y*1.23);
        c.stroke();
    }
    c.restore();
}

export class Street3D extends RaceView {
    rig=new ChaseRig();
    scene=new THREE.Scene();
    traffic=new THREE.Group();
    actors=[];
    tuners=[];

    constructor(game,onFailure) {
        super(game,onFailure,false);
        this.renderer.setClearColor(0x633770);
        this.scene.fog=new THREE.Fog(0x9e527d,23,132);
        this.rig.camera.layers.enable(1);
        this.road=new Asphalt();
        this.road.mesh.layers.set(1);
        this.scene.add(this.road.mesh,this.traffic);
        this.flare=new THREE.CanvasTexture(haloSprite('#ffffff'));
        this.shadow=shadowTexture();
    }

    addCar(group,car,model=-1) {
        const mesh=vehicle(this.road.uniforms.bridge,car.color,model,car.bodyType);
        mesh.add(groundShadow(this.shadow));
        group.add(mesh);
        return mesh;
    }

    buildScenery() {
        const g=this.game;
        // The route is fixed. Only traffic is re-rolled for a rematch.
        if(!this.sky) {
            this.sky=skyline(g.chaseView.sky);
            this.scene.add(this.sky);
            boulevard(g,this.scene,this.flare);
            this.road.uniforms.bridge.value.set(roadZ(g,g.overpassY),roadZ(g,g.overpassY+g.overpassHeight));
            this.tuners=CAR_TYPES.slice(0,2).map((car,i)=>{
                const mesh=this.addCar(this.scene,car,i);
                mesh.exhaust=exhaust(mesh.pipes);
                mesh.add(mesh.exhaust);
                return mesh;
            });
        }
        release(this.traffic,[this.shadow,this.flare]);
        this.actors=[];
        const add=(car,deck=false)=>{
            const mesh=this.addCar(this.traffic,car);
            const across=!!car.dir;
            if(across) mesh.rotation.y=-car.dir*Math.PI/2;
            if(car.isSemi) mesh.scale.set(1.15,1.64,2);
            let brake;
            if(!across) {
                brake=new THREE.MeshBasicMaterial({
                    map:this.flare, color:0xff1232, transparent:true,
                    depthWrite:false, blending:THREE.AdditiveBlending
                });
                for(const side of [-1,1]) {
                    const lamp=new THREE.Mesh(new THREE.PlaneGeometry(1.36,.84),brake);
                    lamp.position.set(.77*side,.755,2.05);
                    mesh.add(lamp);
                }
            }
            this.actors.push({car,mesh,deck,across,brake});
        };
        g.trafficCars.forEach(car=>add(car));
        for(const st of g.sideStreets) st.crossCars.forEach(car=>add(car));
        for(const car of g.overpassCars) add(car,true);
    }

    reset() {
        this.rig.reset(this.game);
    }

    update(dt) {
        this.rig.update(this.game,dt);
    }

    position(car) {
        return this.rig.project(centerX(car),0,roadZ(this.game,car.y+car.height));
    }

    placeCars() {
        const g=this.game, {camera}=this.rig;
        const uniforms=this.road.uniforms;
        for(const {car,mesh,across,deck,brake} of this.actors) {
            const z=deck ? roadZ(g,g.overpassY+car.yOffset) : across ? roadZ(g,car.y) : centerZ(g,car);
            const x=across ? roadX(car.x) : centerX(car);
            const depth=camera.position.z-z;
            mesh.visible=!car.exploded && depth>1 && depth<119 && Math.abs(x-camera.position.x)<depth*1.67+3;
            if(mesh.visible) {
                mesh.position.set(x,deck?8.13:0,z);
                mesh.spin(car.wheelPhase*.31);
                if(brake) brake.opacity=car.isBraking ? 1 : .43;
            }
        }
        this.tuners.forEach(mesh=>mesh.visible=false);
        for(const car of [g.car1,g.car2]) {
            const mesh=this.tuners[CAR_TYPES.findIndex(type=>type.color===car.color)];
            const x=centerX(car),z=centerZ(g,car);
            // Retire a passed rival before it can obscure the player's bumper.
            mesh.visible=!car.hasExploded && z<camera.position.z-4.55 && z>camera.position.z-122;
            const turn=car.steerAngle*.16;
            const pitch=g.reducedMotion.matches ? 0 : car.wheelieAmount*.054;
            mesh.position.set(x,pitch*1.33,z);
            mesh.rotation.set(pitch,-turn,turn*.095,'YXZ');
            mesh.exhaust.update(car,pitch,g.reducedMotion.matches);
            mesh.brake?.(car.isBraking);
            const paint=mesh.body.material.uniforms;
            const heat=engineHeat(car);
            paint.engineHeat.value=heat;
            if(paint.thrustGlow) paint.thrustGlow.value=car.isBoosting && !car.blocked ? .55*(1-heat) : 0;
            if(!car.isAI) {
                // Reuse the existing wet-road light footprint under the chassis.
                const hot=clamp(heat*1.65,0,1);
                uniforms.tint.value.set(car.color).lerp(hotReflection,heat);
                uniforms.boost.value=this.rig.boost*(1-hot);
            }
            mesh.spin(car.wheelPhase*.29);
            const light=car.isAI?uniforms.rival:uniforms.player;
            light.value.set(mesh.visible ? x : 1000,z,turn,car.isBraking ? .94 : .39);
        }
    }

    drawRacerEffects(c,car) {
        const g=this.game, reduced=g.reducedMotion.matches;
        const mesh=this.tuners[CAR_TYPES.findIndex(type=>type.color===car.color)];
        const distance=this.rig.camera.position.z-mesh.position.z;
        if(!mesh.visible || distance>76) return;
        const project=(x,y,z)=>{
            local.set(x,y,z).applyMatrix4(mesh.matrixWorld);
            return this.rig.project(local.x,local.y,local.z);
        };
        const s=9/distance;
        const heat=mesh.body.material.uniforms.engineHeat.value;
        for(const d of [-1,1]) {
            const light=project(d*mesh.tail.x,mesh.tail.y,mesh.tail.z);
            glow(c,light.x,light.y,45*s,25*s,'#ff0b30',car.isBraking ? .9 : .47);
            if(heat>0) {
                const fender=project(d*.86,.9,.87);
                drawHotFender(c,fender.x,fender.y,d,s,heat,car.visualTime,reduced);
            }
        }
        const roof=project(0,mesh.roof+.03,.55);
        if(heat>0) {
            const bumper=project(0,.45,2.04);
            glow(c,roof.x,roof.y-9*s,136*s,64*s,'#ff2105',heat*.5);
            glow(c,bumper.x,bumper.y,161*s,71*s,'#ff1700',heat*.55);
        }
        if(g.raceFinished) return;
        if(car.isAI) {
            if(distance<30 && car.y<=g.car1.y+20)
                driverTag(c,roof.x,roof.y-20,g.aiDriver.firstName,pink);
            return;
        }
        if(!g.raceStarted) driverTag(c,roof.x,roof.y-20,'YOU',cyan);
        const p=this.position(car);
        if(car.blocked) {
            c.textAlign='center';
            c.fillStyle='#ffda64';
            c.font='italic 900 17px Arial';
            c.fillText('BLOCKED',p.x,p.y+23);
        }
        c.save();
        c.translate(p.x-car.x-car.width/2,0);
        car.drawHeatWarning(c,p.y+25);
        c.restore();
    }

    draw() {
        const {game:g,scene,rig,renderer}=this;
        const c=this.beginFrame();
        this.sky.position.z=rig.camera.position.z-139;
        this.placeCars();
        this.road.render(renderer,scene,rig.camera);
        c.save();
        if(!g.reducedMotion.matches && !g.raceFinished) {
            if (g.boostAge<.35) drawSurge(c,640,250,g.boostAge/.35,cyan,.32,false);
            trails(c,rig.boost,g.startY-g.car1.y);
        }
        c.fillStyle=g.vignette;
        c.fillRect(0,0,1280,720);
        this.drawRacerEffects(c,g.car2);
        this.drawRacerEffects(c,g.car1);
        for(const source of [g.worldParticles,g.car1.particles,g.car2.particles]) {
            for(const part of source.particles) {
                const z=roadZ(g,part.y), depth=rig.camera.position.z-z;
                if(depth<2||depth>70) continue;
                const p=rig.project(roadX(part.x),.47,z);
                const r=part.size*39/depth;
                glow(c,p.x,p.y,r,r,part.color,part.alpha);
            }
        }
        if(!g.raceFinished) drawStreetHUD(c,g);
        c.restore();
    }

    dispose() {
        release(this.scene);
        this.road.dispose();
        super.dispose();
    }
}
