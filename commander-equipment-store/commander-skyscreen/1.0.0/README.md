# 天幕伞
召唤生命+6%。每25秒为己方在场战斗单位施加最大生命10%护盾，持续4秒；后入场不补，同源护盾替换不叠加。
宿主 listBattleUnits(time) 返回该模拟时刻在场单位，addShield({unitId,amount,duration,startAt,expiresAt,sourceId,castId,shieldId,stackMode}) 原子设置同源唯一护盾，expiresAt 到期删除，不改变生命值，按伤害消耗；返回false代表未成功。宿主逐步调用 tick 并按当前时刻历史状态捕获目标；本模块不补后入场单位。
资源按固定版本引用，纯模拟时钟。