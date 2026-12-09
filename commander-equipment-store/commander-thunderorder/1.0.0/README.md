# 惊雷令
召唤攻击+8%。每22秒为己方当时所有在场战斗单位提供30%攻速，持续4秒；后入场不补。
宿主 listBattleUnits() 提供稳定ID、team、hp、kind、inBattle；unitModifiers(unitId) 每步合并至战斗属性；modifiers() 提供静态属性；removeDebuff(unitId,statusId) 返回是否净化。tick(t) 单调战斗秒钟；drainEvents() 输出 cast/apply/dispel；dispose() 清理。