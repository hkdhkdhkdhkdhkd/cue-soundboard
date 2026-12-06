export interface ReleaseNote {
  version: string
  date: string
  changes: { zh: string; en: string }[]
}

export const RELEASES: ReleaseNote[] = [
  {
    version: '1.3.2',
    date: '2026-12-06',
    changes: [
      { zh: '下载更新时显示准确进度', en: 'Accurate progress while downloading updates' },
      { zh: '更新说明只保留正文条目，更清爽', en: 'Cleaner update notes without markdown noise' }
    ]
  },
  {
    version: '1.3.1',
    date: '2026-12-06',
    changes: [
      { zh: '修复部分网络下 GitHub Releases 更新下载失败的问题', en: 'Fixed update downloads failing on some networks with GitHub Releases' },
      { zh: '安装包文件名与下载页同步更新', en: 'Installer file names now match the download page' }
    ]
  },
  {
    version: '1.3.0',
    date: '2026-12-06',
    changes: [
      { zh: '新增可跳过的新手教程，随时可在关于页重看', en: 'Skippable onboarding tour, reopenable from About' },
      { zh: '关于页标注作者与视觉设计：郝科东，并附抖音链接', en: 'Credits for author and visual design: 郝科东, with a Douyin link' },
      { zh: '更新源支持 GitHub Releases', en: 'Update feed now supports GitHub Releases' }
    ]
  },
  {
    version: '1.2.0',
    date: '2026-12-06',
    changes: [
      { zh: '新增软件内更新：检查、下载并打开安装包', en: 'In-app updates: check, download and open the installer' },
      { zh: '支持自定义更新源，启动时可自动检查新版本', en: 'Custom update feed with optional automatic checks at launch' },
      { zh: '下载进度、校验与更新错误提示', en: 'Download progress, checksum verification and clear error messages' }
    ]
  },
  {
    version: '1.1.0',
    date: '2026-12-06',
    changes: [
      { zh: '全新声波图标，更贴近 Apple 设计语言', en: 'New waveform icon, closer to Apple design language' },
      { zh: '所有声音统一为「播放 / 停止」触发方式', en: 'All sounds now use play / stop triggering' },
      { zh: '设置页新增版本更新时间与更新记录', en: 'Settings now shows release dates and change history' },
      { zh: '升级版本号，安装包文件名同步更新', en: 'Version bumped so installers are easy to tell apart' }
    ]
  },
  {
    version: '1.0.0',
    date: '2026-12-05',
    changes: [
      { zh: '首个版本：声音库、合集、波形修剪与循环播放', en: 'First release: sound library, sets, waveform trimming and looping' },
      { zh: '全局快捷键、MIDI 触发与 OSC 控制', en: 'Global hotkeys, MIDI triggering and OSC control' },
      { zh: '每个声音独立的输出设备、音量与淡入淡出', en: 'Per-sound output device, volume and fades' },
      { zh: '中英文界面，浅色 / 深色主题', en: 'Chinese / English UI with light and dark themes' }
    ]
  }
]