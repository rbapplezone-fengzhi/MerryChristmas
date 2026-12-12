/**
 * 照片：加载、做成金框拍立得、沿树身螺旋排布。
 */
import * as THREE from 'three';
import { CONFIG, STATE } from './config.js?v=selfhosted-assets';
import { mainGroup } from './scene.js?v=selfhosted-assets';
import { Particle, particleSystem } from './particle.js?v=selfhosted-assets';
import { createPlaceholderTexture } from './utils.js?v=selfhosted-assets';

/**
 * 黄金角。照片沿螺旋排布时只按高度算角度会退化：
 * 当照片数正好是 loops 的倍数（例如 3 张 / 3 圈），每张相差整圈，
 * 结果所有照片叠在同一条竖线上。叠加黄金角可以保证任意数量都均匀散开。
 */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const photoMeshGroup = new THREE.Group();
const textureLoader = new THREE.TextureLoader();

// 框体几何/材质共享，每张照片只新建一个平面
const FRAME_GEO = new THREE.BoxGeometry(1.4, 1.4, 0.05);
const FRAME_MAT = new THREE.MeshStandardMaterial({
    color: CONFIG.colors.champagneGold,
    metalness: 1.0,
    roughness: 0.1,
});

let layoutQueued = false;
let hasCustomPhotos = false;
let importing = false;
let focusedGroup = null;
let focusedDetail = null;
const DETAIL_EDGE = 1440;
const THUMBNAIL_EDGE = 448;

export function pickRandomPhoto(previous = null) {
    const photos = photoMeshGroup.children;
    const alternatives = photos.filter((photo) => photo !== previous);
    const pool = alternatives.length ? alternatives : photos;
    return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

export function focusPhoto(now = performance.now()) {
    const target = pickRandomPhoto(STATE.focusTarget);
    if (!target) return false;
    STATE.mode = 'FOCUS';
    STATE.focusTarget = target;
    STATE.focusStartedAt = now;
    return true;
}

export function initPhotos() {
    mainGroup.add(photoMeshGroup);
}

export function photoCount() {
    return photoMeshGroup.children.length;
}

/**
 * 启动时加载照片。
 *
 * 旧版本会盲扫 `./images/(1..200).jpg`，失败再试 `.png` —— 每次打开页面最多
 * 400 个 404，控制台和 Network 面板直接被刷满。现在改成读一个可选的
 * manifest.json：文件不存在就静默回退到示例图。
 */
export async function loadInitialPhotos() {
    const local = await readManifest();

    if (local.length) {
        await Promise.all(local.slice(0, CONFIG.photos.maxCount).map((name) => loadPhoto(`./images/${name}`)));
    } else {
        await Promise.all(CONFIG.preload.fallbackImages.map((url) => loadPhoto(url)));
    }

    // 一张都没加载成功（离线、或者外链图床挂了）就用本地生成的占位图兜底
    if (!hasCustomPhotos && photoCount() === 0) {
        console.info('[tree] 未加载到任何照片，已挂上占位图。把照片放进 ./images/ 并列进 manifest.json 即可替换。');
        for (let i = 0; i < CONFIG.photos.placeholderCount; i++) {
            addPhotoToScene(createPlaceholderTexture(i));
        }
    }
}

async function readManifest() {
    try {
        const res = await fetch(CONFIG.preload.manifest, { cache: 'no-cache' });
        if (!res.ok) return [];
        const list = await res.json();
        return Array.isArray(list) ? list.filter((n) => typeof n === 'string') : [];
    } catch {
        // 没有 manifest 是完全正常的情况，不值得打扰用户
        return [];
    }
}

/** 加载一张图；无论成功失败都 resolve，这样调用方可以等「全部尝试完毕」。 */
function loadPhoto(url) {
    return new Promise((resolve) => {
        textureLoader.load(
            url,
            (texture) => {
                try {
                    if (!hasCustomPhotos) {
                        addPhotoToScene(
                            createTexture(resizePhoto(texture.image, THUMBNAIL_EDGE)),
                            url,
                        );
                    }
                    resolve(true);
                } catch (error) {
                    console.warn('[tree] 无法准备照片', error);
                    resolve(false);
                } finally {
                    texture.dispose();
                }
            },
            undefined,
            () => {
                console.warn(`[tree] 照片加载失败：${url}`);
                resolve(false);
            }
        );
    });
}

export function addPhotoToScene(texture, detailSource = null) {
    if (photoCount() >= CONFIG.photos.maxCount) {
        texture.dispose();
        return false;
    }

    // 按原图比例缩放，长边固定 1.2，避免照片被拉变形
    let width = 1.2;
    let height = 1.2;
    if (texture.image) {
        const aspect = texture.image.width / texture.image.height;
        if (aspect > 1) height = width / aspect;
        else width = height * aspect;
    }

    const frame = new THREE.Mesh(FRAME_GEO, FRAME_MAT);
    frame.scale.set(width / 1.2, height / 1.2, 1);

    const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, fog: false, toneMapped: false })
    );
    photo.position.z = 0.04;

    const group = new THREE.Group();
    group.add(frame, photo);
    group.userData.thumbnail = texture;
    group.userData.detailSource = detailSource;
    group.scale.setScalar(0.8);

    photoMeshGroup.add(group);
    particleSystem.push(new Particle(group, 'PHOTO'));

    queueLayout();
    return true;
}

/**
 * 沿树的锥面把照片排成螺旋。
 * 每加一张就重排一次是 O(n²)，所以合并到下一个微任务里只跑一次。
 */
function queueLayout() {
    if (layoutQueued) return;
    layoutQueued = true;
    queueMicrotask(() => {
        layoutQueued = false;
        updatePhotoLayout();
    });
}

export function updatePhotoLayout() {
    const photos = particleSystem.filter((p) => p.type === 'PHOTO');
    if (!photos.length) return;

    const fullH = CONFIG.particles.treeHeight;
    const h = fullH * 0.9;
    const stepY = h / photos.length;

    photos.forEach((p, i) => {
        const y = -h / 2 + stepY * i + stepY / 2;
        const normalizedH = (y + fullH / 2) / fullH;

        // 比树身半径再外扩 3，让照片浮在装饰物外面
        const r = Math.max(CONFIG.particles.treeRadius * (1.0 - normalizedH), 1.0) + 3.0;
        const angle = normalizedH * Math.PI * 2 * CONFIG.photos.loops + i * GOLDEN_ANGLE;

        p.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        p.treeScale = p.baseScale * Math.min(1, Math.sqrt(16 / photos.length));
    });
}

export async function handleImageUpload(event) {
    const input = event.target;
    const files = Array.from(input.files || []).filter((file) =>
        file.type.startsWith('image/') || /\.(heic|heif|avif|webp|png|jpe?g|gif|bmp)$/i.test(file.name)
    );
    input.value = '';
    if (importing) return;

    const status = document.getElementById('photo-status');
    if (!files.length) {
        status.textContent = '请选择可读取的图片';
        return;
    }

    const limit = CONFIG.photos.maxCount;
    const room = limit - (hasCustomPhotos ? photoCount() : 0);
    if (!room) {
        status.textContent = `相册已满，最多可添加 ${limit} 张照片`;
        return;
    }

    const preparedPhotos = [];
    let checked = 0;
    let failed = 0;
    importing = true;
    status.textContent = '正在导入照片…';

    try {
        for (const file of files) {
            if (preparedPhotos.length >= room) break;
            checked++;
            try {
                preparedPhotos.push(await preparePhoto(file));
            } catch (err) {
                failed++;
                console.warn('[tree] 照片解码失败', err);
            }
        }

        if (!preparedPhotos.length) {
            status.textContent = '照片无法读取，请尝试 JPG 或 PNG';
            return;
        }

        const replaceSamples = !hasCustomPhotos;
        hasCustomPhotos = true;
        const wasFocused = STATE.mode === 'FOCUS';
        if (replaceSamples) {
            STATE.focusTarget = null;
            syncFocusedPhotoTexture();
        }
        for (let i = particleSystem.length - 1; replaceSamples && i >= 0; i--) {
            const particle = particleSystem[i];
            if (particle.type !== 'PHOTO') continue;

            const photo = particle.mesh.children[1];
            photo.material.map.dispose();
            photo.material.dispose();
            photo.geometry.dispose();
            particle.mesh.removeFromParent();
            particleSystem.splice(i, 1);
        }

        for (const { thumbnail, detailSource } of preparedPhotos) addPhotoToScene(thumbnail, detailSource);
        if (wasFocused && replaceSamples) focusPhoto();
        const remaining = limit - photoCount();
        status.textContent = [
            `已添加 ${preparedPhotos.length} 张 · ${photoCount()}/${limit} 张`,
            remaining ? `还可添加 ${remaining} 张` : '相册已满',
            failed ? `${failed} 张无法读取` : '',
            files.length > checked ? `${files.length - checked} 张超出上限` : '',
        ].filter(Boolean).join(' · ');
    } finally {
        importing = false;
    }
}

function resizePhoto(image, maxEdge) {
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    const scale = Math.min(1, maxEdge / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
}

function createTexture(image) {
    const texture = new THREE.CanvasTexture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

async function preparePhoto(file) {
    const url = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();

        const detail = resizePhoto(image, DETAIL_EDGE);
        return {
            thumbnail: createTexture(resizePhoto(detail, THUMBNAIL_EDGE)),
            detailSource: detail.toDataURL('image/webp', 0.93),
        };
    } finally {
        URL.revokeObjectURL(url);
    }
}

export function syncFocusedPhotoTexture() {
    const target = STATE.mode === 'FOCUS' ? STATE.focusTarget : null;
    if (target === focusedGroup) return;

    if (focusedDetail) {
        focusedGroup.children[1].material.map = focusedGroup.userData.thumbnail;
        focusedDetail.dispose();
        focusedDetail = null;
    }

    focusedGroup = target;
    const source = target?.userData.detailSource;
    if (!source) return;

    textureLoader.load(source, (loaded) => {
        // The user can move on while the image is decoding.
        if (target === focusedGroup) {
            focusedDetail?.dispose();
            focusedDetail = createTexture(resizePhoto(loaded.image, DETAIL_EDGE));
            target.children[1].material.map = focusedDetail;
        }
        loaded.dispose();
    }, undefined, () => {});
}

export function snapshotPhotos() {
    return photoMeshGroup.children.map(({ userData }) => {
        const { detailSource, thumbnail } = userData;
        return detailSource?.startsWith('data:image/') ? detailSource
            : resizePhoto(thumbnail.image, THUMBNAIL_EDGE).toDataURL('image/jpeg', 0.90);
    });
}

export function focusedPhotoIndex() {
    return photoMeshGroup.children.indexOf(STATE.focusTarget);
}

export async function loadSharedPhotos(photos, focusIndex) {
    for (const photo of photos.slice(0, CONFIG.photos.maxCount)) await loadPhoto(photo);
    if (STATE.mode === 'FOCUS') {
        STATE.focusTarget = photoMeshGroup.children[focusIndex] ?? pickRandomPhoto();
        if (!STATE.focusTarget) STATE.mode = 'TREE';
    }
}
