---
title: "检索命中了，答案为什么还少半句？"
categories: [RAG]
tags: [知识库, 评测]
summary: "给同一道问题记两笔分数，区分找到相关段落和找齐回答所需的证据。"
lesson: 7
---

沿用图书馆的例子，这次把信息分放在两页。借阅规则写着「已被预约的图书不能续借」，归还指南写着「闭馆后可投至东门还书箱」。

读者问：「书被预约了，能续借吗？我下班时已经闭馆了，该去哪儿还？」

## 一次命中掩盖了什么

假设检索前三名依次是预约限制、续借操作截图、普通借期说明。按「前三条里至少有一条相关」来打分，这题过了。可读者下班后仍然不知道往哪儿走。

我会给这道题留一张很小的答案卡，列出两个独立的证据点。

1. 借阅规则中的预约限制，支持「不能续借」。
2. 归还指南中的闭馆安排，支持「去东门还书箱」。

这次检索覆盖了 1/2，整题没有找齐。如果把第三条换成闭馆安排，覆盖才变成 2/2。两次检索的首次命中排名完全一样。

<figure class="lesson-chart">
<svg viewBox="0 0 600 251" role="img" aria-label="保留预约限制，换入闭馆地点，才能回答两个问题。" xmlns="http://www.w3.org/2000/svg">
<rect x="0" y="0" width="600" height="251" rx="7" fill="var(--panel)"/>
<rect x="22" y="22" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="88.5" y="50" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">前三条</text>
<rect x="163" y="22" width="133" height="42" rx="7" fill="var(--brand)"/>
<text x="229.5" y="50" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">预约限制</text>
<rect x="304" y="22" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="370.5" y="50" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">操作截图</text>
<rect x="445" y="22" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="511.5" y="50" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">借期说明</text>
<text x="300" y="98" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">命中相关段落，覆盖 1 / 2</text>
<path d="M50 122 L550 122" stroke="var(--sun)" stroke-width="3" fill="none"/>
<rect x="22" y="148" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="88.5" y="176" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">替换后</text>
<rect x="163" y="148" width="133" height="42" rx="7" fill="var(--brand)"/>
<text x="229.5" y="176" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">预约限制</text>
<rect x="304" y="148" width="133" height="42" rx="7" fill="var(--tint)"/>
<text x="370.5" y="176" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">操作截图</text>
<rect x="445" y="148" width="133" height="42" rx="7" fill="var(--brand)"/>
<text x="511.5" y="176" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">闭馆地点</text>
<text x="300" y="226" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">两个问题都有出处，覆盖 2 / 2</text>
</svg>
<figcaption>图 7 · 保留预约限制，换入闭馆地点，才能回答两个问题。</figcaption>
</figure>

## 从哪一步开始修

先把候选列表拉长来看。如果归还指南排第八，说明它进了候选池，可以试试重排。如果候选池里压根没有它，我会把原问题拆成「被预约后能否续借」和「闭馆后还书地点」分别检索，再合并去重。重排只能改变已有候选的次序。

还有第三种情况：两段都进了最终上下文，回答却只提续借。这时把相同的两段直接交给模型，要求逐问作答，看看漏答能否复现。

保存这张答案卡时，我会记下手册版本、章节和原句。下次换切块方式，片段编号可能全变了，仍然可以对照原句复查。

## 让评测脚本认得「缺了哪一半」

把两处证据记成稳定的编号，先手工标出每个片段实际支持哪些结论。下面的空集合代表它虽然和主题相关，却没有提供这道题需要的信息。

| 名称 | 含义 | 如何提供 |
| --- | --- | --- |
| `keys` | 按顺序取回的片段编号 | 必填 |
| `gold` | 完整回答需要的全部证据点 | 函数外准备 |
| `support` | 每个片段能够证明的结论 | 函数外准备 |

### 从两张清单算出缺口

~~~python
required = {"预约限制", "闭馆地点"}
found = {"预约限制", "普通借期"}
matched = required & found  # 两边都有的才算命中
missing = required - found  # 需要但没有找到的部分
assert matched == {"预约限制"}
assert missing == {"闭馆地点"}
assert len(matched) / len(required) == 0.5
~~~

找到了两条信息，为什么只给一半分？普通借期没有回答这道题，直接用找到的条数除以所需条数会错算成满分。这里用普通除法保留 0.5，换成双斜线就会变成 0。

### 进阶：让函数一次返回两个答案

从空集合开始，依次把每个编号支持的结论加进去。遇到重复结论，集合大小不变。最后用逗号把覆盖率和缺失集合打包返回。运行完下面这段后，可以写 `rate, missing = evaluate("abc")`，两个变量依次接到 0.5 和只包含闭馆地点的集合。

~~~python
gold = {"预约限制", "闭馆地点"}
support = {"a": {"预约限制"}, "b": set(),
           "c": set(), "d": {"闭馆地点"}}

def evaluate(keys):
    seen = set()
    for key in keys:
        # 合并证据集合，同一个结论只算一次
        seen.update(support[key])
    # 交集用来算覆盖率，差集列出缺少的证据
    return len(gold & seen) / len(gold), gold - seen

assert evaluate("abc") == (0.5, {"闭馆地点"})
assert evaluate("aad") == (1.0, set())
assert evaluate("") == (0.0, gold)
~~~

特意测一下 aad。前两条重复出现，不能把同一事实算成两份贡献。如果改成 aaa，哪怕三个位置都和预约有关，覆盖依旧只有一半。

## 单独留一组本来就答不了的问题

再问一句「东门还书箱晚上几点清空？」目前的两页资料都没提时间。这种题没有可以要求检索器找回的正确段落，硬套上面那个分母就成了除以零。我会把它放进单独一组，检查回复能否诚实说明资料不足，有没有凭空补出一个时间。

最后给每个失败样本留一行记录：原始问题、期望证据、候选列表、最终送入模型的片段和回答。候选缺失、截断丢失、生成漏答是三个不同的修复入口。有了这一行，下一次换检索策略时就能做同题对照。
