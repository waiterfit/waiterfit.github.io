---
title: "十二条检索结果塞不进提示词，先删哪一条？"
categories: [大模型应用]
tags: [知识库, 上下文]
summary: "给一次问答列出 token 预算，再用反例检查裁剪是否丢掉关键条款。"
lesson: 8
---

检索能找齐证据后，我又给自己加了个限制。假设一个问答服务只能用 4096 个 token，既要装下问题和历史，也要给回答留地方。召回十二条材料，每条约 300 个 token。只看材料是 3600，似乎装得下，一加其他内容就超了。

<section class="contents" id="contents" aria-label="本篇目录">
<strong>本篇目录</strong>
<ol>
<li><a href="#part-1">先把账算清楚</a></li>
<li><a href="#part-2">分数最高的三段可能只回答了一半</a></li>
<li><a href="#part-3">进阶：把接收条件反过来写</a></li>
<li><a href="#part-4">我会故意让这个算法输一次</a></li>
<li><a href="#part-5">不同预算下的裁剪策略</a></li>
<li><a href="#part-6">预算从 1800 降到 900 后怎么选</a></li>
</ol>
</section>

<h2 id="part-1">先把账算清楚</h2>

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

<h2 id="part-2">分数最高的三段可能只回答了一半</h2>

假设前三段都讲续借，每段 600，第四段讲闭馆归还，要 450。按顺序放满，第二问一句材料都没留下。我先把问题拆成两个槽位，每个槽位挑一条能独立支撑回答的证据，再考虑填补背景。

<details class="primer" markdown="1">
<summary>基础补充 · token 预算与字符串长度</summary>

token 是模型处理文本的单位。同样的字符数可能对应不同的 token 数。演示里的成本是已知输入，真实应用需要按模型实际编码计算，并把消息格式与回答空间算进去。

</details>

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

<h2 id="part-3">进阶：把接收条件反过来写</h2>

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

<h2 id="part-4">我会故意让这个算法输一次</h2>

把预算降到 900，再给续借增加一段同样完整、只需 400 的短证据。贪心先拿 600，余下 300，归还那段塞不进去了。选 400 加 450 其实可以答全。这个例子让我重新想起背包问题，只是这次重复覆盖同一问的价值不能简单相加。

当子问题很少时，可以先列出每问的候选组合，优先选覆盖完整、总长度合适的那一组。实在装不下就分问回答，或明确指出缺哪条依据。回放时保存入选编号、淘汰原因和最终成本，才能解释一条已命中的证据后来去了哪里。

<h2 id="part-5">不同预算下的裁剪策略</h2>

| 裁剪方法 | 长处 | 代价 |
| --- | --- | --- |
| 按排名截断 | 最快得到固定长度 | 同一主题可能占满 |
| 每问先取一条 | 优先覆盖不同问题 | 可能错过较短的组合 |
| 枚举小规模组合 | 能发现 400 加 450 的解 | 候选变多时组合数增长快 |

<h2 id="part-6">预算从 1800 降到 900 后怎么选</h2>

正常预算下保留 A 和 D，还剩 750。预算缩小时，先确认短版续借证据也包含例外，再把它和归还地点一起打包。若短版丢掉预约限制，宁可拆成两次回答，也不能为了节省长度删掉会改变结论的条件。

~~~python
# 候选很少时，枚举每问各取一条的所有组合
from itertools import product
renew = [("长版", 600), ("短版", 400)]
returns = [("东门", 450)]
options = []
for a, b in product(renew, returns):
    cost = a[1] + b[1]
    if cost <= 900:
        options.append((cost, a[0], b[0]))
assert options == [(850, "短版", "东门")]
~~~
