// --- ai.js ---
export class AIController {
    constructor(car) {
        this.car = car;
        this.aggression = 0.65 + Math.random() * 0.25; // 0.65 to 0.90
        this.reactionTime = 0.08;
        this.timer = 0;

        this.shouldAccelerate = true;
        this.shouldBrake = false;
        this.shouldBoost = false;
        this.steerDir = 0;
        this.inBoostBurst = false;
    }

    update(dt) {
        if (this.car.hasFinished || this.car.hasExploded) return;

        this.timer += dt;
        if (this.timer >= this.reactionTime) {
            this.timer = 0;
            this.makeDecision();
        }

        this.car.aiAccelerate = this.shouldAccelerate;
        this.car.aiBrake = this.shouldBrake;
        this.car.aiBoost = this.shouldBoost;
        this.car.aiSteer = this.steerDir;
    }

    makeDecision() {
        const game = this.car.game;
        const fuel = this.car.rocketFuel;
        const temp = this.car.temperature;
        const myX = this.car.x;
        const myY = this.car.y;
        const myW = this.car.width;
        const mySpeed = Math.max(120, this.car.getSpeed());

        this.shouldAccelerate = true;
        this.shouldBrake = false;
        this.steerDir = 0;

        // =========================================================================
        // 1. TRAFFIC & CROSS-STREET HAZARD AVOIDANCE (WEAVING & BRAKING)
        // =========================================================================
        if (game) {
            const roadLeft = game.roadX + 12;
            const roadRight = game.roadX + game.roadWidth - myW - 12;
            const roadCenter = game.roadX + game.roadWidth / 2;

            // Check forward traffic cars in our path (within 420px ahead)
            let closestTraffic = null;
            let minTrafficDist = 420;

            if (game.trafficCars) {
                for (const tc of game.trafficCars) {
                    if (tc.exploded) continue;
                    const dy = myY - (tc.y + tc.h); // distance ahead
                    if (dy > -40 && dy < minTrafficDist) {
                        const horizOverlap = Math.abs((myX + myW / 2) - (tc.x + tc.w / 2));
                        if (horizOverlap < (myW + tc.w) * 0.65) {
                            minTrafficDist = dy;
                            closestTraffic = tc;
                        }
                    }
                }
            }

            if (closestTraffic) {
                // Weave left or right around the slower traffic car
                const trafficCenter = closestTraffic.x + closestTraffic.w / 2;
                const spaceLeft = (closestTraffic.x) - roadLeft;
                const spaceRight = (game.roadX + game.roadWidth - 12) - (closestTraffic.x + closestTraffic.w);

                if (myX + myW / 2 < trafficCenter && spaceLeft > myW + 8) {
                    this.steerDir = -1;
                } else if (spaceRight > myW + 8) {
                    this.steerDir = 1;
                } else {
                    this.steerDir = -1;
                }

                // If extremely close directly behind traffic, tap brakes
                if (minTrafficDist < 75) {
                    this.shouldAccelerate = false;
                    this.shouldBrake = true;
                    this.inBoostBurst = false;
                }
            } else {
                // Gently recenter into right lane if near road edges
                const preferredX = roadCenter + 35;
                if (myX < roadLeft + 10) this.steerDir = 1;
                else if (myX > roadRight - 10) this.steerDir = -1;
                else if (Math.abs(myX - preferredX) > 45 && Math.random() < 0.35) {
                    this.steerDir = myX < preferredX ? 0.5 : -0.5;
                }
            }

            // Check upcoming cross-street intersections for red-light cross traffic!
            if (game.sideStreets) {
                for (const cs of game.sideStreets) {
                    const distToIntersection = myY - (cs.y + cs.h);
                    if (distToIntersection > -30 && distToIntersection < 340 && cs.crossCars) {
                        const timeToArrival = Math.max(0.1, distToIntersection / mySpeed);

                        for (const cc of cs.crossCars) {
                            if (cc.exploded) continue;
                            // Predict where cross-traffic car will be when AI reaches intersection
                            const futureCrossX = cc.x + cc.dir * cc.speed * timeToArrival;
                            const conflictX = Math.abs(futureCrossX - (myX + myW / 2));

                            if (conflictX < 58) {
                                // Collision threat at red light! Either brake or weave around
                                if (distToIntersection < 190) {
                                    this.shouldAccelerate = false;
                                    this.shouldBrake = true;
                                    this.inBoostBurst = false;
                                }
                                // Steer behind the moving cross-car
                                this.steerDir = -cc.dir;
                                break;
                            }
                        }
                    }
                }
            }
        }

        // =========================================================================
        // 2. FINITE FUEL & TEMPERATURE NOS MANAGEMENT
        // =========================================================================
        if (fuel <= 0 || this.shouldBrake) {
            this.inBoostBurst = false;
            this.shouldBoost = false;
            return;
        }

        const cutoffTemp = 68.0 + (this.aggression - 0.7) * 15.0;
        if (temp >= cutoffTemp) {
            this.inBoostBurst = false;
            this.shouldBoost = false;
            return;
        }

        const startY = 600;
        const finishY = game ? game.finishLineY : -12000;
        const totalDist = startY - finishY;
        const progress = Math.max(0, Math.min(1, (startY - myY) / totalDist));

        const targetFuelRemaining = (1.0 - progress) * 88.0;

        if (progress > 0.82 && temp < 55.0) {
            this.inBoostBurst = true;
        }

        if (this.inBoostBurst) {
            if (temp > 58.0 || (progress < 0.82 && fuel < targetFuelRemaining - 8.0)) {
                this.inBoostBurst = false;
            }
        } else {
            if (temp < 26.0 && fuel > targetFuelRemaining - 2.0) {
                const chance = this.aggression * 0.65 + Math.random() * 0.35;
                if (chance > 0.55) {
                    this.inBoostBurst = true;
                }
            }
        }

        this.shouldBoost = this.inBoostBurst;
    }
}
