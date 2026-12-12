/**
 * 树身：装饰物（方块 / 球 / 拐杖糖）、顶端的星星、悬浮金尘。
 *
 * 装饰物和金尘全部走 InstancedMesh：同一种「几何体 + 材质」的组合只提交一次
 * draw call。合起来 3500 个粒子从 3500 次 draw call 降到 6 次，
 * 这是中低端设备能跑满帧的关键。
 */
import * as THREE from 'three';
import { CONFIG } from './config.js?v=selfhosted-assets';
import { mainGroup, camera, clock } from './scene.js?v=selfhosted-assets';
import { Particle, particleSystem, registerInstancedMesh } from './particle.js?v=selfhosted-assets';
import { createCaneTexture, createSnowflakeTexture } from './utils.js?v=selfhosted-assets';

let star = null;
let ornamentMaterials;
let ribbon;
let gift;
let stardustMaterial;
let ribbonBaubles;

export const palettes = {
    gold: [0xffd966, 0x195436, 0xaa202a, 0xffaa00],
    pink: [0xffb9d4, 0x883951, 0xfff0de, 0xea79ad],
    blue: [0x84d9ff, 0x205cb0, 0xc3eaff, 0x56bfff],
    green: [0x9fe49a, 0x177552, 0xe9ffba, 0x65d987],
    violet: [0xc4a2ff, 0x6240aa, 0xffdcff, 0xa871ff],
    ruby: [0xff8b93, 0x9c294e, 0xffddbf, 0xff6366],
    mint: [0x93f0d7, 0x268f88, 0xe4fff1, 0x62e7d0],
    pearl: [0xf1f6ff, 0x465d88, 0xffffff, 0x9fbaff],
    peach: [0xffbb9e, 0x9f514b, 0xffecbc, 0xff966b],
    orchid: [0xe9aaff, 0x803d98, 0xffd9fa, 0xcf7deb],
    teal: [0x70ded6, 0x176761, 0xebfff4, 0x3edccd],
    indigo: [0xa5b1ff, 0x303f89, 0xe6edff, 0x797eff],
};

export function setTreeAppearance(shape, color) {
    const [bright, foliage, accent, glow] = palettes[color] ?? palettes.gold;
    const { gold, green, red } = ornamentMaterials;
    stardustMaterial.color.setHex(accent);
    stardustMaterial.opacity = shape === 'ribbon' ? 0.74 : 0.48;
    gold.color.setHex(bright);
    gold.emissive.setHex(glow).multiplyScalar(0.25);
    green.color.setHex(foliage);
    green.emissive.setHex(foliage).multiplyScalar(0.65);
    red.color.setHex(accent);
    red.emissive.setHex(accent).multiplyScalar(0.25);
    star.material.color.setHex(bright);
    star.material.emissive.setHex(glow);
    star.children[0].material.color.setHex(bright);

    gift.children[0].material.color.setHex(foliage);
    gift.children[1].material.color.setHex(bright);
    ribbon.children.forEach((layer, index) => {
        layer.material.color.setHex(index === 0 ? accent : index === 1 ? bright : glow);
    });
    ribbon.userData.selected = shape === 'ribbon';
    ribbonBaubles.visible = shape === 'ribbon';

    const ornaments = particleSystem.filter(({ instanced, isDust, type }) =>
        instanced && !isDust && type !== 'NEEDLE' && type !== 'BAUBLE',
    );
    ornaments.forEach((particle, index) => {
        particle.treeScale = particle.baseScale;
        if (shape === 'classic') {
            particle.posTree.copy(particle.classicPosition);
            return;
        }

        const t = index / Math.max(1, ornaments.length - 1);
        if (shape === 'ribbon') {
            ribbonPosition(t, particle.posTree);
            const spread = 0.48 + (index * 37 % 101) / 120;
            particle.posTree.x *= spread;
            particle.posTree.z *= spread;
            particle.treeScale *= index % 31 === 0 ? 0.45 : 0.19;
            return;
        }

        const angle = index * Math.PI * (3 - Math.sqrt(5));
        const cone = CONFIG.particles.treeRadius * (1 - t);
        const tier = (t * 5) % 1;
        const sideAngle = ((angle % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2) - Math.PI / 4;
        const radius = shape === 'crystal'
            ? cone * 0.86 / Math.cos(sideAngle)
            : cone * (1.12 - tier * 0.54) * (0.76 + 0.24 * Math.sin(index * 31) ** 2);

        particle.posTree.set(Math.cos(angle) * radius, (t - 0.5) * CONFIG.particles.treeHeight, Math.sin(angle) * radius);
        particle.treeScale *= shape === 'crystal' ? 0.62 : 0.8;
    });
}

function ribbonPosition(t, target, phase = 0) {
    const angle = t * Math.PI * 14 + phase;
    const radius = CONFIG.particles.treeRadius * 1.21 * (1 - t) ** 0.78;
    return target.set(
        Math.cos(angle) * radius,
        (t - 0.5) * CONFIG.particles.treeHeight,
        Math.sin(angle) * radius,
    );
}

function createRibbon() {
    const group = new THREE.Group();
    const pathPoints = (phase, radiusScale, elevation = 0) =>
        Array.from({ length: 241 }, (_, index) => {
            const t = index / 240;
            const point = ribbonPosition(t, new THREE.Vector3(), phase);
            point.x *= radiusScale;
            point.z *= radiusScale;
            point.y += elevation * Math.sin(Math.PI * t);
            return point;
        });
    const material = (opacity) => new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity, depthWrite: false,
        blending: THREE.AdditiveBlending, toneMapped: false,
    });
    const core = new THREE.CatmullRomCurve3(pathPoints(0, 1));
    const companion = new THREE.CatmullRomCurve3(pathPoints(1.7, 0.91, 0.47));
    group.add(
        new THREE.Mesh(new THREE.TubeGeometry(core, 400, 0.040, 5, false), material(0.90)),
        new THREE.Mesh(new THREE.TubeGeometry(companion, 340, 0.031, 5, false), material(0.64)),
        new THREE.Mesh(new THREE.TubeGeometry(core, 320, 0.105, 5, false), material(0.14)),
    );

    const positions = [];
    for (let i = 0; i < 1250; i++) {
        const t = Math.random();
        const point = ribbonPosition(t, new THREE.Vector3(), Math.random() * Math.PI * 2);
        const radiusScale = Math.sqrt(Math.random()) * 1.15;
        positions.push(point.x * radiusScale, point.y, point.z * radiusScale);
    }
    for (let i = 0; i < 260; i++) {
        const angle = i * Math.PI * (3 - Math.sqrt(5));
        const radius = 8 + Math.random() * 6.5;
        positions.push(Math.cos(angle) * radius, -12 + Math.random() * 0.45, Math.sin(angle) * radius);
    }
    const dust = new THREE.BufferGeometry();
    dust.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    group.add(new THREE.Points(dust, new THREE.PointsMaterial({
        color: 0xffffff, size: 0.11, opacity: 0.7,
        map: createSnowflakeTexture(), transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, toneMapped: false,
    })));
    return group;
}

function createTreeStardust() {
    stardustMaterial = new THREE.MeshBasicMaterial({
        color: 0xe9f1ff,
        transparent: true,
        opacity: 0.74,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
    });
    const count = Math.round(CONFIG.particles.count * 0.9);
    const instanced = makeInstancedMesh(new THREE.IcosahedronGeometry(0.095, 0), stardustMaterial, count);

    for (let i = 0; i < count; i++) {
        const t = Math.random();
        const angle = Math.random() * Math.PI * 2;
        const silhouette = 8.8 * (1 - t) ** 0.78;
        const radius = silhouette * Math.sqrt(Math.random()) * (0.84 + 0.12 * Math.sin(t * Math.PI * 16));
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.3 + Math.random() ** 2 * 0.95);
        const particle = new Particle(holder, 'NEEDLE', false, { mesh: instanced, index: i });
        particle.posTree.set(Math.cos(angle) * radius, (t - 0.5) * CONFIG.particles.treeHeight, Math.sin(angle) * radius);
        holder.position.copy(particle.posTree);
        particleSystem.push(particle);
    }
}

function createRibbonBaubles(sphere) {
    const colors = [0xff536c, 0xffaa46, 0x48e1ba, 0x67aaff, 0xbe7bff, 0xff7eaf];
    const count = 42;
    const material = new THREE.MeshStandardMaterial({ metalness: 0.29, roughness: 0.26 });
    const mesh = makeInstancedMesh(sphere, material, count);
    const tint = new THREE.Color();

    for (let i = 0; i < count; i++) {
        const t = 0.055 + (i / count) * 0.84;
        const phase = (i % 2 === 0 ? 0 : 1.7) + Math.sin(i * 3.1) * 0.44;
        const holder = new THREE.Object3D();
        const scale = 0.42 + (1 - t) * 0.21 + (i % 5 === 0 ? 0.14 : 0);
        holder.scale.setScalar(scale);
        const particle = new Particle(holder, 'BAUBLE', false, { mesh, index: i });
        ribbonPosition(t, particle.posTree, phase);
        const radiusScale = 0.75 + (i % 4) * 0.087;
        particle.posTree.x *= radiusScale;
        particle.posTree.y -= 0.18;
        particle.posTree.z *= radiusScale;
        holder.position.copy(particle.posTree);
        particleSystem.push(particle);
        mesh.setColorAt(i, tint.setHex(colors[(i * 5 + Math.floor(i / 6)) % colors.length]));
    }
    return mesh;
}

function createGift() {
    const group = new THREE.Group();
    const box = new THREE.MeshStandardMaterial({ color: 0x195436, roughness: 0.36 });
    const trim = new THREE.MeshStandardMaterial({ color: 0xffd966, metalness: 0.45, roughness: 0.28 });
    const addBox = (w, h, d, y, material) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
        mesh.position.y = y;
        group.add(mesh);
    };
    addBox(2.7, 1.8, 2.5, 0, box);
    addBox(2.8, 0.28, 2.6, 0.86, trim);
    addBox(0.36, 1.83, 2.53, 0, trim);
    addBox(2.73, 1.84, 0.36, 0, trim);
    for (const side of [-1, 1]) {
        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.095, 8, 20), trim);
        bow.position.set(side * 0.4, 1.22, 0);
        bow.scale.y = 0.48;
        bow.rotation.z = side * 0.52;
        group.add(bow);
    }
    group.position.set(4.5, -10.9, 4);
    return group;
}

export function createTree() {
    const caneCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.5, 0),
        new THREE.Vector3(0, 0.3, 0),
        new THREE.Vector3(0.1, 0.5, 0),
        new THREE.Vector3(0.3, 0.4, 0),
    ]);

    const geo = {
        sphere: new THREE.SphereGeometry(0.5, 12, 8),
        box: new THREE.BoxGeometry(0.55, 0.55, 0.55),
        cane: new THREE.TubeGeometry(caneCurve, 16, 0.08, 8, false),
    };

    const mat = ornamentMaterials = {
        gold: new THREE.MeshStandardMaterial({
            color: CONFIG.colors.champagneGold,
            metalness: 1.0, roughness: 0.1,
            envMapIntensity: 2.0,
            emissive: 0x443300, emissiveIntensity: 0.3,
        }),
        green: new THREE.MeshStandardMaterial({
            color: CONFIG.colors.deepGreen,
            metalness: 0.2, roughness: 0.8,
            emissive: 0x0d492d, emissiveIntensity: 0.6,
        }),
        red: new THREE.MeshPhysicalMaterial({
            color: CONFIG.colors.accentRed,
            metalness: 0.3, roughness: 0.2, clearcoat: 1.0,
            emissive: 0x330000,
        }),
        cane: new THREE.MeshStandardMaterial({ map: createCaneTexture(), roughness: 0.4 }),
    };

    // 每种装饰物的出现权重，加起来是 1
    const kinds = [
        { type: 'BOX',          geo: geo.box,    mat: mat.green, weight: 0.67 },
        { type: 'GOLD_BOX',     geo: geo.box,    mat: mat.gold,  weight: 0.11 },
        { type: 'GOLD_SPHERE',  geo: geo.sphere, mat: mat.gold,  weight: 0.13 },
        { type: 'RED',          geo: geo.sphere, mat: mat.red,   weight: 0.05 },
        { type: 'CANE',         geo: geo.cane,   mat: mat.cane,  weight: 0.03 },
    ];

    // InstancedMesh 的容量必须提前确定，所以先掷骰子决定每种各有几个
    const assignments = rollKinds(kinds, CONFIG.particles.count);

    kinds.forEach((kind, k) => {
        const total = assignments[k];
        if (!total) return;

        const instanced = makeInstancedMesh(kind.geo, kind.mat, total);

        for (let i = 0; i < total; i++) {
            const holder = new THREE.Object3D();
            holder.scale.setScalar(0.4 + Math.random() * 0.5);
            holder.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
            particleSystem.push(new Particle(holder, kind.type, false, { mesh: instanced, index: i }));
        }
    });

    star = createStar();
    ribbon = createRibbon();
    ribbon.visible = false;
    gift = createGift();
    createTreeStardust();
    ribbonBaubles = createRibbonBaubles(geo.sphere);
    mainGroup.add(star, ribbon, gift);
}

/** 按权重把 total 个名额分配给各种装饰物。 */
function rollKinds(kinds, total) {
    const counts = new Array(kinds.length).fill(0);

    for (let i = 0; i < total; i++) {
        let r = Math.random();
        let k = 0;
        while (k < kinds.length - 1 && (r -= kinds[k].weight) >= 0) k++;
        counts[k]++;
    }

    return counts;
}

function makeInstancedMesh(geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // 粒子散开后会远超初始包围球，交给 GPU 画就好，不值得每帧重算
    mesh.frustumCulled = false;
    mainGroup.add(mesh);
    return registerInstancedMesh(mesh);
}

/**
 * 让星星始终正对镜头。
 *
 * 星星是一个沿 Z 轴挤出的扁平五角星，而整棵树是持续自转的 —— 每转过 90°
 * 就会看到它的侧面，变成一块没有形状的金片。做成 billboard 之后，
 * 无论树怎么转、用户怎么拖动视角，星星都保持完整的五角形。
 */
export function updateStar(mode) {
    if (!star) return;

    star.lookAt(camera.position);
    const sparkle = 0.63 + 0.19 * Math.sin(clock.elapsedTime * 1.8);
    ribbon.children[1].material.opacity = sparkle;
    ribbon.children[3].material.opacity = 0.60 + 0.12 * Math.sin(clock.elapsedTime * 1.2);
    ribbon.visible = mode === 'TREE' && ribbon.userData.selected === true;
    gift.visible = mode === 'TREE';
    gift.rotation.y = 0.28 + clock.elapsedTime * 0.12;

    // 轻微的明暗呼吸，让树顶不至于死板
    star.material.emissiveIntensity = 1.0 + 0.35 * Math.sin(clock.elapsedTime * 1.6);
}

function createStar() {
    const shape = new THREE.Shape();
    const points = 5;
    const outerRadius = 1.5;
    const innerRadius = 0.7;

    for (let i = 0; i < points * 2; i++) {
        const angle = (i * Math.PI) / points + Math.PI / 2;
        const r = i % 2 === 0 ? outerRadius : innerRadius;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.4,
        bevelEnabled: true,
        bevelThickness: 0.1,
        bevelSize: 0.1,
        bevelSegments: 2,
    });
    geometry.center();

    const material = new THREE.MeshStandardMaterial({
        color: 0xffdd88,
        emissive: 0xffaa00, emissiveIntensity: 1.0,
        metalness: 1.0, roughness: 0,
    });

    const star = new THREE.Mesh(geometry, material);
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({
        map: createSnowflakeTexture(),
        color: 0xe3ecff,
        opacity: 0.40,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    }));
    flare.scale.setScalar(5.2);
    flare.position.z = -0.5;
    star.add(flare);
    star.position.set(0, CONFIG.particles.treeHeight / 2 + 1.2, 0);
    return star;
}

/** 悬浮的金色尘埃，只在「散开」状态下可见。 */
export function createDust() {
    const count = CONFIG.particles.dustCount;
    if (!count) return;

    const geometry = new THREE.TetrahedronGeometry(0.08, 0);
    const material = new THREE.MeshBasicMaterial({ color: 0xffeebb, transparent: true, opacity: 0.8 });
    const instanced = makeInstancedMesh(geometry, material, count);

    for (let i = 0; i < count; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.5 + Math.random());
        particleSystem.push(new Particle(holder, 'DUST', true, { mesh: instanced, index: i }));
    }
}
