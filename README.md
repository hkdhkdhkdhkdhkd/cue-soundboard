# Cue

为舞台而生的跨平台音效板，支持 macOS 与 Windows。

- 声音库与合集、网格 / 演出列表双视图
- 播放 / 停止触发、循环、淡入淡出
- 全局快捷键、MIDI、OSC 控制
- 独立输出设备、波形修剪、自动保存
- 简体中文 / English 切换，浅色 / 深色主题

## 下载

前往 [Releases](https://github.com/hkdhkdhkdhkdhkd/cue-soundboard/releases/latest) 下载 macOS（.dmg）或 Windows（.exe）安装包。

下载页：[https://hkdhkdhkdhkdhkd.github.io/cue-soundboard/](https://hkdhkdhkdhkdhkd.github.io/cue-soundboard/)

## 作者

作者：郝科东 · 视觉设计：郝科东

抖音：[https://v.douyin.com/m4IlhKdTqsc/](https://v.douyin.com/m4IlhKdTqsc/)

## 开发

```bash
npm install
npm run dev
npm run build
npm run build:mac   # 或 build:win
```

## 发布新版本

1. 更新 `package.json` 版本号与 `src/shared/changelog.ts`
2. 执行 `npm run build:mac` / `npm run build:win` 生成安装包
3. 在 GitHub 创建 `vX.Y.Z` 标签的 Release，上传 `release/` 下的 `.dmg` 与 `.exe`

软件内「设置 → 关于 → 检查更新」会读取本仓库的最新 Release。

## 许可

© 2026 郝科东 · 保留所有权利