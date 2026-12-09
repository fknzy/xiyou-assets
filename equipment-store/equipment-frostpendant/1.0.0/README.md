# 霜锋佩 1.0.0
攻击+12。主动技能成功完成后4秒攻速+25个百分点，触发即开始8秒冷却；零消耗技能可触发，失败、取消、重复ID不计。
当前 SDK1.4.0 参考事件：onSkillComplete(env,owner,event) 成功主动完成、castId 唯一；modifiers(env,u) 攻速动态加成。