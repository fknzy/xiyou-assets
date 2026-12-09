莲灯续命 · 独立强化技能
世界格坐标，施法时从4格内存活友方英雄（含施法者）按最低血量比例、距离、稳定ID排序，灯固定在其当时位置，不跟随目标；5秒内每秒（含结束时）生成1瓣。每瓣重选灯1.6格内最低血量比例未满血友方英雄，按施法时攻击力×0.35治疗，封顶最大HP。未用花瓣最多积存3枚，下一脉冲至多用3枚积存+1枚新生；治疗被宿主阻止仍消耗当枚。灯到期消散且余瓣丢弃，开始16秒CD，允许冷却缩减；不耗能量。施法者死亡后已建立的灯仍存在，不复活任何单位。
宿主接口 createLotusSanctum(config)；cast(now,caster,units,host)，step(now,units,host)（每帧）。单位需要稳定id、x/y、team、hp/maxHp、attack及isHero，或通过host.isHero(unit)判断真实英雄；普通棋子/召唤物排除，不能把unit列表中的所有单位默认为英雄。host.heal须同步写回目标实际HP并封顶，随后才能依据最新血量重新选择。可接onStart/onPulse/onPetal/onEnd，event.from/to可驱动真实花瓣飞行特效，实际治疗在脉冲结算，表现动画不改变结算时机。host.cooldownMultiplier返回冷却乘数。
原游戏未修改；需要宿主接入。
