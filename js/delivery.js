export function deliverLetter(stage, envelope, onFinish) {
    const canvas = document.createElement('canvas');
    canvas.className = 'delivery-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const context = canvas.getContext('2d');
    if (!context) {
        onFinish();
        return () => {};
    }

    stage.append(canvas);
    const started = performance.now();
    let frameId;
    let lastWidth = 0;
    let lastHeight = 0;
    let completed = false;

    function finish() {
        if (completed) return;
        completed = true;
        cancelAnimationFrame(frameId);
        canvas.remove();
        onFinish();
    }

    function frame(now) {
        const t = Math.min(1, (now - started) / 4400);
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        const ratio = Math.min(devicePixelRatio, 2);
        if (width !== lastWidth || height !== lastHeight) {
            canvas.width = width * ratio;
            canvas.height = height * ratio;
            lastWidth = width;
            lastHeight = height;
        }
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.clearRect(0, 0, width, height);
        const scale = Math.min(2.62, width / 204, height / 138);
        const dropTime = 0.61;
        const approachTime = 0.38;
        const approachX = width / 2 - 96 * scale;
        const dropX = width / 2 - 17 * scale;
        const lerp = (a, b, t) => a + (b - a) * t;
        let x;
        if (t < approachTime) {
            const approach = t / approachTime;
            x = lerp(-202 * scale, approachX, 1 - (1 - approach) ** 1.6);
        } else if (t < dropTime) {
            x = lerp(approachX, dropX, (t - approachTime) / (dropTime - approachTime));
        } else {
            const exit = (t - dropTime) / (1 - dropTime);
            x = lerp(dropX, width + 110 * scale, exit * (0.60 + exit * 0.40));
        }
        const flightY = (p) => height * (0.22 - 0.065 * Math.sin(p * Math.PI)) + Math.sin(p * 13) * 4;
        context.save();
        context.translate(x, flightY(t));
        context.scale(scale, scale * 1.07);
        drawTrail(context, t);
        drawSleigh(context, t, t < dropTime);
        context.restore();

        if (t >= dropTime) {
            const drop = Math.min(1, (t - dropTime) / (1 - dropTime));
            const target = envelope.getBoundingClientRect();
            const landing = drop ** 1.65;
            const spread = Math.max(0, (drop - 0.55) / 0.45);
            const y = lerp(flightY(dropTime) - 10, target.top + target.height / 2, landing);
            drawPostedEnvelope(context, width / 2, y, lerp(scale * 0.57, target.width / 56, spread ** 1.4), (1 - drop) * -0.16);
        }

        if (t < 1) frameId = requestAnimationFrame(frame);
        else finish();
    }
    frameId = requestAnimationFrame(frame);
    return finish;
}

function drawPostedEnvelope(ctx, x, y, scale, rotation) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(rotation);
    ctx.fillStyle = '#fbf3df';
    ctx.strokeStyle = '#b5a68b';
    ctx.beginPath();
    ctx.roundRect(-28, -17, 56, 34, 3);
    ctx.fill();
    ctx.stroke();
    stroke(ctx, [[-27, -16], [0, 5], [27, -16]], '#b5a68b', 0.9);
    ellipse(ctx, 0, 5, 6, 6, '#65725a');
    ellipse(ctx, 0, 5, 3.7, 3.7, '#9ba487');
    ctx.restore();
}

function ellipse(ctx, x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
}

function stroke(ctx, points, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();
}

function drawTrail(ctx, t) {
    for (let i = 0; i < 26; i++) {
        const x = -i * 5.4;
        const y = Math.sin(i * 3.7 + t * 9) * (4 + i * 0.61);
        ellipse(ctx, x, y + 10, 1.8 - i * 0.052, 1.8 - i * 0.052, i % 3 ? '#adc09770' : '#fff1d2cc');
    }
}

function drawSleigh(ctx, time, carryingGift) {
    const gold = '#e7cda0';
    const coat = '#c37264';
    const fur = '#f6edd7';
    stroke(ctx, [[60, -12], [99, -1], [151, -9]], gold, 0.85);
    for (const offset of [97, 151]) {
        ctx.save();
        ctx.translate(offset, -4 - (offset - 88) * 0.075);
        const kick = Math.sin(time * 76 + offset) * 7;
        ellipse(ctx, 0, 1, 15.5, 7.7, '#795948');
        ellipse(ctx, 5, -1, 11, 6, '#aa8564');
        ellipse(ctx, -2, -4, 10, 2.5, '#d7b58b');
        stroke(ctx, [[9, 2], [13, -9], [17, -12]], '#b99270', 6);
        ellipse(ctx, 10, -2, 3.3, 4.5, '#d9a375');
        ellipse(ctx, 18, -10, 5.7, 3.7, '#bd9879');
        ellipse(ctx, 21, -13, 0.9, 0.9, '#2f2425');
        if (offset === 151) {
            ellipse(ctx, 24, -9.6, 4, 4, '#ff565358');
            ellipse(ctx, 24, -9.6, 2.1, 2.1, '#ff8070');
        } else {
            ellipse(ctx, 24, -9.6, 1.8, 1.8, '#3a2830');
        }
        stroke(ctx, [[15, -12], [13, -20], [15, -25]], gold, 1.35);
        stroke(ctx, [[14, -19], [9, -22]], gold, 1.25);
        stroke(ctx, [[18, -13], [20, -19], [20, -24]], gold, 1.25);
        stroke(ctx, [[20, -19], [24, -20]], gold, 1.25);
        stroke(ctx, [[-7, 4], [-9 - kick, 8], [-16 - kick, 9]], '#6c463f', 2);
        stroke(ctx, [[8, 4], [13 + kick, 9], [11 + kick, 12]], '#6c463f', 2);
        stroke(ctx, [[-9, 4], [-13 + kick, 10], [-6 + kick, 13]], '#9b664e', 2.1);
        stroke(ctx, [[8, 4], [11 - kick, 10], [17 - kick, 12]], '#9b664e', 2.1);
        stroke(ctx, [[7,-4], [9,3], [11,6]], '#7e8d70', 1.6);
        ellipse(ctx, 9, 4, 1.8, 1.8, gold);
        ctx.restore();
    }

    if (carryingGift) {
        drawPostedEnvelope(ctx, 17, -8, 0.44, -0.2);
    }
    ellipse(ctx, 34, -5, 14, 16, '#896457');
    ellipse(ctx, 38, -7, 11, 13, coat);
    ellipse(ctx, 39, -20, 8, 8, '#efa991');
    ellipse(ctx, 43, -17, 9, 7, fur);
    ellipse(ctx, 43, -22, 0.9, 0.9, '#553241');
    ellipse(ctx, 47, -20, 2.1, 1.8, '#efa991');
    stroke(ctx, [[29, -23], [36, -34], [43, -26]], coat, 8);
    stroke(ctx, [[31, -25], [45, -25]], fur, 3);
    ellipse(ctx, 30, -29, 3, 3, fur);
    stroke(ctx, [[42, -9], [54, -7], [60, -12]], coat, 6);
    ellipse(ctx, 61, -12, 2.5, 2.5, gold);
    const lacquer = ctx.createLinearGradient(0, -5, 0, 19);
    lacquer.addColorStop(0, '#a2a987');
    lacquer.addColorStop(0.52, '#778469');
    lacquer.addColorStop(1, '#515e48');
    ctx.fillStyle = lacquer;
    ctx.beginPath();
    ctx.moveTo(3, 0);
    ctx.quadraticCurveTo(32, 11, 65, -1);
    ctx.lineTo(60, 10);
    ctx.quadraticCurveTo(31, 19, 8, 11);
    ctx.closePath();
    ctx.fill();
    stroke(ctx, [[7, 4], [22, 8], [45, 8], [58, 3]], '#f3e0bb', 1.15);
    ellipse(ctx, 32, 9, 2, 2, '#f3e0bb');
    stroke(ctx, [[8, 11],[16, 16],[55, 16],[65, 11],[68, 6]], gold, 2);
    stroke(ctx, [[17, 17],[14, 21],[58, 21],[69, 17]], gold, 2);
}
