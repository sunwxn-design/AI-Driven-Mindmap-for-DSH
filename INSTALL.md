# 脑图插件（DSH）· 分享包

这个压缩包是给 DSH 用的「脑图」插件，外加两张已经画好的脑图。

## 里面有什么

- `mindmap/`：插件本体 `@local/mindmap`（宿主的 `mindmap` 工具 + 右侧边栏看板 + 左侧全屏入口，含深浅主题、字号、大字模式、框选、撤销、吸附、均匀排列、多地图、卡片↔会话链接）
- `mindmap/maps/`：随包分享的脑图（main、map-1），安装时导入
- `mindmap/scripts/`：自测与验收脚本

## 给 Agent 的安装步骤

下面用 `<包目录>` 表示解压后的这个文件夹的绝对路径。

1. **解压**到任意目录。
2. **装插件**（两条路，优先 A）：
   - **A. 用 `plugin_manager`**：调用 `install_bundle`，`target` 填 `<包目录>/mindmap` 的绝对路径（会弹审批）。它负责把这个 bundle 装进当前 profile，插件随之出现在 Plugins 列表并启用。
   - **B. 兜底脚本**：`node <包目录>/mindmap/install.mjs`。脚本自动找 DSH profile（多个 profile 时加 `--profile 名字`），把插件链接/复制进 profile 的 `node_modules/@local/mindmap`，并在 profile 的 `cordis.patch.yml` 里加一行 insert。
3. **导入脑图**（选 A 时必须跑；选 B 时第 2 步已经顺带做了——除非你用了 `--no-maps`）：
   ```bash
   node <包目录>/mindmap/install.mjs --maps-only
   ```
   脑图会进入 `$DSH_HOME/mindmaps`（默认 `~/.dsh/mindmaps`，Windows 是 `%USERPROFILE%\.dsh\mindmaps`）。**不会覆盖同名的已有脑图**：遇到重名会改名成 `xxx-shared.json`。想强制覆盖加 `--overwrite-maps`。
   没有 node 的话，手工把 `mindmap/maps/` 里的 `main.json`、`map-1.json` 复制到 `$DSH_HOME/mindmaps/` 也行（同名就换个名字，比如 `main-shared.json`）。
4. **让用户重载/重启 DSH**，然后看右侧边栏的 **+**（指南页）里的「脑图」卡片，或左侧面板列表里的「脑图」（全屏）；点开就是看板。Agent 侧的工具叫 `mindmap`（支持 `read_session` 读卡片链接的会话）。
5. **验收**（可选）：
   ```bash
   node <包目录>/mindmap/scripts/verify-live.mjs http://127.0.0.1:<DSH 的 Web 端口>
   ```
   看到 `LIVE CHECKS PASSED` 即读写都通。端口看 DSH 窗口地址栏（形如 `http://127.0.0.1:5xxxx`）。

## 卸载

- 用 `plugin_manager` 装的：在 Plugins 里卸载 `@local/mindmap`（或让 Agent 移除）。
- 用脚本装的：`node <包目录>/mindmap/install.mjs --remove`。两种方式都不会删 `$DSH_HOME/mindmaps` 里的脑图文件。

## 注意

- 需要带 Web UI 的 DSH（桌面版或 Web 版）；纯 headless 没有右侧边栏。
- 插件不联网，数据只在本机 `$DSH_HOME/mindmaps` 下，一张图一个 JSON。
- 脑图内容会原样分享出去——发给别人前确认地图里没有不想外传的内容。
