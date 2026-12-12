import { initGiftEditor, mountGift, readGift } from './gift.js?v=selfhosted-assets';
import { showLetter } from './letter.js?v=selfhosted-assets';
/**
 * 界面：加载遮罩、上传按钮、首次引导、保存图片、快捷键、状态条。
 */
import { initMusic } from './music.js?v=selfhosted-assets';
import { controls } from './scene.js?v=selfhosted-assets';
import { setTreeAppearance, palettes } from './tree.js?v=selfhosted-assets';
import { CONFIG, STATE } from './config.js?v=selfhosted-assets';
import { handleImageUpload, focusPhoto, photoCount, snapshotPhotos, focusedPhotoIndex } from './photos.js?v=selfhosted-assets';
import { saveImage } from './capture.js?v=selfhosted-assets';
import { isDemoMode } from './demo.js?v=selfhosted-assets';
import { downloadGreeting, sharedGreeting } from './share.js?v=selfhosted-assets';

import { initGestures, stopGestures } from './gestures.js?v=selfhosted-assets';

let statusEl = null;
let debugEl = null;
let onboardingEl = null;
let tutorialBlob;
let tutorialUrl;
let selectedColor = 'pearl';
const colorNames = {
    gold: '香槟金', pink: '玫瑰香槟', blue: '冰川蓝', green: '松针绿',
    violet: '星云紫', ruby: '蔓越莓', mint: '薄荷青', pearl: '晨霜银',
    peach: '杏桃', orchid: '兰花', teal: '孔雀青', indigo: '暮蓝',
};
const defaultGift = '愿你在这个冬天，收到暖意，也遇见惊喜。圣诞快乐！';

export function initUI() {
    statusEl = document.getElementById('status-info');
    debugEl = document.getElementById('debug-info');
    initMusic(document.getElementById('music-btn'));
    onboardingEl = document.getElementById('onboarding');
    for (const label of document.querySelectorAll('[data-photo-limit]')) {
        label.textContent = CONFIG.photos.maxCount;
    }
    onboardingEl.addEventListener('close', releaseTutorial);
    document.getElementById('replay-gesture').addEventListener('click', playTutorial);

    document.getElementById('file-input').addEventListener('change', async (event) => {
        await handleImageUpload(event);
        syncModeButtons();
    });
    document.getElementById('next-photo').addEventListener('click', () => focusPhoto());
    document.getElementById('save-btn').addEventListener('click', onSave);
    document.getElementById('help-btn').addEventListener('click', () => toggleOnboarding(true));
    document.getElementById('onboarding-close').addEventListener('click', () => toggleOnboarding(false));

    document.getElementById('photo-btn').addEventListener('click', () => {
        if (isDemoMode()) return;
        if (STATE.mode === 'FOCUS') setMode('TREE');
        else if (!focusPhoto()) setStatus('照片尚未就绪，请先添加照片');
        syncModeButtons();
    });
    const shapes = document.getElementById('tree-shapes');
    let shape = 'ribbon';
    const swatches = document.getElementById('tree-colors');
    const colorLabel = document.getElementById('selected-color');
    colorLabel.textContent = colorNames[selectedColor];
    const updateAppearance = () => {
        setTreeAppearance(shape, selectedColor);
        setMode('TREE');
    };
    for (const button of shapes.querySelectorAll('[data-shape]')) {
        button.addEventListener('click', () => {
            shapes.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
            shape = button.dataset.shape;
            button.setAttribute('aria-pressed', 'true');
            updateAppearance();
        });
    }
    for (const [key, [color]] of Object.entries(palettes)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'color-swatch';
        button.style.setProperty('--swatch', `#${color.toString(16).padStart(6, '0')}`);
        button.setAttribute('aria-label', colorNames[key]);
        button.title = colorNames[key];
        button.setAttribute('aria-pressed', String(key === selectedColor));
        button.addEventListener('click', () => {
            selectedColor = key;
            colorLabel.textContent = colorNames[key];
            swatches.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
            button.setAttribute('aria-pressed', 'true');
            updateAppearance();
        });
        swatches.append(button);
    }

    const giftDialog = document.getElementById('gift-dialog');
    const giftMessage = document.getElementById('gift-message');
    const giftNote = document.getElementById('gift-note');
    initGiftEditor();
    const giftDetails = document.createElement('div');
    giftDetails.id = 'gift-details';
    giftNote.after(giftDetails);
    document.getElementById('gift-btn').addEventListener('click', () => {
        giftNote.textContent = sharedGreeting?.message || giftMessage.value.trim() || defaultGift;
        if (sharedGreeting) {
            mountGift(giftDetails, sharedGreeting.gift, () => {
                if (!focusPhoto()) return false;
                giftDialog.close();
                syncModeButtons();
                return true;
            });
        }
        giftDialog.showModal();
    });
    document.getElementById('preview-letter').addEventListener('click', () => {
        giftDialog.close();
        showLetter(giftMessage.value.trim() || defaultGift, readGift(), focusPhoto);
    });
    giftMessage.addEventListener('input', () => {
        giftNote.textContent = giftMessage.value.trim() || defaultGift;
    });
    document.getElementById('share-btn').addEventListener('click', async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        setMode('TREE');
        setStatus('正在生成贺卡…');
        try {
            await downloadGreeting({
                shape: shape,
                color: selectedColor,
                mode: 'TREE',
                photos: snapshotPhotos(),
                focusIndex: focusedPhotoIndex(),
                message: giftMessage.value.trim(),
                gift: readGift(),
            });
            setStatus('贺卡已下载，可将 HTML 文件发给朋友');
        } catch (error) {
            console.error('[tree] 贺卡生成失败', error);
            setStatus('贺卡生成失败，请刷新后重试');
        } finally {
            button.disabled = false;
        }
    });

    setTreeAppearance(shape, selectedColor);
    if (sharedGreeting) {
        document.body.classList.add('shared-view');
        controls.enabled = false;
        setTreeAppearance(sharedGreeting.shape, sharedGreeting.color);
        STATE.mode = sharedGreeting.mode;
        setStatus('开启手势可操纵圣诞树');
        showLetter(sharedGreeting.message || defaultGift, sharedGreeting.gift, focusPhoto);
    }

    const previewSize = document.getElementById('preview-size');
    previewSize.addEventListener('click', () => {
        const enlarged = document.getElementById('webcam-wrapper').classList.toggle('preview-large');
        previewSize.setAttribute('aria-pressed', String(enlarged));
        previewSize.textContent = enlarged ? '缩小' : '放大';
    });
    document.getElementById('camera-btn').addEventListener('click', toggleCamera);
    window.addEventListener('keydown', onKeyDown);

    syncModeButtons();
}

function setMode(mode) {
    if (isDemoMode()) return;
    if (mode === 'TREE') controls.reset();
    STATE.mode = mode;
    STATE.focusTarget = null;
    syncModeButtons();
}

async function toggleCamera(event) {
    if (isDemoMode()) return;
    const button = event.currentTarget;
    const enabled = button.getAttribute('aria-pressed') === 'true';
    if (enabled) {
        stopGestures();
        button.setAttribute('aria-pressed', 'false');
        button.textContent = '开启手势';
        setStatus('单指拖动 · 双指缩放');
        return;
    }

    button.disabled = true;
    button.textContent = '正在开启…';
    try {
        const started = await initGestures();
        button.setAttribute('aria-pressed', String(started));
        button.textContent = started ? '关闭手势' : '开启手势';
    } finally {
        button.disabled = false;
    }
}

/* ---------- 首次引导 ---------- */

function toggleOnboarding(show) {
    if (show && !onboardingEl.open) {
        onboardingEl.showModal();
        playTutorial();
    } else if (!show && onboardingEl.open) {
        onboardingEl.close();
    }
}

async function playTutorial() {
    const recording = document.getElementById('gesture-recording');
    const status = document.getElementById('gesture-guide-status');
    status.textContent = '';
    try {
        tutorialBlob ??= fetch(recording.dataset.src).then((response) => {
            if (!response.ok) throw new Error(`Guide returned ${response.status}`);
            return response.blob();
        });
        const blob = await tutorialBlob;
        if (!onboardingEl.open) return;

        releaseTutorial();
        tutorialUrl = URL.createObjectURL(blob);
        recording.src = tutorialUrl;
    } catch (error) {
        tutorialBlob = null;
        status.textContent = '动画暂时无法加载，可查看下方手势说明';
        console.warn('[tree] 手势教学动画加载失败', error);
    }
}

function releaseTutorial() {
    document.getElementById('gesture-recording').removeAttribute('src');
    if (tutorialUrl) URL.revokeObjectURL(tutorialUrl);
    tutorialUrl = null;
}

function syncModeButtons() {
    const button = document.getElementById('photo-btn');
    const focused = STATE.mode === 'FOCUS';
    button.setAttribute('aria-pressed', String(focused));
    button.textContent = focused ? '返回圣诞树' : '看照片';
    document.getElementById('next-photo').hidden = !focused || photoCount() < 2;
}

/* ---------- 保存图片 ---------- */

async function onSave(e) {
    const btn = e.currentTarget;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = '正在保存…';

    try {
        const ok = await saveImage();
        btn.textContent = ok ? '已保存' : '保存失败';
    } catch (err) {
        console.error('[tree] 保存图片失败', err);
        btn.textContent = '保存失败';
    }

    setTimeout(() => {
        btn.textContent = label;
        btn.disabled = false;
    }, 1600);
}

/* ---------- 快捷键 ---------- */

function onKeyDown(e) {
    // 在输入框里打字时不触发快捷键
    if (e.target instanceof HTMLInputElement) return;
    // 放过一切组合键：Cmd/Ctrl+S 是「保存网页」，不该把树炸开；
    // Cmd+H 是 macOS 的隐藏窗口，Ctrl+D 是加书签，都不该被我们截胡。
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // 演示模式接管了形态切换，按键掺和进来只会打架
    if (isDemoMode()) return;

    if (e.key === 'Escape') {
        toggleOnboarding(false);
        return;
    }

    if (sharedGreeting) return;

    switch (e.key.toLowerCase()) {
        case 'h':
            // 隐藏全部 UI，方便截图 / 录屏当壁纸
            document.body.classList.toggle('ui-hidden-all');
            break;
        case 'd':
            // 手势调试数值默认藏起来，需要调阈值时按 D 打开
            document.body.classList.toggle('debug-visible');
            break;
        case 't':
            setMode('TREE');
            break;
        case 's':
            setMode('SCATTER');
            break;
    }
}

/* ---------- 状态显示 ---------- */

/** 面向用户的一行提示。 */
export function setStatus(text) {
    if (statusEl && statusEl.textContent !== text) {
        statusEl.textContent = text;
        syncModeButtons();
    }
}

/** 手势原始数值，只有按过 D 才可见。 */
export function setDebug(text) {
    if (debugEl) debugEl.textContent = text;
}

export function hideLoader() {
    const loader = document.getElementById('loader');
    if (!loader) return;
    loader.style.opacity = '0';
    setTimeout(() => loader.remove(), 800);
}
