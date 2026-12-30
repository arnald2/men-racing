export const HEAT_VISIBLE = 45;
export const HEAT_CRITICAL = 75;

// The first half of the colour range warns the driver. Reserve the second
// half for the last half-second of continuous NOS after RELEASE SHIFT.
export function engineHeat(car) {
    if (car.hasExploded || car.hasFinished || car.alienRocket || car.temperature <= HEAT_VISIBLE) return 0;
    if (car.temperature < HEAT_CRITICAL) {
        return .5 * (car.temperature - HEAT_VISIBLE) / (HEAT_CRITICAL - HEAT_VISIBLE);
    }
    return .5 + .5 * Math.min(1, (car.temperature - HEAT_CRITICAL) / (car.maxTemperature - HEAT_CRITICAL));
}
