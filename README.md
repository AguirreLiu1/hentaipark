# hentaipark

HentaiPark 第三方站点源仓库。当前收录两个**不抓第三方站点**的样例插件，用来打通「索引 → 安装 → 列表 → 详情 → 阅读/看图」的完整链路。

## 内容

| key | 类型 | 说明 |
|---|---|---|
| `demo_novel` | novel | 小说样例：`feed` / `search` / `detail` / `textChapter` |
| `demo_comic` | comic | 漫画样例：`feed`（含 `items` 与 `sections` 两种返回）/ `detail`（多章 + 单章两种形态）/ `chapter`（图片页数组） |

两个插件的正文与页数据全部写死在脚本里，不发任何网络请求；`demo_comic` 的 3 张示例图片放在 `samples/`，通过不可变 tag 地址引用。

## 结构

```
index.json            仓库索引，App 读取的唯一入口
demo.js               小说样例插件（key demo_novel）
demo_comic.js         漫画样例插件（key demo_comic）
samples/*.png         demo_comic 的示例页图片
tools/make-index.mjs  扫描脚本、补条目、重算 sha256、写回索引
tools/verify.mjs      静态校验 + --live 线上校验
tools/preview.mjs     node:vm 造 Park 桩，本地逐个调用接口做结构断言
tools/publish.ps1     一条命令走完 生成 → 校验 → 推送 → 打 tag → purge → 线上校验
```

## 插件形态（踩过的坑）

- 脚本必须是 **IIFE 或顶层直接 `Park.register({...})`**，不能用 `export default`（ESM 在 App 里不执行）
- `.js` 放在**仓库根目录**，不要放 `sources/` 子目录
- 列表条目**必须带 `url`**，否则会被 App 按 `domains` 校验丢弃
- 同一个 `key` 若存在 `removed=true` 的残留记录，App 会判「已是最新版本」，必须换 key
- 改了脚本必须同时升 `version`，否则 App 认为没有更新

## 开发流程

```powershell
# 1. 写入或修改根目录的 xxx.js（改脚本必须同时升 version）
# 2. 本地预演接口结构
node tools/preview.mjs demo_comic.js
# 3. 重算索引
node tools/make-index.mjs
# 4. 静态校验
node tools/verify.mjs
# 5. 一条命令完成推送、打 tag、清缓存、线上校验
pwsh tools/publish.ps1 -Tag v0.5.0 -Message "add demo_comic"
```

## 导入地址

把下面任意一条填进 App 的「添加站点」：

| 方式 | 地址 |
|---|---|
| jsDelivr 固定版本（推荐） | `https://cdn.jsdelivr.net/gh/AguirreLiu1/hentaipark@v0.5.0/index.json` |
| jsDelivr 分支 | `https://cdn.jsdelivr.net/gh/AguirreLiu1/hentaipark@main/index.json` |
| GitHub Raw | `https://raw.githubusercontent.com/AguirreLiu1/hentaipark/main/index.json` |

## 注意

- 仓库为 public，任何提交都将永久可被检索，禁止提交 Cookie、Token、抓包日志
- jsDelivr 单文件上限 20 MB；分支引用缓存 12 小时（purge 命中率不稳定），tag 与 commit 永久缓存
- 排查来源问题优先用 tag 地址，不要用 `@main`
- 内容合法性由仓库维护者自行负责
