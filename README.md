# hentaipark

HentaiPark 第三方站点源仓库。当前为空骨架，只包含索引与校验工具，尚未收录任何站点。

## 结构

```
index.json            仓库索引，App 读取的唯一入口
sources/*.js          每个站点一个脚本（尚未添加）
tools/make-index.mjs  扫描脚本、补条目、重算 sha256、写回索引
tools/verify.mjs      静态校验 + --live 线上校验
```

## 开发流程

```powershell
# 1. 写入或修改 sources/xxx.js（改脚本必须同时升 version）
# 2. 重算索引
node tools/make-index.mjs
# 3. 静态校验
node tools/verify.mjs
# 4. 提交推送
git add . ; git commit -m "update sources" ; git push
# 5. 清 CDN 缓存（@main 分支最长缓存 12 小时）
Invoke-RestMethod 'https://purge.jsdelivr.net/gh/AguirreLiu1/hentaipark@main/index.json'
# 6. 线上校验
node tools/verify.mjs --live --base=https://cdn.jsdelivr.net/gh/AguirreLiu1/hentaipark@main/
```

## 导入地址

把下面任意一条填进 App 的「添加站点」：

| 方式 | 地址 |
|---|---|
| jsDelivr（推荐） | `https://cdn.jsdelivr.net/gh/AguirreLiu1/hentaipark@main/index.json` |
| jsDelivr 固定版本 | `https://cdn.jsdelivr.net/gh/AguirreLiu1/hentaipark@v1.0.0/index.json` |
| GitHub Raw | `https://raw.githubusercontent.com/AguirreLiu1/hentaipark/main/index.json` |

## 注意

- 仓库为 public，任何提交都将永久可被检索，禁止提交 Cookie、Token、抓包日志
- jsDelivr 单文件上限 20 MB；分支引用缓存 12 小时，tag 与 commit 永久缓存
- 内容合法性由仓库维护者自行负责
