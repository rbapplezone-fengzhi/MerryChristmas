# 冬日来信 · 互动圣诞树贺卡

[在线制作圣诞树](https://winter-letter-christmas.magnificentclout17.chatgpt.site/) · [English](README.en.md)

一个适配手机和桌面的圣诞树制作网页。选择树形与配色、添加照片、写祝福并挑选礼物，然后生成给朋友观看的互动贺卡。收件人会先看到送信、拆信和粒子消散动画，再进入你制作的圣诞树。

本项目在 [gesture-Christmas_tree-3d_with_photo](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo) 的基础上改造。原项目的版权声明保留在 [LICENSE](LICENSE)。

## 现在可以做什么

- **定制圣诞树**：四种树形（星轨光树、经典粒子、雪松叠影、水晶棱塔）和 12 种主色，搭配飘雪、装饰球与粒子效果。
- **挂上照片**：从手机相册或电脑多选，也可分批添加，最多 50 张。首次成功添加会替换示例照片。照片在浏览器内处理；树上的缩略图与放大查看使用不同尺寸。
- **用手势或触控观看**：握拳聚成树，张掌散成星云，拇指与食指轻碰抓取照片。制作页支持拖动旋转和双指缩放；点「看照片」也能浏览照片。
- **制作礼物**：填写收件人和祝福，可选择幸运刮刮卡、专属心愿券或照片盲盒，并自定义惊喜内容。
- **分享贺卡**：导出包含树形、配色、照片与祝福的 HTML 文件。收件人进入只读观看页，仍可开启手势、看照片、查看礼物和播放音乐。
- **播放音乐**：点左上角音符播放或暂停《Merry Christmas》，按钮会提示加载、播放或失败状态。

右上角「教学」提供手势演示动画。摄像头是可选的；未授权摄像头或手势模型加载失败时，圣诞树仍可显示。

## 制作和分享

1. 打开[制作页](https://winter-letter-christmas.magnificentclout17.chatgpt.site/)，在「自定义圣诞树」中选树形和主色。
2. 点「添加照片」选择图片。页面会显示已添加数量和剩余数量；刷新页面后，未导出的照片需要重新选择。
3. 点「打开礼物」填写祝福并选择惊喜。可先点「预览拆信效果」。
4. 点「分享贺卡」。页面会先回到圣诞树，再下载“圣诞树贺卡.html”。把这个文件发给朋友，或上传到支持 HTTPS 的静态网站后分享链接。

**当前公开网址是制作页，不会自动为每张贺卡生成专属在线链接。** 若希望收件人直接通过网址打开你制作的贺卡，需要把导出的 HTML 单独托管。导出的文件包含所选照片和祝福，请只发给预期的收件人。已经导出的文件不会随制作页更新；修改内容或升级版本后需重新导出。

导出的贺卡从制作页所在站点加载音乐、Three.js 和手势模型，因此观看时需要能访问该站点。摄像头功能需要浏览器授权和安全上下文，建议通过 HTTPS 地址打开贺卡。

## 手势操作

点「开启手势」，允许使用摄像头，并让整只手掌进入预览画面。可用预览框里的「放大」调整预览尺寸。

| 动作 | 效果 |
| --- | --- |
| 握拳 ✊ | 将粒子聚成圣诞树；查看照片时可退出照片 |
| 张开手掌 🖐️ | 将树散成星云；左右移动手掌可转动视角；查看照片时可退出照片 |
| 拇指和食指轻碰 🤏 | 抓取一张照片；松手后照片继续停留，再捏一次可换图 |

抓取照片后不会因为松手立即退出。右上角「教学」可重播演示动画。手机制作页可单指拖动、双指缩放；没有摄像头时也可用页面按钮观看照片。

## 本地运行

项目使用原生 HTML、CSS 和 ES Modules，无需安装依赖或构建。请在项目根目录启动静态网页服务：

    python -m http.server 8765

然后打开 http://localhost:8765/ 。请通过网页服务访问制作页，不要直接双击 index.html。摄像头需要 localhost 或 HTTPS 等安全上下文；Three.js、MediaPipe 运行文件和手势模型由项目的 vendor/ 目录提供。

### 部署到 GitHub Pages

发布时须把 index.html、css/、js/、assets/ 和 vendor/ 一起上传。vendor/ 包含 3D 场景和手势所需文件，漏传会导致页面启动失败。项目站点使用仓库子路径时，页面中的相对路径会随站点路径解析。GitHub Pages 在部分网络环境下仍可能无法访问；本地化依赖解决的是页面额外连接外部 CDN 的问题。

可选参数：

| 参数 | 用途 |
| --- | --- |
| ?quality=high、medium、low | 指定画质档位；默认根据设备选择 |
| ?demo=1 | 自动演示树、星云和照片，用于展示或录屏 |

### 开发时预置照片

如需让本地制作页自动加载照片，可在 images/ 中放入图片，并创建 images/manifest.json：

    ["photo-01.jpg", "photo-02.png"]

可参考 [images/manifest.example.json](images/manifest.example.json)。这个目录的个人照片和实际清单默认被 .gitignore 忽略。站点自带的三张默认照片位于 assets/，地址配置在 js/config.js 的 fallbackImages 中。访问者自己添加的照片只在浏览器内处理，并在导出贺卡时写入导出的文件。

## 项目结构

| 路径 | 用途 |
| --- | --- |
| index.html、css/style.css | 共用页面、响应式样式与动画 |
| js/config.js、js/scene.js、js/tree.js | 参数、Three.js 场景、树形与配色 |
| js/photos.js、js/gestures.js | 照片导入与 MediaPipe 手势识别 |
| js/gift.js、js/delivery.js、js/letter.js | 互动礼物、送信和拆信转场 |
| js/music.js、js/share.js、js/ui.js | 音乐、贺卡导出和页面交互 |
| assets/gesture-guide.gif | 手势演示动画 |
| assets/merry-christmas.m4a | 圣诞音乐 |
| assets/default-*.png | 公开站点默认展示的三张照片 |
| images/ | 可选的本地预置照片 |
| vendor/ | 本地提供的 Three.js、MediaPipe 运行文件与手势模型 |

页面通过 import map 从项目的 vendor/ 目录加载 Three.js 0.160 和 MediaPipe Tasks Vision 0.10.3。渲染器按设备选择粒子数量与分辨率。

## 来源与许可

本项目改造自 [原始项目](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo/)，原始 MIT 许可及版权声明见 [LICENSE](LICENSE)。音乐和外部图片并未在此声明为 MIT 授权资源；重新分发或商用这些素材时，请自行确认相应使用权限。
