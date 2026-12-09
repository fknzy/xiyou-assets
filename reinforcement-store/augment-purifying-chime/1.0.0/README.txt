净世清音 · 独立强化技能
宿主调用cast(now,caster,units,host)。以4格内（含自身）负面状态最多且净化范围内存在有效可驱散状态的友方真英雄为中心，中心1.8格内每名友方真英雄按最早到期时间最多解除2项可驱散状态。已到期、不可驱散、敌人、普通棋子、召唤物均排除；可驱散状态须标记dispellable===true。并列依次比较血比、距离、ID。getDebuffs(u)返回当前负面状态列表，removeDebuff(u,d)仅成功移除时返回true；heal(u,amount,meta)回传实际恢复量，amount=25%攻击力且已夹至剩余可治疗HP，宿主可进一步处理治疗限制。只有实际至少解除一项才触发0.6秒演出和结束后的14秒冷却；step(now,host)按帧推进，读取技能冷却倍率。机制在释放瞬间结算，演出可独立播放，不推迟净化。
特效以center坐标绘制wave，bell稍抬高，cleanse/heal/notes跟随成功净化的目标。音频只含合成音效。node --test implementation.test.mjs验证机制。原游戏须由宿主独立接入。
