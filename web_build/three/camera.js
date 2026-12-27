import { PerspectiveCamera, Vector3, MathUtils } from '../vendor/three/three.module.min.js';
import { PIXELS_PER_METER as PPM } from '../time-course.js?v=30';

export const roadX = x => (x - 640) / PPM;
export const roadZ = (game, y) => (y - game.startY) / PPM;
export const centerX = car => roadX(car.x + (car.width ?? car.w) / 2);
export const centerZ = (game, car) => roadZ(game, car.y + (car.height ?? car.h) / 2);
const point = new Vector3();

export class ChaseRig {
    camera = new PerspectiveCamera(54,16/9,.15,155);

    reset(game) {
        this.follow = centerX(game.car1);
        this.boost = 0;
        this.update(game, 0);
    }

    update(game, dt) {
        const {camera} = this;
        const car = game.car1;
        const reduced = game.reducedMotion.matches;
        const thrust = !reduced && car.isBoosting && !car.blocked && !car.hasExploded;
        this.boost = MathUtils.damp(this.boost, thrust ? 1 : 0, thrust ? 7 : 5, dt);
        const x = centerX(car);
        this.follow = reduced ? x : MathUtils.damp(this.follow,x,14,dt);
        const speed = reduced ? 0 : Math.min(1,car.getSpeed()/450);
        const stage = reduced ? 0 : MathUtils.smoothstep(game.countdownTime,0,3);
        const swing = reduced || !Number.isFinite(game.boostAge) ? 0 :
            Math.exp(-game.boostAge*3)*Math.sin(game.boostAge*5);
        const height = 4.24 - .34*speed - .26*this.boost - 1.45*stage;
        const distance = 7.1 + .55*stage;
        const side = .73*this.follow + 1.35*swing + 1.9*stage;
        camera.position.set(side, height, roadZ(game,car.y+car.height) + distance);
        camera.fov = 54 + speed*3 + this.boost*8;
        // Keep the contact patch on screen as the lens widens on boost.
        const pitch = Math.atan2(height,distance) - Math.atan(.71*Math.tan(camera.fov*Math.PI/360));
        camera.rotation.set(-pitch,.096*swing + .12*stage, reduced ? 0 : car.steerAngle*.014,'YXZ');
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
    }

    project(x,y,z) {
        point.set(x,y,z).project(this.camera);
        return {x:(point.x+1)*640, y:(1-point.y)*360};
    }
}
