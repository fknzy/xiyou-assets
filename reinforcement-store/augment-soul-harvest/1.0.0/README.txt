噬魂收割 · 独立强化技能
cast(now,caster,currentEnemy,units,host)尝试选择低于25%生命、4格内的存活敌方英雄（只接受宿主明确hero事实；host.isHero(u)或u.isHero；普通棋子和召唤物应分别设置isOrdinary/isSummon）。当前符合者优先，否则选择血量比例最低者，平局依实际血量、稳定ID。无有效目标不消耗冷却。
蓄力0.65秒，保存施法者攻击力快照。宿主step(now,host)结算时必须用实体的实时世界格位置/血量，目标仍存活、敌对且4格内才命中；若期间生命恢复到25%以上仍可命中，因为阈值只限制选敌时。伤害140%攻击力+min(已损生命10%,攻击力80%)，已损生命用结算时实际血量计算。宿主host.damage(target,total,{type:'soul-harvest',source,castId,base,bonus,time})必须真实结算，模块以结算后HP<=0判定真正击杀才返还50%冷却。正常16秒，从结算时间开始，乘host.cooldownMultiplier；目标逃离/已死或施法者死亡取消，不重选，正常冷却。
所有生命、伤害、位置来自宿主；模块不修改原游戏。地图坐标按世界格传入。
