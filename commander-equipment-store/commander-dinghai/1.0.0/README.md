# 主帅装备接入协议 1.0.0
独立于战斗英雄装备 SDK。服务端下载固定版本并校验，静态 import implementation.mjs。每个主帅只挂载一次本装备；主帅寻路算法无需重写。
- createCommanderRuntime({host,ownerId,team,startTime})：startTime 为对局时钟秒数；装备挂载后第一次释放20秒。
- tick(now)：每个对局时钟更新调用一次，时间单调。modifiers().commanderMoveSpeedMultiplier=1.1；卸下 dispose() 恢复1。
- host.listBattleUnits() 返回存活战斗单位快照 {id,team,kind,hp,alive,x,y,inBattle,immuneDisplacement}；不得混入棋子动画对象。
- host.backDirection(team) 返回归向敌方棋盘的单位向量，例如 {x:0,y:-1}，不要以客户端视角写死方向。
- host.pushUnit({unitId,from,direction,distance,duration,sourceId,castId}) 由宿主进行合法坐标、边界、障碍、占格、免控校验，提交实际目标位置并返回 {x,y} 或 null。逻辑移动与表现插值分离。这里不接触HP、棋子进度、召唤次数或普通装备触发。
- drainEvents() 消费 warning/sweep/impact，使用 visualEffects/audioTracks 的 assetId、soundId。sweep.affected 是实际位移单位及起止坐标。20秒为两次蓄势间隔，空场跳过，不补触发。0.45秒蓄势后取当时战场目标，每个ID一次；首领是否免位移由宿主标记。
- 预览是独立9×17示意棋盘，不替换原游戏的主帅寻路和召唤。
