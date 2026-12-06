import { app, BrowserWindow, Menu } from 'electron'
import type { MenuItemConstructorOptions } from 'electron'

function sendOpenSettings(): void {
  const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
  window?.webContents.send('cue:open-settings')
}

export function buildMenu(language: 'zh' | 'en'): void {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null)
    return
  }

  const zh = language === 'zh'

  const template: MenuItemConstructorOptions[] = [
    {
      label: app.name,
      submenu: [
        { role: 'about', label: zh ? '关于 Cue' : 'About Cue' },
        { type: 'separator' },
        {
          label: zh ? '设置…' : 'Settings…',
          accelerator: 'Command+,',
          click: sendOpenSettings
        },
        { type: 'separator' },
        { role: 'services', label: zh ? '服务' : 'Services' },
        { type: 'separator' },
        { role: 'hide', label: zh ? '隐藏 Cue' : 'Hide Cue' },
        { role: 'hideOthers', label: zh ? '隐藏其他' : 'Hide Others' },
        { role: 'unhide', label: zh ? '全部显示' : 'Show All' },
        { type: 'separator' },
        { role: 'quit', label: zh ? '退出 Cue' : 'Quit Cue' }
      ]
    },
    {
      label: zh ? '编辑' : 'Edit',
      submenu: [
        { role: 'undo', label: zh ? '撤销' : 'Undo' },
        { role: 'redo', label: zh ? '重做' : 'Redo' },
        { type: 'separator' },
        { role: 'cut', label: zh ? '剪切' : 'Cut' },
        { role: 'copy', label: zh ? '拷贝' : 'Copy' },
        { role: 'paste', label: zh ? '粘贴' : 'Paste' },
        { role: 'selectAll', label: zh ? '全选' : 'Select All' }
      ]
    },
    {
      label: zh ? '显示' : 'View',
      submenu: [
        { role: 'reload', label: zh ? '重新载入' : 'Reload' },
        { role: 'forceReload', label: zh ? '强制重新载入' : 'Force Reload' },
        { role: 'toggleDevTools', label: zh ? '开发者工具' : 'Toggle Developer Tools' },
        { type: 'separator' },
        { role: 'resetZoom', label: zh ? '实际大小' : 'Actual Size' },
        { role: 'zoomIn', label: zh ? '放大' : 'Zoom In' },
        { role: 'zoomOut', label: zh ? '缩小' : 'Zoom Out' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: zh ? '进入全屏幕' : 'Toggle Full Screen' }
      ]
    },
    {
      role: 'windowMenu',
      label: zh ? '窗口' : 'Window',
      submenu: [
        { role: 'minimize', label: zh ? '最小化' : 'Minimize' },
        { role: 'zoom', label: zh ? '缩放' : 'Zoom' },
        { type: 'separator' },
        { role: 'front', label: zh ? '全部置于顶层' : 'Bring All to Front' }
      ]
    }
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}