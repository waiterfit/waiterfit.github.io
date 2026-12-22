---
title: "背包里只有一件物品，怎么装出了两件？"
categories: [算法]
tags: [Python, 动态规划]
summary: "拿一件重 2、价值 3 的物品，追踪一维背包里被提前改写的状态。"
lesson: 2
---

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

## 盯住容量 2 那一格

用 `dp[c]` 表示容量不超过 c 时能拿到的最大价值。开始时五格都是零。如果按容量从小到大更新，会发生这三步。

1. 容量 2，拿空背包加一本书，得到 3。
2. 容量 3，从容量 1 转移过来，也得到 3。
3. 容量 4，读取刚改过的 `dp[2]`，再加 3，得到 6。

第三步读到的 3 里已经有这本书。要是把每件物品单独写成一行，就能看出容量 4 本来应该读上一行的容量 2。

## 省掉一行，得保住旧值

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

## 试着给离线任务排一次夜班

同样的递推可以搬到一个小调度问题里。夜里只有 6 小时，三个独立任务 A、B、C 分别耗时 4、3、3 小时，完成收益分别为 7、5、5。任务最多跑一次，中途停下没有收益，机器一次只能处理一个任务。

如果先挑单个收益最高的 A，剩下两小时什么都做不了。按每小时收益挑，A 的 1.75 也比另外两个的约 1.67 高。可把 B 和 C 排在一起能得到 10。

~~~python
# 每对数字依次表示耗时和收益
jobs = [(4, 7), (3, 5), (3, 5)]
assert pack(jobs, 6) == 10
assert pack(jobs, 5) == 7
assert pack(jobs, 0) == 0
~~~

处理完 A 和 B 时，容量 3 的旧值是 5，容量 6 的旧值是 7。轮到 C，比较跳过它的 7 和选它的 5 加 5，才第一次出现 10。把容量减到 5，组合装不下，最好的选择又变回 A。

## 这张表会丢掉什么

一维数组只保留最终收益。要把具体任务列出来，最容易复核的办法是先保留每轮完整的表，从最后一行往回走。若这一行比上一行同容量更好，就记录当前任务并扣掉它的耗时。平局时约定优先跳过，能得到一个最优方案。

还得注意单位。把小时换成秒，6 个容量格就变成 21600 个，循环次数也跟着涨。若任务有先后依赖、可并行运行或耗时不确定，上面这个模型就缺了必要条件。做题时给定的假设，放到排班里得一条条问回来。
