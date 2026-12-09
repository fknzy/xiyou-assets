# 反震甲 1.0.0
生命+180、护甲+15。实际受到敌方非装备、非转移生命伤害后，向伤害来源返还该次实际HP损失20%的魔法伤害，冷却2秒，不递归，致死不触发。
当前 SDK1.4.0 参考事件：onHealthChanged(env,u,{actual,packet}) 必须提供唯一 packet.id 和 sourceId；host.damage 结算魔法伤害；装备源/转移伤害排除。