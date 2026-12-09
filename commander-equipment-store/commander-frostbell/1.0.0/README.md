# 寒霜铃
主帅移速+5%。每24秒全图敌方当前在场战斗单位移速降低35%，持续3秒，可净化、无伤害、不影响主帅。
宿主 listBattleUnits() 提供稳定ID、team、hp、kind、inBattle；unitModifiers(unitId) 每步合并至战斗属性；modifiers() 提供静态属性；removeDebuff(unitId,statusId) 返回是否净化。tick(t) 单调战斗秒钟；drainEvents() 输出 cast/apply/dispel；dispose() 清理。