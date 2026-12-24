# 习课会

面向大学生的校园复习资料站。可以从首页搜索资料或真题，进入课程、题库、练习、组卷和个人学习库页面。

目前是可离线打开的前端框架。课程、资料、题目和视频目录均为空，登录、上传、AI 助手和在线出卷尚未接入。组卷设置、速刷偏好和笔记保存在当前浏览器。

## 本地运行

安装 Node.js 22.18 或更高版本，在项目目录执行以下命令，打开终端显示的本地地址。

```sh
npm ci
npm run dev
```

执行 `npm run build` 可生成单文件版，双击 `dist/index.html` 即可离线打开。课程与资料目录位于 [src/data/catalog.json](src/data/catalog.json)，修改后可运行 `npm run catalog` 检查格式。

## 动效样板

下载仓库后，用浏览器打开以下独立 HTML 文件。样板用于预览和验收，部分效果尚未接入主站。

- [开场分镜](docs/motion/动效分镜.html) 支持逐段查看、半速播放、跳过和手机构图。
- [日常交互](docs/motion/日常交互样板.html) 可体验搜索、筛选、收藏、展开解析和组卷调整。
- [滚动导览](docs/motion/滚动导览样板.html) 可滚动换章，暂停或重播当前章节。

## 验证

执行 `npm run verify` 运行核心测试、构建和浏览器交互检查。浏览器测试可用本机 Chrome 或 Edge，也可通过 `XKH_BROWSER` 指定 Chromium 可执行文件路径。

调整[动效参数](docs/motion/motion-spec.json)或分镜模板后，执行 `node tools/render-motion.mjs` 重新生成开场分镜，再执行 `node tools/check-motion-board.mjs` 验证。详见[动效验收操作手册](docs/motion/动效验收操作手册.md)。

字标使用 Ma Shan Zheng 字形，见[字体许可证](licenses/MaShanZheng-OFL.txt)。
