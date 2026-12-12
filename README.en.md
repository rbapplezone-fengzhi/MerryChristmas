# Winter Letter · Interactive Christmas Tree Card

[Create a Christmas tree online](https://winter-letter-christmas.magnificentclout17.chatgpt.site/) · [简体中文](README.md)

A mobile-friendly Christmas tree maker. Choose a tree style and color, add photos, write a message, and pick a gift. Then export an interactive card for someone else to view. The recipient sees a delivery and letter-opening sequence before the finished tree appears.

This project builds on [gesture-Christmas_tree-3d_with_photo](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo). The original copyright notice remains in [LICENSE](LICENSE).

## Features

- **Customize the tree:** Four styles (Starlit Ribbon, Classic Particles, Layered Cedar, and Crystal Spire) and 12 main colors, with snow, ornaments, and particle effects.
- **Add photos:** Select multiple images on a phone or computer and add more in later batches, up to 50 per tree. The first successful upload replaces the sample photos. Photos are processed in the browser; thumbnails and enlarged views use different image sizes.
- **Interact by gesture or touch:** Make a fist to gather the tree, open your palm to scatter it, and pinch your thumb and index finger to bring a photo forward. The editor supports drag to rotate and two-finger zoom. The “看照片” (View photos) button works without a camera.
- **Personalize a gift:** Add a recipient and message, then choose a scratch card, wish voucher, or photo surprise with custom text.
- **Share a card:** Download an HTML file containing your tree style, color, photos, and message. Recipients get a read-only viewing page with gesture controls, photos, gift, and music.
- **Play music:** Tap the note in the upper-left corner to play or pause “Merry Christmas.” The control shows loading, playback, and error feedback.

The “教学” (Gesture guide) button in the upper-right corner opens an animated tutorial. The camera is optional: the tree still renders if permission is denied or the hand model cannot load.

## Create and share

1. Open the [editor](https://winter-letter-christmas.magnificentclout17.chatgpt.site/) and choose a style and color under “自定义圣诞树” (Customize tree).
2. Use “添加照片” (Add photos) to select images. The page shows the photo count and remaining capacity. Unsaved uploads must be selected again after a reload.
3. Select “打开礼物” (Open gift), write your message, and choose a surprise. You can preview the letter-opening sequence.
4. Select “分享贺卡” (Share card). The tree returns to its assembled state, then the browser downloads “圣诞树贺卡.html”. Send the file to your recipient, or host it on an HTTPS static site and share that link.

**The public URL is the editor; it does not automatically create a personal hosted link for each card.** To share a card as a URL, host the exported HTML separately. The exported file contains your selected photos and message, so share it only with the intended recipients. Existing exports do not update when the editor changes; export again after editing or upgrading.

The exported card loads its music, Three.js, and hand-tracking model from the site where the editor was used. Viewers must be able to access that site. Camera access requires browser permission and a secure context; HTTPS is recommended for hosted cards.

## Gestures

Select “开启手势” (Enable gestures), allow camera access, and keep your full hand inside the preview. Use its size control to enlarge or shrink the preview.

| Gesture | Result |
| --- | --- |
| Closed fist ✊ | Gather the particles into a tree; leave a focused photo |
| Open palm 🖐️ | Scatter the tree into a nebula; move your hand sideways to rotate the view; leave a focused photo |
| Thumb and index finger pinch 🤏 | Bring a photo forward; release to keep viewing it, then pinch again to change photos |

Releasing a pinch does not immediately close the photo. “教学” (Gesture guide) replays the tutorial. In the editor, one finger rotates the view and two fingers zoom. The photo buttons work without camera access.

## Run locally

The project uses plain HTML, CSS, and JavaScript modules. It needs no install or build step. From the project root, start a static server:

    python -m http.server 8765

Open http://localhost:8765/ . Serve the editor over HTTP rather than opening index.html directly. Camera access requires a secure context such as localhost or HTTPS. Three.js, MediaPipe runtime files, and the hand model are served from the project's vendor/ directory.

### Deploy to GitHub Pages

Publish index.html, css/, js/, assets/, and vendor/ together. The 3D scene and gestures need files in vendor/; omitting it will prevent the page from starting. Relative paths work under a repository subpath. GitHub Pages itself may still be unreachable on some networks; bundling dependencies removes the extra dependency on external CDNs.

Optional URL parameters:

| Parameter | Purpose |
| --- | --- |
| ?quality=high / ?quality=medium / ?quality=low | Force a quality tier instead of device detection |
| ?demo=1 | Automatically demonstrate the tree, nebula, and photos |

### Preload photos during development

To load local photos when the editor starts, put them in images/ and create images/manifest.json:

    ["photo-01.jpg", "photo-02.png"]

See [images/manifest.example.json](images/manifest.example.json). Personal images and the active manifest are ignored by .gitignore. The three bundled default photos live in assets/ and are listed under fallbackImages in js/config.js. Photos selected by visitors are processed in the browser and included in their exported card file.

## Project layout

| Path | Purpose |
| --- | --- |
| index.html, css/style.css | Shared page, responsive styles, and animation |
| js/config.js, js/scene.js, js/tree.js | Settings, Three.js scene, tree styles, and colors |
| js/photos.js, js/gestures.js | Photo import and MediaPipe hand tracking |
| js/gift.js, js/delivery.js, js/letter.js | Interactive gifts, delivery, and letter transition |
| js/music.js, js/share.js, js/ui.js | Music, card export, and page interactions |
| assets/gesture-guide.gif | Animated gesture tutorial |
| assets/merry-christmas.m4a | Christmas music |
| assets/default-*.png | Three bundled default photos |
| images/ | Optional local preloaded photos |
| vendor/ | Locally served Three.js, MediaPipe runtime files, and hand model |

The page uses an import map to load Three.js 0.160 and MediaPipe Tasks Vision 0.10.3 from vendor/. Rendering adjusts particle counts and resolution for different devices.

## Origin and license

This adaptation is based on the [original project](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo/). Its MIT license and copyright notice are in [LICENSE](LICENSE). The music and external images are not claimed to be MIT-licensed here; check their usage rights before redistributing or using them commercially.
