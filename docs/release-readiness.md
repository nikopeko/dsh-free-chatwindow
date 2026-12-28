# 1.0.0 发布审计与发布记录（小报告）

日期：2026-12-29（Asia/Shanghai；初版审计 2026-12-27）  
范围：`dsh-free-chatwindow` 1.0.0 最终源码、安装包与 GitHub 公开发布。  
结论：**发布前最终复核通过，已封出 `dsh-free-chatwindow-1.0.0.tgz` 并发布到 GitHub 仓库 `nikopeko/dsh-free-chatwindow` 的 `v1.0.0` Release；六套自动化全部通过。**

---

## 一、五项功能验收

| # | 功能 | 状态 | 关键证据 |
| --- | --- | --- | --- |
| 1 | 会话自定义头像 + AI 自定义头像 | 完成 | 保留 10 个预设；选择器底部可上传，设置页 `AVATARS` 卡可换 AI 头像/恢复鲸鱼；自动居中裁切 160×160，WebP 优先、JPEG 回退；主页/头部/添加页/助手消息均生效；重载、恢复预设、预设覆盖、非图片与 13MB 超限均有测试。 |
| 2 | 主页搜索 | 完成 | `＋` 右侧小放大镜；展开搜索条、即时过滤标题/预览/工作区/路径；空态“没有找到匹配的对话”+清空按钮；Esc 清空并把焦点还给放大镜；切页自动关闭。实机 PID 42628 已复验。 |
| 3 | 会话内时间线搜索 | 完成 | 设置左侧小钟表；点击后消息区毛玻璃虚化，左侧纵向时间线每条带时间；悬停/聚焦变亮、变粗、变长并显示提示词；点击跳转；Esc、钟表、点击消息区或收起窗口关闭；主题适配；21 条溢出、自动滚动到当前条、键盘焦点、重建保焦点、reduced-motion 均有测试。**1.0.0 追加按需历史热加载**：打开/滚到轨道顶部/点击“加载更早”会调用 DSH `session.loadOlder()` 分页（每次 50–500 条消息），显示加载中/失败重试/“对话起点”；测试覆盖自动加载一页、按钮加载下一页、到起点及跳转到旧提示。实机 16:45 提示词与预览已复验；热加载需重启后的 Host 1.0.0 放行 `history` 命令。 |
| 4 | 三套新主题 | 完成 | **樱吹雪 / SAKURA ROCK**（暖象牙浅色 + 胭脂玫瑰）、**星之彩 / STARMAN**（Gemini 三色灵感深空 + 猫耳/四角星母题）、**大小姐 / MY LADY**（Claude 暖纸/墨字/陶土橙；羊皮纸用户气泡、墨色主按钮、陶土橙发送按钮）；共九套 3×3 唱片架；逐主题变量、持久化、悬浮球和 `color-scheme` 均有断言；未使用 Gemini 官方 logo 或同人立绘。 |
| 5 | 字体实时预览 | 完成 | 标题“山高月小，水落石出。”保留；正文换成 **一首** Shakespeare Sonnet 116 英文 14 行 + **一整段**中文翻译 + 署名（不再把翻译另排成第二首“14 行诗”）；预览限高 360px 可在内部滚动到末行，字号控件与预览同屏可见；字体/字号即时更新与持久化保持。 |

配套预览见 `docs/screenshots/`：`preview-home-search.webp`、`preview-timeline.webp`、三套新主题的时间线（含 `preview-timeline-clay.webp`）、`preview-chat-clay.webp`、`preview-chat-sakura.webp`、`preview-avatars.webp`、`preview-poem.webp`、重拍的九主题 `preview-themes.webp` 与 `preview-icons.webp`。

---

## 二、自动化与实机验证

| 检查 | 结果 |
| --- | --- |
| `tests/logic.test.mjs` | 通过（正文投影、turn 累计 Token/耗时、提示音）。 |
| `tests/main-logic.test.cjs` | 通过（无边框/置顶/收纳/拖拽/缩放；路径边界；second-instance 只接受同源同路径同 token 的本地 overlay；本地链接不启动可执行文件；**独立 AppUserModelID、始终隐藏任务栏、minimizable:false、原生 minimize 后恢复并重建置顶**）。 |
| `tests/client-bridge.test.mjs` | 通过（目录、工作区、打开/发送/停止、reasoning 与旧 Host 兼容、v2 快照；**新增 history 命令：`session.loadOlder()` 一页 prepend、history 标志进入快照、到起点后不重复分页**）。 |
| `tests/host-origin.test.mjs`（新增） | 通过：`Origin: null`、外部站点、回环仿冒域名、`file://` 均 403 且无 ACAO；`dsh-app://app`、回环、无 Origin 通过；即使持 token，`Origin: null` 的 `/state`、`/command`、OPTIONS 预检仍 403。 |
| `tests/overlay-browser-test.cjs` | 通过（原有全套交互回归；主题扩展到九套，含浅色 `color-scheme: light`）。 |
| `tests/overlay-features-test.cjs`（新增） | 通过（五项新功能；21 条时间线；真实 filechooser 上传；页面零错误；**历史热加载：打开自动一页、按钮下一页、对话起点、旧提示跳转**）。 |
| 实机 1.0.0（最终） | **2026-12-29 05:01 最终复核**：Host `/hello` = **1.0.0**；`Origin: null` → **403**；`Origin: dsh-app://app` → 200 且 ACAO 精确回显；伴侣窗 **PID 6252（04:56:28）** 由 Host 拉起。此前 **PID 42628（12-27 17:28:18）** 只读逐项核对主页放大镜/空态/Esc、真实会话时间线毛玻璃与预览、九主题与 about `v1.0.0`；**PID 38540（12-27 18:46:27）** 加载历史/最小化修补后的最终 companion。主窗口最小化的实机复验仍留待用户在空闲时确认。 |

**最终状态：** Host 半已在重启后加载 1.0.0；不再存在“当前运行旧 Host 0.7.1”的发布阻碍。唯一保留的外部合规提醒是 Claude 衬线字体的再分发授权，见第五节。

---

## 三、审计发现并已在本轮修复

| 级别 | 问题 | 修复 |
| --- | --- | --- |
| **高（P0 安全）** | `/hello` 原先把任意非 http(s) 来源当可信，沙箱 iframe / `file://` 发出的 `Origin: null` 也能拿到 token，进而可读会话/发命令。 | 新增 `isAllowedBridgeOrigin`：只允许无 Origin 的本地客户端、精确 `dsh-app://app`、回环 http(s)；全局前置拒绝，移除通配 `ACAO: *`；新增 Host 来源回归测试。**需重启 DSH 激活。** |
| 高 | 最小化 DSH 主窗时伴侣窗可被 Windows 图标化；旧伴侣窗没有 minimize/restore 处理，透明置顶窗被最小化/孤儿化后发生 AppHang（WER 证据：16:55 的 AppHang 路径为 `.runtime/electron/DSH Desktop-DC.exe`；主 DSH 进程本身未崩溃），随后 Host 被 SIGTERM 重启。 | 伴侣窗使用独立 AppUserModelID、始终 `skipTaskbar:true`、`minimizable:false`、移除 `backgroundThrottling:false`；原生 `minimize` 不是可取消事件，改为下一 tick 自愈恢复并重设置顶/收纳几何，`restore` 也重设置顶；孤儿超时从 35s 缩到 8s，Host 清理发 `bye` 并同步 `taskkill`。主窗最小化本身不会终止 Harness（DSH 主进程无 Windows minimize 处理）；mock 测试覆盖 minimize/restore 恢复，实机主窗最小化复验留待重启后清单。 |
| 高 | 桌面窗 second-instance 可接受任意 `--url=`，可能把带 preload 的窗口导航到恶意页面。 | 初始 URL 与 second-instance 都校验 loopback http、`/overlay`、token；second-instance 还要求与当前页同源/同路径/同 token；新增测试。 |
| 中 | Host `/local-image` 只做 `path.resolve`，会话目录内符号链接可越界读图。 | 根目录与文件均 `realpathSync` 后再做包含检查（与主进程 IPC 对齐）。 |
| 中 | 本地 Markdown 链接可一键 `shell.openPath` 启动 `.exe/.bat/.cmd/.ps1/.js/.vbs/.lnk/.msi` 等文件。 | 主进程拒绝可执行/脚本/快捷方式后缀；测试确认不触达 `shell.openPath`。 |
| 中 | 时间线只能看到 DSH 初始打开的窗口（约最近几轮/有限消息），无法定位整段会话的历史提示。 | 添加 Host `history` 命令白名单；Client 调用 `binding.session.loadOlder()`（DSH 原生 turn 对齐分页，每次 50–500 条），把 `historyHasMore/loadingOlder/historyLoadStatus/historyWasPartial` 透传到 v2 快照；时间线打开/滚到顶部自动拉一页，顶部“加载更早”继续拉，失败重试，到起点显示“对话起点”；旧页 prepend 后以首条可见消息 `data-fcw-id`/偏移锚点恢复聊天滚动，时间线保持焦点。旧 Host 0.7.1 需重启后放行。 |
| 中 | 时间线点击跳转后又被紧随的 `scrollTop` 赋值抵消，实际只滚了 8px。 | 改用一次 `messagesEl.scrollTo({ top, behavior })`，按目标相对位置计算；测试验证真实滚动到最早提示。 |
| 中 | 时间线打开时 `returnFocus` 定时器把焦点抢回钟表，键盘无法直接进入时间线。 | 仅在关闭时归还焦点；打开时聚焦当前条目并自动滚动到可视区内。 |
| 中 | 长会话时间线溢出时不滚到当前/键盘焦点条目。 | 新增 `revealTimelineMark`；打开、方向键导航、重建后都滚动到焦点条目。 |
| 中 | 时间线打开时聊天重新渲染会清空/重建条目并丢失焦点、留下旧预览。 | 重建前记录焦点 id + 索引，重建后按 id（找不到则同索引）恢复焦点/当前态/预览，并隐藏旧预览。 |
| 中 | 在会话中打开设置改完 AI 头像返回，消息区仍是旧头像（末条增量路径不更新头像）。 | 头像变更/恢复时重置聊天渲染缓存并强制重绘；会话中打开设置也覆盖。 |
| 中 | 两个浅色主题仍继承 `color-scheme: dark`，原生滚动条/表单控件在浅底发黑。 | 月之亮面、樱吹雪都声明 `color-scheme: light`；主题测试断言。 |
| 中 | 28 行预览把字号控件推到屏外，字号拖动时看不到预览。 | 预览限高 360px 并内部滚动（共享浮层滚动指示器），末行/署名可达；标题与 meta 保留；`aria-live` 从整首诗移到 meta；测试断言与字号控件同屏。 |
| 中 | 仅按文件大小限制头像，极端大分辨率图片解码可能瞬间占用大量内存。 | `createImageBitmap` 使用 `resizeWidth: 640` 先降采样再裁切；超大输入由 12MB 上限拦截。 |
| 中 | 头像写入 localStorage 失败被吞掉，界面仍提示“已更新/已保存”。 | 联系人/AI 头像写入返回结果，失败回滚旧值并提示“本地存储空间不足”；头像上限从 600k 字符收紧到 **200k**。 |
| 中 | 点击时间线外的输入区会关闭时间线并抢走输入焦点。 | 输入区按下/点击不视为关闭时间线外部区域；仅消息区等真正外部才关闭并归还焦点。 |
| 低 | 缺 id 的历史用户消息时间线点击无效。 | 行与时间线条统一使用 `m<index>` 回退 id；真实消息 id 仍优先。 |
| 低 | 无时间/纯图片提示在时间线里消失。 | 缺时间显示 `--:--`；纯图片提示显示“（图片）”。 |
| 低 | 主页搜索条件在后台聊天预览变化后不重新过滤；中文输入法 Esc 会清空搜索。 | Home 状态更新时若搜索有词则重新 `renderHome`；搜索 Esc 忽略 `isComposing`。 |
| 低 | AI 头像错误文案离开设置后再回来仍残留；上传跨视图时提示写错位置。 | 离开/回来恢复默认说明；上传提示按发起时视图路由。 |
| 低 | 时间线按钮在聊天 loading/error 时可点开空面板；收起窗口后时间线保持打开。 | 仅在会话 ready 时显示；收纳时关闭时间线。 |
| 低 | `fcw:get-bounds` IPC 缺少发送者校验；本地图片缓存无上限；`contacts` 防抖写入在卸载时可能丢失最后 220ms。 | 补 `isTrustedSender`；本地图片缓存上限 24 项；`beforeunload` 立即冲刷联系人防抖写入。 |
| 低 | 打包元数据缺少根 LICENSE、`private: true` 阻止发布、README 指向不存在文档。 | 新增 MIT `LICENSE` 并加入 `files`；移除 `private`；新增本报告；版本常量统一 1.0.0。 |

---

## 四、版本适配结论

- **DSH 运行时**：本机 `@deepseek-ai/dsh` 为 **0.4.0-rc.1**，满足 `engines.dsh: ^0.4.0-rc.1`。低于 0.4 的 Host 被 manifest 有意阻止。
- **Host 旧/新**：2026-12-29 最终复核时运行中的 Host 半已是 **1.0.0**，`/hello`、来源门禁与 `history` 命令均生效；升级旧版本后仍必须重启一次 DSH，Host 半不支持热重载。`client.js`/`companion/` 对 0.7.1 Host 的兼容路径保留（旧 `reasoning` 回退到带标记的 `send`），但 1.0.0 发布以 Host 1.0.0 为准。
- **Electron/Chromium**：DSH Desktop 的共享 Electron 为现代版本；`color-mix`、`corner-shape`、`backdrop-filter`、`color-scheme`、`createImageBitmap` 的 resize 选项均受支持或有回退（WebP→JPEG、Image fallback、reduced-motion 关闭平滑滚动）。`corner-shape` 仅在旧 Chromium 上被忽略，不影响布局。
- **数据迁移**：旧联系人不含 `avatar` 时按空处理；自定义头像只接受位图 base64 data URL（png/jpeg/webp/gif）且 ≤200,000 字符，SVG/任意 `data:image/*`/超限值一律丢弃；旧主题、提示音、字体/字号偏好都有既有回退；新增主题键不影响旧 keys。
- **安全边界**：`contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`；白名单 `openExternal`；本地路径 realpath 包含检查与可执行后缀拦截；窗口外部导航拒绝；Markdown 全 DOM API + `textContent`，未发现 XSS sink；token 通过回环中继下发，来源门禁修复后不再向 `Origin: null` 泄露。
- **发布元数据**：`package.json`（version 1.0.0，无 `private`，MIT）、`index.js`、`overlay.html`、locale 与 README 版本一致；仓库 `.gitignore` 排除 `.runtime/`、`*.tgz`、`node_modules/`；`files` 包含 `README.md`、`LICENSE`、`docs/release-readiness.md`、全部截图与必要源码。GitHub 发布产物：`dsh-free-chatwindow-1.0.0.tgz`、`SHA256SUMS.txt`；安装包文件数、大小与 SHA256 以 Release 与该校验文件为准。

---

## 五、仍存在的限制 / 需要你决定的事

1. **Host 重启与安全复核（已完成）**：2026-12-29 最终复核 `/hello` 为 1.0.0、`Origin: null` 返回 403。升级到 1.0.0 的用户仍需在安装后重启一次 DSH。
2. **Claude 衬线授权（公开分发前仍需确认）**：包内 Claude 字体含 Anthropic 专有拉丁轮廓；本次按用户明确要求随 1.0.0 的 GitHub 仓库与 Release 公开分发，但这不代表已获得 Anthropic 再分发授权。公开/商业使用前请确认授权，或把默认字体换成 OFL 字体。这是本次发布唯一未关闭的合规提醒。
3. **localStorage 配额**：头像已收紧到 200k 字符/张并做失败回滚；但联系人数组仍整体存入一个 key，极端数量的高细节头像或损坏 JSON 仍可能触及配额/丢失。自定义头像入口已不再假成功；其他元数据写入失败仍是静默回退。
4. **时间线范围**：按需分页加载当前会话的历史（每次 50–500 条），打开/滚到顶部/点击“加载更早”逐页触发，不是一次性全量索引；最终 Host 1.0.0 已放行 `history`，升级后重启生效。纯图片消息显示“（图片）”，缺时间显示 `--:--`，多天对话只显示 `HH:MM`。没有跨会话搜索，也未虚拟化极长会话；`filter: blur` 只临时作用于消息层，长会话下仍可能有 Chromium 合成开销。
5. **残余安全加固项（不影响本轮发布阻断）**：主进程 IPC 信任渲染层传入的会话 `root`（窗口只加载受控页面且 sender 已校验，token 也已加来源门禁）；Host `/local-image` 仍按查询里的 `root` 限定（需持 token）；远程 Markdown 图片在用户展开折叠组后才会加载（无自动预取）；`client.js` 的 Cordis `inject` 仍声明 `modelDirectories`，若某 profile 连模型选择模块都禁用则整条桥接不会启用（当前 0.4.0-rc.1 正常提供）。
6. **已发布但仍有非阻断的人工确认项**：1.0.0 已封包并发布到 [GitHub Release v1.0.0](https://github.com/nikopeko/dsh-free-chatwindow/releases/tag/v1.0.0)，安装包与 `SHA256SUMS.txt` 随 Release 分发。尚未在干净机器做首次安装 smoke test；主窗口最小化后的实机复验也留给用户空闲时确认，核心路径均已由自动化覆盖。

---

## 六、发布验收清单（最终）

- [x] 重启 DSH：`/hello` 返回 `version: 1.0.0`、`Origin: null` → 403、桌面窗正常展开；2026-12-29 已实机确认。
- [x] 在重启后的 Host 上重新运行六套自动化测试，全部通过（2026-12-29）。
- [ ] Claude 衬线字体的公开再分发授权已获确认（未确认；已按用户明确要求随 1.0.0 公开，见第五节第 2 条）。
- [x] 时间线按需加载更早历史：打开自动一页、按钮拉取下一页、失败重试、到起点、旧提示跳转与锚点由自动化覆盖；当前 Host 已放行 `history`。
- [ ] 实机最小化 DSH 主窗，确认主窗正常最小化、伴侣窗保持可见/响应且没有新的 AppHang（伴侣窗 hardening 有单元测试；为避免打断当前会话，实机复验留给用户空闲时确认）。
- [x] 版本确认：`package.json`、Host、overlay、locale、README 与报告均为 **1.0.0**。
- [x] 已执行 `pnpm pack` 并核对安装包文件表、版本、LICENSE/截图/报告；包内不含 `.runtime/`、测试和临时文件。
- [ ] 在干净机器做首次安装 smoke test（本机已安装并通过最终复核；干净机器未验证）。
- [x] 已发布 [GitHub 仓库 nikopeko/dsh-free-chatwindow](https://github.com/nikopeko/dsh-free-chatwindow) 与 [v1.0.0 Release](https://github.com/nikopeko/dsh-free-chatwindow/releases/tag/v1.0.0)，并上传 `dsh-free-chatwindow-1.0.0.tgz` 与 `SHA256SUMS.txt`。

**一句话结论：** 发布前最终复核通过：Host 1.0.0 与来源门禁已实机确认，六套自动化全绿，`dsh-free-chatwindow-1.0.0.tgz` 已封包并发布到 [GitHub Release v1.0.0](https://github.com/nikopeko/dsh-free-chatwindow/releases/tag/v1.0.0)。公开再分发前请确认 Claude 衬线字体授权；主窗口最小化与干净首次安装仍建议各留一次人工确认。
