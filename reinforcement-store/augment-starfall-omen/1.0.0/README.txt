星陨预兆 · 独立强化技能 1.0.0
自动选择5格内可覆盖最多活着敌人的半径1.5格圆心（单位中心；圆心范围5格，外沿可覆盖更远敌人）。候选以敌方圆的交点及施法范围圆交点求取最大覆盖数；相同总数优先核心覆盖，再以中心性、坐标稳定决胜。固定落点预警1.2秒，之后对半径1.5格内实际所在敌人造成180%释放时快照攻击力，中心0.6格额外70%（250%总计）。友方、死亡单位不受影响；已离开者躲避成功，后来进入者仍受伤，施法者死后已预警陨星仍落下。结算后冷却14秒，乘宿主技能冷却倍率。
宿主使用world-grid世界格坐标，cast(now,caster,units,host)、step(now,units,host)，host.damage实际结算。onStart(cast,caster,time)含固定center和预期数，按warning 36帧1.2s播放；末0.4s动态陨星向center下降；onImpact(cast,results,time)含实际目标、core、damage和point，独立播放impact、core、crater以及SFX。onEnd(cast,time,readyAt)更新冷却。原游戏未改，Codex需接入机制。
