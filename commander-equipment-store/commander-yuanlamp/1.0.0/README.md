# 聚元灯 1.0.0
召唤攻击+6%。每第5次正常棋盘召唤，为该新单位额外增加20初始能量，受能量上限约束；无能量单位跳过并保留充能，复制体不计。
host.gainInitialEnergy({unitId,amount,ownerId,summonId})->实际增量；onSummon(e)仅正常棋盘成功召唤，source:board,copy:false,successful:true；unit须提供energy/maxEnergy。每5次正常召唤时对当前有能量单位执行，否则保持充满。