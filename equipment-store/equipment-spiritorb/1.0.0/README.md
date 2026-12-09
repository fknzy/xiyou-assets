# 聚灵珠 1.0.0
攻击力+10（由宿主静态属性一次应用）。每次佩戴者成功完成主动技能，按该次实际已支付的能量消耗 × 20% 请求返还，无额外冷却；由宿主统一能量增益函数限制上限，并返回实际增加量。取消、失败、非主动技能、无能量英雄、非正消耗、非所属角色都不返。合法完成 castId 只处理一次（包括取消和能量已满的终态）；先去重后请求能量，拒绝重复或重入。不产生新的施法事件，不触发普攻。小数精度由宿主一致处理。
实现通过 createSpiritorbDescriptor(def) 的 onSkillComplete(env,owner,event) 接收 SDK 事件，event 包含 kind='active'、successful=true、唯一 castId、ownerId、实际 energySpent；不可在技能开始/预扣费时调用，成功结束后同一模拟步调用。env.host.gainEnergy(owner,requested) 返回实得能量；只在实际增加>0 时发布 5个特效和两条纯音效 cue。原游戏不用远端执行任意脚本，应使用经过审核并固定版本的统一SDK。
