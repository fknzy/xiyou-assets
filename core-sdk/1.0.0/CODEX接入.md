# 西游巡阵 · 解耦版接入说明
核心 SDK 1.0.0，宿主协议 1.4.0，内容发布 1.0.0。核心只包含通用事件/结算、路由验证和模块注册，不包含任何角色、装备、强化技能配置或具体实现。
旧接口 /api/reinforcement-sdk/manifest 仍返回原兼容整包 1.5.0，固定旧地址不修改。新接入采用以下独立接口：
- GET /api/core-sdk/manifest 获取最新核心清单；固定 /api/core-sdk/1.0.0/manifest、/download、/docs。
- GET /api/skill-content/manifest 获取最新内容发布清单；固定 /api/skill-content/1.0.0/manifest。
- GET /api/skill-content/1.0.0/hero-routes 获得完整 110 英雄技能路由（无需下载 SDK）；单英雄 GET /api/skill-content/1.0.0/heroes/{heroId}/{heroVersion}/route。
- 英雄原始定义沿用 /api/content/heroes/{id}/{version}，使用 route.definitionSha256 校验原始响应。模型/特效/音频继续按资源 API 独立下载。
- 每个脚本（英雄、英雄装备、强化技能）均有独立 /api/skill-content/modules/{category}/{moduleId}/{moduleVersion}/manifest 及 /download，清单给出包 SHA256、bytes、entrypoint、export 和宿主协议。包内 module.json 与逐文件哈希；模块之间无需互相安装。
## 服务器接入
下载核心和需要的脚本包，按哈希及版本验证，审查代码后解压到游戏本地受控目录，静态 import 已审查模块。不要在游戏运行时直接 import HTTP 脚本或执行 JSON 中的代码。配置型英雄无需脚本包，仅取定义与路由；混合型由 planHeroDefinition 分出原生技能和脚本技能。
示例（路径由游戏端本地部署决定）：
```js
import {createRuntime,planHeroDefinition} from './core/index.mjs';
import {descriptor as reviewedHero} from './reviewed/timeweaver/index.mjs';
const registry = Object.freeze({[reviewedHero.id]:reviewedHero});
// route 和 definition 为从固定版本 API 获取、通过完整性与发布审核的 JSON。
const runtime = createRuntime({host,registry,heroPlans:{[definition.id]:route}});
const plan = planHeroDefinition(definition,{plan:route,modules:registry});
// nativeDefinition 交原游戏原生技能解析器；脚本实例由 attachHero 注册。
runtime.attachHero({definition,ownerId,plan:route});
// 装备同理，模块 descriptor 放进 registry 后调用 attachEquipment。
```
游戏服务端的宿主接口、伤害与状态权威仍不变。每局固定核心版本、内容发布版本及所有定义/模块/素材版本；旧对局重放使用原版本。发布新英雄/装备仅修改内容清单，新增独立版本文件，不需变更核心 SDK。若宿主能力确实需要扩展，另行升级宿主协议并协商游戏适配。主帅装备和对局强化继续使用各自既有契约。
