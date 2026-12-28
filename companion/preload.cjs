'use strict'

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('fcwOverlay', {
  getBounds: () => ipcRenderer.invoke('fcw:get-bounds'),
  collapse: () => ipcRenderer.send('fcw:collapse'),
  expand: () => ipcRenderer.send('fcw:expand'),
  quit: () => ipcRenderer.send('fcw:quit'),
  bubbleDragStart: (screenX, screenY) => ipcRenderer.send('fcw:bubble-drag-start', screenX, screenY),
  bubbleDragMove: (screenX, screenY) => ipcRenderer.send('fcw:bubble-drag-move', screenX, screenY),
  bubbleDragEnd: (moved) => ipcRenderer.send('fcw:bubble-drag-end', !!moved),
  bubbleDragCancel: () => ipcRenderer.send('fcw:bubble-drag-cancel'),
  resizeStart: (screenX, screenY) => ipcRenderer.send('fcw:resize-start', screenX, screenY),
  resizeMove: (screenX, screenY) => ipcRenderer.send('fcw:resize-move', screenX, screenY),
  resizeEnd: () => ipcRenderer.send('fcw:resize-end'),
  openExternal: (url) => ipcRenderer.invoke('fcw:open-external', url),
  openPath: (filePath, root) => ipcRenderer.invoke('fcw:open-path', filePath, root),
  readImage: (filePath, root) => ipcRenderer.invoke('fcw:read-image', filePath, root),
  readFont: (fontName) => ipcRenderer.invoke('fcw:read-font', fontName),
  readFonts: (fontNames) => ipcRenderer.invoke('fcw:read-fonts', fontNames),
  readFontManifest: () => ipcRenderer.invoke('fcw:read-font-manifest'),
  onCollapsed: (listener) => {
    if (typeof listener !== 'function') return () => {}
    const handler = (_event, value) => { try { listener(value === true) } catch (error) { /* ignore */ } }
    ipcRenderer.on('fcw:collapsed', handler)
    return () => ipcRenderer.removeListener('fcw:collapsed', handler)
  },
  onSide: (listener) => {
    if (typeof listener !== 'function') return () => {}
    const handler = (_event, value) => { try { listener(value === 'left' ? 'left' : 'right') } catch (error) { /* ignore */ } }
    ipcRenderer.on('fcw:side', handler)
    return () => ipcRenderer.removeListener('fcw:side', handler)
  },
})
