幽影换位 · 独立强化技能
以自身4格范围内、生命低于50%的最低血比其他友方真英雄为目标；施法者自身至少50%血量。需要宿主 isHero 排除普通棋子、召唤物；宿主 canSwap(caster,target,casterDestination,targetDestination) 必须验证双方落点合法及整个交换路径没有不可穿越区域，互相原位置不应视为普通占用冲突。swapPositions(caster,target,casterDestination,targetDestination) 必须以原子操作成功（返回true）或不做任何位置更改返回false。参考默认宿主仅支持无障碍世界格环境，实际地图要传入接口。
cast开始0.4秒双向位移演出，但实际坐标只在step到达结束时原子交换一次。再次验证双方存活、血量、距离、合法性；失败无冷却。交换后两秒内查询modifiers(now,unit)，被救者damageTakenMultiplier=.65、施法者=.8；按宿主其他减伤叠加规则结算。保护死亡/到期消失，交换完成后的18秒冷却读取技能冷却倍率。
视觉：depart双起点、trail按两者实际路径长度拉伸旋转、shadow/rescued由两端相向移动0.4秒，arrive在最终两处坐标，guardcaster/guardtarget分别跟随双方；impact是试击/减伤演出。无语音。node --test implementation.test.mjs验证机制。不修改原游戏。
