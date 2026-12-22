---
title: "搜「闭馆后还书」和搜 E17，为什么要用两种办法？"
categories: [RAG]
tags: [混合检索, Python]
summary: "把关键词和语义检索各排一次名，再用十几行 Python 合并两张榜单。"
lesson: 6
---

只按关键词查找有个麻烦。手册写「夜间归还」，读者搜「闭馆后还书」，按原词求交就可能两手空空。可一旦读者问「还书机显示 E17 怎么办」，我又舍不得丢掉它。E17 和 E71 只差两个数字的位置，处理说明却可能完全不同。

我给模拟知识库添了三张卡。A 写「夜间归还请用东门还书箱」，B 写「E17 表示投递口卡住，请联系值班员」，C 写「自助还书机操作指南」。这次读者问的是「闭馆后还书机报 E17，找谁？」

## 两张榜单各有什么偏好

关键词一路保留错误码，排出 B、C。另一路把问题和卡片编码为向量，按语义相近程度排出 A、B、C。这里的名次是为了手算构造的样例，没有拿真实模型跑分。

如果直接加两路原始分数，一路的量纲可能压过另一路。我先用只看名次的倒数排名融合，也就是 RRF。每张卡在某一路排第 r，就给它加上 1 / (k + r)，没出现记零。为了心算方便，先让 k 等于 2。

<figure class="lesson-chart">
<svg viewBox="0 0 600 251" role="img" aria-label="两路排名如何变成三张卡片的融合分数。" xmlns="http://www.w3.org/2000/svg">
<rect x="0" y="0" width="600" height="251" rx="7" fill="var(--panel)"/>
<rect x="22" y="14" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="88.5" y="42" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">关键词</text>
<rect x="163" y="14" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="229.5" y="42" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">B · 1</text>
<rect x="304" y="14" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="370.5" y="42" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">C · 2</text>
<rect x="445" y="14" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="511.5" y="42" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">缺失</text>
<rect x="22" y="66" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="88.5" y="94" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">语义</text>
<rect x="163" y="66" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="229.5" y="94" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">B · 2</text>
<rect x="304" y="66" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="370.5" y="94" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">C · 3</text>
<rect x="445" y="66" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="511.5" y="94" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">A · 1</text>
<text x="300" y="154" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">每路贡献 1 / (2 + 名次)，缺失记零</text>
<rect x="22" y="184" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="88.5" y="212" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">融合</text>
<rect x="163" y="184" width="133" height="42" rx="7" fill="var(--brand)"/>
<text x="229.5" y="212" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">B · 0.583</text>
<rect x="304" y="184" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="370.5" y="212" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">C · 0.450</text>
<rect x="445" y="184" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="511.5" y="212" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">A · 0.333</text>
</svg>
<figcaption>图 6 · 两路排名如何变成三张卡片的融合分数。</figcaption>
</figure>

## 拿纸算一遍再写代码

B 在两边分别排第一和第二，得到 1/3 加 1/4，约 0.583。C 得到 1/4 加 1/5，等于 0.45。A 只有一个第一名，得到约 0.333。顺序变成 B、C、A。

| 参数 | 含义 | 是否必须传入 |
| --- | --- | --- |
| `lists` | 多份从前到后排列的检索结果 | 必填 |
| `k` | 加在名次上的数，越大则相邻名次的相对差距越小 | 可省略，默认 2 |

### 先只替 B 算一次分

~~~python
k = 2
first = 1 / (k + 1)    # B 在第一张榜排第 1
second = 1 / (k + 2)   # B 在第二张榜排第 2
score = first + second
assert round(score, 3) == 0.583
~~~

这里一定要保留小数。若误写成 `1 // 3` 和 `1 // 4`，两项都会变成 0，排名信息就没了。把 k 改成 8，前两名的贡献从 1/3 和 1/4 变为 1/9 和 1/10，第一名相对第二名的优势也缩小了。

### 进阶：把榜单、名次、分数连起来

输入 "BBC" 先去重得到 B、C，再用 `enumerate(..., 1)` 配成 (1, B)、(2, C)。累加完两张榜后，排序键 `(-scores[x], x)` 先比较负分数，所以高分排前面，同分再按编号排。示例里每个编号只有一个字符，多字符编号要传列表，例如 `[["B12", "C03"], ["A01", "B12"]]`。

~~~python
from collections import defaultdict

def fuse(lists, k=2):
    # 新卡片从零分开始，k 省略时取 2
    scores = defaultdict(float)
    for ranking in lists:
        # 每路先去重，再从第 1 名开始编号
        for rank, key in enumerate(dict.fromkeys(ranking), 1):
            scores[key] += 1 / (k + rank)
    # 负号让高分排在前面，同分时按编号升序
    return sorted(scores, key=lambda x: (-scores[x], x))

assert fuse(["BC", "ABC"]) == ["B", "C", "A"]
assert fuse(["BBC", "ABC"]) == ["B", "C", "A"]
~~~

用同一个卡片编号合并，才能认出两条路找到了同一段。每路先去重，避免重复结果自己给自己投票。分数相同时按编号排序，让测试可复现。

## 第一名答对了，第三名还要不要留

若读者只问联系谁，B 已经足够。若又问「那我今晚能往哪儿还」，截取前两条就会丢掉 A。两路都提到了 C，却没有哪一句指南真正回答第二问。

可以先保留三条，交给重排器逐条对照问题，再检查每个子问题是否有证据。候选越多，逐条比较的成本也越高。要决定该留多少条，得拿一批问题测一测。

留个小实验：把两张榜单改成只有 B 和只有 A，会出现平局。按编号打破平局很稳定，却未必符合业务需要。这正是下一篇要把「找到一条」和「找齐证据」分开算的原因。
