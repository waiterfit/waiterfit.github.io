---
title: "换了提示词，怎么知道旧问题有没有被改坏？"
categories: [大模型应用]
tags: [评测, 回归测试]
summary: "把漏答、金额翻倍和重复建单变成可重放的测试，追踪平均分背后的退步。"
lesson: 12
---

问答、抽取、查数、建单都能跑了。现在想把提示词缩短一点。新版本回答看起来更利落，拿几道熟悉的问题随手试试，好像可以上线。可我最担心的恰好是没被抽到的那一道。

我决定把前面踩过的坑整理成一套小考卷。每题都要能回答两个问题：怎样复现，怎样判断它又坏了。

<section class="contents" id="contents" aria-label="本篇目录">
<strong>本篇目录</strong>
<ol>
<li><a href="#part-1">先定四条能检查的结果</a></li>
<li><a href="#part-2">两版同分也值得停下来</a></li>
<li><a href="#part-3">进阶：看懂方括号里的循环</a></li>
<li><a href="#part-4">失败记录里要留下什么</a></li>
<li><a href="#part-5">为什么不能只看平均分</a></li>
<li><a href="#part-6">给这次改动一个明确的决定</a></li>
</ol>
</section>

<h2 id="part-1">先定四条能检查的结果</h2>

- 图书馆问答给出已预约、闭馆两个条件。答案要同时包含不可续借和东门还书箱，并且两处引用都能支撑对应结论。
- 小票抽取输入单价 38 元、数量 2、实付 76 元，输出的实付必须等于 7600 分。
- 问数样本有两张订单、三条图书明细，结果应为 150 元。另加同价订单，再算一遍应为 250 元。
- 工单服务用模拟实现，第一次成功后丢掉响应，重复请求最终只能查到一张单。

这里不比较整段回答的字面一致性。「东门有还书箱」和「请投到东门还书箱」可以都算对。金额和建单次数却不允许靠语气判断。

<figure class="lesson-chart">
<svg viewBox="0 0 600 251" role="img" aria-label="两次通过率相同，失败的用例却变了。" xmlns="http://www.w3.org/2000/svg">
<rect x="0" y="0" width="600" height="251" rx="7" fill="var(--panel)"/>
<rect x="22" y="16" width="104.8" height="42" rx="7" fill="var(--tint)"/>
<text x="74.4" y="44" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">版本</text>
<rect x="134.8" y="16" width="104.8" height="42" rx="7" fill="var(--tint)"/>
<text x="187.20000000000002" y="44" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">问答</text>
<rect x="247.6" y="16" width="104.8" height="42" rx="7" fill="var(--tint)"/>
<text x="300" y="44" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">小票</text>
<rect x="360.4" y="16" width="104.8" height="42" rx="7" fill="var(--tint)"/>
<text x="412.79999999999995" y="44" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">问数</text>
<rect x="473.2" y="16" width="104.8" height="42" rx="7" fill="var(--tint)"/>
<text x="525.6" y="44" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">工单</text>
<rect x="22" y="73" width="104.8" height="42" rx="7" fill="var(--tint)"/>
<text x="74.4" y="101" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">旧版</text>
<rect x="134.8" y="73" width="104.8" height="42" rx="7" fill="var(--tint)"/>
<text x="187.20000000000002" y="101" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">失败</text>
<rect x="247.6" y="73" width="104.8" height="42" rx="7" fill="var(--brand)"/>
<text x="300" y="101" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">通过</text>
<rect x="360.4" y="73" width="104.8" height="42" rx="7" fill="var(--brand)"/>
<text x="412.79999999999995" y="101" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">通过</text>
<rect x="473.2" y="73" width="104.8" height="42" rx="7" fill="var(--brand)"/>
<text x="525.6" y="101" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">通过</text>
<rect x="22" y="130" width="104.8" height="42" rx="7" fill="var(--tint)"/>
<text x="74.4" y="158" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">新版</text>
<rect x="134.8" y="130" width="104.8" height="42" rx="7" fill="var(--brand)"/>
<text x="187.20000000000002" y="158" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">通过</text>
<rect x="247.6" y="130" width="104.8" height="42" rx="7" fill="var(--brand)"/>
<text x="300" y="158" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">通过</text>
<rect x="360.4" y="130" width="104.8" height="42" rx="7" fill="var(--brand)"/>
<text x="412.79999999999995" y="158" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">通过</text>
<rect x="473.2" y="130" width="104.8" height="42" rx="7" fill="var(--tint)"/>
<text x="525.6" y="158" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">失败</text>
<text x="300" y="218" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">同为 3 / 4，工单用例从通过变成失败</text>
</svg>
<figcaption>图 12 · 两次通过率相同，失败的用例却变了。</figcaption>
</figure>

<h2 id="part-2">两版同分也值得停下来</h2>

下面用两组手工构造的通过记录演示报告怎么读。真实运行时，这些布尔值应该由检查器或人工复核给出。

<details class="primer" markdown="1">
<summary>基础补充 · 通过率、修复数和退步数</summary>

通过率只统计有多少题通过。修复与退步要用同一道题的新旧结果逐一比较。两批题名不同，先列出新增和缺失项，再单独比较共同样本。

</details>

| 变量 | 含义 | 用途 |
| --- | --- | --- |
| `old` | 旧版每道题是否通过 | 按题名查布尔值 |
| `new` | 新版同一批题的结果 | 题名必须与旧版一致 |
| `fixed` | 旧版失败、新版通过的题 | 输出列表 |
| `broken` | 旧版通过、新版失败的题 | 输出列表 |

### 同一道题的四种走向

| 旧版 | 新版 | 放进哪个列表 |
| --- | --- | --- |
| False | True | fixed，修好了 |
| True | False | broken，退步了 |
| True | True | 都通过，不放入 |
| False | False | 仍失败，另行跟踪 |

先挑两道发生变化的题，逐个判断。遍历字典时，循环变量拿到的是键，这里就是题名。

~~~python
before = {"问答": False, "工单": True}
after = {"问答": True, "工单": False}
repaired = []
for name in before:
    failed_before = not before[name]  # 旧版没通过
    passed_now = after[name]          # 新版通过
    if failed_before and passed_now:
        repaired.append(name)
assert repaired == ["问答"]
~~~

<h2 id="part-3">进阶：看懂方括号里的循环</h2>

把下面的 `[k for k in old if not old[k] and new[k]]` 从中间读起。先看 for，逐个拿题名。再看 if，筛选旧版失败且新版通过的题。最后看最左边的 k，把符合条件的题名放进列表。这就是列表推导式。末尾用 sum 统计时，True 按 1、False 按 0 相加。

~~~python
old = {"问答": False, "小票": True, "问数": True, "工单": True}
new = {"问答": True, "小票": True, "问数": True, "工单": False}
# 先确认两次跑的是同一批题
assert old.keys() == new.keys()
# 旧版失败、新版通过的题
fixed = [k for k in old if not old[k] and new[k]]
# 旧版通过、新版失败的题
broken = [k for k in old if old[k] and not new[k]]
assert sum(old.values()) == sum(new.values()) == 3
assert fixed == ["问答"] and broken == ["工单"]
~~~

两版都是 75%，可新版本拿一次重复建单换回了一次完整回答。对这个例子，我会先暂停写入功能的更新，查清楚第二次请求有没有沿用原操作编号。纯阅读的问答改动能否独立上线，取决于两条链路能不能分开部署。

<h2 id="part-4">失败记录里要留下什么</h2>

我会给每次运行保存用例编号、资料版本、模型和提示版本、选中的证据编号、脱敏后的工具参数和最终判定。若同一道题偶尔才错，就在固定输入下多跑几次，逐次记结果。一次恰好答对说明不了波动范围。

四题只够做冒烟检查。接下来每次发现新问题，先把它缩到能复现的最小样本，确认旧版本确实会失败，再把修复和测试一起留下。另留一批不参与日常调参的题，定期检验有没有只学会这张考卷。

<h2 id="part-5">为什么不能只看平均分</h2>

| 上线判断 | 看到的结果 | 容易忽略 |
| --- | --- | --- |
| 只比平均分 | 两版都是 75% | 失败类型变了 |
| 比较每题变化 | 修好问答，损坏工单 | 故障严重程度不同 |
| 关键写入单独验收 | 重复建单会阻止发布 | 还要回查失败原因 |

<h2 id="part-6">给这次改动一个明确的决定</h2>

在这组模拟结果里，暂缓发布会写工单的版本。先检查重复确认时的操作编号，修复后重放丢响应、同编号重试和房号冲突三条路径。即使总分回升，也要单独确认后台只有一张工单。下面把这个决定写成检查条件。

~~~python
# 只要关键用例没有明确通过，就暂缓写入功能
def ready(results):
    return results.get("工单") is True

assert not ready(new)
assert not ready({})  # 漏跑也不能放行
assert ready(dict(new, 工单=True))  # 仅说明这一项已通过
~~~
