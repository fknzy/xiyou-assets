雷狱连锁 · 独立强化技能 1.0.0
锁定宿主当前攻击目标，首次立即施加100%攻击力伤害。每0.23秒从上一个命中者的实际位置（死亡时最后位置）选2格内最近的存活敌人，排除所有本次已命中单位，最多4次跳转；每次伤害乘0.8。选距相同时按稳定ID排序。首击已在宿主普攻击距选敌，无额外限制。攻击力在释放时快照，目标移动时下一跳重新选敌；没有候选则结束，冷却从结束时启动12秒，倍率受宿主技能冷却属性影响。链条释放后不受施法者死亡影响。独立参考模块，宿主使用world-grid世界格，原游戏无需修改现有解析器，需由Codex接入独立机制。
cast(now,caster,target,units,host)，step(now,units,host)。unit至少有稳定id、team、x/y世界格、hp、attack；damage(target,amount,context)由宿主真实伤害流程结算，onStart、onHit(e)、onEnd回调驱动表现。onHit含准确source/target坐标快照、index、damage/time，播放bolt图集时令x=16和240的锚点对齐真实端点；其它资源为节点、落雷、残留雷纹、消散。仅纯游戏音效，无语音。 
