import * as THREE from './vendor/three/three.module.min.js';
import { CAR_TYPES, clamp } from './utils.js?v=7';
import { glow, haloSprite } from './lighting.js?v=10';
import { ERAS, DRAG_CAR_WIDTH, PIXELS_PER_METER, SIGHT_DISTANCE,
    visibleHazard, previewHazard, racerAt } from './time-course.js?v=46';
import { dangerBrackets, dinosaurFrame, DINOSAURS } from './warp-road.js?v=46';
import { portalRadius } from './tunnel-motion.js';
import { vehicle, shadowTexture, groundShadow } from './three/cars.js?v=47';
import { RaceView } from './three/race-view.js';
import { loadCoupe, loadBooster, boosterBody } from './three/coupe.js?v=47';
import { Asphalt } from './three/asphalt.js?v=44';
import { booster, hazard } from './three/flight-models.js?v=46';
import { timeRoad, canal } from './three/flight-worlds.js?v=46';
import { TimeTunnel } from './three/time-tunnel.js?v=46';
import { HORIZON, flightCamera, flightX, flightZ, carDepth, project, hazardPose } from './three/flight-camera.js?v=46';

const center = car => flightX(car.x+car.width/2-640);
const local = new THREE.Vector3();
const ERA_LIGHTS = [
    { envLeft: 0xffb14d, envRight: 0x37b7dc, keyColor: 0xffdcc0 }, // 0: Okeechobee Road
    { envLeft: 0x55ffd2, envRight: 0xff8624, keyColor: 0xc8e4ff }, // 1: Medieval Forest
    { envLeft: 0xff6218, envRight: 0xffc652, keyColor: 0xff9f4e }, // 2: Cretaceous Volcano
    { envLeft: 0x42e8ff, envRight: 0xe444ff, keyColor: 0xfff0c2 }  // 3: Big Bang / Wormhole
];
await Promise.all([loadCoupe(), loadBooster()]);

function textureFrom(img) {
    const texture=new THREE.Texture(img);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=4;
    if (img.naturalWidth) texture.needsUpdate=true;
    else img.addEventListener('load',()=>texture.needsUpdate=true,{once:true});
    return texture;
}

function setLights(scene) {
    scene.add(new THREE.HemisphereLight(0xf0edff,0x472a61,1.67));
    const key=new THREE.DirectionalLight(0xffd19b,2.5);
    key.position.set(-4,7,3);
    const rim=new THREE.DirectionalLight(0x4cceff,3);
    rim.position.set(4,3,-2);
    scene.add(key,rim);
}

function racerSheet(map) {
    map.repeat.set(.5,1/3);
    const material=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false});
    return new THREE.Mesh(new THREE.PlaneGeometry(1,1),material);
}

function dinosaur(map,shadow) {
    const group=new THREE.Group(), animal=racerSheet(map), shade=groundShadow(shadow,1,1);
    group.add(shade,animal);
    group.animate=(t,obj)=>{
        const frame=dinosaurFrame(obj,t);
        const w=flightX(frame.width), h=flightX(frame.height);
        animal.visible=!!map.image.naturalWidth;
        map.offset.set(frame.col/2,(2-frame.row)/3);
        animal.scale.set(w*(obj.crossing || 1),h,1);
        animal.position.y=h*(frame.foot-.5);
        shade.scale.set(w*.91,3.4,1);
    };
    return group;
}

export class Time3D extends RaceView {
    camera=flightCamera();
    streetCamera=flightCamera();
    street=new THREE.Scene();
    course=new THREE.Scene();
    cockpit=new THREE.Scene();
    streetHorizon=HORIZON;
    road=new Asphalt({divided:true});

    constructor(game,art,onFailure) {
        super(game,onFailure,true);
        this.art=art;

        const map=new THREE.CanvasTexture(haloSprite('#ffffff'));
        const terrain=textureFrom(art.terrain);
        this.terrain=terrain;
        terrain.wrapT=THREE.MirroredRepeatWrapping;
        this.tunnel=new TimeTunnel(map);
        setLights(this.cockpit);
        setLights(this.course);
        const bridge=this.road.uniforms.bridge;
        bridge.value.set(-500,-480);
        const makeCar=index=>{
            const model=vehicle(bridge,CAR_TYPES[index].color,index);
            model.scale.set(flightX(DRAG_CAR_WIDTH)/2.2,1.25,carDepth/4);
            return model;
        };
        this.player=makeCar(0);
        this.rival=makeCar(1);
        this.rocket=boosterBody()||booster();
        this.player.add(this.rocket);
        this.cockpit.add(this.player);

        this.street.fog=new THREE.Fog(0x26314b,43,163);
        const shadow=shadowTexture();
        this.rival.add(groundShadow(shadow));
        this.playerShadow=groundShadow(shadow,5.44,7.49);
        this.road.mesh.layers.set(1);
        this.road.mesh.scale.x=17.7/66;
        this.street.add(this.road.mesh,canal(map,textureFrom(art['hialeah-gateway'])),this.rival,this.playerShadow);

        this.roads=ERAS.slice(1).map((era,i)=>timeRoad(i+1,terrain,map));
        this.course.add(...this.roads);
        this.knight=racerSheet(textureFrom(art.gallop));
        this.racerShadow=groundShadow(shadow,3.5,5.6);
        this.course.add(this.knight,this.racerShadow);
        // The current threat and preview share a walk cycle per species.
        const sheets=Object.entries(DINOSAURS).map(([id,sheet])=>[id,textureFrom(art[sheet.art])]);
        this.obstacles=[0,1].map(()=>({
            carriage:hazard('carriage',map),star:hazard('star',map),
            ...Object.fromEntries(sheets.map(([id,texture])=>[id,dinosaur(texture,shadow)]))
        }));
        this.actors=this.obstacles.flatMap(slot=>Object.values(slot));
        this.course.add(...this.actors);
        this.tubeFrame=new THREE.WebGLRenderTarget(960,540);
        this.mask=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
            depthTest:false, depthWrite:false,
            uniforms:{
                frame:{value:this.tubeFrame.texture},
                hole:{value:new THREE.Vector3()}, entering:{value:true}
            },
            vertexShader:`
                varying vec2 coords;
                void main(){ coords=uv; gl_Position=vec4(position.xy,0.,1.); }
            `,
            fragmentShader:`
                varying vec2 coords;
                uniform sampler2D frame;
                uniform vec3 hole;
                uniform bool entering;
                void main(){
                    vec2 px=vec2(coords.x,1.-coords.y)*vec2(1280.,720.);
                    if((distance(px,hole.xy)<hole.z)!=entering) discard;
                    gl_FragColor=texture2D(frame,coords);
                    #include <colorspace_fragment>
                }
            `
        }));
        this.mask.frustumCulled=false;
    }

    beginFrame() {
        this.markers=[];
        return super.beginFrame();
    }

    playerX(car) {
        return project(this.camera,center(car),0,carDepth/2).x;
    }

    applyLighting(stage,thrust=0,t=0) {
        const pal=ERA_LIGHTS[Math.max(0,Math.min(ERA_LIGHTS.length-1,stage))];
        for(const mesh of [this.player.body,this.rival.body,this.rocket]) {
            const u=mesh?.material?.uniforms;
            if(!u) continue;
            if(u.envLeft) u.envLeft.value.setHex(pal.envLeft);
            if(u.envRight) u.envRight.value.setHex(pal.envRight);
            if(u.keyColor) u.keyColor.value.setHex(pal.keyColor);
            if(u.clock) u.clock.value=t;
            if(u.thrustGlow) u.thrustGlow.value=mesh===this.rival.body ? 0 : thrust;
        }
    }

    pose(car,t) {
        const reduced=this.game.reducedMotion.matches;
        const {locked,elapsed,puffAt}=car.flight;
        const steer=clamp(car.velocity.x/car.maxSteerSpeed,-1,1);
        const kick=locked || reduced ? 0 : Math.max(0,1-(elapsed-puffAt)/.22);
        const hover=locked && !reduced ? .06+.058*Math.sin(t*9) : 0;
        this.lastThrust=car.isBoosting ? 1 : kick*.65;
        this.lastClock=t;
        this.player.position.set(center(car),hover,carDepth/2);
        this.player.rotation.set(hover*.38,-steer*.105,reduced?0:steer*.089,'YXZ');
        this.player.spin(car.wheelPhase*.29);
        this.rocket.position.set(0,(this.rocket.mountY??(this.player.roof+.59))+.07*kick,this.rocket.mountZ??.11);
        this.rocket.rotation.z=kick*.13*Math.sin(t*96);
        this.player.updateMatrixWorld();
        local.set(0,this.rocket.nozzleY??0,this.rocket.nozzleZ??1.36).applyMatrix4(this.rocket.matrixWorld);
        return project(this.camera,local.x,local.y,local.z);
    }

    drawStart(distance) {
        const {game:g,streetCamera:camera,rival,road,renderer}=this;
        this.applyLighting(0,this.lastThrust||0,this.lastClock||0);
        const car=g.car1, other=g.car2;
        camera.position.z=this.camera.position.z-distance;
        camera.updateMatrixWorld();
        const uv=road.uniforms;
        this.playerShadow.position.set(center(car),.031,carDepth/2-distance);
        uv.player.value.set(center(car),carDepth/2-distance,car.velocity.x*.0004,.4);
        uv.tint.value.set(car.color);
        const gap=other ? (car.y-other.y)/PIXELS_PER_METER : -Infinity;
        rival.visible=gap>-7.5;
        this.rivalTag=null;
        if(rival.visible) {
            const x=center(other), z=carDepth/2-distance-gap;
            rival.position.set(x,0,z);
            rival.rotation.y=-other.velocity.x*.0004;
            rival.spin(other.wheelPhase*.29);
            uv.rival.value.set(x,z,0,.51);
            this.rivalTag=project(camera,x,1.88,z);
        } else uv.rival.value.set(1000,0,0,0);
        road.render(renderer,this.street,camera);
    }

    placeRacer(era,m,t) {
        this.racerShadow.visible=false;
        this.knight.visible=false;
        const racer=racerAt(this.game.timeCourse,era,m);
        if(!racer) return;
        const mesh=this.knight, {map}=mesh.material;
        const lead=racer.lead+Math.max(0,era.at-m);
        if(!map.image.naturalWidth || lead<=-25) return;
        const size=4.51;
        const frame=Math.floor(t*16)%6;
        map.offset.set(frame%2/2,(2-Math.floor(frame/2))/3);
        mesh.visible=true;
        mesh.material.opacity=clamp((lead+25)/7,0,1);
        mesh.position.set(flightX(racer.x),size*.468,flightZ(lead));
        mesh.scale.setScalar(size);
        this.racerShadow.visible=true;
        this.racerShadow.material.opacity=.78*mesh.material.opacity;
        this.racerShadow.position.set(mesh.position.x,.031,mesh.position.z);
    }

    drawEra(stage,m,t) {
        const era=ERAS[stage], course=this.game.timeCourse;
        this.applyLighting(stage,this.lastThrust||0,t);
        this.roads.forEach((road,i)=>road.visible=i===stage-1);
        this.roads[stage-1].update(m,center(this.game.car1));
        this.placeRacer(era,m,t);
        for(const mesh of this.actors) mesh.visible=false;
        const current=visibleHazard(course,era,m);
        const next=previewHazard(course,current,m);
        for(const obj of [next,current]) {
            if(!obj) continue;
            const pose=hazardPose(this.camera,obj,m);
            const mesh=this.obstacles[obj===current?0:1][obj.species || obj.kind];
            mesh.visible=true;
            mesh.position.set(pose.x,0,pose.z);
            mesh.animate(t,obj,pose.travel);
            if(pose.gap>=0 || obj.pace) this.markers.push({...pose,obj,remaining:obj.meters-m,preview:obj===next});
        }
        this.renderer.render(this.course,this.camera);
    }

    drawTunnel(phase,index,offset,reduced,hole,reveal,entering) {
        const {renderer,tunnel,mask}=this;
        this.applyLighting(3,this.lastThrust||0,this.lastClock||0);
        tunnel.update(phase,index,offset,reduced);
        const inside=!entering && reveal<=0;
        if (inside || reduced) {
            if(inside || (reveal>.5)===entering) {
                this.markers=[];
                renderer.render(tunnel.scene,tunnel.camera);
            }
            return;
        }
        // During a transition only, sample the tube through the opening
        // in the street or use its inverse as the next era comes into view.
        const radius=portalRadius(reveal);
        const u=mask.material.uniforms;
        u.hole.value.set(hole.x,hole.y,radius);
        u.entering.value=entering;
        this.markers=this.markers.filter(({ground})=>
            (Math.hypot(ground.x-hole.x,ground.y-hole.y)<radius)!==entering);
        renderer.setRenderTarget(this.tubeFrame);
        renderer.render(tunnel.scene,tunnel.camera);
        renderer.setRenderTarget(null);
        renderer.autoClear=false;
        renderer.render(mask,this.camera);
        renderer.autoClear=true;
    }

    drawCar(ctx) {
        const {renderer}=this;
        renderer.autoClear=false;
        renderer.clearDepth();
        renderer.render(this.cockpit,this.camera);
        renderer.autoClear=true;
        ctx.save();
        for(const {ground,r,remaining,preview,obj} of this.markers) {
            ctx.globalAlpha=preview ? clamp((SIGHT_DISTANCE-remaining)/18,0,1) : 1;
            dangerBrackets(ctx,ground.x,ground.y,r,preview,obj);
        }
        ctx.restore();
        for(const side of [-1,1]) {
            local.copy(this.player.tail);
            local.x*=side;
            local.applyMatrix4(this.player.matrixWorld);
            const tail=project(this.camera,local.x,local.y,local.z);
            glow(ctx,tail.x,tail.y,44,22,'#ff1239',.51);
        }
    }

    dispose() {
        for(const scene of [this.street,this.course,this.cockpit,this.tunnel.scene]) {
            scene.traverse(obj=>{
                obj.geometry?.dispose();
                obj.material?.map?.dispose();
                obj.material?.dispose();
            });
        }
        this.terrain.dispose();
        this.mask.geometry.dispose();
        this.mask.material.dispose();
        this.tubeFrame.dispose();
        this.road.dispose();
        super.dispose();
    }
}
