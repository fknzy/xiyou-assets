# 流光轮
主帅移速+6%。每15秒自动获得额外40个百分点移速，持续2.5秒；逐格移动，不跳过格子，不额外激活。
宿主每步 tick，modifiers().commanderMoveSpeedMultiplier 为当前总倍率1.06/1.46；distanceForInterval(from,to,baseSpeed) 对跨释放或结束边界精确积分，宿主在路线中逐格消费距离，每格只有一次正常激活，禁止传送或额外激活。
资源按固定版本引用，纯模拟时钟。