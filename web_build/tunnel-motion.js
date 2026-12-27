// Slow the scenery independently of the launch clock and exit reveal.
export const TUNNEL_PACE = .75;
export const tunnelTravel = (phase, stage, reduced) =>
    reduced ? .38 : phase * (2.66 + stage * .36) * TUNNEL_PACE;
export const tunnelBend = (phase, reduced) =>
    reduced ? 0 : TUNNEL_PACE * Math.sin(Math.PI * phase);
export const portalRadius = progress => 12 + 1150 * progress ** 1.5;
