磐岩反震 · 独立强化技能 1.0.0
宿主使用世界格坐标，createEarthBulwark(rules)，cast(now,caster,units,host)，每帧 tick(now,caster,units,host)。caster.maxHp/attack/hp/team/id/x/y 必填。护盾初始20%最大生命，5秒。
伤害管线：已完成抗性和其他减伤、未扣血的伤害传入 receiveDamage(now,caster,damage,units,host)。必须由 host.applyHpDamage 同步扣除溢出部分、更新角色HP；不要再次扣整次伤害。护盾只累计真实吸收量；死亡检测在溢出后执行，致死则取消反震。护盾破裂或到期，仅累计吸收>0才触发反震。伤害=当前攻击*0.5+min(已吸收*0.4,当前攻击)。以结算瞬间自身位置为中心半径1.8格，敌方每名最多一次。host.damage 走游戏的正常伤害管线；modifiers(now,u).moveSpeedMultiplier 返回0.65或1，由宿主与其他移动状态合并。减速独立2秒。结束后开始15秒冷却，冷却倍率由 host.cooldownMultiplier 提供。宿主调用 onStart/onAbsorb/onEnd/onQuake/onSlow/onSlowEnd 可驱动独立动效、音效。
原游戏未修改，待 Codex 接入。
