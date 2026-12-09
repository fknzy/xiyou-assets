# 西游巡阵 · 主帅装备独立 SDK 1.0.0
主帅不执行攻击；其职责是沿宿主的棋盘算法走格、录入合法进度及召唤。模块不重写路径、主帅规则或游戏战斗核心。游戏服务端静态导入本版本 SDK，根据目录和清单校验 SHA256，固定每局装备 ID/版本；不要远程 eval JS。
```js
import {createCommanderEquipmentRuntime} from './index.mjs'
const rt=createCommanderEquipmentRuntime({host,ownerId:'player1',team:0,startTime:0,equipment:[{id:'commander-soulflag',version:'1.0.0'}]})
rt.tick(matchTimeSeconds)
```
- onTileStep({ownerId,team,source:'board',copy:false,successful:true,legal:true,stepId,tileId,time})：真实合法踩格完成后；先执行原格进度，再发送事件。额外进度走宿主正常激活管线，source='commander-equipment' 不反馈踩格事件。额外进度产生的正常棋盘单位可以作为 board 召唤单独上报一次，不能重用 ID。
- onCycleCompleted({ownerId,team,source:'board',copy:false,successful:true,cycleId,time})：实际完成整个合法巡阵周期时发一次。不要按计时器或渲染帧推测。主帅运动依据 modifiers().commanderMoveSpeedMultiplier，速度变更不能跳格或丢失真实踩格事件。
- onSummon({ownerId,team,source:'board',copy:false,successful:true,summonId,time,unit:{id,heroId,maxHp,hp,attack,energy,maxEnergy,hasEnergy,x,y,...}})：宿主真实完成一次棋盘战斗单位创建后。事件 ID 按实际单位唯一且不可复用；复制体标记 copy:true,source:'commander-equipment'，绝不累计任何正常召唤装备进度。
- modifiers() 为主帅及未来正常召唤面板的乘数/加值，按装备乘积合成不同来源乘数、flat相加；主帅速度每帧用；召唤生命/攻击/护甲在创建单位时一次应用，不重复应用于已存在单位。招魂幡复制体70%基于已应用召唤增益的最终原单位面板，不再次乘上面板增益。
- unitModifiers(unitId) 返回在场战斗单位的瞬时攻速、移速、伤害减免乘数。与英雄SDK的自身加成共同按宿主既定数学顺序结算；removeDebuff(unitId,statusId) 可转发净化，状态ID以各模块README为准。
- host.isProductionActive(ownerId,team,now) 建议必实现，游戏生产截止后跳过棋盘/召唤事件；全图战术仍随对局时间，直到对局结束 dispose()。宿主必须对每次实际 spawnCopy/addTileProgress 再校验容量、边界、生产截止及唯一 ID。合法格子和目标归属由游戏服务端决定。
- host.listBattleUnits(now?) 获取当前已入场单位 {id,team,kind,hp,maxHp,alive,inBattle,x,y,immuneDisplacement,...}；排除主帅、建筑、待战斗位置。host.backDirection(team) 返回朝敌方棋盘单位向量。host.pushUnit(request) 提交合法位移并返回实际落点。host.healUnit(request) 返回实际治疗数字或对象。host.grantShield(request) 和 host.addShield(request) 由宿主负责持续、吸收、到期及同名替换，精确入参见装备README，建议映射到同一个基础护盾函数；grantShield 返回实际数值/对象，addShield 返回false代表失败。host.spawnCopy(request) 同步提交继承同英雄的复制体并返回对象或null。host.addTileProgress(request) 走正常进度管线，返回成功结果或false。host.gainInitialEnergy(request) 返回实际初始能量增加数值，钳制到上限。
- rt.drainEvents() 返回素材命名空间 commander-equipment、equipmentId、version、assetId、soundId 与业务详情。图集/声音读取 assets.json 固定版本。API: /api/commander-sdk/1.0.0/manifest,/download,/docs,/assets。每件的精确宿主契约随 equipment/<id>/README.md。
- 只在服务端真实对局调用；客户端只呈现事件，不独自计算或决定召唤。生产事件与时间确定性由宿主确保，粗粒度时间跳跃不要省略历史召唤、位移及周期。
