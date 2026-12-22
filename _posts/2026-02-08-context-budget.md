---
title: "十二条检索结果塞不进提示词，先删哪一条？"
categories: [大模型应用]
tags: [知识库, 上下文]
summary: "给一次问答列出 token 预算，再用反例检查裁剪是否丢掉关键条款。"
lesson: 8
---

检索能找齐证据后，我又给自己加了个限制。假设一个问答服务只能用 4096 个 token，既要装下问题和历史，也要给回答留地方。召回十二条材料，每条约 300 个 token。只看材料是 3600，似乎装得下，一加其他内容就超了。

## 先把账算清楚

用一组演示数字。系统说明和工具定义占 720，用户问题和必要历史占 600，给输出预留 800，再留 176 处理消息包装和估算误差。最后能用于证据的正好是 1800。

token 是模型编码文本时用的单位。中文字符、标点、英文缩写都可能拆出不同数量。这里直接使用预先给定的成本，接到真实模型时，要用对应计数方式对最终拼好的消息再算一次，引用标签也算在内。

<figure class="lesson-chart">
<svg viewBox="0 0 600 251" role="img" aria-label="在这个示例里，能交给检索材料的预算只有 1800 个 token。" xmlns="http://www.w3.org/2000/svg">
<rect x="0" y="0" width="600" height="251" rx="7" fill="var(--panel)"/>
<text x="300" y="41" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">总预算 4096 tokens</text>
<rect x="25" y="71" width="94.6796875" height="54" rx="7" fill="var(--tint)"/>
<text x="73.33984375" y="105" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">720</text>
<rect x="121.6796875" y="71" width="78.56640625" height="54" rx="7" fill="var(--sun)"/>
<text x="161.962890625" y="105" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">600</text>
<rect x="202.24609375" y="71" width="239.69921875" height="54" rx="7" fill="var(--brand)"/>
<text x="323.095703125" y="105" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">1800</text>
<rect x="443.9453125" y="71" width="105.421875" height="54" rx="7" fill="var(--tint)"/>
<text x="497.65625" y="105" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">800</text>
<rect x="551.3671875" y="71" width="21.6328125" height="54" rx="7" fill="var(--sun)"/>
<text x="300" y="166" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">系统 720   +   历史与问题 600   +   证据 1800</text>
<text x="300" y="209" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">输出预留 800   +   余量 176</text>
</svg>
<figcaption>图 8 · 在这个示例里，能交给检索材料的预算只有 1800 个 token。</figcaption>
</figure>

## 分数最高的三段可能只回答了一半

假设前三段都讲续借，每段 600，第四段讲闭馆归还，要 450。按顺序放满，第二问一句材料都没留下。我先把问题拆成两个槽位，每个槽位挑一条能独立支撑回答的证据，再考虑填补背景。

| 参数 | 含义 | 是否必须传入 |
| --- | --- | --- |
| `rows` | 按优先级排列的（编号，主题，成本） | 必填 |
| `budget` | 本轮证据还能使用的 token 数 | 必填 |

### 把循环当成一本流水账

| 读到的材料 | 处理原因 | 剩余预算 |
| --- | --- | --- |
| A，续借 600 | 第一次遇到，收下 | 1200 |
| B，续借 600 | 已有续借，跳过 | 1200 |
| C，续借 600 | 同样跳过 | 1200 |
| D，归还 450 | 新主题，收下 | 750 |

~~~python
covered = {"续借"}   # 已经收下 A
remaining = 1200
topic, cost = "归还", 450
new_topic = topic not in covered
fits = cost <= remaining
if new_topic and fits:  # 两个条件都满足才扣款
    remaining -= cost
assert remaining == 750
~~~

### 进阶：把接收条件反过来写

上面检查「主题新，并且装得下」。下面先排除「主题重复，或者装不下」。`continue` 会跳过这一轮剩余的语句，直接看下一条。注意恰好剩 450 时也能放下 D，所以排除条件写大于，不能加等号。

~~~python
def select(rows, budget):
    picked, covered = [], set()
    for key, topic, cost in rows:
        # 跳过已经覆盖的主题和装不下的材料
        if topic in covered or cost > budget:
            continue
        picked.append(key)
        covered.add(topic)
        # 只为实际选中的材料扣除预算
        budget -= cost
    return picked, budget

rows = [("A", "续借", 600), ("B", "续借", 600),
        ("C", "续借", 600), ("D", "归还", 450)]
assert select(rows, 1800) == (["A", "D"], 750)
~~~

剩下 750 可以补一段真的有新增信息的例外，也可以留空。这里标签是人工给的，真实检索时，同一主题下可能还要分别保留适用对象、一般规则和例外。按大类粗暴去重会把前面切块时救回来的条件再删一次。

## 我会故意让这个算法输一次

把预算降到 900，再给续借增加一段同样完整、只需 400 的短证据。贪心先拿 600，余下 300，归还那段塞不进去了。选 400 加 450 其实可以答全。这个例子让我重新想起背包问题，只是这次重复覆盖同一问的价值不能简单相加。

当子问题很少时，可以先列出每问的候选组合，优先选覆盖完整、总长度合适的那一组。实在装不下就分问回答，或明确指出缺哪条依据。回放时保存入选编号、淘汰原因和最终成本，才能解释一条已命中的证据后来去了哪里。
