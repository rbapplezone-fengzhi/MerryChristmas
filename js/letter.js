import { mountGift } from './gift.js?v=selfhosted-assets';
import { deliverLetter } from './delivery.js?v=selfhosted-assets';

let active = false;

export function showLetter(message, gift, onOpenPhoto) {
    if (active) return;
    active = true;

    const intro = document.getElementById('letter-intro');
    const content = intro.querySelector('.letter-content');
    const envelope = document.getElementById('open-letter');
    const card = intro.querySelector('.letter-card');
    const read = document.getElementById('read-letter');
    const reveal = document.getElementById('reveal-tree');
    const skip = document.getElementById('skip-delivery');
    const stage = document.getElementById('ui-layer');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

    document.getElementById('letter-message').textContent = message;
    const recipient = document.getElementById('letter-recipient');
    recipient.hidden = !gift?.recipient;
    recipient.textContent = gift?.recipient ? `致 ${gift.recipient}` : '';
    mountGift(document.getElementById('letter-surprise'), gift, () => {
        if (!onOpenPhoto?.()) return false;
        reveal.click();
        return true;
    });
    content.hidden = false;
    content.inert = !reducedMotion;
    card.hidden = true;
    card.inert = false;
    intro.style.removeProperty('--letter-veil');
    content.style.removeProperty('clip-path');
    card.style.removeProperty('clip-path');
    intro.classList.remove('is-open', 'is-reading', 'is-dissolving', 'has-letter');
    intro.classList.toggle('is-awaiting', !reducedMotion);
    intro.hidden = false;
    stage.inert = true;
    skip.hidden = reducedMotion;
    const arrive = () => {
        skip.hidden = true;
        content.inert = false;
        intro.classList.remove('is-awaiting');
        intro.classList.add('has-letter');
        read.focus({ preventScroll: true });
    };
    if (reducedMotion) arrive();
    else {
        skip.focus({ preventScroll: true });
        skip.onclick = deliverLetter(intro, envelope, arrive);
    }

    const open = () => {
        if (intro.classList.contains('is-open')) return;
        intro.classList.add('is-open');
        setTimeout(() => {
            content.inert = true;
            intro.classList.add('is-reading');
            card.hidden = false;
            reveal.focus();
        }, reducedMotion ? 0 : 510);
    };

    function finish() {
        intro.hidden = true;
        stage.inert = false;
        active = false;
        document.getElementById('music-btn').focus({ preventScroll: true });
    }

    envelope.onclick = read.onclick = open;
    reveal.onclick = () => {
        if (intro.classList.contains('is-dissolving')) return;
        if (reducedMotion) {
            finish();
            return;
        }
        card.inert = true;
        intro.classList.add('is-dissolving');
        const papers = [content, card].map((element) => ({
            element, bounds: element.getBoundingClientRect(),
        }));
        dissolve(intro, papers, message, finish);
    };
}

function makePaperParticles(note, cover, message, area) {
    const { left, top, width, height } = area;
    const texture = document.createElement('canvas');
    texture.width = width;
    texture.height = height;
    const ink = texture.getContext('2d', { willReadFrequently: true });
    const cx = cover.left - left;
    const cy = cover.top - top;
    const nx = note.left - left;
    const ny = note.top - top;

    ink.fillStyle = '#efe8d5';
    ink.fillRect(cx + 4, cy + 5, cover.width - 8, cover.height - 10);
    ink.strokeStyle = '#9eac91';
    ink.strokeRect(cx + 11, cy + 12, cover.width - 22, cover.height - 24);
    const paper = ink.createLinearGradient(0, ny, width, ny + note.height);
    paper.addColorStop(0, '#fdf9ed');
    paper.addColorStop(1, '#ece3d2');
    ink.fillStyle = paper;
    ink.beginPath();
    ink.roundRect(nx, ny, note.width, note.height, 8);
    ink.fill();
    ink.strokeStyle = '#9eac91';
    ink.strokeRect(nx + 9, ny + 9, note.width - 18, note.height - 18);

    ink.fillStyle = '#50614c';
    ink.font = '700 24px serif';
    ink.textAlign = 'center';
    ink.fillText('圣诞快乐', nx + note.width / 2, ny + Math.min(90, note.height * 0.42));
    ink.font = '500 13px serif';
    const chars = Array.from(message);
    const lineWidth = Math.max(5, Math.floor((note.width - 34) / 13));
    for (let i = 0; i < chars.length && ny + 116 + i / lineWidth * 18 < ny + note.height - 18; i += lineWidth) {
        ink.fillText(chars.slice(i, i + lineWidth).join(''), nx + note.width / 2, ny + 116 + i / lineWidth * 18);
    }

    const rgba = ink.getImageData(0, 0, width, height).data;
    const spacing = Math.max(3, Math.ceil(Math.sqrt(width * height / 5300)));
    const sparks = [];
    for (let y = 0; y < height; y += spacing) {
        for (let x = 0; x < width; x += spacing) {
            const index = (y * width + x) * 4;
            if (rgba[index + 3] < 120) continue;
            const glint = Math.random();
            sparks.push({
                x: left + x + Math.random() * spacing, y: top + y + Math.random() * spacing,
                vx: 30 + Math.random() * 102 + 66 * (x / width),
                vy: -16 - Math.random() * 90 + (y - height / 2) * 0.22,
                tint: glint > 0.88 ? 2 : rgba[index] < 175 ? 1 : 0,
                life: 0.20 + Math.random() * 0.33,
                flutter: Math.random() * Math.PI * 2,
                size: spacing * (0.30 + Math.random() * 0.58),
                released: -1,
            });
        }
    }
    return sparks;
}

function smoothStep(min, max, x) {
    const t = Math.min(1, Math.max(0, (x - min) / (max - min)));
    return t * t * (3 - 2 * t);
}

function dissolve(intro, papers, message, finish) {
    const canvas = intro.querySelector('canvas');
    const context = canvas.getContext('2d');
    if (!context) {
        finish();
        return;
    }

    const [cover, note] = papers.map(({ bounds }) => bounds);
    const left = Math.floor(Math.min(note.left, cover.left));
    const top = Math.floor(Math.min(note.top, cover.top));
    const area = {
        left, top,
        width: Math.ceil(Math.max(note.right, cover.right) - left),
        height: Math.ceil(Math.max(note.bottom, cover.bottom) - top),
    };
    const { clientWidth: width, clientHeight: height } = canvas;
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.scale(ratio, ratio);

    const sparks = makePaperParticles(note, cover, message, area);
    const sprites = ['#fff8e9', '#a6bf8b', '#edc68d'].map((color) => {
        const sprite = document.createElement('canvas');
        sprite.width = sprite.height = 16;
        const ink = sprite.getContext('2d');
        const glow = ink.createRadialGradient(8, 8, 1, 8, 8, 8);
        glow.addColorStop(0, color);
        glow.addColorStop(0.48, color + 'cc');
        glow.addColorStop(1, color + '00');
        ink.fillStyle = glow;
        ink.fillRect(0, 0, 16, 16);
        return sprite;
    });
    const start = performance.now();
    function frame(now) {
        const progress = Math.min(1, (now - start) / 3720);
        const erosion = smoothStep(0.035, 0.73, progress);
        const front = left + area.width * (1.16 - 1.34 * erosion);
        const edge = (y) => {
            const row = (y - top) / area.height;
            const roughness = Math.sin(row * 12 + progress * 4) * 0.058 + Math.sin(row * 42) * 0.009;
            return front + area.width * ((row - 0.5) * 0.18 + roughness);
        };
        for (const { element, bounds } of papers) {
            const points = ['0 0'];
            for (let i = 0; i <= 20; i++) {
                const y = bounds.height * i / 20;
                const x = Math.min(bounds.width, Math.max(0, edge(bounds.top + y) - bounds.left));
                points.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`);
            }
            points.push('0 100%');
            element.style.clipPath = `polygon(${points.join(',')})`;
        }
        intro.style.setProperty('--letter-veil', String(1 - smoothStep(0.10, 0.94, progress)));

        context.clearRect(0, 0, width, height);
        for (const spark of sparks) {
            if (spark.released < 0) {
                if (spark.x < edge(spark.y)) continue;
                spark.released = progress;
            }
            const age = (progress - spark.released) / spark.life;
            if (age >= 1) continue;
            const motion = age * (0.42 + age * 0.58);
            const size = spark.size * (1.65 - age * 0.75);
            const curl = Math.sin(spark.flutter + age * 7) * Math.sin(age * Math.PI) * 22;
            const horizontal = spark.x + spark.vx * motion + curl;
            const vertical = spark.y + spark.vy * motion + Math.cos(spark.flutter + age * 5) * age * 15;
            context.globalAlpha = (1 - age ** 1.4) * (1 - smoothStep(0.86, 1, progress));
            context.drawImage(sprites[spark.tint], horizontal, vertical, size, size * 1.12);
        }
        if (progress < 1) requestAnimationFrame(frame);
        else {
            context.clearRect(0, 0, width, height);
            finish();
        }
    }
    requestAnimationFrame(frame);
}
