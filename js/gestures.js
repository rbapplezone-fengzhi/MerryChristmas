/**
 * MediaPipe 手势识别。
 *
 * 设计前提：这一整块都是「锦上添花」。没有摄像头、用户拒绝授权、CDN 连不上，
 * 都只会让手势失效，绝不能影响 3D 场景的渲染 —— 旧版本把 `await initMediaPipe()`
 * 放在 init() 里且没有兜底，模型下载一失败就永远停在 loading 界面。
 */
import { CONFIG, STATE } from './config.js?v=selfhosted-assets';
import { controls } from './scene.js?v=selfhosted-assets';
import { focusPhoto } from './photos.js?v=selfhosted-assets';
import { setStatus, setDebug } from './ui.js?v=selfhosted-assets';

const ASSET_BASE = document.getElementById('shared-greeting')?.dataset.assetBase
    || new URL('.', document.baseURI).href;
const WASM_PATH = new URL('vendor/mediapipe/wasm', ASSET_BASE).href;
const MODEL_PATH = new URL('vendor/mediapipe/hand_landmarker.task', ASSET_BASE).href;

const MODE_LABEL = {
    TREE: '握拳 · 聚成树',
    SCATTER: '张开 · 星云',
    FOCUS: '照片已抓取 · 松手可继续看',
};

// 连续出错多少帧才提示用户（偶发单帧失败不值得打扰）
const ERROR_LIMIT = 30;

let handLandmarker = null;
let video = null;
let lastVideoTime = -1;
let consecutiveErrors = 0;

let animationFrame = 0;
let lastPrediction = -Infinity;
let pinchHeld = false;
let candidate = null;
let candidateSince = 0;
let lastHandSeen = -Infinity;

export function stopGestures() {
    cancelAnimationFrame(animationFrame);
    video?.srcObject?.getTracks().forEach((track) => track.stop());
    if (video) video.srcObject = null;
    document.getElementById('webcam-wrapper').hidden = true;
    STATE.hand.detected = false;
    pinchHeld = false;
    candidate = null;
    lastHandSeen = -Infinity;
    lastVideoTime = -1;
    lastPrediction = -Infinity;
    consecutiveErrors = 0;
}

export async function initGestures() {
    if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('摄像头需要 HTTPS 和浏览器授权');
        return false;
    }

    video = document.getElementById('webcam');
    try {
        video.srcObject = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 24 } },
        });
        await video.play();
    } catch (err) {
        stopGestures();
        setStatus('无法开启摄像头，请检查浏览器权限');
        return false;
    }

    document.getElementById('webcam-wrapper').hidden = false;
    if (!handLandmarker) {
        setStatus('正在加载手势模型…');
        try {
            const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
            const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
            const createModel = (delegate) => HandLandmarker.createFromOptions(vision, {
                baseOptions: { modelAssetPath: MODEL_PATH, delegate },
                runningMode: 'VIDEO',
                numHands: 1,
            });
            try {
                handLandmarker = await createModel('GPU');
            } catch {
                handLandmarker = await createModel('CPU');
            }
        } catch (err) {
            console.warn('[tree] 手势模型加载失败', err);
            stopGestures();
            setStatus('手势模型加载失败，请检查网络后重试');
            return false;
        }
    }

    setStatus('摄像头已开启，伸手试试');
    animationFrame = requestAnimationFrame(predictWebcam);
    return true;
}

function predictWebcam() {
    // rAF 必须排在最前：一旦 detectForVideo 抛错（video 尚未就绪、GPU 上下文
    // 丢失、ROI 异常），循环就再也排不上队，手势会在余下的整个会话里静默失效。
    animationFrame = requestAnimationFrame(predictWebcam);

    const now = performance.now();
    if (video.readyState < 2 || video.currentTime === lastVideoTime || now - lastPrediction < 50) return;
    lastPrediction = now;
    lastVideoTime = video.currentTime;

    try {
        processGestures(handLandmarker.detectForVideo(video, now), now);
    } catch (err) {
        // 偶发一帧失败无所谓，下一帧再来；连续失败才值得提醒
        if (++consecutiveErrors === ERROR_LIMIT) {
            console.warn(`[tree] 手势识别连续 ${ERROR_LIMIT} 帧出错，已降级为鼠标操作`, err);
            STATE.hand.detected = false;
            setStatus('手势识别异常 · 可用触屏按钮');
        }
        return;
    }

    consecutiveErrors = 0;
}

function noHand(now) {
    STATE.hand.detected = false;
    candidate = null;
    if (now - lastHandSeen >= CONFIG.gestures.handLostMs) pinchHeld = false;
    setStatus(STATE.mode === 'FOCUS' ? MODE_LABEL.FOCUS : '让手掌完整进入摄像头画面');
    setDebug('—');
}

function processGestures(result, now) {
    const landmarks = result.landmarks?.[0];
    if (!landmarks) {
        noHand(now);
        return;
    }

    const g = CONFIG.gestures;
    const aspect = video.videoWidth / video.videoHeight;
    const distance = (a, b) => Math.hypot((landmarks[a].x - landmarks[b].x) * aspect,
        landmarks[a].y - landmarks[b].y);
    // 掌宽与掌长共同作为参照，手掌略微侧转时仍能识别。
    const palm = Math.max(distance(0, 9), distance(5, 17));
    if (palm < g.minHandSize) {
        noHand(now);
        return;
    }

    lastHandSeen = now;
    STATE.hand.detected = true;
    STATE.hand.x = -(landmarks[9].x - 0.5) * 2;
    STATE.hand.y = (landmarks[9].y - 0.5) * 2;

    const fingers = [8, 12, 16, 20].map((tip) => ({
        extension: distance(0, tip) / Math.max(palm * 0.35, distance(0, tip - 2)),
        reach: distance(0, tip) / palm,
    }));
    const openCount = fingers.filter(({ extension, reach }) => extension > 1.12 && reach > 1.30).length;
    const curledCount = fingers.filter(({ extension, reach }) => extension < 0.98 && reach < 1.35).length;
    const pinch = distance(4, 8) / palm;
    const fist = curledCount >= 3 && fingers[0].reach < 1.24;
    if (pinch >= g.releaseRatio && !fist) pinchHeld = false;

    let pose = null;
    if (fist) pose = 'TREE';
    else if (pinch <= (pinchHeld ? g.releaseRatio : g.pinchRatio)) pose = 'PINCH';
    else if (openCount === 4 && pinch >= g.releaseRatio) pose = 'SCATTER';

    if (STATE.mode === 'FOCUS' && pose !== 'PINCH' && now - STATE.focusStartedAt < g.photoHoldMs) {
        pose = null;
    }

    if (pose !== candidate) {
        candidate = pose;
        candidateSince = now;
    }

    const duration = pose === 'PINCH' ? g.pinchConfirmMs
        : STATE.mode === 'FOCUS' ? g.photoExitConfirmMs : g.poseConfirmMs;
    if (pose && now - candidateSince >= duration) {
        if (pose === 'PINCH') {
            if (!pinchHeld) {
                pinchHeld = true;
                if (!focusPhoto(now)) {
                    setStatus('请先选择照片');
                    return;
                }
            }
        } else if (STATE.mode !== pose) {
            if (pose === 'TREE') controls.reset();
            STATE.mode = pose;
            STATE.focusTarget = null;
        }
    }

    setDebug(`palm ${palm.toFixed(3)} · open ${openCount} · curled ${curledCount} · pinch ${pinch.toFixed(2)}`);
    setStatus(MODE_LABEL[STATE.mode] ?? STATE.mode);
}
