# BP Gap

一个给《英雄联盟》玩家用的选人助手。选人时自动跟进双方阵容，结合自己的英雄池，说明每个候选的优势和风险。

**当前阶段**　产品设计与技术验证。详见[第一版方案和验收场景](docs/plan.md)。

### 选人时看什么

- 按当前位置和本人熟练度展示候选，随预选、禁用、锁定更新。
- 每个候选先给一个关键理由和一个风险，再展开查看对位、配合、阵容与个人表现。
- 允许手动纠正摇摆位，失去连接时提示最后更新时间。

### 开发顺序

1. 先用可重放的选人场景验证排序变化，确认何时应该改变推荐。
2. 验证本机读取、断线恢复与选人结束自动收起。
3. 接入个人战绩和按版本聚合的对位、配合数据，展示来源及样本量。
4. 在实际客户端验证端到端延迟、显示位置和换位处理。

BP Gap is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
