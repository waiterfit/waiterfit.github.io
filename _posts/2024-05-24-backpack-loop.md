---
title: "夜间批处理只有 6 小时，怎么选任务才能让收益最高？"
categories: [算法]
tags: [Python, 动态规划]
summary: "用 0/1 背包安排三项离线任务，查出同一任务被重复计算的原因。"
lesson: 2
---

夜里 0 点到 6 点，只有一台空闲机器。A 任务跑 4 小时能带来 7 分收益，B 和 C 各跑 3 小时、各得 5 分。三个任务互相独立，都只能跑一次，必须跑完才计分。怎么安排这个窗口？

第一反应是先挑收益最高的 A，剩下两小时却塞不进任何一项。为避免漏掉组合，我把“最多用 c 小时能得到多少收益”记成一张表。第一次压缩这张表时，程序居然把同一任务算了两遍。先用一本书把错误缩到最小。

<section class="contents" id="contents" aria-label="本篇目录">
<strong>本篇目录</strong>
<ol>
<li><a href="#part-1">把重复跑任务的问题缩成一本书</a></li>
<li><a href="#part-2">盯住容量 2 那一格</a></li>
<li><a href="#part-3">省掉一行，得保住旧值</a></li>
<li><a href="#part-4">进阶：一行数组怎样保住旧值</a></li>
<li><a href="#part-5">回到夜间任务，检查两个容量</a></li>
<li><a href="#part-6">这张表会丢掉什么</a></li>
<li><a href="#part-7">排班方法怎么选</a></li>
<li><a href="#part-8">把收益表交回夜班</a></li>
</ol>
</section>

<h2 id="part-1">把重复跑任务的问题缩成一本书</h2>

背包容量是 4，桌上只有一本重 2、价值 3 的书。程序算出的最大价值却是 6。这个例子小到可以排除选错物品的可能，问题只剩一个：同一本书是怎么被算了两次的？

<figure class="lesson-chart">
<svg viewBox="0 0 600 251" role="img" aria-label="容量 4 从旧行的容量 2 转移，只能加一次当前物品。" xmlns="http://www.w3.org/2000/svg">
<rect x="0" y="0" width="600" height="251" rx="7" fill="var(--panel)"/>
<rect x="22" y="14" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="65" y="42" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">容量</text>
<rect x="116" y="14" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="159" y="42" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">0</text>
<rect x="210" y="14" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="253" y="42" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">1</text>
<rect x="304" y="14" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="347" y="42" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">2</text>
<rect x="398" y="14" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="441" y="42" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">3</text>
<rect x="492" y="14" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="535" y="42" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">4</text>
<rect x="22" y="71" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="65" y="99" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">旧值</text>
<rect x="116" y="71" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="159" y="99" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">0</text>
<rect x="210" y="71" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="253" y="99" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">0</text>
<rect x="304" y="71" width="86" height="42" rx="7" fill="var(--brand)"/>
<text x="347" y="99" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">0</text>
<rect x="398" y="71" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="441" y="99" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">0</text>
<rect x="492" y="71" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="535" y="99" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">0</text>
<rect x="22" y="183" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="65" y="211" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">倒序</text>
<rect x="116" y="183" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="159" y="211" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">0</text>
<rect x="210" y="183" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="253" y="211" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">0</text>
<rect x="304" y="183" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="347" y="211" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">3</text>
<rect x="398" y="183" width="86" height="42" rx="7" fill="var(--tint)"/>
<text x="441" y="211" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">3</text>
<rect x="492" y="183" width="86" height="42" rx="7" fill="var(--brand)"/>
<text x="535" y="211" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">3</text>
<path d="M347 114 L535 181" stroke="var(--sun)" stroke-width="3" fill="none"/>
<text x="245" y="154" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">读取上一轮的 0，再加 3</text>
</svg>
<figcaption>图 2 · 容量 4 从旧行的容量 2 转移，只能加一次当前物品。</figcaption>
</figure>

<h2 id="part-2">盯住容量 2 那一格</h2>

用 `dp[c]` 表示容量不超过 c 时能拿到的最大价值。开始时五格都是零。如果按容量从小到大更新，会发生这三步。

1. 容量 2，拿空背包加一本书，得到 3。
2. 容量 3，从容量 1 转移过来，也得到 3。
3. 容量 4，读取刚改过的 `dp[2]`，再加 3，得到 6。

第三步读到的 3 里已经有这本书。要是把每件物品单独写成一行，就能看出容量 4 本来应该读上一行的容量 2。

<h2 id="part-3">省掉一行，得保住旧值</h2>

<details class="primer" markdown="1">
<summary>基础补充 · 状态转移和数组下标</summary>

容量 c 对应允许使用的时间，物品对应任务。dp[c] 是在这个时间限制下能拿到的最好分数。选择当前任务，就得先为它腾出 weight 小时，再查剩余时间对应的旧分数。

</details>

| 参数 | 含义 | 是否必须传入 |
| --- | --- | --- |
| `items` | 物品列表，每项是（重量，价值） | 必填 |
| `capacity` | 背包最多能装多重，非负整数 | 必填 |

### 先给旧表拍一张快照

假设只有一本书，重量 2，价值 3。把容量从 0 到 4 排开，先试试多花一行空间，始终从旧表取值。

~~~python
old = [0, 0, 0, 0, 0]
new = old.copy()  # 单独复制，否则改 new 也会改到 old
weight, value = 2, 3
for c in range(2, 5):  # 顺序处理容量 2、3、4
    skip = old[c]      # 不拿书
    take = old[c - weight] + value  # 拿书，先腾出重量
    new[c] = max(skip, take)
assert new == [0, 0, 3, 3, 3]
~~~

| 容量 c | 拿书之前读哪格 | 拿书后的价值 |
| --- | --- | --- |
| 2 | old[0] = 0 | 3 |
| 3 | old[1] = 0 | 3 |
| 4 | old[2] = 0 | 3 |

<h2 id="part-4">进阶：一行数组怎样保住旧值</h2>

去掉快照后，从容量 4 开始算。把实际数字代入 `range(capacity, weight - 1, -1)` 就是 `range(4, 1, -1)`。从 4 起步，每次减 1，到 1 之前停，依次得到 4、3、2。此时读容量 2 的旧值，写容量 4，二者不会打架。

~~~python
def pack(items, capacity):
    # 下标是容量，值是这个容量下能拿到的最大收益
    dp = [0] * (capacity + 1)
    for weight, value in items:
        # 从大到小更新，避免同一件物品被选两次
        for c in range(capacity, weight - 1, -1):
            # 比较不拿当前物品和拿它之后的总收益
            dp[c] = max(dp[c], dp[c - weight] + value)
    return dp[capacity]

assert pack([(2, 3)], 4) == 3
assert pack([(2, 3), (2, 3)], 4) == 6
~~~

倒着更新，先算容量 4，此时容量 2 还是零。等轮到容量 2，容量 4 已经算完了。第二本书真的出现时，外层循环才会再走一轮。

我喜欢把这两条断言放在一起。第一条防止同一件物品被重复选，第二条防止把两件属性一样的物品误当成一件。下次碰到一维动态规划，我会先问自己：这一格依赖的值，应该来自哪一轮？

<h2 id="part-5">回到夜间任务，检查两个容量</h2>

把 A、B、C 的耗时当作重量，收益当作价值。按每小时收益挑，A 的 1.75 也比另外两个的约 1.67 高。可把 B 和 C 排在一起能得到 10。

~~~python
# 每对数字依次表示耗时和收益
jobs = [(4, 7), (3, 5), (3, 5)]
assert pack(jobs, 6) == 10
assert pack(jobs, 5) == 7
assert pack(jobs, 0) == 0
~~~

处理完 A 和 B 时，容量 3 的旧值是 5，容量 6 的旧值是 7。轮到 C，比较跳过它的 7 和选它的 5 加 5，才第一次出现 10。把容量减到 5，组合装不下，最好的选择又变回 A。

<h2 id="part-6">这张表会丢掉什么</h2>

一维数组只保留最终收益。要把具体任务列出来，最容易复核的办法是先保留每轮完整的表，从最后一行往回走。若这一行比上一行同容量更好，就记录当前任务并扣掉它的耗时。平局时约定优先跳过，能得到一个最优方案。

还得注意单位。把小时换成秒，6 个容量格就变成 21600 个，循环次数也跟着涨。若任务有先后依赖、可并行运行或耗时不确定，上面这个模型就缺了必要条件。做题时给定的假设，放到排班里得一条条问回来。

<h2 id="part-7">排班方法怎么选</h2>

| 排班方案 | 本例结果 | 适用条件 |
| --- | --- | --- |
| 先选最大收益 | A，7 分 | 只能选一项时简单有效 |
| 枚举组合 | B 和 C，10 分 | 任务少，适合核对结果 |
| 倒序背包 | B 和 C 的总收益 10 | 时间可离散，任务较多 |

<h2 id="part-8">把收益表交回夜班</h2>

安排 B 从 0 点跑到 3 点，C 从 3 点跑到 6 点。这里顺序可换，因为没有依赖。若还要预留一小时维护，预算就从 6 降到 5，B 和 C 不能同时完成，改选 A。对 n 个任务、容量 W，倒序算法耗时 O(nW)，只存分数占 O(W) 空间。

~~~python
# 小任务集可以枚举所有组合，给动态规划当对照
from itertools import combinations
best = 0
for size in range(len(jobs) + 1):
    for group in combinations(jobs, size):
        hours = sum(h for h, points in group)
        if hours <= 6:
            best = max(best, sum(points for h, points in group))
assert best == pack(jobs, 6) == 10
~~~
