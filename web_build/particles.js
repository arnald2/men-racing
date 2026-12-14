// --- particles.js ---
import { haloSprite } from './lighting.js?v=10';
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

    draw(ctx, viewTop, viewBottom) {
        // Soft, stretched light trails for fast exhaust and sparks.
        const radius = this.size * (1.3 + this.alpha * 0.7);
        const length = Math.max(0, this.vy - 100) * 0.08;
        const ry = radius + length;
        if (this.y + ry < viewTop || this.y - ry > viewBottom) return;
        ctx.globalAlpha = this.alpha ** 2 * 0.74;
        ctx.drawImage(haloSprite(this.color), this.x - radius, this.y - ry, radius * 2, ry * 2);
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
        let alive = 0;
        for (const particle of this.particles) {
            particle.update(dt);
            if (particle.lifetime > 0) this.particles[alive++] = particle;
        }
        this.particles.length = alive;
    }

    draw(ctx, viewTop, viewBottom) {
        if (!this.particles.length) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const p of this.particles) p.draw(ctx, viewTop, viewBottom);
        ctx.restore();
    }
}
