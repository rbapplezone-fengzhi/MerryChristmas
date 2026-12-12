/**
 * Exports the current tree as a portable, read-only HTML greeting.
 * Local modules and photos are embedded; Three.js and MediaPipe use the import map.
 */
export const sharedGreeting = JSON.parse(document.getElementById('shared-greeting')?.textContent ?? 'null');

const modules = [
    'capture', 'config', 'delivery', 'demo', 'gestures', 'gift', 'letter', 'main', 'music', 'particle', 'photos',
    'scene', 'share', 'snow', 'tree', 'ui', 'utils',
];
const publicAssetBase = 'https://winter-letter-christmas.magnificentclout17.chatgpt.site/';

function assetBaseForExport() {
    return location.protocol === 'https:' ? new URL('.', location.href).href : publicAssetBase;
}

async function readSource(path) {
    const response = await fetch(path, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Unable to load ${path}: ${response.status}`);
    return response.text();
}

async function embeddedAsset(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Unable to load ${path}: ${response.status}`);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener('load', () => resolve(reader.result), { once: true });
        reader.addEventListener('error', () => reject(reader.error), { once: true });
        reader.readAsDataURL(blob);
    });
}

export async function downloadGreeting(greeting) {
    const [html, css, tutorial, ...sources] = await Promise.all([
        readSource('./index.html'), readSource('./css/style.css'), embeddedAsset('./assets/gesture-guide.gif'),
        ...modules.map((name) => readSource(`./js/${name}.js`)),
    ]);
    const page = new DOMParser().parseFromString(html, 'text/html');
    const assetBase = assetBaseForExport();
    page.getElementById('gesture-recording').dataset.src = tutorial;
    page.getElementById('christmas-audio').src = new URL('assets/merry-christmas.m4a', assetBase).href;
    const importMap = page.querySelector('script[type="importmap"]');
    const imports = JSON.parse(importMap.textContent).imports;
    imports.three = new URL('vendor/three/build/three.module.js', assetBase).href;
    imports['three/addons/'] = new URL('vendor/three/examples/jsm/', assetBase).href;
    imports['@mediapipe/tasks-vision'] = new URL('vendor/mediapipe/vision_bundle.mjs', assetBase).href;
    modules.forEach((name, index) => {
        const source = sources[index].replace(/(['"])\.\/([\w-]+)\.js(?:\?[^'"]+)?\1/g, '$1tree-app/$2$1');
        imports[`tree-app/${name}`] = `data:text/javascript;charset=utf-8,${encodeURIComponent(source)}`;
    });
    importMap.textContent = JSON.stringify({ imports });

    const data = page.createElement('script');
    data.id = 'shared-greeting';
    data.type = 'application/json';
    data.dataset.assetBase = assetBase;
    data.textContent = JSON.stringify(greeting).replaceAll('<', '\\u003c');
    page.head.append(data);

    const style = page.createElement('style');
    style.textContent = css.replaceAll('../assets/fonts/', new URL('assets/fonts/', assetBase).href);
    page.querySelector('link[href^="css/style.css"]').replaceWith(style);
    page.querySelector('body > script:last-of-type').textContent = `
        import('tree-app/main').catch((error) => {
            console.error(error);
            const loader = document.getElementById('loader');
            loader.querySelector('.spinner').hidden = true;
            loader.querySelector('.loader-text').textContent = '贺卡加载失败，请联网并使用支持 WebGL 的浏览器打开。';
        });
    `;

    const file = new Blob(['<!doctype html>\n', page.documentElement.outerHTML], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = '圣诞树贺卡.html';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}
