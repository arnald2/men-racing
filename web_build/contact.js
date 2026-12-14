// The cars travel toward decreasing Y. Test their positions before the physics
// step so a rear hit cannot become a sideways shove, even at full boost.
export function resolveRacerContact(a, b) {
    a.blocked = b.blocked = false;
    if (a.hasExploded || b.hasExploded || a.hasFinished || b.hasFinished) return;

    const left = a.prevX < b.prevX ? a : b;
    const right = left === a ? b : a;
    const front = a.prevY < b.prevY ? a : b;
    const back = front === a ? b : a;
    const overlapX = left.x + left.width - right.x;
    const overlapY = front.y + front.height - back.y;
    if (overlapX <= 0 || overlapY < 0) return;

    const gapX = right.prevX - (left.prevX + left.width);
    const gapY = back.prevY - (front.prevY + front.height);
    // If both gaps closed in one tick, the axis that closed last is the impact face.
    const rearHit = gapY >= 0 && (gapX < 0 || gapY * overlapX >= gapX * overlapY);
    if (rearHit || (gapX < 0 && gapY < 0 && overlapY <= overlapX)) {
        back.blocked = true;
        back.y = front.y + front.height;
        back.velocity.y = Math.max(back.velocity.y, front.velocity.y);
        return;
    }

    // Share any free space between doors, without moving a stationary car
    // or squeezing it over the curb. Both cars keep their forward momentum.
    const leftEdge = Math.min(left.prevX, left.x) + left.width;
    const rightEdge = Math.max(right.prevX, right.x);
    const contact = Math.max(leftEdge, Math.min(rightEdge, right.x + overlapX / 2));
    left.x = contact - left.width;
    right.x = contact;
    left.velocity.x = Math.min(0, left.velocity.x);
    right.velocity.x = Math.max(0, right.velocity.x);
}
