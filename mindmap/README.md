# 脑图插件（@local/mindmap）

DSH 右侧边栏里的卡片看板：卡片带标题与内容，卡片之间连线，颜色可改；Agent 通过 `mindmap` 工具读写同一份脑图，双方改动实时互通。

## 安装

推荐：让 DSH 的 `plugin_manager` 用 `install_bundle` 安装本目录（本地 bundle，target 填本目录绝对路径），或走 **Plugins → Add plugin** 选本地目录。

没有 plugin_manager 时的兜底：`node install.mjs [--profile 名字]`。脚本把本目录链接（不行就复制）进 profile 的 `node_modules/@local/mindmap`，在 `cordis.patch.yml` 追加 insert 行，并把 `maps/` 里的脑图以不覆盖方式导入 `$DSH_HOME/mindmaps`。安装后重载 DSH 窗口即可。

移除：`node mindmap/install.mjs --remove`。

## 用起来

- 右侧边栏的 **+**（指南页）里有一张「脑图」卡片，点开就是看板；之后从标签栏随时切回。
- 左侧边栏上方的入口列表（插件、自动化任务之后）多了一个「脑图」：点开进入**全屏**面板，工具栏左端「← 返回会话」回到对话。
- **链接到会话**：编辑卡片时点卡片下方的「链接到会话」，先选工作区、再选该工作区里的会话（只显示会话名），「确定」即保存；卡片左上角出现「↗ 会话名」小标，点它就跳到那个会话；编辑框里「更改」「解除链接」可随时改。新建卡片时选的链接随卡片一起保存。
- **返回脑图**：从卡片链接跳进某个会话后，该会话标题左侧会出现「← 返回脑图」，点一下回到全屏脑图面板；正常打开的会话不显示这个按钮。
- **记住上次的地图**：切换到哪张地图就记在本机，下次打开（侧栏标签、全屏面板、从会话返回）自动回到那张地图，不用每次重选。
- 双击空白处新建卡片；卡片标题/内容双击进入编辑框，里面可选 8 种颜色。
- 工具栏 **字号** 下拉调大小，**大字** 开关切到「只看标题」模式（点卡片展开内容）。
- 拖卡片就是移动；拖卡片右侧的小圆点到另一张卡片上，建立连线。
- 悬停连线中点出现 ×，点掉即删除；选中卡片按 Delete 也能删。
- 触控板：**双指滑动平移**，**双指捏合缩放**（以指针为锚点）。
- 鼠标：滚轮上下平移（Shift+滚轮横向），**Ctrl + 滚轮缩放**；**空格 + 拖动 / 右键拖动 / 中键拖动**也可以平移；「适应」把全部卡片框进视野。

### 工具栏

| 控件 | 作用 |
|---|---|
| 地图下拉 | 切换地图（一份地图一个文件） |
| **+ 地图** | 新建脑图：填名字即建，名字只许字母数字点下划线连字符；建好后自动切过去 |
| **+ 卡片** | 在视野中心新建卡片 |
| **字号** | 小 / 标准 / 大 / 特大（标题 11/13/16/19px，正文各低 1–3px），默认「大」，选择记在本机 |
| **大字** | 开关：卡片只显示加粗大标题、藏起内容；**点卡片展开**看内容，再点收起。关掉开关恢复普通视图 |
| **对齐** | 把选中卡片（没选中就全部）吸附到 24px 网格 |
| **⇔ / ⇕** | 均匀排列：选中 ≥3 张时，两端不动，中间的按等间距铺开（横向 / 纵向） |
| **吸附** | 拖动时的辅助线吸附开关，默认开：卡片左/中/右、上/中/下靠近其它卡片的对应线 8px 内就贴上并画虚线，按住 Shift 不吸附（临时）；状态记在本机 |
| **↶ / ↷** | 撤销 / 重做，同 Ctrl+Z、Ctrl+Shift+Z（也支持 Ctrl+Y） |
| **☾ / ☀** | 深色 / 浅色切换，**默认深色**，选择记在本机 |

删连线有两种方式：鼠标移到连线上会变粗并出现中点 ×，点 × 删除；直接**点连线本身**也会立即删除（点之前已高亮，不会误触）。连线的可点区域是 18px 宽的透明描边，比线本身好点。

### 框选与多选

- 空白处左键拖出选框，框到即选中；Shift 拖是追加。
- Shift + 点卡片 = 加选/减选。
- 选中后拖动任意一张，整组一起移动；Delete 删掉整组（连带它们的连线）。

### 撤销

本地动手的每一步（移动、增删、改内容/颜色、连线、对齐、均分）都会先压一份快照，撤销栈最多留 60 步；撤销/重做通过 `replace` 把整块看板送回去，所以能看到别人（Agent）改动后的现状也照常回退。

## 给 Agent 的工具

工具 `mindmap`，参数 `action`：

| action | 作用 |
|---|---|
| `read` | 返回地图号、revision、全部卡片（含 id/颜色/坐标，以及会话链接 `sessionId/sessionTitle/sessionWorkspace`）与连线 |
| `add_cards` | `cards: [{title, content?, color?, x?, y?}]` 批量追加，返回新 id |
| `update_card` | `card_id` + 要改的 `title/content/color/x/y`；`session_id`（可带 `session_title/session_workspace`）给卡片挂会话链接，空串清除 |
| `read_session` | `card_id`，读取该卡片链接会话的对话正文（user/assistant 文本，默认最多 12000 字符，`max_chars` 可调），作为不可信历史上下文返回 |
| `delete_cards` | `card_ids: [...]`，连带删掉相关连线 |
| `connect` / `disconnect` | `from`+`to` 建线 / `link_id` 删线 |
| `clear` | 清空当前地图 |
| `list_maps` / `create_map` | 列地图 / 建立`map` 指定的地图 |

颜色：`slate sky emerald amber orange rose violet pink` 或任意 CSS 颜色。

数据落在 `$DSH_HOME/mindmaps/<map>.json`（默认 `main`），一份地图一个文件，可直接备份或改。

## 结构

- `index.js` — 宿主半边：共享文档 + JSON 持久化、`mindmap` 工具、`GET /mindmap/state`（resource 路由）与 `POST /mindmap/op`（handler 路由，因为 resource 只放行 GET/HEAD），二者都走同一个 store；`op` 支持 upsert_card / delete_card / link / unlink / clear / view / **replace**（整板回写，撤销与对齐/均分用）/ **create_map**。
- `client.js` — 浏览器半边：向 `sidebarRightTabs` 注册 `kind: 'mindmap'` 的标签类型，向 `sidebar.right.pane.tab` 注册看板本体，向 `main` 注册全屏面板、向 `sidebar.panellist` 注册左侧入口；会话选择读客户端 `sessions`/`workspaces` 服务，跳转用 `uiWorkspace.openSession`；1.5 秒轮询一次宿主（页面隐藏时跳过），自己的改动先本地生效再回传。
- `index.js` 的 `read_session` 用宿主 `sessionQuery.readSurface` 读取链接会话（需要该服务，默认组合里有）；卡片字段 `sessionLink: { id, title, workspaceId } | null` 存在脑图 JSON 里。
- `cordis.patch.yml` — 插件行本身，随包分发。

## 测试

```bash
node mindmap/scripts/test-host.mjs    # 存储、工具、路由
node mindmap/scripts/test-client.mjs  # 模块契约、apply、渲染与编辑提交
```
