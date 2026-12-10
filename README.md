# 西游巡阵资源服务 / Xiyou Assets

这是西游巡阵的独立、只读资源仓库，不依赖生产环境或私有服务。游戏核心和 MCP 对战服务独立维护。本版只收录传统神话角色及筛选后的项目资源。游戏仓库：[xiyou-xunzhen](https://github.com/fknzy/xiyou-xunzhen)。

Standalone read-only resource service  for Xiyou. The game engine and MCP battle server live in a separate repository. This curated release excludes modern crossover characters and private production content.

## 启动 / Start

任选一种实现，两者共用同一套资源文件、版本、HTTP API 和哈希，不需要同时启动。

Choose either implementation. Both serve the same data, versions, HTTP API and hashes. Do not run both on the same port.

### Node.js（与游戏统一运行环境 / same runtime as the game）

需要 Node.js 22+；只依赖一个 ZIP 读取库（yauzl），使用原生异步 zlib 解压。无需 Python。

Requires Node.js 22+ and a single direct ZIP-reader dependency (yauzl); native asynchronous zlib handles decompression. Python is not required.

```sh
npm ci
npm start
# 可选 / Optional: npm start -- --host 127.0.0.1 --port 8765
```

### Python（无第三方依赖 / no external dependencies）

需要 Python **3.10+**，仅使用标准库。Requires Python 3.10+; standard library only.

```sh
python3 -B model_server.py --host 127.0.0.1 --port 8765
```

打开 http://127.0.0.1:8765/ 预览 29 位候选英雄。服务默认只监听本机；若与其他设备进行测试，自行选择可信网络及监听地址。该版本只有公开读取接口，**没有管理写接口**，不用于直接暴露互联网。游戏需选择带分离技能目录的接入方式，并将资源服务配置指向上述地址。可以使用 `--data-root /path/to/another/reviewed/resource-set` 读取另一套相同结构且已审阅的数据。

Open the address above for the catalogue. Default binding is local only. This server provides read-only access; it does not expose production authoring/admin routes and is not designed as an internet-facing deployment. Point the game's split-content loader at this base URL. The separate game repository can also use its own self-contained starter resources.

## 资源版本 / Resources

| 类别 / Type | 数量 / Count |
|---|---:|
| 神话英雄 / Mythology heroes | 29 |
| 脚本英雄 / Scripted heroes | 6 |
| 普通装备 / Equipment | 22 |
| 独立强化技能 / Reinforcement skills | 23 |
| 主帅装备 / Commander equipment | 12 |
| 普通强化 / Augment effects | 5 |
| 背景 / Backgrounds | 13 |
| 技能模块 / Reviewed modules | 51 |

候选技能发布号 `1.0.15`（独立于私有全量版本）；核心 SDK `1.0.0`，宿主协议 `1.4.0`。保留每个英雄、原始 JSON、脚本和资源文件的固定版本与 SHA-256。不会将所有英雄打入核心 SDK，也不提供含第三方角色的旧式整包 SDK。

Curated release `1.0.15`, core SDK `1.0.0`, host protocol `1.4.0`. Existing versioned definitions and packages preserve exact bytes and hashes. The legacy bundled SDK is intentionally absent; use split-content routes.

## API

- GET `/api/health`
- GET `/api/content/manifest`：全量或 `?q=孙悟空&limit=10`，支持 `nextCursor`；目录条目附带源英雄定义中的 `role`（存在时），客户端可直接按职业分类，无需逐个请求详情。
- GET `/api/content/heroes/{id}/{version}` 与 `/detail`
- GET `/api/models/{id}/{version}`、`/sprite.png`、`/download`
- GET `/api/core-sdk/manifest`
- GET `/api/skill-content/manifest`：本次发布入口，提供固定英雄路由、模块、资源引用
- GET `/api/skill-content/1.0.15/hero-routes`、`/assets`
- GET `/api/equipment/manifest`、`/api/reinforcements/manifest`
- GET `/api/commander-equipment/manifest`、`/api/commander-sdk/manifest`
- GET `/api/augment-effects/manifest`、`/api/backgrounds/manifest`、`/api/audio/manifest`

固定资源可校验 ETag 和 SHA-256；目录支持 ETag 条件请求。更新时使用新版本而不是覆盖已发布字节。旧式批量下载与作者后台不在候选范围内。HTTP GET/HEAD and versioned immutable resource references are supported; bulk downloads and authoring/admin tools are deliberately omitted.

## 验收 / Verify

```sh
npm test                   # Node.js
python3 -B tools/verify.py  # Python (optional)
```

两个验证器均在独立随机本机端口真实读取分离目录、分页、每个英雄定义及全部引用文件的 SHA-256 和字节数；不访问其他服务，也不改原生产目录。资源图片和音频如果已在同一固定版本 ZIP 中逐字节存在，则只存一份，由 `packed_assets.json` 定位。读取时验证哈希，不解压或覆盖已有文件。配置 JSON 仍可单独阅读。若要创作新版本，先从对应 ZIP 中提取素材到独立工作区，生成新版本并重新验证。

Both verifiers launch a temporary loopback HTTP server and checks catalogue pagination, hero definitions, SHA-256 and file lengths. Identical duplicate media live only in their immutable ZIP package; the packed index records member locations and hashes. No extraction or write is needed on startup.

## 许可证与来源 / Licence and provenance

代码使用 [MIT](LICENSE)，项目原创素材使用 [CC BY 4.0](ASSET-LICENSE.md)。参见 [PROVENANCE.md](PROVENANCE.md) 了解筛选范围与仍未完成的逐项来源审阅。

See the provenance record. The project grants licences only for rights it holds; neither licence guarantees third-party clearance.

The bundled core SDK download is its original fixed 1.0.0 package. The game repository owns any later host/game-rule implementations (including profession awakening); this resource release does not silently change the older SDK bytes.
