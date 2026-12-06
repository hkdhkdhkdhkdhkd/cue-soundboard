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
npm run dist:mac   # 或 dist:win
```

## 发布新版本

1. 更新 `package.json` 版本号与 `src/shared/changelog.ts`
2. 提交后打标签并推送：`git tag v1.3.1 && git push origin v1.3.1`
3. GitHub Actions 会自动构建并创建 Release

## 许可

© 2026 郝科东 · 保留所有权利