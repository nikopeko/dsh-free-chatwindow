# dsh-free-chatwindow · 悬浮聊天窗

[GitHub 仓库](https://github.com/nikopeko/dsh-free-chatwindow) · [1.0.0 发布页与安装包](https://github.com/nikopeko/dsh-free-chatwindow/releases/tag/v1.0.0) · [MIT License](LICENSE)

一个面向 Windows DSH Desktop 的独立桌面聊天插件：**只有一个始终置顶的桌面窗，随 DSH 启动自动展开；DSH 页内不再渲染任何悬浮窗、设置卡或 React 组件**。桌面窗默认是类似微信好友列表的一级主页，可从真实 DSH 对话目录里添加任意会话、置顶排序、更换小头像图标，或只从悬浮窗移除（绝不删除 DSH 会话）。聊天正文按 GFM Markdown 安全排版，AI 头像默认使用 DSH 官方鲸鱼标志（可自定义）；主页顶部是 macOS 风格的超窄控制栏，并内置九套以摇滚唱片/音乐为灵感的 Apple 式高对比配色。联系人头像保留十个自绘的**深石墨圆底双层次字形图标**（24px 网格 / 1.8px 线宽，辅层使用高饱和主题强调色；月暗为分层克莱因蓝），也可上传本地图片自定义；AI 头像也可在设置页上传图片或恢复官方鲸鱼。窗口随主题变色，悬浮球在深色主题为黑底白鲸、浅色主题为白底深墨鲸。

**0.4.0 起**：消息发送栏加入**扇形思考强度弧形滑条**（Codex 的蓝紫渐变、白色圆形滑钮、300ms 弹跳/刻度与 160ms 标签淡出；真实切换当前会话的 reasoning effort）；添加对话默认只看**未归档**，带「显示归档」开关，按 DSH 工作区分组、折叠，并按窗口高度每次展开 **5–10 条**；所有可滚动区改用**常态隐藏、滚动时才淡入淡出的 overlay 滚动条**；设置页可选 **Claude 衬线（默认）/ DSH 原始 / 思源宋体 / 思源黑体 / 霞鹜文楷** 五种字体，并可将字号在 **12–16.5px** 间以 0.5px 为步进实时调节，二者均立即生效并持久化。

**0.4.1 精修**：思考强度弧条不再常驻——输入框左侧只留一个 28px 的星芒图标按钮，按钮外圈的进度环与蓝紫辉光随当前档位变化（最高档带环绕星屑），**点击才展开扇形弧条**；聊天页把状态移到标题后面并优先保留状态（标题先省略，状态不缩），状态简化为 **绿点 + 在线** / **思考中 + 思考圈**，头像 18px、标题 14px 优化比例；主页头部只保留 **绿点 + 在线**，去掉“已添加 N 个对话”的可见文案（数量仍在悬停提示里），状态采用 600 字重。

**0.5.0 动效与折叠**：发送与停止合并为输入胶囊内的**同一枚 32px 圆形动作按钮**——深色主题是白圆黑箭、浅色主题是黑圆白箭，发送箭头与停止方块原地变形，不再有独立的亮灰停止钮；思考强度滑条支持**按住连续拖动**，滑钮与填充按指针实时跟随、rAF 合帧，松手才吸附并提交档位；每条消息的图片合并为**默认折叠的媒体胶囊**，展开时才加载、收起时保留已加载图片；连续的过程正文在任务结束后**自动折叠前面的段落、只保留最后一段报告**，当前运行中的任务不折，折叠后均可手动展开/收起；主页、添加、聊天、设置之间切换加入 **220ms 的轻量淡入 + 垂直位移**，只动 `opacity`/`transform`，并在 `prefers-reduced-motion` 下关闭。

**0.6.0 消息用量**：每条已完成的助手消息，底部时间右侧新增一条紧凑统计：先显示保留一位小数的 **Token 消耗**（`tokens` / `k tokens` / `M tokens`），再用 `·` 隔开以 **min** 或 **h** 结尾的**模型思考耗时**；悬停可看精确 token 总数与未缓存输入/缓存读取/缓存写入/输出/其中推理拆分，以及模型耗时的秒/分钟明细。数据直接取 DSH 事件的 `usage` 与 `step/start → assistant/message`，不是估算；旧事件缺字段时只显示可得部分，用户消息不显示。

**0.7.0 提示音音色库 + 音量条**：原双音提示音换成六款更接近手机提示的轻巧 **原创 Web Audio 音色**——**轻铃 / 三连音 / 短讯 / 玻璃 / 气泡 / 纸页**，全部本地合成、不引入音频文件、不联网。设置页以两列音色卡展示，点击即可试听，方向键可切换；新增 **0–100 无极音量条**，默认 60%。开关、试听、音色和音量互相独立，所选音色与音量会记住并用于之后每段新正文的提示音。

**0.7.1 统计修正**：0.6.0 的耗时只取单步 `step/start → assistant/message`，长任务里最后一步只有几秒，于是每条都像 `0.1 min`。0.7.1 改为 **当前 turn 从 `turn/start` 起的总耗时**（包含工具步骤与多步生成），Token 同步改成本轮累计（包含 tool-only 步骤）；最终报告因此显示完整任务用量，悬停还可看到其中模型耗时。若历史窗口缺少 `turn/start` 才回退单步统计。

**1.0.0 首个正式版：头像自定义 + 搜索 + 完整历史时间线 + 三套主题 + 十四行诗预览**：保留十个预设头像，新增**会话自定义图片头像**（图标选择器底部上传）与 **AI 自定义图片头像**（设置页 `AVATARS` 卡，可一键恢复官方鲸鱼）；上传后自动居中裁切为 160×160 的 WebP/JPEG 并存入当前窗口本地。主页 `＋` 右侧新增**小放大镜**，展开后即时搜索已添加会话的标题、预览、工作区与路径。聊天页设置图标左侧新增**小钟表**：点击后消息内容毛玻璃虚化，左侧浮现带时间戳的纵向时间线；悬停/聚焦时横条变亮、变粗、变长并显示当时输入的提示词，点击跳转到对应消息，支持方向键、Esc 与主题适配；时间线可按需加载更早历史（调用 DSH `session.loadOlder()`），打开或滚到顶部自动拉取一页，并可一直加载到“对话起点”。新增**樱吹雪**（浅色樱花粉）、**星之彩**（Gemini 三色/猫娘灵感深空）、**大小姐**（Claude 象牙纸 / 陶土橙）三套主题，共九套。界面字体实时预览保留“山高月小，水落石出。”，下方改为 **Shakespeare Sonnet 116 英文十四行诗 + 一整段中文翻译**。本版已通过最终六套自动化回归，并封出 1.0.0 安装包发布到 GitHub；审计与最终记录见 [docs/release-readiness.md](docs/release-readiness.md)。

以下预览使用示例对话数据：

![主页搜索：＋右侧的小放大镜展开为搜索条，按关键词即时过滤已添加会话](docs/screenshots/preview-home-search.webp)

![聊天内时间线搜索：点击设置左侧的小钟表后对话内容毛玻璃虚化，左侧显示带时间戳的纵向时间线；悬停第三条时变亮、变粗、变长并显示当时输入的提示词](docs/screenshots/preview-timeline.webp)

![樱吹雪主题下的时间线搜索：暖象牙底、胭脂玫瑰强调与黑色墨字](docs/screenshots/preview-timeline-sakura.webp)

![星之彩主题下的时间线搜索：深空靛蓝底与 Gemini 蓝/紫/粉三色环境光](docs/screenshots/preview-timeline-twinstar.webp)

![大小姐主题下的时间线搜索：Claude 风格象牙纸底、墨字、陶土橙刻度与淡暖环境光](docs/screenshots/preview-timeline-clay.webp)

![大小姐主题聊天页：Claude 式暖纸底、墨字、羊皮纸用户气泡、暖白助手气泡与陶土橙发送按钮](docs/screenshots/preview-chat-clay.webp)

![樱吹雪主题聊天页：自定义会话头像（聊天头部）与自定义 AI 头像（助手消息）在浅色主题下同时生效](docs/screenshots/preview-chat-sakura.webp)

![设置页 AVATARS 卡：AI 头像上传自定义图片与恢复官方鲸鱼，下方可见界面字体选择](docs/screenshots/preview-avatars.webp)

![字体实时预览：标题“山高月小，水落石出。”保留，下方是一首 Shakespeare Sonnet 116 英文十四行诗与一整段中文翻译（预览内可滚动），未把翻译另排成第二首 14 行诗](docs/screenshots/preview-poem.webp)

![好友式主页：置顶、小头像、正文预览](docs/screenshots/preview-home.webp)

![添加对话：默认未归档、显示归档开关、工作区分组折叠与分批展开](docs/screenshots/preview-add.webp)

![聊天页：输入胶囊内嵌 32px 白圆黑箭发送按钮，助手消息底部时间右侧显示本轮累计 71.9M tokens · 31.2 min](docs/screenshots/preview-chat.webp)

![点击思考强度图标后展开的扇形弧条：最高档紫色标签、白色圆形滑钮与 12 颗星屑](docs/screenshots/preview-effort.webp)

![折叠演示：旧过程正文折叠为提示、图片折叠为“图片 · 2 张”，最后报告底部时间右侧显示本轮累计 71.9M tokens · 31.2 min](docs/screenshots/preview-folds.webp)

![窗口设置：字体选择（Claude 衬线默认、DSH 原始、思源宋体、思源黑体、霞鹜文楷）与实时字体预览](docs/screenshots/preview-settings.webp)

![提示音音色库：轻铃、三连音、短讯、玻璃、气泡、纸页六款手机感音色，三连音被选中，0–100 音量条在上方](docs/screenshots/preview-sounds.webp)

![字体大小：12–16.5px 步进滑条、实时预览与持久化](docs/screenshots/preview-font-size.webp)

![联系人图标：十个自绘预设图标保留，底部新增自定义图片入口、当前自定义预览与恢复预设按钮](docs/screenshots/preview-icons.webp)

![九套音乐灵感主题：第一排月之暗面、月之亮面、紫雨；第二排翡翠绿洲、加州旅馆、绯红之王；第三排樱吹雪、星之彩、大小姐](docs/screenshots/preview-themes.webp)

## 功能

### 唯一的桌面置顶窗（页内无 UI）

- `client.js` 只做后台桥接：不加载 React、不注册 DSH slot、不渲染任何页内元素。
- 独立 Electron `BrowserWindow` 以 `alwaysOnTop(true, 'screen-saver')` 创建并始终置顶；窗口无边框、透明圆角，拖动顶部标题栏移动，拖动右下角缩放。
- 窗口 `hasShadow: false`，页面里 `.fcw-window` 也设为 `box-shadow: none`；悬浮球本体（`.fcw-launcher-glyph`）同样去掉了全部外层/悬停阴影，只保留低对比边框（菜单等弹出层仍有少量必要投影）。
- DSH 启动时 Host 自动拉起伴侣窗；主进程启动时忽略上次持久化的“已收纳”状态，始终以展开的主页出现。
- 复用 DSH 桌面端自带的 Electron 运行时：Host 在插件目录 `.runtime/electron/` 中硬链接一份缓存（跨卷时回退为复制），再用自己的 `resources/app` 启动，不改 DSH 安装目录。
- **最小化与任务栏隔离**：伴侣窗始终不显示任务栏按钮（`skipTaskbar: true`），并使用独立 AppUserModelID；`minimizable: false`。Windows 的 `minimize` 事件不可取消，因此主进程在其后用 `restore` 自愈，并把置顶重新写回；正常收纳仍用减号按钮转为悬浮球。该路径不再依赖“透明置顶窗可以被安全最小化”的假设，也避免把主 DSH 的最小化/任务栏操作带入伴侣窗造成挂起。
- **孤儿与退出清理**：Host 优雅清理时先给桌面窗发送 `bye` 并同步 `taskkill`；异常断开（Host 被信号终止/崩溃）时，桌面窗在约 8 秒收不到中继后自行退出，避免旧窗口继续占用单实例锁并造成下次启动没有伴侣窗。透明窗恢复默认后台节流以降低最小化后的挂起风险。

### 好友式主页与“＋”添加对话

- 启动默认进入主页。空列表显示引导与「＋ 添加 DSH 对话」，右上角始终有 `＋`。
- `＋` 打开选择器：从真实 DSH 会话目录读取（排除空白会话、subagent 与 side 会话），可按标题、项目名、工作目录或工作区名搜索，已添加的会话显示“已添加”。**默认只显示未归档会话**；搜索命中的已归档会话不会偷偷混入，空状态会提示打开「显示归档」。
- **显示归档**：选择器工具栏右侧的开关（`role="switch"`，默认关闭）会把已归档会话混入所在工作区，行首/行尾带“已归档”徽标与小标签；归档总数显示在开关旁（超过 99 显示 `99+`）。开关状态在本次添加界面会话内保留，重新进入添加页恢复默认关闭。
- **工作区分组 + 折叠**：第一层按 DSH Workspace Registry 的工作区顺序分组；未归入工作区的会话再按 `cwd` 归组，没有 `cwd` 的会话归入“未归入工作区”。每个工作区默认折叠，点击展开；标题显示工作区名、会话数量与归档数量，展开后行缩进在细竖线上，保持与 DSH 左侧栏一致的两级层次。
- **每次展开 5–10 条**：根据添加页列表当前可见高度自动计算每页数量并限制在 5–10 条之间；展开首屏后底部出现“展开更多 · 还有 N 条”，继续分批展示，最后一批也会收在 5–10 条内，不会留下一条“尾巴”。收到目录更新时保持已展开的工作区与已展示数量。
- **哗啦展开动效**：新出现的每一行以 0.42s 的纵向滑入+轻微压缩动画逐条错峰进入（每行延迟 26ms，只给新出现的批次加动画，旧行不闪烁），并遵循系统“减少动态效果”。
- 点击某个会话即添加联系人并进入聊天；联系人标题会随 DSH 会话标题同步（找不到标题时回退到 DSH 的展示名/项目名）。
- 主页每一行包含：32px 小头像、标题、置顶标记、纯文本正文预览、时间、运行中转圈、行尾 `⋯` 与右键菜单。聊天页头部另有 18px 同款小头像，点击可更换图标。
- 点击行或按 Enter/Space 进入聊天；左上角返回主页。回主页后原聊天仍保持桥接，正文到达提示音与主页预览会在后台继续更新。
- 聊天页可在多个已添加联系人之间切换；发送/停止合并按钮、Enter 发送、Shift+Enter 换行、`/` 命令与排队发送均保留。

### 主页搜索（＋右侧的小放大镜）

- 主页控制栏在 `＋` 的右侧新增一枚放大镜按钮，`aria-controls="homeSearchWrap"`；点击展开搜索条并自动聚焦，再次点击或按 Esc 收起。聊天页不显示放大镜，添加页仍使用自己的对话目录搜索。
- 输入即过滤当前已添加的联系人，匹配标题、预览正文、DSH 标题/项目名、工作区名与工作目录；仍保留原来的置顶与最近时间排序，不改变联系人数据。
- 搜索框右侧有清空按钮；无结果时显示“没有找到匹配的对话”空态与“清空搜索”按钮，清空后自动回到全部联系人并保留输入焦点。切换出主页时自动关闭并清空搜索。
- 放大镜按钮与主页既有 `＋`、设置、收纳保持同一 32px 顶栏对齐，展开/激活态使用当前主题的 hover 底与文字色。

### 输入区动作按钮：发送与停止合一

- 输入胶囊 `.fcw-input-wrap` 现在是 **44px 高的单行胶囊**：左侧 28px 思考强度图标、中间输入框、右侧 32px 圆形动作按钮；发送按钮不再是胶囊外单独的一枚 36px 蓝渐变按钮，也不再单独挂一枚亮灰停止钮。
- 参考 ChatGPT iOS 发送按钮的高对比圆形语言（**32pt 圆形**，深色主题白圆黑箭、浅色主题黑圆白箭），以及 GodUI Prompt Composer / Notra ChatGPT Composer 的“**同一个 button 在发送与停止之间 morph**”模式：发送箭头与停止方块都放在 `#sendBtn` 内，默认只显示向上箭头；生成中同一按钮切到停止模式，停止方块以 150ms 透明度 + 180ms 缩放交叉出现，不重新挂载、不改变尺寸或位置。
- 深色主题的可用态是 **白圆 + 黑箭**（`var(--fcw-text)` 背景、`var(--fcw-base)` 图标），月之亮面等浅色主题自动反转为 **黑圆 + 白箭**；禁用态是主题前景色 10% 的极低对比圆与 44% 的图标，不再是一大块亮灰；没有渐变、厚边框或外发光，只有 32px 扁平圆与图标。
- hover 轻放大到 1.045、按下缩到 0.94，键盘聚焦有主题色 focus ring；按钮的 `aria-label`、`title` 与 `data-action` 在“发送消息”/“停止生成”之间同步，读屏可区分当前动作。
- 运行中仍可用 Enter 把下一条消息排队发送（按钮点击负责停止）；停止后同一按钮立即回到发送模式，空草稿保持禁用。按钮和 28px 思考强度图标同处胶囊内，两者之间有 6px 间距，不会与输入文字或胶囊边框冲突。

### 聊天内时间线搜索（毛玻璃 · 时间戳 · 提示词预览）

- 聊天页标题栏在设置图标左侧新增小钟表按钮（`#timelineBtn`，`aria-controls="timelineSearch"`）；主页/添加页隐藏，进入会话后显示。点击打开，再点一次、按 Esc 或点击时间线以外区域关闭，并把焦点还给钟表按钮。
- **毛玻璃虚化**：打开后 `#chatView` 加 `is-timeline-open`，消息区使用 `filter: blur(7px) saturate(.82)`、`opacity: .48` 与 `pointer-events: none`，关闭时移除；底部输入区保持清晰、可操作。这是按用户要求在时间线搜索时临时启用的唯一 blur 表面，其他卡片与窗口仍不使用液态玻璃。
- **纵向时间线条**：左对齐浮在消息区左侧（与 DSH 的对话内时间线 rail 类似），每个用户输入对应一条 24px 高的 `.fcw-timeline-mark`，内含 18×2px 刻度与 `HH:MM` 时间。最多滚动 440px，高度超过时在条内滚动，不遮挡输入区；`aria-current` 标记最接近当前滚动位置的一条。
- **按需热加载整段历史**：桥接在 v2 快照里透传 DSH `SessionSnapshot` 的 `hasMore / loadingOlder / historyLoadStatus / historyWasPartial`；时间线打开时若轨道在顶部且会话还有更早历史，会自动请求一页；滚动到轨道顶部或点击“加载更早”再请求下一页，调用 `binding.session.loadOlder()`（DSH 原生按 turn 对齐分页，每次 50–500 条消息）。加载中显示“正在加载…”，失败显示“加载失败 · 重试”，到起点显示“对话起点”。每页只追加用户提示与消息，不一次性拉取全部历史，长会话初始打开不会卡住。
- **悬停/聚焦**：横条背景与文字提亮，刻度在 `scale(1.65, 1.55)` 下变长变粗并带主题色柔光；旁边出现主题实色预览卡，显示该条时间与最多 100 字的当时提示词（最多三行）。鼠标移开或焦点离开面板后预览消失。
- **点击跳转**：点击任意已加载的横条关闭时间线、取消贴底并平滑滚动到对应消息（`prefers-reduced-motion` 下瞬时跳转），跳转后把焦点还给钟表按钮。面板内 ↑/↓ 可在条目之间移动焦点，预览随焦点更新；所有条目都是原生 `button`，Tab 可用。载入更早页时保留轨道滚动位置，并为聊天记录捕获首条可见消息的 `data-fcw-id`/偏移做锚点恢复，避免 prepend 历史后视图跳走。
- **主题适配**：刻度、时间文字、面板底色、预览卡与边框都读取 `--fcw-*` 主题变量；樱吹雪/大小姐浅色主题下自动反转为暖白面板与深墨字。时间线只覆盖当前会话；空会话/无用户输入时显示占位，切换会话、返回主页或进入空态时自动关闭。

### 消息折叠（图片默认折叠 · 过程正文自动折叠）

- **图片默认折叠**：一条消息里所有 `img.fcw-md-img` 会合并进一个 `.fcw-img-fold` 媒体组，收起态只显示一枚轻量胶囊（图片图标 + `图片 · N 张` + 右指 chevron）；点击后以 240ms 的 `grid-template-rows: 0fr → 1fr` 平滑展开，并切换为 `收起图片 · N 张` 与 `aria-expanded=true`。本地图片与远程图片在折叠态都**没有 `src`**、不会发起读取/网络请求；只有展开时才调用 `loadDeferredImage`（本地仍走 `readImage`/`/local-image` 受控读取，远程才赋 URL）。再次收起会保留已加载图片节点，重新展开无需重载；读取失败仍在媒体组内回退为文件按钮。
- **过程正文自动折叠**：把连续相邻的 assistant 正文归为一个 run。任务结束后（`running`/`busy`/`streaming` 都为 false），每个包含 2 条以上正文的 run 会把**除最后一条外的旧正文**隐藏，只保留最后一段最终报告；折叠行显示 `已折叠 N 段过程正文`（N = 隐藏条数），点击可展开全部过程正文（`收起 N 段过程正文`），再点收起。
- **运行中不折**：`running`/`busy`/`streaming` 为 true 时的当前 run 永远不显示折叠行，过程正文与最终报告继续流式/实时显示；思考中（尚无新正文）也不会提前折叠当前任务。只有任务真正完成后才自动折叠。队列中的 pending 用户气泡不会结束当前 run；一条真正持久化的用户消息才会开启新任务。
- **不影响最新报告**：折叠后最后一条报告仍然带 AI 鲸鱼头像、完整 Markdown 与图片折叠组；折叠行对齐在 assistant 气泡左侧（30px 缩进），不会冒充消息气泡。手动展开/收起通过完整重渲染完成，但会保存并恢复滚动位置（在底部时继续贴底）；切换会话时清空两套折叠展开状态。

### 消息底部统计（Token 消耗 · 思考耗时）

- **位置与格式**：每条**已完成**的助手消息，在气泡下方原来的 `HH:MM` 结束时间右侧显示统计；例如 `15:41  71.9M tokens · 31.2 min`。时间与统计同处 `.fcw-msg-meta` 的 flex 行，统计是 `.fcw-msg-stats`，字号 10px 并随界面字号同步缩放；用户消息只保留结束时间，不显示统计。
- **Token 改为本轮累计、包含工具步骤**：不再只看当前这一步。对每个 turn，按事件顺序累加所有 `assistant/message` 的 `usage.totalTokens`（包括只有 reasoning/tool-call、没有正文的步骤），每条正文消息显示截至该消息的本轮累计值；最终报告因此是整轮任务的 Token 总量。提供方没有 `totalTokens` 时，仍按 `inputTokens + cacheReadTokens + cacheWriteTokens + outputTokens` 回退求和。显示规则：`< 1000` 用 `xxx.x tokens`，`≥ 1000` 用 `x.xk tokens`，`≥ 1,000,000` 用 `x.xM tokens`，`≥ 1,000,000,000` 用 `x.xB tokens`；阈值处先进位，避免 `1000.0k`。悬停明细的**未缓存输入 / 缓存读取 / 缓存写入 / 输出 / 其中推理**也同步改为本轮累计。
- **耗时改为本轮总耗时（含工具）**：主读数现在取 `turn/start` 到该 `assistant/message` 的 `time` 差，即整个任务到目前为止的真实经过时间，**包含工具执行、工具结果等待和多次模型步骤**；最终报告显示整轮耗时。`< 59.95 min` 显示一位小数 `x.x min`（不足 0.05 min 显示 `<0.1 min`），达到约一小时切换为 `x.x h`。这就是 0.7.1 修复“所有消息都显示 0.1”的核心：原来看的是单步 `step/start → assistant/message`，长任务里最后一步往往只有几秒；现在不会再把工具/多次步骤的时间丢掉。
- **悬停同时给出模型耗时**：标题里第一行是精确的 `本轮 Token 消耗` 和分项，接着是 `本轮耗时：31.22 min（31.2 min）`，若本轮模型耗时与总耗时不同，再列 `其中模型耗时：22.72 min（22.7 min）`。模型耗时仍按每一步 `step/start → assistant/message` 累加，与 DSH `sessionStats` 的 `llmMs` 口径一致；总耗时与模型耗时两个口径同时给出，不再混淆。
- **分隔与可读性**：Token 与耗时之间固定用 ` · `；Token 在前、耗时在后。统计使用等宽数字（`font-variant-numeric: tabular-nums`）与弱化文字色，不进入气泡本体，不抢占正文、头像或折叠行；窄窗口下 meta 行可以换行而统计本身保持完整可读。
- **降级与边界**：若事件窗口从 turn 中间开始、没有 `turn/start`，该轮回退为原来的单步 `usage` + `step/start → assistant/message` 时长（此时可能仍是 0.1），不会把半个 turn 当整轮。没有 `usage` 时只显示耗时；有 `turn/start` 但缺 `step/start` 时仍显示本轮耗时；两者都没有则省略对应项，绝不伪造 0。流式临时气泡落盘前不显示统计；被折叠隐藏的过程消息连统计一起隐藏，展开后每条消息显示截至它的本轮累计值，最终报告显示完整值。
- **来源与性能**：统计在 `client.js` 的 `deriveChat` 事件遍历中一次算出：`turn/start`、`step/start`、`assistant/message` 三张轻量映射，按 `turn:step` 去重 usage/模型时间，再随 v2 快照传递 `tokenCount`、`thinkMs`、`modelMs` 和累计 `usage`。不在桌面窗里轮询、不增加定时器/rAF，也不改变流式更新路径；`chatMessageKey`/末条统计键纳入这些字段，只有读数变化才重建视图。每个助手消息只多一个文本 span 和静态 `title`。

### 提示音音色库（六款手机感 Web Audio · 可试听 + 0–100 音量）

- **一次反馈后的重做**：第一版 0.7.0 的“材质音色”层次太多、混响和高频泛音偏吵；现在保留用户认可的 **纸页**，其余五款换成更接近手机通知的短促单音/双音/三连音/气泡，并新增 0–100 的音量条。默认是 **轻铃（Soft Ding）**。
- **六款音色**（设置页显示中文名 + 一句音色描述，`title` 里带英文名）：
  - **轻铃 · Soft Ding**：E6 基音 + 很轻的 B6 / E7 泛音，单声“ding”，约 0.34s 衰减，无噪声、低混响；干净的手机通知感。
  - **三连音 · Three-Note**：C5–E5–G5 上行三连音，每音间隔 90ms、末音稍长，只带极轻的 2× 泛音；类似经典短信提示的短 triad。
  - **短讯 · SMS Ping**：G5 → D6 的两声轻 ping，间隔 105ms，短促干净；不叠复杂音色。
  - **玻璃 · Glass**：D6 单声“ting”，2× / 3× / 3.57× 很轻的玻璃泛音，约 0.4s 衰减；不加高频噪声起音，避免刺耳。
  - **气泡 · Bubble**：620→330Hz 的短正弦下滑，叠一枚很小的 1240→660Hz 泛音与低频尾音；像手机消息的柔和 pop，不靠低频轰鸣。
  - **纸页 · Paper Touch**：**保留用户认可的版本**——两段错开 32ms 的带通/高通轻刷噪声、极小的下滑高频和很轻的 C6 底音；几乎无旋律、最不抢戏。
- **音量 0–100**：SOUND 卡在开关下方新增「音量 · VOLUME」滑条，`min=0` / `max=100` / `step=1`，拖动时实时更新右侧数字读数与主题色填充，属于 0–100 的无极调节。默认 **60%**（比旧提示音更轻）；内部把音量乘到每次播放的 master gain（`0.78 × volume / 100`），所以 **0% 完全静音、预览和真实通知都生效**，100% 时仍保持原合成峰值。音量保存在 `prefs.volume`，与开关、音色选择各自独立。
- **设置页体验**：音量条下方是 `音色 · TIMBRE` 的两列六张 `.fcw-sound-choice` 单选卡（`role="radiogroup"` / `role="radio"`），每张有波形小图标、名称和描述；点击任意一张即选中并立即试听，**试听不受提示音开关影响，也不自动打开通知**。方向键 ←/→/↑/↓ 在六款间切换并试听，Home/End 跳到两端；只有选中项可 Tab 聚焦（roving tabindex），`aria-checked` 与 `is-selected` 同步。底部按钮显示当前选择（如 `试听 · 三连音`）。
- **通知联动与持久化**：新正文到达时仍沿用原有“每段正文只响一次、历史不响、思考/工具不响”的 `chimeSeq` 规则，但实际播放当前音色与当前音量。设置保存在 `dsh-free-chatwindow.overlay.prefs.v1` 的 `{ chime, sound, volume }`：`sound` 为六个 id（`soft-chime / tri-tone / sms-ping / glass / bubble / paper-brush`）之一，`volume` 为 0–100。旧版 `{ chime }`（没有 sound/volume）会自动迁移为默认轻铃 + 60；旧版已保存的已移除音色 id 会回退到默认轻铃，不会出错。试听/选择音色/调音量时即使总开关关闭也会保存，下次打开/重载保持。
- **音色设计原则**：参考 Apple WWDC17《Designing Sound》与 WithFeeling 的通知音设计规则——清晰起音但不刺耳、能量在中高频而不靠低频、短于约 1.5 秒、完整包络淡出、反复听不疲劳、提供关闭选项。这一版针对“太吵”明确做了减法：每款只留 2–4 个部分音，去掉宽带噪声/高频 click（纸页除外）、把混响发送压到 0.015–0.065、峰值比上一版更低、时长缩短到约 0.3–0.55 秒；用单音、双音、三连音和气泡这些熟悉的手机提示语汇，而不是复杂编曲。音量条把最终响度交给用户。
- **轻量实现**：全部由 Web Audio 节点实时合成，不新增依赖、音频文件或网络请求。单个 AudioContext 复用；噪声缓冲与约 1.1 秒的立体声卷积混响脉冲首次播放时（纸页/玻璃等需要时）生成一次、后续共享。每次播放只创建短命的振荡器/增益/滤波节点并自动停止；连续多条通知以约 0.28 秒间隔排程。`prefers-reduced-motion` 不影响声音（声音由用户开关和音量控制）。

### 发送栏思考强度：Codex 风扇形弧条

- **收起态**：思考强度**默认不是常驻弧条**。输入胶囊内最左侧是一个 28px 的星芒图标按钮（`aria-controls="effortDeck"`、`aria-expanded`）：图标外圈是 34px 进度环，按当前档位填充；按钮底色与柔和光晕/外环使用当前档位的蓝→紫光色；最高档额外在图标周围显示 3 颗小星屑。点击按钮才在输入行上方展开弧条面板；再次点击、按 Esc 或离开聊天页收起。不可用/无推理档位的模型会隐藏图标和面板。
- **展开态**：面板与输入行同宽且不超过 384px；弧条是当前会话的 `role="slider"`，刻度/滑钮沿一条从左到右的**扇形圆弧**移动，形状是节拍器式的原创改编；颜色与动效参数取自 Codex 的推理强度滑条（OpenAI Codex `intelligence-dropdown` 与 Power 滑条）。
- **颜色**：弧线轨道为 8px 圆头半透明弧线（前景 6% 叠加），填充是 Codex 的蓝→紫渐变：深色主题 `#339cff → #ad7bf9`，月之亮面 `#339cff → #924ff7`。每档有 4px 圆角小方块刻度（已到达的档位更亮）；滑钮是 20px 白色圆形（`#f8f8fa`），带随档位从蓝过渡到紫的柔和辉光。图标按钮的进度环与该辉光共用同一 `--effort-glow` 颜色，收起时也随档位更新。
- **档位**：按当前模型目录的真实 `reasoning.efforts` 动态绘制，不硬编码档位；DSH DeepSeek 的默认目录为 `Off / Low / High / Max`，显示为“关闭 / 低 / 高 / 最高”，默认 High 位于弧线 2/3 处。
- **动效**：滑钮与填充的换档吸附使用 300ms `cubic-bezier(.23, 1, .32, 1)`；**拖拽中的滑钮通过 `translate3d(var(--thumb-x), var(--thumb-y), 0)` 定位**（不再用 `left/top` 触发布局），且 `.is-dragging` 下只保留光晕过渡、关闭位置过渡，指针移动由 `requestAnimationFrame` 合帧；填充的 `stroke-dashoffset` 在拖动中同样无过渡。换档时滑钮按 Codex 的 `[1, .93, 1, 1]`（在 0%、13.09%、63.54%、100%）做 300ms 线性“点名”回弹；收起态图标环的 `stroke-dashoffset` 也以 300ms 同曲线更新；拖动时底部 `Faster · 更快` / `Smarter · 更聪明` 标签 160ms 淡出；悬停滑钮缩到 0.94；最高档显示“最高”紫色标签并出现缓慢漂移的星屑（6 颗在高档、12 颗在最高档），图标按钮外圈也有 3 颗循环星屑；面板展开用 240ms 的轻微上浮淡入；`prefers-reduced-motion` 下这些动画关闭。
- **真实控制会话**：通过 DSH 的 `ModelDirectory`（`ctx.modelDirectories.directoryFor(sessionId)` → `directory.select({ provider, model, reasoningEffort })` → `ctx.remote.session.selectModel`）修改当前会话的模型选择；不是改设置里的默认值，也不是只改本地显示。DSH 会把选择记录到当前会话的下一个模型步骤，并持久化到会话/默认选择中；重开窗口后会从 `modelSelection` 投影读回真实档位。
- **交互**：点击图标按钮展开/收起；面板内点击弧线任意位置按最近点吸附到档位；按住拖动（超过 3px 开始）时每帧只按指针位置更新滑钮与填充，只有跨过档位阈值才更新标签/刻度/`aria-valuenow`，松手再以 300ms 缓动吸附并提交一次 `reasoning`；键盘 ←/→/↑/↓ 逐档、Home/End 到两端；读屏使用 `aria-expanded`、`aria-valuemin/max/now/valuetext` 与“思考强度：高（DeepSeek Chat）”标签。面板展开时若消息区原本在底部，会自动保持贴底，避免输入区变高后截断最后一条正文。Enter 排队、发送/停止合并按钮与 markdown 等其余输入区行为不变。
- **兼容性**：新 Host（0.4.0+）直接转发 `reasoning` 命令；仍运行旧 Host（仅转发 `send/open/stop/close/list`）时，桌面窗会退到一条带不可见控制标记的 `send` 兼容载荷，由新版 `client.js` 在桥接层吞掉，**永远不会变成用户消息**，也不会调用 `session.prompt`。Host 重启后会切回一等 `reasoning` 命令。

### 自动隐藏的 overlay 滚动条

- 聊天记录、设置页、主页联系人列表、添加页工作区列表统一使用一条共享的 **overlay 滚动指示器**：常态 `opacity: 0`、不占布局槽位、不显示轨道与箭头；只在发生滚动时淡入，停止约 900ms 后经 240ms 淡出。隐藏原生滚动条（`scrollbar-width: none` + WebKit `width: 0`），因此 Windows 经典滚动条和滚动条槽位不再出现。
- 指示器是 4px 圆角胶囊，悬停/拖动时变为 5px 并提高对比度；位于容器右内侧 3px，几何根据 `scrollTop / (scrollHeight − clientHeight)` 计算，最短 30px，覆盖在内容上方而不是挤压内容；可见时可从右边缘拖动（3px 阈值），拖动时保持显示。实现监听滚动事件、`prefers-reduced-motion` 下关闭过渡；键盘滚动和程序化滚动同样会触发显露。
- 参考 Apple HIG 的 scroll view 说明（滚动指示器通常是半透明的，滚动时出现，并非始终可见）以及 Chromium `scrollend`/overlay 方案；不引入第三方滚动库。

### 界面切换与关键动效（性能优先）

- **视图切换**：主页、添加、聊天、设置之间的切换用 Web Animations API 做 220ms 的入场：`opacity: 0 → 1` + `translate3d(0, ±8/10px, 0) → translate3d(0, 0, 0)`，缓动 `cubic-bezier(.2, .8, .2, 1)`；回到主页从上方 8px 回落，进入添加/聊天/设置从下方 10px 上浮。首次显示不播，连续快速切换会取消上一个未完成动画，不叠加；只使用可交给 compositor 的 `opacity`/`transform`，不对窗口标题栏、输入行横向几何、气泡或有视频/长内容的区域做整体缩放或大范围 `filter: blur()`；唯一例外是用户要求的时间线搜索：面板打开时消息区临时 `blur(7px)`，关闭即恢复。
- **关键交互**：发送↔停止的图标交叉 morph（150ms 透明度 + 180ms 缩放）、按钮 hover/active 的 1.045/0.94 缩放、折叠行最外层 chevron 的 220ms 旋转、图片媒体组 240ms 的 0.24s `grid-template-rows` + opacity 展开；都只作用于按钮、行或单个滚动容器，不做整页位移。读取/轮询全部只在事件或拖动期间进行：拖拽用 rAF 合帧，停止即取消下一帧。
- **轻量化取舍**：不引入动画库、不引入额外运行时依赖；折叠隐藏的消息/图片不留在可见 DOM 中（图片折叠收起时仅保留已加载节点，未展开时无 `src`），长对话不会因为动效而重建所有历史；常驻 `will-change` 只留给 20px 的滑钮（`transform`），不把整页或消息列表提升为长期合成层；`prefers-reduced-motion: reduce` 下所有视图入场、折叠过渡、按钮 morph、时间线过渡与既有星屑/星环动画均关闭，仍保留最终静态布局（时间线的毛玻璃状态本身保留，只关闭淡入淡出）。

### 配色主题（唱片架 · 高对比 · Claude 暖纸）

设置页顶部「配色主题」卡片内置九套主题，名称来自摇滚/音乐唱片与乐队，点击后**立即应用并保存在当前窗口**（`dsh-free-chatwindow.overlay.theme.v1`）；下次创建窗口时在首屏绘制前恢复（`overlay.html` 头部内联脚本先读缓存，避免闪回）。默认是「月之暗面」。

| 主题 | 灵感 | 气质 |
| --- | --- | --- |
| 月之暗面 | Pink Floyd 《The Dark Side of the Moon》 | 纯黑 `#000` 内容底、`#1c1c1e` 石墨卡片、纯白标题文字；用户气泡是中性石墨黑（`#242426 → #19191b`），AI 气泡是近黑（`#0e0e10`），靠亮度与细边框区分；环境光只保留中性白微光。蓝色采用分层克莱因蓝：真 IKB `#002FA7` 用于选中图标圆底与渐变深端，`#2F5BFF` 用于交互控件，`#4563FF` 作为更饱和的细线蓝用于图标辅层与思考圈，`#98AFF5` 用于黑底上的文字链接 |
| 月之亮面 | 月之暗面的白昼镜像 | Apple 浅色：`#f5f5f7`/`#fff` 表面、`#1d1d1f` 黑字、`#0071e3` 蓝；用户气泡为 iMessage 式蓝色渐变，AI 气泡为白色 |
| 紫雨 | Prince 《Purple Rain》 | 紫黑底、紫色环境光与 `#bf5af2` 强调，用户气泡为紫调深黑 |
| 翡翠绿洲 | Oasis（绿洲乐队） | 墨绿黑底、翡翠绿环境光与 `#30d158` 强调，用户气泡为绿调深黑 |
| 加州旅馆 | Eagles 《Hotel California》 | 暖金暮色底、琥珀橙环境光与 `#ff9f0a` 强调，用户气泡为琥珀深黑 |
| 绯红之王 | King Crimson（前卫摇滚乐队） | 绯红黑底、红色环境光与 `#ff375f` 强调，用户气泡为绯红深黑 |
| 樱吹雪 | CHERRYBLOSSOM · 桜ロック | 暖象牙浅色主题（`#f8f2ed`/`#fffdfb`）、深墨文字、胭脂玫瑰 `#ad3a61` 强调与淡粉环境光；避免糖果粉，用户气泡为深玫瑰渐变 |
| 星之彩 | Gemini 娘 · David Bowie《Starman》 | 深空靛蓝（`#090b18`/`#10142a`），Gemini 蓝 `#4285F4` → 紫 `#9B72CB` → 粉 `#D96570` 三色环境光与蓝紫粉用户气泡渐变；只借用四角星/猫耳/异色瞳/渐变母题，不使用官方 logo 或同人立绘 |
| 大小姐 | Claude · Ivory, Clay & Warm Paper | 严格取 Claude 的暖纸体系：象牙纸内容底 `#faf9f5`、奶油卡片 `#f5f4ed`、墨字 `#141413`、羊皮纸用户气泡 `#f0eee6`、陶土橙 `#d97757` 与深陶土 `#c6613f`；主按钮为墨色，发送按钮为陶土橙，助手气泡为暖白；不使用蓝紫渐变或冷灰 |

- **大小姐的 Claude 参考**：色值参考公开的 Claude 设计系统整理（[brands.nickharty.com/claude](https://brands.nickharty.com/claude)；其灰阶来自 claude.com 的 CSS 自定义属性，claude.ai 的具体映射为整理者近似值），采用 Ivory `#FAF9F5`、Cream `#F5F4ED`、Parchment `#F0EEE6`、Oat `#E8E6DC`、Ink `#141413`、Clay `#D97757` / Clay Hover `#C6613F`、Error `#BF4D43`、Switch on `#2C84DB`；未使用 Claude 官方 logo、商标素材或额外字体文件。
- **旧主题迁移**：已移除的 `abyssal-echo`（原“深海回响”）若仍在本地偏好中，会在首屏绘制前和 `loadTheme()` 中映射为 `clay-folk`，并写回新 key；不会掉回默认月之暗面，也不会出现空白主题。
- 九套主题统一驱动窗口/透明无边框标题栏、窗口边框、卡片、输入框/搜索框、菜单、联系人分隔线、气泡、代码/表格、按钮、**联系人图标**、时间线搜索面板/刻度、思考圈与环境光；不是只换聊天区。悬浮球按深/浅色模式切换深底浅鲸或白底深墨鲸，状态环仍用主题色。
- 十个联系人预设头像不再使用固定糖果色或高光牌匾，而是自绘的**深石墨圆底双层次字形**：主层为柔和亮白/主题墨色，辅层为高饱和主题强调色；详见下一节。
- AI 消息旁的小头像默认是 **DSH 官方鲸鱼标志**（与宿主 `FishLogo` 相同的 23.16×17.04 轮廓，去掉圆形底色；深色主题用白鲸、浅色主题用深墨鲸），可在设置页替换为自定义图片，不再使用聊天气泡头像。

### 联系人图标（深石墨底双层次字形 · 克莱因蓝）

- 保留原有 10 个语义预设：聊天、工具、绘画、代码、写作、搜索、学习、灵感、游戏、音乐；只重做图形与配色，不改变用途与保存格式。
- **按界面图标而不是 app 图标来设计**：参照 Apple HIG Icons、SF Symbols 与 Skycons，在 24px 网格上自绘 10 个字形，统一 1.8px 圆角描边、统一可见区域与光学重量；不用阴影、纹理、高光、内阴影、渐变或 3D 透视。小尺寸光学补偿：聊天头部 20px 用 80% 字形、列表 32px 用 70%、选择器 36px 用 66%。
- **克制的深石墨底**：静止状态是一枚不透明的深石墨灰圆（月暗 `#1F1F21`，月之亮面 `#F2F2F4`）加 1px 细边；没有渐变、高光、内阴影或外投影，不是透明 / 液态玻璃。它不是之前被否定的中灰亮牌（`#373739` + 高光），而是接近纯黑的“碳灰”底层：只比内容底色亮一点点，用来托住图标，让柔和白主层与高饱和蓝色细线更容易分辨。经过“无底 → 中灰 → 无底 → 深石墨”的对比，结论是：不是不要底，而是底色要足够深、够哑、够克制。只有图标选择器的选中项会切到主题色实心圆。
- **主 / 次两层都保持明亮**：每个字形由 `.av-primary`（主层）与 `.av-accent`（辅层）两组组成——聊天气泡里的两行字、代码斜杠、写作下划线、搜索手柄、书脊、灯泡底座、游戏方向键、音符头、调色盘圆点等属于辅层。深色主题主层用柔和亮白 `#F3F3F5`（不是纯白，降低暗底晕光）；辅层直接用各主题的高饱和强调色，月暗用更饱和、同时保持清晰的细线克莱因蓝 `#4563FF`（纯黑背景对比度约 4.5:1，深石墨底约 3.5:1），不再压成灰色，也不用偏亮但饱和度不足的 `#5C7CFF`。浅色主题主层为主题墨色，辅层为主题蓝色。
- **选中态**：只有选择器的选中项才出现实心圆底——月暗为真 IKB `#002FA7`，其他深色主题沿用各自浅色强调色，浅色主题用 `#0071E3`；主层反色（月暗为象牙白 `#F4F6F8`），辅层提高到 82% 反色亮度，标签加粗。月暗象牙白对 IKB 的对比度约 9.9:1。
- **完全主题化**：`ICON_PRESETS` 不再带 `bg`/`fg`，头像不再设置 `--av-bg`/`--av-fg`；主层、辅层与选中态全部来自 `--fcw-*` 变量。测试会断言静止图标为不透明的深石墨圆底（月暗 `rgb(31, 31, 33)`、浅色主题分别使用主题定义的浅底）、无背景图、无阴影、无 SVG 渐变，并断言九主题下辅层颜色各不相同、悬浮球在深色主题为深底浅鲸、浅色主题为白底深墨鲸。

### 自定义头像（会话头像 + AI 头像）

- **会话头像**：保留上一节的全部 10 个预设图标；图标选择器底部新增“自定义图片”行（独立于预设网格，不影响 10 个预设的 `role=option` 结构）。点击后选择 PNG/JPEG/WebP/GIF，自动居中裁切为正方形、缩放到 **160×160**，优先编码为 WebP（失败时回退 JPEG），保存在联系人记录的 `avatar` 字段中（必须是位图 `data:image/(png|jpeg|webp|gif);base64,` 开头且不超过 200,000 字符）。
- 自定义头像显示在主页列表、聊天页头部以及添加选择器；选择自定义图片后预设图标仍保留在数据里（`icon` 不丢），点“恢复预设”即可回到原图标。只要列表中某个预设被点击，自定义 `avatar` 会被清空并切回该预设。
- **AI 头像**：设置页 `SOUND` 下方新增 `AVATARS` 卡，默认显示 DSH 官方鲸鱼；点击“上传自定义图片”后同样裁切/压缩为 160×160，保存在独立的 `dsh-free-chatwindow.overlay.ai-avatar.v1` 键。上传成功后所有助手消息行的鲸鱼头像立即替换为自定义图片；点击“恢复官方鲸鱼”清除自定义并恢复官方鲸鱼，返回聊天页时消息区强制重新渲染，避免旧头像残留。
- **校验与错误路径**：选择非图片文件提示“请选择图片文件。”；超过 **12MB** 提示“图片不能超过 12MB。”；无法解码、当前窗口无法处理或压缩后仍超限时给出对应错误。上传失败保留已有头像、选择器保持打开，不写入 localStorage；上传成功后自动关闭选择器并更新当前页面。
- **本地与隐私**：图片只在当前桌面窗本地读取、裁切与保存，不上传网络、不写入 DSH 会话文件；切换主题只影响边框与底色，不重写图片数据。自定义数据存入 localStorage，清除浏览器/应用站点数据会一并移除。

### 平面设计升级（实色表面，非液态玻璃）

- **不做液态玻璃，也不做透明面板**：窗口本体仍是无边框透明圆角以裁出外轮廓，但内容区、卡片、菜单、输入框、主题卡全部是实色表面；常态不使用 `backdrop-filter`、半透明玻璃卡或透出底层内容的材质。唯一例外是时间线搜索（用户明确要求）：打开时消息区临时毛玻璃虚化，时间线列表使用主题底色的半透明玻璃面板以便浮在虚化内容上；预览卡仍是主题实色。测试会断言窗口与常规卡片的 `backdrop-filter` 为 `none`、卡片背景为不透明石墨色；时间线面板单独断言毛玻璃层的 blur 与主题适配。
- **唱片架主题选择器**：设置页顶部「配色主题」是 3 列 3 行唱片封面——每张封面有主题色聚光、斜向高光与一张探出的黑胶唱片（沟槽 + 彩色唱片标）；选中态只保留一圈主题色细环与实色底染，卡片上方是 `THE RECORD SHELF` 小号大写眉题。
- **表面层次**：卡片使用不透明 `--fcw-bg` 叠加极轻的顶部 `sheen` 渐变与 1px 内高光；月暗用户/AI 气泡各加一层 `inset` 顶部高光，不增加任何外层阴影。暗色深度由 `#000`（内容底）→ `#0e0e10`（AI 气泡）→ `#1c1c1e`（石墨卡片/控制）的明度层级构成，而不是投影。
- **环境光**：每个主题顶部改为两点径向渐变，深色主题带各自的主题色微光；月暗只保留中性白微光，避免蓝色大色块。此前的点阵纹理与颗粒贴图已全部移除（颗粒平铺会产生可见矩形接缝）。
- **图标与排版**：联系人预设头像升级为深石墨底双层次字形（可自定义）；列表标题 14px/600、预览 12px、时间等宽数字；设置页各卡片增加 `SOUND` / `AVATARS` / `HOME` / `DESKTOP` / `WINDOW` 等小号大写 overline 与更紧的字距；空主页引导图、聊天空状态与默认 AI 头像统一为 DSH 官方鲸鱼标志。
- **控制栏**：仍是 32px 高的透明无边框标题栏，没有灰色底条、没有底部细分隔线；窗口与悬浮球本体维持无外层阴影。

### macOS 风格超窄控制栏

- 主页顶部是 32px 高的 macOS 式无边框透明控制层：没有灰色底条、没有底部细分隔线，内容区的环境光自然延续到标题栏下方；去掉“聊天”标题和大气泡图标，左侧只保留 **绿点 + `在线`**，右侧是缩小的 `＋`、**放大镜**、设置、收纳按钮；整条空白区域仍可拖动窗口。已添加数量不再显示在可见文案里（`title` 悬停提示仍保留“已添加 N 个对话”）。
- 断线时改为转圈 + `连接中…`；聊天页加载/连接中同样显示转圈 + `连接中…`，连接失败显示 `连接失败`。
- 聊天页把状态移到**标题同一行的后面**：头像 18px、标题 14px/600，状态文字 10px/600；在线为绿点 + `在线`，思考中为转圈 + `思考中`，正文流式时为转圈 + `回复中`。标题先省略（`flex-shrink: 1`），状态 `flex: none` 最后才让位；330px 窄窗下长标题省略、状态保持完整。
- 添加、聊天、设置页共用同一 32px 高度与 24px 按钮；返回按钮与必要标题保留，添加/设置页标题也使用 14px。状态的小字使用真实的 600 字重与当前所选字体（Claude 默认），不再是细而违和的衬线小字。

### 聊天输入区（收窄居中、去掉灰带）

- 输入行最大宽度 **384px** 并水平居中；`.fcw-composer` 两侧各留 24px，所以在 392px 宽的窗口里输入行宽约 344px。0.5.0 起输入行只有一枚 **44px 高的输入胶囊**：左侧 28px 思考强度按钮、中间输入框、右侧 32px 发送/停止动作按钮都在同一胶囊内，不再有胶囊外独立圆钮，因此窄窗下也不会出现按钮与输入框错位。
- 底部去掉整条灰色横带与顶部分隔线：composer 背景透明、`border-top: 0`，输入胶囊直接浮在黑色内容底上，和上方无边框透明标题栏保持同一种控制层语言；动作按钮使用当前主题的前景/底色反转，和输入胶囊形成高对比但克制的圆形焦点。
- 系统通知条同样限制在 384px 居中；多行输入、`/` 命令、Enter 排队与底部 home indicator 的布局保持不变。

### 置顶、仅从悬浮窗移除、预设图标

- 右键任意聊天行，或点行尾 `⋯`：`置顶 / 取消置顶`、`更换图标`、`从悬浮窗移除`。
- 置顶优先按 `pinnedAt` 倒序；其余按最近消息时间（没有时用 DSH 目录更新时间或添加时间）倒序。
- **移除只改悬浮窗自己的本地联系人列表，不调用任何 DSH 删除接口**；菜单和提示都会明确“只移出这个悬浮窗，不会删除 DSH 里的会话”。如果移除的是当前活跃聊天，还会通知 DSH 页面释放该会话引用。
- 左侧小头像可点开 10 个自绘 SVG 预设图标：聊天、工具、绘画、代码、写作、搜索、学习、灵感、游戏、音乐；选择器底部还能上传自定义图片或恢复预设。新添加时会按标题关键词猜一个，之后用户选择优先。
- 联系人、置顶、图标、自定义头像、正文预览与时间保存在桌面窗的 `localStorage`（`dsh-free-chatwindow.overlay.contacts.v1`），AI 自定义头像保存在 `dsh-free-chatwindow.overlay.ai-avatar.v1`，重开窗口后恢复。提示音开关、音色与音量保存在 `dsh-free-chatwindow.overlay.prefs.v1`。

### 只显示正文的聊天（Markdown 排版）

- 通过 DSH 的 Session Controller 打开并操作**任意已添加的 DSH 会话**，不再局限于 DSH 主界面当前打开的会话。
- 只渲染用户正文与模型输出中的 `text` 块；`reasoning`（思考链）、`tool-call`、工具结果不显示。
- 内部合成通知（`source.form === "notice"`、非 `user` 来源的 `user/message`，以及 `<system-reminder>…</system-reminder>` 片段）会被过滤，不当作聊天气泡。
- 模型处理中且尚无正文时显示旋转圆环与「模型思考中」；正文流入后替换为带闪烁光标的正文气泡。流式更新只刷新最后一条正文气泡，不再重建整段历史，避免闪烁和图片反复重载。
- 正文按安全的 GFM Markdown 渲染：标题（`#`~`######` 与 setext）、段落、加粗、斜体、删除线、行内代码、无序/有序/嵌套/任务列表、引用、分隔线、表格、上标/下标与常见 TeX 符号、链接、图片、围栏代码块（多反引号或 `~~~`，带语言标签与“复制”按钮）。
- **链接**：`http/https/mailto` 由主进程 `shell.openExternal` 打开；本地文件/文件夹链接（包括带空格的 Windows 路径）仅在当前 DSH 会话目录内由 `shell.openPath` 打开，越界路径会被拒绝，`.exe/.bat/.cmd/.ps1/.js/.vbs/.lnk/.msi` 等可执行文件/脚本/快捷方式也不会被单击启动。
- **图片**：一条消息内的 `http/https` 图片与本地图片统一合并为默认收起的媒体胶囊；本地图片由桌面窗主进程通过受控 IPC 读取当前会话目录内的图片（png/jpg/jpeg/webp/gif/avif/bmp，最大 20MB）并以 data URL 显示；**折叠时不赋 `src`、不读取也不联网，展开时才加载**；读取失败或越界时回退为文件按钮。远程图片仍带 `referrerPolicy="no-referrer"`，且只在展开时请求。
- **公式**：`$...$`、`$$...$$`、`\(...\)`、`\[...\]` 会转成可读的上下标、分式、根号与常见符号。它是轻量回退排版，复杂公式的精度不如 DSH 的 KaTeX。
- 原始 HTML 不注入 DOM，而是按普通文本显示；所有 Markdown 节点都通过 DOM API 构建，模型输出不能注入脚本。主页预览会先剥离 Markdown 标记，只显示纯文本摘要。
- 以 `/` 开头的输入先交给当前会话的 DSH 命令系统；未识别的命令按普通文本发送。

### 通知提示音（默认关闭）

- 模型每发来一段新的正文时，按当前音量播放当前选中的轻巧原创 Web Audio 音色（六款可选：轻铃 / 三连音 / 短讯 / 玻璃 / 气泡 / 纸页；全部本地合成，无音频文件、不联网）。
- 默认**关闭**；在桌面窗右上角滑杆图标进入设置页，打开「正文提示音」；六张音色卡点击即可选择并试听，方向键可切换；「音量 · VOLUME」滑条可在 0–100 之间无级调节，默认 60%。开关、音色与音量只对桌面窗生效并保存在当前窗口；试听不会自动打开通知开关。
- 历史消息不会响；思考/工具阶段不会响；同一段正文的流式增量与落盘结算只响一次。旧的 `{ "chime": true }` 偏好会自动迁移为开启 + 默认轻铃 + 默认音量 60。
- 浏览器要求先有用户交互才能播放声音；首次未解锁时提示音会在下一次点击后补播。

### 字体与字号（Claude 默认 · DSH 原始保留 · 5 款离线字体）

- 设置页 `TYPOGRAPHY` 卡片提供 5 个字体选项：

| 选项 | 来源/家族 | 许可与说明 |
| --- | --- | --- |
| **Claude 衬线**（默认） | [Anthropic-Serif-CJK-Extension](https://github.com/Moirania/Anthropic-Serif-CJK-Extension) 的 `full` 构建，单个 8.38 MiB WOFF2，内部家族 `Anthropic Serif Web Text`，加载为 `FCW Claude` | 新增中文/日文/韩文等轮廓来自 Noto Serif CJK/CJK Extension，SIL OFL 1.1；**上游拉丁轮廓是 Anthropic 的专有品牌字体，仓库不授予公开再分发权**。本插件按用户明确要求本地内置，随包附上仓库 `LICENSE`、`OFL.txt` 与来源说明；若对外分发，请先向 Anthropic 确认授权。 |
| **DSH 原始** | DSH 官方字体栈：`-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif` | 不新增文件，保留 DSH 原始观感；跨平台回退到系统中文字体。 |
| **思源宋体** | `@fontsource-variable/noto-serif-sc` 6.0.0 的 102 个 `unicode-range` WOFF2 分片（可变字重 200–900，约 11.95 MiB） | SIL OFL 1.1；`companion/fonts/noto-serif-sc/LICENSE.txt`。 |
| **思源黑体** | Google Fonts `Noto Sans SC` 可变字重（100–900），101 个 `unicode-range` 分片（约 4.29 MiB） | SIL OFL 1.1；`companion/fonts/noto-sans-sc/LICENSE.txt`。 |
| **霞鹜文楷** | `lxgw-wenkai-webfont` 1.7.0 的 LXGW WenKai Regular，97 个 `unicode-range` 分片（约 4.42 MiB） | 字体 SIL OFL 1.1，npm 包装 MIT；`companion/fonts/lxgw-wenkai/OFL.txt` 与 `LICENSE-wrapper.txt`。 |

- 所有文件都在 `companion/fonts/`，无需安装到系统，也不从网络加载。`companion/fonts/manifest.json` 记录每款字体、每个分片的文件、字重与 `unicode-range`；`overlay.js` 用 `FontFace` 逐片注册（默认 Claude 启动时加载，其他字体在选中时加载）。`main.cjs` 通过受控 IPC `readFontManifest` / `readFonts` 从插件目录读取（旧 Host 下也可用）；Host `0.4.0` 另提供 `/fonts/manifest.json` 与 `/fonts/...` 静态回退路由供测试/浏览器使用。
- 选择立即写入 `dsh-free-chatwindow.overlay.typography.v1`，`overlay.html` 头部内联脚本在首屏绘制前恢复 `data-font` 与字号缩放；字体回退栈从当前选项的 `FCW ...` 家族开始，依次回退到对应系统的宋体/黑体/楷体。
- `TYPE SCALE` 卡片提供**字体大小**：`12.0–16.5px`，步进 `0.5px`（默认 `13.5px`）；滑条、`−`/`+` 按钮与实时数字读数，拖动即生效。字号通过根变量 `--fcw-ui-scale = 所选字号 / 13.5` 作用于全站 68 处 `font-size` 声明，正文、列表、气泡、设置卡片、输入框和发送栏同步缩放；**32px 顶栏与 `14px/10px` 标题/状态文字保持固定光学尺寸**，输入框高度随字号缩放（`22px × scale`），避免标题溢出和输入截断。
- 设置页内有实时预览文字：保留标题“山高月小，水落石出。”，下方改为 **Shakespeare Sonnet 116** 英文十四行诗与一整段中文翻译，右下角署名 `— William Shakespeare, Sonnet 116`；英文保持 14 行，中文翻译为一整段（不再另排成第二首“14 行诗”），使用 10.5px 的小字（随字号缩放）并保留清晰的行间距。选择字体或改变字号时即时更新；字号越界会被限制到 `12–16.5px`，非法存储回退到默认字体/字号。

### 配色主题与状态动效

- 配色由上面的九套主题统一驱动：月之暗面以纯黑/亮白/克莱因蓝做高对比，其余深色主题用各自的音乐色作环境光与边框/气泡区分，月之亮面与樱吹雪是完整的浅色主题。所有主题下悬浮球本体都没有外层阴影。
- 悬浮球不再使用蓝色渐变球：深色主题（包括月之暗面）统一为**黑底白鲸**，月之亮面为**白底黑鲸**，只保留细边框；思考旋转环、完成徽标与在线状态点仍使用主题强调色。
- 点右上角减号收纳为 56px 悬浮球；可拖动，松手吸附到最近的屏幕左/右边缘。
- 停靠后约 30px 滑出屏幕半隐，鼠标靠近/悬停时滑出完整球面，移开后再次半隐；支持跨显示器重新吸附。
- 思考/处理时悬浮球外圈出现低饱和旋转环；任务完成时弹出小型完成徽标与外扩光环，状态保留到展开聊天窗为止；展开后徽标清除，新一轮任务会让位给旋转环。
- 打开系统「减少动态效果」时，弹出/光环动效关闭，旋转类动画放慢。

### 暂时退出桌面悬浮窗

- 设置页「暂时退出桌面悬浮窗」关闭当前窗口；若 DSH 的自动启动仍开启，下次启动 DSH 会再次出现。
- Host 的 `/launch` 对已运行但已收纳的伴侣窗发送 `show` 广播，使其展开并聚焦；首次启动或误关后都可重新拉起。

## 架构

```
DSH 页面（无 UI）                  Host 进程                      独立桌面窗
┌──────────────────────┐    ┌─────────────────────────┐    ┌────────────────────┐
│ client.js 无界面桥接  │───▶│ index.js                │───▶│ companion/main.cjs │
│ sessions.list 目录    │POST│ 127.0.0.1 回环中继      │SSE │ overlay.html/css/js│
│ retain/open 任意会话  │/state│ token 鉴权             │    │ 好友主页/聊天/设置  │
│ 正文投影 + 提示音序号 │◀───│ /events  /command       │    │ 提示音/悬浮球       │
└──────────────────────┘SSE └─────────────────────────┘    └────────────────────┘
                          └─ Electron 运行时缓存与自动启动
```

- **页面到 Host**：Client 发布统一的 v2 页面快照 `{ v:2, clientId, connected, catalog, catalogPhase, activeSessionId, state }`；`state` 内含 `{ sessionId, title, openState, busy, running, thinking, streaming, canCompose, messages, chimeSeq, notice, reasoning }`。目录行新增 `workspaceId/workspaceKey/workspaceTitle/workspacePath/workspaceOrder/archived`；`reasoning` 为 `{ available, status, provider, model, modelName, effort, defaultEffort, pendingEffort, selecting, error, efforts[] }`。
- **桌面窗到 Host**：`POST /command` 发送 `open / close / list / send / stop / reasoning`；Host 通过 SSE 转发给当前活跃的 DSH 页面 Client。旧 Host 只允许前五种，桌面窗检测到失败后用带 `\u2063fcw-reasoning\u2063` 标记的 `send` 载荷转发同一控制，桥接层在 `submitText` 之前拦截。
- **Client 到 DSH**：`sessions.retain(sessionId, { source: 'freeChatWindow' })` 打开目标会话并以 `connection` 默认值保持事件窗口；用 `session.beginSubmission/prompt/command/cancel` 发送与停止；切换会话或移除联系人时释放引用。目录/归档来自 `ctx.workspaces.list.getSnapshot()`（`items`、`archivedSessionIds`）；推理档位来自 `ctx.modelDirectories.directoryFor(sessionId)` 的 `store` 与 `select()`。
- **桌面窗主进程受控 IPC**：`openExternal` 只允许 `http/https/mailto`；`openPath` 与 `readImage` 只允许当前会话 `cwd` 内存在的本地路径（`readImage` 还限制图片扩展名与 20MB 大小，并做真实路径/符号链接校验）。`readFontManifest`/`readFont`/`readFonts` 只读取 `companion/fonts/` 下清单内的 `.woff2` 等字体文件（路径段白名单，禁止 `..`/反斜杠）。Host 另提供 token 保护的 `/local-image` 回退路由，仅允许当前会话目录内的图片；`/fonts/manifest.json` 与 `/fonts/...` 供浏览器测试/ HTTP 回退。
- 中继仅监听 `127.0.0.1`；每个进程启动生成一次性 token，所有路由都校验 token。插件自身不会向外发起网络请求；正文里显式出现的远程图片会由桌面窗加载，用户点击的外部链接会交给系统浏览器。

## 安装与启用

本仓库以标准 DSH bundle 组织；本机已通过链接方式安装到 DSH Desktop 的 `desktop` profile。**1.0.0 安装包**见 [GitHub Release v1.0.0](https://github.com/nikopeko/dsh-free-chatwindow/releases/tag/v1.0.0)：`dsh-free-chatwindow-1.0.0.tgz`，同一发布页还提供 `SHA256SUMS.txt`。下载后按 DSH bundle 方式安装并重启 DSH；也可以在仓库根目录运行 `pnpm pack` 重新构建（`.runtime/`、测试与临时文件不进入安装包）。

> **安装/更新提示**
>
> - `index.js`（Host 半：回环中继、命令转发、自动启动）运行在 DSH Host 进程内，**不支持热重载**。首次安装，或以后升级中改动了 `index.js`，需要重启一次 DSH；重启后 Host 会自动拉起并展开桌面窗。
> - `client.js` 可由 DSH 客户端热更新重载；`companion/` 下的界面、主进程与预加载更新只需重启桌面窗（Host 的 `/launch` 会重新复制 `main.cjs`/`preload.cjs` 并拉起新窗口）。
> - 本次 **1.0.0** 同时包含 Client/companion 与 **Host 改动**：新功能都在 `companion/` 与本地存储；Host 半另外修复了 `/hello` 的 `Origin: null` 令牌泄露、为所有敏感路由加了来源门禁，把 `/local-image` 改为 realpath 包含检查，并新增 `history` 命令以放行时间线的历史热加载。**升级后必须重启一次 DSH，让 Host 半加载 1.0.0 的 `index.js`**；否则页面热更新和桌面窗重拉虽能显示新功能，但旧 Host 仍保留旧的来源白名单，安全修复尚未生效。首次安装同样需要重启 DSH。
> - 本次 **0.7.0** 是纯 companion 更新：六款手机感提示音合成、0–100 音量条、设置页音色选择、试听与 `{ chime, sound, volume }` 持久化都在 `companion/` 内，`client.js` 与 Host 行为不变（`index.js` 仅同步版本常量）。只需用 Host `/launch` 重拉桌面窗即可，**无需为 0.7.0 刷新 DSH 页面或重启 DSH**；`/hello` 版本在下次重启 DSH 后同步到 0.7.0。
> - 之前的 **0.6.0** 需要新版页面桥接 `client.js` 与新版 `companion/`：`client.js` 在页面侧从真实事件投影每条助手消息的 `usage` 与模型耗时，桌面窗只负责显示。若 DSH 页面没有热更新新版 `client.js`，请刷新一次 DSH 页面或重启 DSH；缺少新版 `client.js` 时只是不显示统计，不影响聊天。
> - 之前的 **0.5.0** 是 Client/companion 体验升级：发送/停止合并进输入胶囊、思考强度连续拖动、图片默认折叠与懒加载、任务结束后过程正文自动折叠、界面切换的轻量 WAAPI 动效；只需用 Host `/launch` 重拉桌面窗加载新版 `companion/`，不新增 Host 行为、无需为 0.5.0 重启 DSH。Host 版本号和 `/hello` 在下次重启 DSH 后同步。
> - 之前的 **0.4.1** 是纯粹的 Client/companion 精修（弧条折叠到带档位光环的星芒图标按钮、顶栏状态后置、主页头部简化）；同样只需重拉桌面窗。
> - 更早的 **0.3.3 → 0.4.0**：Host 半（`index.js`）新增 `reasoning` 命令白名单/字段转发、`/fonts/manifest.json` 与 `/fonts/...` 静态路由，以及把字体镜像到 Electron 运行时缓存；第一次升级到 0.4.0 需重启一次 DSH，Host 才会提供这两条路由并把 `/hello` 版本同步到 0.4.0。0.4.1、0.5.0 与 0.6.0 在旧 Host 0.2.2 下仍可运行（字体走 `readFontManifest`/`readFonts` IPC，思考强度/消息统计在新版页面 `client.js` 已加载时生效）；若 DSH 页面尚未重新加载新版 `client.js`，则需刷新页面或重启 DSH 才会出现新的桥接数据。
> - 此前 0.3.2 → 0.3.3 的输入区收窄、0.3.2 的图标/克莱因蓝/黑底白鲸悬浮球等属于 Client/companion 历史的改动已包含在 0.4.0 中。
> - 环境变量：`DSH_FREECHATWINDOW_AUTOSTART=0` 可关闭启动时自动拉起伴侣窗；`DSH_FREECHATWINDOW_PORT` 可指定回环中继首选端口（默认 `17321`，被占用时自动换端口）。

## 已知限制

- 桌面窗仅面向 Windows DSH Desktop（复用其 Electron 运行时）；已不再提供页内 React 回退界面。
- 发送只支持文本；图片/文件附件在正文为空时显示 `[图片]`/`[附件]` 占位，不能在小窗里上传附件、查看用户上传的图片或处理审批/提问卡片。正文里 Markdown 语法的图片可以显示（远程图片需要网络，本地图片必须位于当前会话目录内）。
- **Claude 字体授权**：`Anthropic-Serif-CJK-Extension` 的上游拉丁轮廓为 Anthropic 专有品牌字体，仓库不授予公开再分发许可（中文/日文/韩文等新增轮廓才是 OFL）。本插件按你的明确要求把它作为默认字体离线内置并随包附上仓库许可与来源；**本次 GitHub 仓库与 1.0.0 安装包也按该要求包含此字体，但这不代表已获得 Anthropic 对公开再分发拉丁轮廓的授权**。如需在公开/商业场景继续分发，请先向 Anthropic 确认授权，或把默认字体换成 OFL 字体。思源宋体、思源黑体、霞鹜文楷为 OFL 1.1，可随包分发（保留许可文件）。
- **自定义头像的容量边界**：单张输入图片 ≤12MB，自动居中裁切/缩放为 160×160 的 WebP（回退 JPEG），单个压缩结果 ≤200,000 字符；联系人头像与 AI 头像都存当前窗口的 localStorage。图片很多或细节极多时仍可能触及浏览器配额；头像上传写入失败会提示“本地存储空间不足”并保留旧头像，不会假报成功，其他联系人元数据的写入失败仍会静默保留现有显示（重载后可能回退到上次成功保存的值）。
- **时间线搜索的边界**：按需分页加载当前会话的历史（每次 50–500 条），不是一次性加载全部历史；当前实机 Host 已是 1.0.0，已放行 `history`；从更早版本升级后需重启一次 DSH 才会生效。纯图片消息显示“（图片）”，缺少时间的旧消息显示 `--:--`，多天对话只显示 `HH:MM`（不带日期）。没有跨会话搜索，也未对极长会话做列表虚拟化；加载到最后仍需逐页触发，不是秒级全文索引。
- **最小化后的透明窗**：已按 Windows/Electron 的限制处理任务栏隔离、不可最小化和 minimize 后自愈；若系统/显卡驱动在透明层上发生独立于本插件的挂起，仍可能表现为 Windows 的 AppHang。**2026-12-29 最终复核：** Host 已是 1.0.0，伴侣窗 PID 6252 采用了独立 AppUserModelID、始终 `skipTaskbar: true`、`minimizable: false`、移除 `backgroundThrottling: false`，并带有 minimize/restore 自愈与 8 秒孤儿退出。为避免打断当前 DSH 会话，主窗口最小化的实机复验仍留给用户在空闲时确认。
- **思考强度**：按当前模型目录动态显示档位；模型不支持推理（没有 `reasoning.efforts`）时弧条隐藏。该功能调用 DSH 的 `session.selectModel`，因此除了修改当前会话的档位，也可能按 DSH 自身行为更新后续新会话的默认模型/档位；不调用任何非公开接口。旧 Host 的 `send` 兼容载荷只在桥接层处理，不会进入会话事件。
- **字号**：只缩放文字与聊天输入高度；32px 顶栏保持固定，图标、头像与窗口几何不随字号改变。极长标题仍以省略号截断，不会撑破布局。
- 公式使用轻量 TeX 回退排版，不是完整 KaTeX；复杂矩阵、多行对齐、自定义宏等可能与 DSH 主界面略有差异。原始 HTML 不会作为 HTML 渲染，只按文本显示。
- “从悬浮窗移除”只影响本地联系人列表，不会在 DSH 中归档或删除会话；DSH 里的原会话保持不动。
- 多个 DSH 页面同时连接时，Host 以最近上报状态的页面作为当前控制页；常规单页面使用不受影响。
- 窗口始终置顶，可能盖住其他应用的模态框/全屏内容；可收成悬浮球或在设置页暂时退出。
- `.runtime/` 是自动生成的 Electron 运行时缓存，不打包进 `.tgz`，也不含用户会话内容。
- **Host 安全修复的生效与最终复核**：Host 半不支持热重载，升级后必须重启 DSH。2026-12-29 最终复核：当前实机 `/hello` 已报告 `version=1.0.0`，`Origin: null` 返回 **403**，`Origin: dsh-app://app` 返回 200 且只回显该来源；`tests/host-origin.test.mjs` 对全新 Host 的回归同时通过。

## 设计参考

这轮配色与平面设计升级实际参考并核对了以下资料，按“原则 → 本项目落地”对应：

- Apple Human Interface Guidelines — [Materials](https://developer.apple.com/design/human-interface-guidelines/materials)、[Color](https://developer.apple.com/design/human-interface-guidelines/color)、[Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode)、[Typography](https://developer.apple.com/design/human-interface-guidelines/typography)、[Layout](https://developer.apple.com/design/human-interface-guidelines/layout)：
  - 材质只用于区分控制层与内容层；颜色要少而准、强调色只给最重要的行动；暗色不是简单反色，而是用表面层级建立深度；用字号/字重/颜色组合建立层级，正文保持 4.5:1 以上对比。
  - 落地：卡片/气泡保持实色，用不透明表面层级 + 顶部内高光代替外阴影；月暗只保留纯黑/石墨/亮白 + 克莱因蓝体系；设置页加入小号大写 overline 与字距；正文与弱化文字维持可读对比。
- Apple WWDC25 — [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/)：仅参考其“控制层浮在内容之上、内容层不被玻璃覆盖”的分层思想。**本项目常态不做透明/液态玻璃**，所有常规面板仍为实色；控制层（标题栏/按钮）通过透明无边框与内容融合，但不透出底层内容。1.0 仅按用户要求在时间线搜索打开时对消息层临时使用毛玻璃，不扩散到其他面板。
- Apple HIG — [Icons](https://developer.apple.com/design/human-interface-guidelines/icons) 与 [SF Symbols](https://developer.apple.com/design/human-interface-guidelines/sf-symbols)：界面图标（glyph）不同于可以使用阴影、纹理与高光的 app 图标，应高度简化、易于识别，并在尺寸、细节、线宽与透视上保持一致；视觉重量不同的图标要做光学对齐；列表与工具栏以 outline 为主，fill 可用于强调选中；Hierarchical 渲染用单一颜色的不同透明度制造层次，而不是投影或材质效果。
  - 落地：放弃高光牌匾，在 24px 网格上以统一 1.8px 圆角描边重画 10 个字标；每个图标分为明亮主层与高饱和辅层；静止状态只保留一枚无渐变、无高光的深石墨圆底（`#1F1F21`）来托住字形，选中时才切到主题色实心圆 + 反色字形（类似 SF Symbols 的 fill 选中表达），不添加任何材质特效。
- Skycons — [Design Guidelines](https://sky-ui.cf.sky.com/skycons/design-guidelines)：32×32 网格、28px live area、2px 统一描边、笔画间至少 2px 间隙、1px 内圆角、像素对齐，并明确要求避免阴影、细碎细节与倾斜/透视。
  - 落地：10 个图标使用同一 24px 网格与 1.8px 圆角描边；聊天头部 20px 小头像把字形比例提高到 80% 做小尺寸光学补偿（列表 70%、选择器 66%）；只用圆、方、矩形等简单几何形归纳，不加大头细节。
- 深色模式图标 — [Designing Icons for Dark Mode: What Changes](https://aistockmedia.com/blog/designing-icons-for-dark-mode-ui/) 与 [ICON OOP: Dark Mode Icons](https://iconoop.com/dark-mode-icons.html)：亮色在暗底会晕光/膨胀，纯白最明显，所以深色主色宜用约 90% 白；低透明度的辅层在暗底容易塌陷；极小尺寸要回头检查笔画；图标颜色应每个主题单独校对比度，而不是把浅色值反转。
  - 落地：深色主层用柔和亮白 `#F3F3F5`；辅层不再压成灰色，而是直接用高饱和主题色并逐项核对对比度；静止圆底用 `#1F1F21` 深石墨灰而不是中灰亮牌，既提示图标边界又不与纯黑违和；浅色主题单独使用墨色 + 蓝色辅层。
- [bare.style Icons](https://bare.style/docs/icons)：一套图标用同一个 24×24 网格、同一描边粗细，无自带填充、无自带颜色，由 `currentColor` 继承主题；小尺寸的描边要按光学重量单独校。
  - 落地：彻底移除 `ICON_PRESETS` 的固定色号；静止圆底仅保留统一的中性深石墨灰（无渐变、无高光、无投影），每个字形颜色只使用当前主题变量；20 / 32 / 36px 三种展示尺寸分别使用 80% / 70% / 66% 字形比例，让图标成为第一眼焦点。
- 克莱因蓝 — [International Klein Blue](https://en.wikipedia.org/wiki/International_Klein_Blue)（`#002FA7`）以及 [Luxury Blue Palettes](https://truecssapp.com/palettes/luxury-blue/) 中 Royal Sapphire / Swiss Watchmaker 的深蓝层次：IKB 是极高饱和的群青；作为大色块或深端非常“贵”，但纯 IKB 在黑色上的对比度只有约 1.96:1，直接用在 1.8px 细线上会看不清。
- 落地：月暗采用分层克莱因蓝——真 IKB `#002FA7` 用于选中图标圆底、状态环外沿；`#2F5BFF` 用于交互控件；更饱和的细线克莱因蓝 `#4563FF` 用于图标辅层、思考圈活动弧与行内旋转指示（黑底约 4.5:1、深石墨底约 3.5:1）；`#98AFF5` 用于黑底上的文字链接。图标下方用 `#1F1F21` 深石墨圆底，而不是中灰亮牌或纯 IKB 细线。0.5.0 的动作按钮已不沿用旧蓝色渐变，改用主题前景/底色的高对比反色圆（深色白圆黑箭、浅色黑圆白箭）。
- Refactoring UI — [主站](https://refactoringui.com/)、[Dark mode is not an inversion](https://vetd.dev/lab/refactoring-ui/dark-mode)、[Combine levers, don't multiply](https://vetd.dev/lab/refactoring-ui/hierarchy-levers)、[Meet contrast minimums](https://vetd.dev/lab/refactoring-ui/contrast-minimums)：
  - 暗色用分层表面（lighter per level）而非靠阴影；层级杠杆不要全部叠加；正文 4.5:1、辅助信息可弱化但不低于可读下限。
  - 落地：月暗表面层级 `#000` / `#0e0e10` / `#1c1c1e`；列表用大小（14px vs 12px）、字重（600 vs 400）和颜色三级拉开；说明性小字保持对比而非压到浅灰看不见。
- 延伸灵感网站：[Mobbin](https://mobbin.com/)、[Awwwards — Dark Mode 合集](https://www.awwwards.com/awwwards/collections/dark-mode/)、[Dribbble](https://dribbble.com/)、[Behance](https://www.behance.net/)。

### 0.4.0 参考与核对

- **Codex 思考强度**：反编译恢复的 [intelligence-dropdown.tsx](https://github.com/JimLiu/decode-codex/blob/main/restored/composer/intelligence-dropdown.tsx) 与 [reasoning-effort-label.tsx](https://github.com/JimLiu/decode-codex/blob/main/restored/composer/reasoning-effort-label.tsx) 给出了 Advanced 滑条的蓝→紫填充、4px 方块刻度、300ms 缓动、140ms 悬停/按下、160ms 标签淡出、13.09%/63.54% 的 300ms 滑钮点名回弹、`color-mix(link, chart-purple, fillFraction)` 辉光，以及 “Faster / Smarter” 两端标签；[OpenAI Help — Agentic tools in ChatGPT](https://help.openai.com/en/articles/20001275-agentic-tools-in-chatgpt) 说明桌面端模型/推理强度控件位于输入框附近、Power 滑条按 Faster→Smarter 调节。本项目保留用户要求的**扇形弧线**作为原创几何，采用 Codex 的蓝紫颜色、白色圆形滑钮、星屑、刻度与动效参数；弧线不是 Codex 原有形状，特此区分。
- **字体**：[Anthropic-Serif-CJK-Extension](https://github.com/Moirania/Anthropic-Serif-CJK-Extension) 仓库的 [LICENSE](https://github.com/Moirania/Anthropic-Serif-CJK-Extension/blob/main/LICENSE) 与 [COMPLIANCE.md](https://github.com/Moirania/Anthropic-Serif-CJK-Extension/blob/main/docs/COMPLIANCE.md) 说明混合授权：新增 CJK/LGC 轮廓 SIL OFL 1.1，上游拉丁轮廓为 Anthropic 专有字体；`full` 构建共 47,097 字形 / 46,964 码位，WOFF2 8.8MB；字体家族 Regular 400，2000 UPM，建议行高 ≥1.6。思源宋体/思源黑体来自 [Google Noto](https://fonts.google.com/noto/specimen/Noto+Serif+SC)，[霞鹜文楷](https://github.com/lxgw/LxgwWenKai) 为 OFL 1.1 的楷体风格字体。DSH 原始字体栈从运行中的 `dsh-client-ui-theme/src/styles/base.css` 核对（`--dsh-font-family-text-default`），完整保留。
- **滚动条**：[Apple HIG — Scroll views](https://developer.apple.com/design/human-interface-guidelines/scroll-views) 指出滚动指示器通常是半透明的，滚动时出现、并非始终可见；实现采用自定义 overlay 滚动指示器，避免 Chromium 经典滚动条占据布局槽位。事件与 `prefers-reduced-motion` 处理参考 [Chrome — scrollend](https://developer.chrome.com/blog/scrollend-a-new-javascript-event) 与 MDN 的 `scrollbar-gutter`/`prefers-reduced-motion` 文档；不使用第三方滚动库。

### 0.5.0 参考与核对

- **发送/停止动作按钮**：ChatGPT iOS 的 [DESIGN.md](https://www.uiskillbook.com/design-md/chatgpt) 将发送按钮定义为输入框右端的 **32pt 圆形**：浅色主题黑圆白箭、深色主题白圆黑箭，禁用态低对比；它强调输入框只保留一个高对比的行动焦点，而不是在外面再放第二个彩色或亮灰按钮。[GodUI Prompt Composer 解析](https://godui.design/docs/lab/ai/prompt-composer/learn) 进一步展示了“同一个 `<button>` 在输入后 morph 成停止按钮、图标交叉淡入淡出约 150ms、不重新挂载”的实现；[Notra ChatGPT Composer](https://ui.usenotra.com/components/chatgpt/composer) 也采用 busy 时同一位置切到停止、并阻止重复发送的交互。
  - 落地：把旧的胶囊外 36px 蓝渐变发送钮与独立 36px 亮灰停止钮都删除，改为输入胶囊内**一枚 32px 圆钮**；深色主题白圆黑箭、浅色主题黑圆白箭、禁用态主题前景 10% 的极低对比灰；发送箭头与停止方块放在同一个 `#sendBtn` 中，150ms 透明度 + 180ms 缩放原地 morph，停止仍可点击、Enter 仍排队。32px 圆钮嵌入 44px 高胶囊后与左侧 28px 思考强度图标形成同一基线，不再与输入框/对方按钮错位。
- **连续拖动**：沿用前文 Codex `intelligence-dropdown` 的 300ms 吸附、160ms 标签淡出与白色 20px 圆钮；0.5.0 将拖动过程从“只在档位变化时跳一下”改为指针位置连续驱动。实现上不每帧读取布局或重建 SVG：几何按面板宽度缓存，指针到弧线的最近点在 96 段采样上求解，移动端/鼠标统一用 Pointer Events + `setPointerCapture`（超过 3px 才算拖动），rAF 合帧只写滑钮的 `--thumb-x/--thumb-y`（由 `transform` 消费）与填充的 `stroke-dashoffset`；只有跨档位才更新标签/刻度/aria，松手才发一次 `reasoning`。
- **动效性能**：视图切换使用标准 Web Animations API 的 `opacity` + `translate3d` 关键帧，只有 220ms 且首屏不播；折叠用 chevron transform 与局部 `grid-template-rows`，不引入滚动监听/连续定时器；拖动 rAF 在松手/取消时停止。所有新动效在 `prefers-reduced-motion: reduce` 下直接跳过或关闭过渡，保持原有静态可读性。

### 0.6.0 / 0.7.1 统计口径与核对

- **DSH 有两个时间口径**：`@deepseek-ai/dsh-session-stats` 的 `llmMs` 是每一步 `step/start` 到 `assistant/message` 的模型耗时；DSH 聊天里的 `TurnUsagePanel` 则按整个 turn 聚合 `usage.totalTokens`（包含多次步骤/重试）。0.6.0 初版误把单步 `llmMs` 显示成每条消息的总耗时，长任务里自然全是 0.1 min。0.7.1 修正为：**主读数的耗时取 `turn/start` 到该 `assistant/message`（含工具步骤），主读数的 Token 取该 turn 的累计 `usage.totalTokens`**；单步模型耗时仅作为 tooltip 的“其中模型耗时”副项，不再冒充总耗时。
- **用户指定格式**：按“先 Token、再耗时、中间用点隔开、耗时以 min/h 结尾”的要求，落成 `71.9M tokens · 31.2 min`、`1.2M tokens · 1.0 h` 这类单行读数。Token 统一一位小数并在 `k` / `M` / `B` 阈值处进位；耗时使用一位小数的 `min`，约一小时起改用 `h`，极短或极快步骤写 `<0.1 min`；不再用 `HH:MM` 或裸秒，避免与前面的消息结束时间混淆。
- **可追溯的明细**：标题 tooltip 显示精确的 `本轮 Token 消耗`（千分位）与未缓存输入/缓存读取/缓存写入/输出/其中推理的累计分项，`本轮耗时` 的秒/分钟明细，以及可选的 `其中模型耗时`；同时把精确的 `tokenCount`、`thinkMs`、`modelMs` 写到 `data-*` 上。没有 token 时省略 Token，缺少 `turn/start` 时该轮回退为单步，绝不补零或把半个 turn 当整轮。
- **开销**：投影只在 `deriveChat` 已有的单次事件遍历里完成，不增加 IPC、网络、定时器或动画帧；消息 key 纳入统计签名，但只有读数变化才触发重渲染。桌面窗每条助手消息只多一个轻量文本节点和静态 title，沿用现有 `tabular-nums` 小字样式。

### 0.7.0 参考与核对

- **Apple WWDC17《Designing Sound》**（[developer.apple.com/videos/play/wwdc2017/803](https://developer.apple.com/videos/play/wwdc2017/803/)）：Hugo Verweij 总结通知音要“可区分、符合应用气质、克制且经得起反复听、清晰干净、能穿过噪声但不刺耳”；演示里还强调可以从生活材料/乐器里找声音灵感，并建议测试在小型扬声器上的表现、不要把低频作为主要能量、完整淡出而不是截断、给用户关闭选项。本次重做据此把复杂材质音收敛成手机通知更常见的单音、双音、上行三连音和气泡 pop：每款只留 2–4 个部分音、约 0.3–0.55 秒、完整包络淡出，保留“纸页”这个纯质感选项；同时加入 0–100 音量条让用户决定响度。
- **WithFeeling — Notification Sounds 设计规则**（[withfeeling.com/the-sonic-glossary/notification-sounds](https://withfeeling.com/the-sonic-glossary/notification-sounds/)）：通知音应“引起注意但不惊吓”；起音要清楚、在中高频有能量但不能刺耳；要在重复播放中存活，旋律性强的容易听腻、带质感的声音更耐久；还要在糟糕的扬声器上有效。第一版 0.7.0 给了太多泛音、噪声和混响，违背了“克制”；重做后避开方波/锯齿与长旋律，默认轻铃只有三个正弦部分音，三连音/短讯是短促上行解决，气泡把能量放在 330–620Hz，玻璃去掉高频 click 噪声；`试听`、`开关`、`音量` 独立，避免用户只能整条关掉声音。
- **音色实现核对**：旧引擎只有 880Hz→1318.51Hz 两枚正弦波和 2× 泛音，声音单薄；第一版 0.7.0 的六款材质音又过于复杂，用户反馈除纸页外都偏吵。本版保留 **纸页（paper-brush）** 的合成不变，其余改为 `soft-chime`（轻铃，默认）/ `tri-tone`（三连音）/ `sms-ping`（短讯）/ `glass`（玻璃）/ `bubble`（气泡）；全部 6 款用同一 AudioContext 调度，master gain = `0.78 × volume / 100`，0% 时直接跳过调度。没有使用 Apple 或第三方的实际音频文件，不存在素材授权或下载依赖；参考的是公开的设计原则。

## 验证记录

自动化（2026-12-29 在 1.0.0 最终代码上重新运行，六套全部通过）：

- `tests/logic.test.mjs`：正文投影（过滤思考/工具/内部通知与 `system-reminder`、流式正文与落盘结算去重、错误行、图片占位）与提示音序号（历史不响、思考不响、每段正文只响一次）。0.6.0 新增 `usage` 归一化；0.7.1 改为验证 turn 级累计：`turn/start` 起算的总耗时、包含 tool-only 步骤的累计 `usage.totalTokens`/输入/缓存/输出/推理、累计模型耗时 `modelMs`，以及缺少 `turn/start` 时回退单步的 `thinkMs/modelMs/usage`；同时验证没有 usage 的步骤保留已有 turn 累计、后续步骤继续累加。
- `tests/main-logic.test.cjs`：模拟 Electron 验证无边框透明、始终置顶、**`hasShadow: false`**、**启动忽略持久化的 collapsed 并展开**、收纳/左右半隐/悬停探出、悬浮球拖动与最近边缘吸附、展开、缩放与最小尺寸；并验证 `openExternal` 协议白名单、`openPath` 的会话目录内文件/文件夹与越界拒绝、`readImage` 的图片类型/目录/真实路径校验；1.0.0 新增 second-instance 断言：只接受与当前页同源、同路径、同 token 的本地 overlay URL，外部网站、异 token、异路径、https/非本地 URL 均被忽略；并验证本地 `.exe` 等可执行/脚本/快捷方式链接被拒绝且不调用 `shell.openPath`；另验证伴侣窗独立 AppUserModelID、始终不显示任务栏按钮、`minimizable:false`，以及收到原生 `minimize` 后在下个 tick 恢复并重建置顶状态。
- `tests/client-bridge.test.mjs`：按真实 Session Controller / Workspace Controller / Model Directory 形状（`sessions.list { ids, byId }`、`SessionSummary`、`retain().ready`、`binding.session/eventSource`、`workspaces.list { items, archivedSessionIds }`、`modelDirectories.directoryFor`）模拟桥接，验证目录过滤与排序、**工作区归属与归档标记**、打开/切换/关闭与引用释放、队列发送与乐观气泡、思考→流式→落盘、提示音序号、`/` 命令、停止、目录热更新、打开失败，以及**重复 `open` 当前会话时强制发布新快照**。新增：`reasoning` 命令通过 `directory.select({ provider, model, reasoningEffort })` 真实切换（`off/low/high/max` 四档），旧 Host `send` + `\u2063fcw-reasoning\u2063` 兼容载荷被桥接层拦截、`beginSubmission`/`prompt` 调用数不变；0.7.1 夹具带 `turn/start`，验证 `tokenCount`、`thinkMs`、`modelMs`、`usage` 均原样进入 v2 快照；1.0.0 追加 history 命令用例：`session.loadOlder()` 一页 prepend 到当前窗口、history 标志进入快照、到起点后不再重复分页。
- `tests/host-origin.test.mjs`：1.0.0 新增的 Host 安全回归（独立随机端口、真实 `apply()`）。验证：无 Origin 的本地客户端、`dsh-app://app`、`http://127.0.0.1:<port>`、`https://localhost:<port>` 可获得 token；`Origin: null`（沙箱 iframe / file:// 同源为空）、外部网站、回环仿冒域名、`file://` 全部 403 且无 `Access-Control-Allow-Origin`；即使持有 token，`Origin: null` 的 `/state`、`/command` 与 OPTIONS 预检也 403；`dsh-app://app` 预检 204 且只回显该来源，不再返回 `*`。
- `tests/overlay-browser-test.cjs`：真实无头 Chromium + 本地中继 + v2 模拟 DSH 页，覆盖空主页、`＋`/搜索/清空/已添加标记、三会话添加与切换、**页面已停留在当前会话时从缓存快照立即打开**、右键置顶/取消置顶、行尾菜单移除（关闭活跃聊天且目录不变）、行内与聊天页头像换图标、图标/联系人/提示音持久化与重载、默认关闭提示音与开启后真实触发、思考/流式/最终/停止、收纳旋转环、完成徽标左右半隐几何、展开清除、拖拽与缩放 IPC；以及 **Markdown DOM**（标题、加粗/斜体/删除线、行内代码、嵌套列表、任务勾选、引用、表格、公式、代码块语言标签）、外部链接 `openExternal`、本地文件 `openPath`、当前会话目录图片默认折叠并在展开后经 `/local-image` 实际加载、预览剥离 Markdown 标记、32px 无主页标题/无大气泡图标的窄控制栏（主页头部只显示绿点+在线，旧数量文案仅在悬停提示）；0.7.1 消息夹具带累计 `tokenCount`/`thinkMs`/`modelMs`/`usage`（长任务 71.9M tokens / 31.2 min），其余历史交互照旧通过。
- `tests/overlay-features-test.cjs`：1.0.0 新增的页面级测试。覆盖主页放大镜在 `＋` 右侧的几何顺序、搜索过滤/空态/清空/Esc 与焦点归还；会话头像上传（真实 filechooser）、主页/聊天头部/添加页渲染、WebP/JPEG 压缩上限、重载持久化、恢复预设/预设覆盖、非图片与 13MB 超限拒绝；AI 头像上传/校验/持久化/恢复官方鲸鱼，并验证在会话中打开设置修改后返回聊天立即刷新；字体预览保留原标题、一首 14 行 Sonnet 116 与一整段中文翻译、署名与卡高；时间线 21 条用户提示（溢出固定 440px 轨道）的时间戳、毛玻璃 blur、打开即自动聚焦并滚动到当前提示、悬停刻度变长变粗变亮与提示词预览、方向键焦点、点击跳转真实滚动、Esc/钟表切换/点击消息区关闭、三套新主题（含 Sakura 的 `color-scheme: light`）下的刻度/面板/预览颜色差异、reduced-motion 关闭过渡但保留毛玻璃，以及时间线打开时收到状态更新重建后按索引保留焦点并刷新预览；另验证预览限高 360px、可内部滚动到末行且字号控件与预览同屏可见；时间线打开时自动拉取一页、顶部“加载更早”拉取下一页、到起点显示“对话起点”、新加载的历史提示可点击跳转并保持锚点。
- `tests/overlay-browser-test.cjs` 的**主题、图标与设计断言**：默认月之暗面 + 九套主题逐一点击与 localStorage 持久化/重载恢复；月暗用户气泡 `rgb(36, 36, 38)`/AI `rgb(14, 14, 16)`、无蓝、仅 inset 高光；官方鲸鱼 SVG（消息头像、空主页、悬浮球均为 `0 0 23.16 17.04`）；唱片架 9 张 `.fcw-theme-cover` + 9 张 `.fcw-theme-vinyl`、三列网格、选中封面有单一主题色细环；卡片为不透明 `rgb(28, 28, 30)` + `linear-gradient` sheen + inset 高光、`backdrop-filter: none`；窗口 `backdrop-filter: none`；设置页 8 个眉题（含 AVATARS）。**联系人图标断言**：选择器 10 个 36px 深石墨底字形（`border-radius: 50%`）、`PRESET EMBLEMS` 眉题；静止头像为不透明的深石墨底 `rgb(31, 31, 33)`（深色主题）或 `rgb(242, 242, 244)`（月之亮面）、无背景图、无 box-shadow、无 SVG 渐变，`stroke="currentColor"`、`stroke-width="1.8"`，每枚字形含 `.av-primary` 与 `.av-accent` 两组；月暗主层 `rgb(243, 243, 245)`、辅层为更饱和的细线克莱因蓝 `rgb(69, 99, 255)`；选中态为真 IKB 实心圆 `rgb(0, 47, 167)` + 象牙白主层 `rgb(244, 246, 248)`，辅层 82% 反色；九主题下辅层颜色各不相同；月之亮面主层 `rgb(29, 29, 31)`；选择器内联样式只剩尺寸、圆角与 `--av-glyph-size: 66%`（无 `--av-bg`/`--av-fg` 固定色）；初始主题根变量为 `--fcw-accent: #2f5bff`、`--fcw-accent-deep: #002fa7`、`--fcw-accent-ink: #98aff5`、`--fcw-accent-fine: #4563ff`、`--fcw-av-base: #1f1f21`；重载后图标与配色恢复。**思考圈与动作按钮**：思考圈活动弧为 `rgb(69, 99, 255)`、轨道保持中性白；0.5.0 的动作按钮已改为 32px 无渐变圆形高对比按钮（深色主题可用态白圆黑箭、月之亮面黑圆白箭、禁用态低对比灰），下面单列详细断言。**悬浮球**：深色主题背景图为 none，月暗为黑底 `rgb(0, 0, 0)` + 白鲸 `rgb(255, 255, 255)`；月之亮面白底 `rgb(255, 255, 255)` + 深墨鲸 `rgb(29, 29, 31)`；主题循环按浅色标记断言浅色主题为白底深墨字、深色主题为深底浅字（不再假设所有深色主题共用一个黑底值）。API 注入的提示音、拖拽、缩放与 Markdown/IPC 全部照旧通过，页面零错误。
- `tests/overlay-browser-test.cjs` 的**聊天输入区断言**：402px 视口下 `.fcw-input-row` 宽 300–360px、`max-width: 384px`、左右留白相等（居中）、`#composer` 背景透明且 `border-top` 为 `none`；输入胶囊内从左到右为 28px 思考强度图标、textarea、32px 动作按钮，胶囊高 ≥44px，无 `#stopBtn`；多行输入、`/` 命令与所有既有交互照旧通过。
- `tests/overlay-browser-test.cjs` 的 **0.4.0 / 0.4.1 / 0.5.0 / 0.6.0 新功能断言**：
  - 思考强度弧条：默认 `#effortDeck` 隐藏、只显示 28px 的 `#effortToggle` 按钮（星芒图标、`aria-controls=effortDeck`、`aria-expanded=false`），收起时 34px 进度环按档位填充（High 的 dashoffset≈0.333）、`--effort-glow` 为蓝紫混色、按钮带柔和光晕；点击后弧条才展开且 `aria-expanded=true`；滑块 `role=slider`、四档 `off/low/high/max`、默认 High 填充 2/3、SVG 弧线 stroke-width 8、蓝→紫 `#339cff → #ad7bf9`、20px 白色圆形滑钮、位置/光晕过渡为 `0.3s, 0.3s`、160ms 标签淡出、Faster/Smarter 双语文案；键盘 → 切到 Max（12 颗弧线星屑 + 按钮 `is-max`、purple glow、3 颗环绕星屑）、点击弧线左端切到 Off、键盘回到 High；再次点击按钮收起（弧条隐藏/`aria-expanded=false`），收起后光环仍保持 High 档；桥接收到 `reasoning` 命令并推到最新快照；页面零错误。
  - **0.5.0 动作按钮**：`#sendBtn` 在 `.fcw-input-wrap` 内、无 `#stopBtn`；32×32、`border-radius: 50%`、`background-image: none`、禁用态低对比；草稿后深色主题背景 `rgb(255, 255, 255)`、图标 `rgb(0, 0, 0)`；月之亮面背景 `rgb(29, 29, 31)`、图标 `rgb(245, 245, 247)`，证明深浅主题自动反转；运行中同一元素加 `is-stop`、标签/标题变“停止生成”、`data-action=stop`、停止方块透明度 >0.9 且发送箭头 <0.1、停止方块宽 12–20px、按钮仍为 32px 且不因空草稿禁用；停止后同一按钮回到发送模式，空草稿禁用。
  - **0.5.0 连续拖动**：从 High 带内拖动到同一档更靠右的位置，`is-dragging` 为真、`--thumb-x` 连续变化但 `aria-valuenow` 仍为 2；拖动中填充 `transition-duration: 0s`、滑钮 `transition-property: box-shadow`（位置无过渡）、不使用 `left/top` 定位；继续拖到 Low 带，持有期间 `aria-valuenow` 预览为 1、读数“低”，松手才发送 `reasoning: low` 并结束拖动；随后键盘回到 High。
  - **0.5.0 图片折叠**：含两张本地图片的消息只生成一个 `.fcw-img-fold`、文字“图片 · 2 张”，默认 `aria-expanded=false`，两张图 `src` 均为 null、加载计数 0（无请求）；点击一次展开，标签变“收起图片 · 2 张”，两张图都经 `/local-image` 加载到 `complete && naturalWidth > 0`；再收起后 `is-open` 移除、标签回到“图片 · 2 张”，但两张图仍保留已加载节点；再次展开即时恢复，后续 Markdown/图片尺寸断言照常通过。
  - **0.5.0 正文自动折叠**：历史完成 run 只显示一个折叠行“已折叠 1 段过程正文”，旧正文中的代码块在折叠时不渲染，最后一段报告保留；展开后代码块可见、折叠行变“收起 1 段过程正文”。运行中多步模拟：过程正文流式与落盘后都保持可见，折叠行数量不增加；最终报告流式时旧过程正文仍可见；任务完成后旧过程正文从 DOM 消失、最后报告仍在、折叠行数量 +1 且标签为“已折叠 1 段过程正文”；手动展开/收起可反复查看。
  - **0.5.0 视图与减弱动效**：返回主页与进入聊天各有 220ms WAAPI 入场，缓动 `cubic-bezier(0.2, 0.8, 0.2, 1)`，起始 `opacity: 0`，主页从 `translate3d(0, -8px, 0)`、聊天从 `translate3d(0, 10px, 0)` 进入，关键帧只有 `opacity` 与 `transform`；模拟 `prefers-reduced-motion: reduce` 时两个方向都不再产生视图动画。
  - **0.7.1 消息统计（累计本轮）**：折叠后可见的最后报告底部 meta 为 flex 行，统计文本恰为 `71.9M tokens · 31.2 min`（长任务不再全是 0.1），位于 `HH:MM` 结束时间之后（DOM 顺序与几何都在右侧、同一基线），字号 10px、在气泡之外；`data-token-count=71873473`、`data-think-ms=1873000`、`data-model-ms=1363000`；title 含 `本轮 Token 消耗：71,873,473 tokens`、`未缓存输入 1,203,000 · 缓存读取 67,300,000 · 输出 3,370,473`、`其中推理 500,000 tokens`、`本轮耗时：31.22 min（31.2 min）`、`其中模型耗时：22.72 min（22.7 min）`；用户消息统计数为 0；折叠时统计数为 1，展开后两个助手统计同时显示累计值 `['12.5M tokens · 2.0 min', '71.9M tokens · 31.2 min']`；另一会话夹具 `1,234,567 tokens / 3,723,000 ms` 仍显示 `1.2M tokens · 1.0 h`，证明 M 与 h 单位进位。
  - **0.7.0 提示音音色库与音量**：设置页有 6 个 `role=radio` 音色卡，id 顺序为 `soft-chime / tri-tone / sms-ping / glass / bubble / paper-brush`，中文名为轻铃 / 三连音 / 短讯 / 玻璃 / 气泡 / 纸页；每个卡都有波形 SVG、描述与 roving tabindex；默认选中轻铃，`预览标签=试听 · 轻铃`，通知开关仍为关。两列网格与选中态描边/波形背景成立。依次点击 6 张卡都会让 `window.__ov.audioStarts` 增加（全部音色路径在真实 Web Audio 形状下调度），选中态、`aria-checked`、`tabIndex=0` 与 `试听 · 音色名` 同步；方向键 → 从三连音切到短讯并试听、← 再回三连音；试听始终不打开通知开关，localStorage 保存 `{chime:false,sound:'tri-tone'}`。音量条 `min=0 / max=100 / step=1`，初始值 60；设为 42 后读数、`aria-valuetext` 与 `--sound-fill` 都变为 42/42%/42%，localStorage 同步保存 `volume:42`，点击预览时创建的主增益中出现 `0.78 × 0.42 = 0.3276`；设为 0 后预览不再调度任何振荡器且保存 `volume:0`，再恢复到 42。打开开关后保存 `{chime:true,sound:'tri-tone',volume:42}`，提示文案指名“三连音”；重载后开关仍为开、选中仍为三连音、预览标签仍为 `试听 · 三连音`、音量条与读数都恢复 42。本套测试最终记录 `audioStarts: 74`，全部音色路径无异常。
  - 顶栏状态（0.4.1）：主页头部文本恰为 `在线`（单绿点、10px/600、title 里仍保留“已添加 N 个对话”）；聊天页头像 18px、标题 14px/600，状态与标题同一行且位于其后，`flex-shrink` 为 title 1 / status 0；330px 窄窗下注入长标题后标题出现省略、`在线` 完整且不与操作按钮重叠；思考状态为 `思考中` + 1 个转圈，流式时为 `回复中` + 转圈，完成后恢复 `在线`。
  - 添加对话：默认折叠、两个/四个工作区分组顺序与计数、归档开关默认关、归档计数、搜索命中的归档空状态提示；打开首个工作区显示 9 行（402×720）、每行 0.42s `fcw-row-swoop` 错峰动画；连续“展开更多”每批 5–10 条，全部 22 行后按钮消失；视口 1000px 高首批 10 行、500px 高首批 5 行；切换归档后 3 条归档行带 `is-archived`/徽标并仍在所属工作区；关闭开关与清空搜索后不残留隐藏行。
  - 滚动条：`messages/settings/homeList/pickerList` 的 `scrollbar-width` 均为 `none`、只有一个共享 `.fcw-scroll-thumb`、4px 圆角胶囊、静止 opacity≈0；聊天记录、设置页和添加工作区滚动时 `.is-visible` 淡入并可拖动，停止约 1.4s 后回到不可见；带动画与 `prefers-reduced-motion` 规则。
  - 字体与字号：初始 `data-font=claude`、字体栈含 `FCW Claude`、默认字体已从本地 manifest/woff2 加载且未写 localStorage；5 个字体选项、DSH 原始栈为系统无衬线；切换 DSH 原始、再切思源宋体后 `FCW Serif` 的 102 个分片全部本地加载；字号滑条从 13.5 调到 15.5 后 `--fcw-ui-scale≈1.148`、设置说明字号变大、字体预览/读数/元信息更新、32px 顶栏与 14px 标题保持固定；−/+ 步进、越界 18→16.5、再回 15.5；二次重载后字体/字号/栈/控件状态全部恢复；预览正文为一首 14 行的 Sonnet 116 与一整段中文翻译，标题仍为“山高月小，水落石出。”。

真实环境：

- 本机当前安装的 DSH runtime 是 `@deepseek-ai/dsh@0.4.0-rc.1`，满足 `engines.dsh: ^0.4.0-rc.1`。**2026-12-29 05:01（Asia/Shanghai）最终复核：**运行中的 Host `/hello` 已报告 **1.0.0**；`Origin: null` 返回 **403**，`Origin: dsh-app://app` 返回 200 且 ACAO 精确为 `dsh-app://app`；Host 自动拉起的最终版伴侣窗为 **PID 6252（2026-12-29 04:56:28）**。此前 1.0.0 实机核对与重拉记录保留在下面（最终 `companion/` 在 12-27 18:46 重拉为 PID 38540，随后 DSH 重启后由 Host 拉起 PID 6252）。
- 实机 1.0.0（PID 42628，月之暗面，Claude 衬线默认，只读核对后恢复原会话视图）：主页 `＋` 右侧小放大镜展开搜索条；输入不存在的关键词显示“没有找到匹配的对话 / 换个标题、预览或工作区关键词试试 / 清空搜索”，Esc 后收起并把焦点还给放大镜。真实会话页设置左侧出现小钟表，点击后消息区临时毛玻璃，左侧时间线显示真实提示词 `16:45` 并弹出提示词预览（当前会话当时只有 1 条用户提示），Esc 后恢复清晰、焦点回到钟表。设置页顶部为九张唱片（樱吹雪、星之彩、大小姐在第三排），底部 about 为“悬浮聊天窗 · v1.0.0 · 桌面置顶版”，原有提示音开启状态与 30% 音量保持不变。核对过程中未发送消息、未切换主题、未修改会话内容；多条目溢出、键盘导航、搜索拦截与重建保焦点由 21 条夹具的自动化覆盖。
- 实机 0.7.1（月之暗面，Claude 衬线默认，只读查看正在运行的聊天）：真实会话中上一轮长任务的最终报告现在显示 **`16:16  80.2M tokens · 19.6 min`**（而不是单步的 0.1），当前正在运行的这一轮过程消息显示 `16:18  695.2k tokens · 0.4 min`（截至该消息的累计值）；用户消息仍只有时间。证明主读数已改为 turn 累计耗时/Token；模型耗时副项、`31.2 min` 与 `22.7 min` 的示例由自动化夹具覆盖。核对过程只读窗口，没有发送消息或修改会话。
- 实机 0.7.0 最终版（月之暗面，Claude 衬线默认，只读打开设置页）：SOUND 卡实际显示新的六款手机感音色名（首屏可见轻铃 / 三连音 / 短讯 / 玻璃）与上面的 **0–100 音量条**（当前 60%，0/100 刻度、主题色填充与圆形滑钮）；提示音开关当时为关（用户已自行调整）。此时检测到用户与窗口有交互，于是没有再点击试听或切换音色/音量，避免抢焦点或改偏好；修改后的六款音色逐个调度、方向键选择、音量 42 的主增益 `0.3276` 验证、音量 0 静音、偏好保存与重载恢复由自动化 Chromium 测试覆盖（最终 `audioStarts: 74`）。0.6.0 的真实消息统计与 0.5.0 的按钮/折叠/动效测试继续通过回归。
- 实机 0.6.0（月之暗面，Claude 衬线默认，只读查看）：伴侣窗打开时正停在当前会话“插件dsh-free-chatwin”的运行中页面，真实消息底部已在 `HH:MM` 时间右侧显示统计，例如较早回复的 `15:21  326.3k tokens · 0.2 min`、当前任务过程消息的 `15:44  328.4k tokens · 0.2 min` 与 `15:53  494.8k tokens · 0.1 min`；对齐、字号和弱化色与预览一致。用户消息 `15:44` 仍只有结束时间，没有统计；运行中的过程正文仍全部展开、没有提前折叠。整个核对过程只读查看窗口，没有发送消息、切换档位或修改真实会话内容；`1.0 h`、`1.2M tokens` 与短时 `<0.1 min` 等边界由自动化夹具覆盖。0.5.0 的动作按钮、连续拖动、图片/正文折叠与视图动效测试继续通过。
- 常态无液态玻璃/透明面板：实机与无头测试中 `.fcw-window`、`.fcw-card` 的 `backdrop-filter` 为 `none`，卡片底色为不透明 `rgb(28, 28, 30)`；窗口容器 `box-shadow: none`、主进程 `hasShadow: false`、悬浮球本体/悬停态无外层阴影；气泡只有 inset 顶部高光，联系人图标为深石墨不透明圆底（无渐变/高光/阴影）。悬浮球为单色深底/白底表面 + 外框细边，忙碌环使用 `--fcw-accent-fine` 主题变量。唯一例外是时间线搜索打开时：消息区临时 `blur(7px)`、时间线列表 `backdrop-filter: blur(10px) saturate(1.08)`，关闭即恢复；该状态在 1.0.0 的页面测试中单独验证。
- 预览图：1.0.0 新增或重拍 `preview-home-search.webp`、`preview-timeline.webp`、`preview-timeline-sakura.webp`、`preview-timeline-twinstar.webp`、`preview-timeline-clay.webp`、`preview-chat-clay.webp`、`preview-chat-sakura.webp`、`preview-avatars.webp`、`preview-poem.webp`，并重拍 `preview-themes.webp`（九主题 3×3 唱片架，732×1100）与 `preview-icons.webp`（图标选择器 + 自定义图片入口，784×1328）；其余沿用：0.7.1 的 `preview-chat.webp`、`preview-effort.webp`、`preview-folds.webp`（累计 `71.9M tokens · 31.2 min`），0.7.0 的 `preview-sounds.webp`，以及更早的 `preview-home.webp`、`preview-add.webp`、`preview-settings.webp`、`preview-font-size.webp`。采集脚本使用 392×664@2x、示例对话数据与本地示例头像；页面零脚本错误；弧条/音色卡选中态与实际会话默认档位无关。

## 临时测试会话

此前验证期间使用过 DSH 会话「这是桌面悬浮窗连通性测试。」，并向其发送过一条联调指令、收到“联调成功。”。它不影响其他会话，可按需归档或删除。

## 开发自检

```powershell
$node = $env:DSH_NODE_EXECUTABLE

# 1) 纯逻辑、主进程逻辑、无界面 Client 桥接
& $node tests/logic.test.mjs
& $node tests/main-logic.test.cjs
& $node tests/client-bridge.test.mjs
& $node tests/host-origin.test.mjs

# 2) 页面级测试：先在一个终端启动独立中继（自动启动关闭）
$env:DSH_FREECHATWINDOW_PORT = '17322'
$env:DSH_FREECHATWINDOW_AUTOSTART = '0'
& $node tests/relay-dev.mjs

# 另一个终端：
$env:FCW_TEST_BASE = 'http://127.0.0.1:17322'
& $node tests/overlay-browser-test.cjs
& $node tests/overlay-features-test.cjs
```

`overlay-browser-test.cjs`、`overlay-features-test.cjs` 与 `relay-dev.mjs` 仅用于开发验证；如 `playwright` 或 Chromium 不在当前路径，请按本机环境调整测试脚本里的常量，或只运行前四个 Node 测试（logic / main-logic / client-bridge / host-origin）。

## 文件

| 文件 | 说明 |
| --- | --- |
| `index.js` | Host 半：回环中继（`/hello`、`/state`、`/events`、`/page-events`、`/command`、`/launch`、token 保护的 `/local-image` 回退路由、`/fonts/manifest.json` 与 `/fonts/...`）、`reasoning` 命令、token 校验、`webServer.tapIndex` 注入、Electron 运行时缓存、伴侣窗启动/清理 |
| `client.js` | Client 半：无界面桥接；真实会话目录、工作区/归档投影、`ModelDirectory` 当前会话思考强度读写、`open/list/send/stop/close/reasoning`、旧 Host `send` 标记兼容、任意会话 `retain`、正文投影、**每轮 turn 的 `usage.totalTokens` 累计（含 tool-only 步骤）与 `turn/start → assistant/message` 总耗时、`step/start → assistant/message` 模型耗时投影**、提示音序号、v2 页面快照 |
| `companion/main.cjs` | 桌面窗主进程：无边框透明、始终置顶、无原生阴影、启动展开、收纳/吸附/半隐、拖拽/缩放 IPC、窗口状态持久化；受控的 `openExternal`/`openPath`/`readImage`、`readFontManifest`/`readFont`/`readFonts` IPC |
| `companion/preload.cjs` | 最小 `contextBridge` API（不暴露 Node） |
| `companion/overlay.html` / `overlay.css` / `overlay.js` | 好友主页、透明无边框 32px 控制栏（标题后置状态与优先保留）、按工作区分组/归档/5–10 条分批的添加选择器、聊天、Markdown 渲染、安全链接/本地图片、带档位光环的星芒图标按钮 + 点击展开的 Codex 风扇形思考强度弧条（连续拖动、rAF 合帧）、自动隐藏 overlay 滚动条、设置页（唱片架九套主题卡、正文提示音、**六款手机感 Web Audio 音色 · 音色卡点击试听/方向键选择/持久化 · 0–100 无极音量条**、**自定义会话/AI 头像与恢复预设**、5 款字体、12–16.5px 字号、**Sonnet 116 实时预览**）、实色高光卡片、深石墨圆底双层次字形头像、18px 头像/14px 标题的聊天页、44px 输入胶囊内的 32px 高对比发送/停止合一按钮与思考圈、图片默认折叠懒加载与过程正文任务后自动折叠、**助手消息底部时间右侧的 Token/耗时统计与精确明细 tooltip**、220ms WAAPI 视图切换动效、单色黑底白鲸/白底黑鲸悬浮球、官方鲸鱼品牌图标、右键菜单、图标选择器、提示音、**主页放大镜搜索**、**设置左侧的聊天内时间线（毛玻璃 + 时间戳 + 提示词预览 + 跳转）**、**自定义头像**与动效 |
| `companion/fonts/**` | 离线字体包与许可：Claude 衬线 `full` WOFF2；思源宋体/思源黑体/霞鹜文楷的 `unicode-range` WOFF2 分片；`manifest.json`；各字体 LICENSE/OFL 与来源说明 |
| `cordis.patch.yml` | bundle 的插件行 |
| `locale/zh.json`, `locale/en.json` | 插件管理里的标题与描述 |
| `icon.svg` | 原创插件图标 |
| `docs/screenshots/*.webp` | 十九张界面预览（示例对话数据）：主页、添加、聊天、思考强度弧条、折叠演示、字体选择、字体大小、提示音音色库、**主页搜索条**、**默认主题时间线搜索**、**三套新主题（樱吹雪/星之彩/大小姐）的时间线**、**大小姐主题聊天**、**樱吹雪主题下的自定义头像聊天**、**AI 头像设置**、**Sonnet 116 字体预览**、**九套主题唱片架**与**图标选择器 + 自定义图片入口**。1.0.0 新增九张、重拍 themes/icons 两张；0.7.1 的 chat/effort/folds 等历史预览继续保留 |
| `tests/logic.test.mjs` | 纯逻辑单测（正文投影 + Token/模型耗时投影 + 提示音触发） |
| `tests/main-logic.test.cjs` | Electron 主进程逻辑单测（模拟 Electron，含 second-instance URL 锁定、独立 AppUserModelID、隐藏任务栏、minimize 恢复断言） |
| `tests/host-origin.test.mjs` | 1.0.0 新增：Host `/hello`/`/state`/`/command` 来源白名单与 CORS 安全回归（`Origin: null`、外部站点、回环仿冒域名均拒绝；DSH/回环/无 Origin 可用） |
| `tests/client-bridge.test.mjs` | 无界面 Client 桥接单测（模拟 Session Controller；含 usage/tokenCount/thinkMs 与 history/loadOlder 一页 prepend 穿过 v2 快照断言） |
| `tests/overlay-browser-test.cjs` | 桌面窗页面 + 中继 + v2 模拟页的浏览器级测试（含 Markdown、本地图片、窄控制栏、链接、九套主题唱片架、双黑气泡、官方鲸鱼、非透明表面、深石墨底字形、细线克莱因蓝、思考圈与黑白悬浮球、384px 居中断言；0.4.0 新增工作区折叠与 5–10 条分批、归档开关、窗口高度自适应、overlay 滚动条显隐、5 款字体与 102 分片加载、字号缩放与持久化；0.4.1 新增思考强度按钮默认收起/点击展开、档位光环与进度环、星屑、标题后状态与 330px 窄窗优先级、主页头部简化与字重断言；0.5.0 新增发送/停止合一按钮的深浅主题与 morph、连续拖动与 transform 定位、多图默认折叠懒加载/保留、历史与实时多步任务自动折叠、手动展开收起、视图 WAAPI 动效与 reduced-motion 断言；0.6.0 新增助手消息底部时间右侧统计的 k/M/min/h 格式、精确 tooltip、用户消息无统计、折叠隐藏与展开恢复断言；0.7.0 新增六款手机感音色卡、逐款试听、方向键切换、开关解耦、0–100 音量条、主增益缩放、零音量静音、偏好保存与重载恢复断言；0.7.1 新增长任务累计统计（71.9M tokens / 31.2 min）、总耗时与模型耗时双口径 tooltip 断言；1.0.0 主题测试扩展到九套） |
| `tests/overlay-features-test.cjs` | 1.0.0 新增的页面级功能测试：主页搜索、自定义会话/AI 头像上传与持久化、时间线搜索（时间戳、悬停几何、键盘、跳转、主题、reduced-motion、按需历史加载与起点）、Sonnet 116 预览 |
| `tests/relay-dev.mjs` | 独立挂载 Host 中继/伴侣启动器的本地验证工具 |

## 许可

本项目自身代码以根目录 [LICENSE](LICENSE) 的 **MIT License** 发布（Copyright © 2026 dsh-free-chatwindow contributors）。`companion/fonts/**` 内的第三方字体按其各自许可分发：思源宋体、思源黑体与霞鹜文楷为 SIL OFL 1.1；Claude 衬线包的拉丁轮廓属于 Anthropic 专有字体，公开/商业再分发前请先确认授权（详见上文“已知限制”与字体目录内 `LICENSE`/`OFL.txt`）。主题与截图仅借鉴公开的设计/音乐文化语汇，未使用 Gemini 官方 logo、同人立绘或任何第三方音频素材。
