// --- particles.js ---
import { glow } from './lighting.js?v=8';
import { randRange } from './utils.js?v=7';

export class Particle {
    constructor(x, y, color, velocity, lifetime, size) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = velocity.x;
        this.vy = velocity.y;
        this.lifetime = lifetime;
        this.maxLifetime = lifetime;
        this.size = size;
        this.alpha = 1.0;
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.lifetime -= dt;
        this.alpha = this.lifetime / this.maxLifetime;
    }

    draw(ctx) {
        // Soft, stretched light trails for fast exhaust and sparks.
        const radius = this.size * (1.3 + this.alpha * 0.7);
        const length = Math.max(0, this.vy - 100) * 0.08;
        glow(ctx, this.x, this.y, radius, radius + length, this.color, this.alpha ** 2 * 0.74);
    }
}

export class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    emit(x, y, count, options = {}) {
        const {
            color = "#ff6600",
            speedMin = 50,
            speedMax = 150,
            angleMin = 0,
            angleMax = Math.PI * 2,
            sizeMin = 2,
            sizeMax = 5,
            lifeMin = 0.5,
            lifeMax = 1.0
        } = options;

        for (let i = 0; i < count; i++) {
            if (this.particles.length >= 180) {
                this.particles.shift();
            }
            const angle = randRange(angleMin, angleMax);
            const speed = randRange(speedMin, speedMax);
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const lifetime = randRange(lifeMin, lifeMax);
            const size = randRange(sizeMin, sizeMax);

            this.particles.push(new Particle(x, y, color, { x: vx, y: vy }, lifetime, size));
        }
    }

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.update(dt);
            if (p.lifetime <= 0) {
                this.particles.splice(i, 1);
            }
        }
    }

    draw(ctx) {
        for (const p of this.particles) p.draw(ctx);
    }
}
