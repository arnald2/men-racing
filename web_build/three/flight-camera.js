import { PerspectiveCamera, Vector3 } from '../vendor/three/three.module.min.js';
import { HAZARD_HALF_WIDTH, PIXELS_PER_METER, laneOffset } from '../time-course.js?v=30';

// Compress only the longitudinal axis. The front bumper is z=0 and a row
// 40 m away is half as wide as at impact, matching the original dodge timing.
const FOCAL = 800;
const DISTANCE = 17.5;
export const HORIZON = 210;
export const flightZ = metersAhead => -metersAhead * DISTANCE / 40;
export const flightX = offset => offset / PIXELS_PER_METER;
export const hazardRadius = flightX(HAZARD_HALF_WIDTH);
export const carDepth = 4.65;
const scratch = new Vector3();

export function flightCamera() {
    const camera = new PerspectiveCamera(360/Math.PI * Math.atan(360/FOCAL),16/9,.15,170);
    camera.setViewOffset(1280,720,0,360-HORIZON,1280,720);
    camera.position.set(0,6.5,DISTANCE);
    camera.layers.enable(1);
    camera.updateMatrixWorld();
    return camera;
}

export function project(camera,x,y,z) {
    const p = scratch.set(x,y,z).project(camera);
    return { x:640*(1+p.x), y:360*(1-p.y) };
}

export function hazardPose(camera,obj,meters) {
    const gap = obj.meters - meters;
    const x = flightX(laneOffset(obj.lane)), z = flightZ(gap);
    const ground = project(camera,x,0,z);
    const r = project(camera,x+hazardRadius,0,z).x - ground.x;
    return { x,z,gap,ground,r };
}
