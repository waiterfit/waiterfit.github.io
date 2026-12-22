---
title: "模型返回了合法 JSON，金额却多了一个零"
categories: [大模型应用]
tags: [结构化输出, 数据校验]
summary: "拿一张示例小票做三次检查，看看哪些错误能被程序发现。"
lesson: 9
---

把这行小票文字交给模型抽取：咖啡豆，单价 38 元，数量 2，实付 76 元。

下面三个字段依次是单价（分）、数量和实付（分）。JSON 本身不支持注释，所以把说明写在这里。

~~~json
{"unit_fen": 3800, "qty": 2, "paid_fen": 76000}
~~~

字段齐全，金额用分表示，三个值都是正整数。可把最后一个数换回元，就会发现两包咖啡豆花了 760 元。

<figure class="lesson-chart">
<svg viewBox="0 0 600 251" role="img" aria-label="抽取值和独立计算的实付相差十倍。" xmlns="http://www.w3.org/2000/svg">
<rect x="0" y="0" width="600" height="251" rx="7" fill="var(--panel)"/>
<text x="300" y="39" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">小票原文 · 38 元 × 2，实付 76 元</text>
<rect x="20" y="64" width="156" height="42" rx="7" fill="var(--tint)"/>
<text x="98" y="92" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">3800 分</text>
<text x="192" y="92" fill="var(--brand)" text-anchor="middle" font-size="24" font-weight="600">→</text>
<rect x="208" y="64" width="156" height="42" rx="7" fill="var(--tint)"/>
<text x="286" y="92" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">数量 2</text>
<text x="380" y="92" fill="var(--brand)" text-anchor="middle" font-size="24" font-weight="600">→</text>
<rect x="396" y="64" width="156" height="42" rx="7" fill="var(--brand)"/>
<text x="474" y="92" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">7600 分</text>

<text x="300" y="144" fill="var(--ink)" text-anchor="middle" font-size="27" font-weight="600">≠</text>
<rect x="107" y="161" width="386" height="42" rx="7" fill="var(--brand)"/>
<text x="300" y="189" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">抽取值 76000 分 · 需复核</text>
</svg>
<figcaption>图 9 · 抽取值和独立计算的实付相差十倍。</figcaption>
</figure>

<section class="contents" id="contents" aria-label="本篇目录">
<strong>本篇目录</strong>
<ol>
<li><a href="#part-1">先约定这张票怎么算</a></li>
<li><a href="#part-2">进阶：为什么把类型检查写在前面</a></li>
<li><a href="#part-3">给数字留一条回去的路</a></li>
<li><a href="#part-4">怎样避免把小数点再弄错一次</a></li>
<li><a href="#part-5">给失败安排一个明确去处</a></li>
<li><a href="#part-6">三道校验各自能发现什么</a></li>
<li><a href="#part-7">让原始小票走完校验流程</a></li>
</ol>
</section>

<h2 id="part-1">先约定这张票怎么算</h2>

这里只处理单一商品、无折扣、无其他费用的小票。限定范围之后，才有一条足够明确的关系可以写进程序。

<details class="primer" markdown="1">
<summary>基础补充 · 为什么金额都换成分</summary>

38 元和 3800 分代表同一金额。先约定单价与实付都以整数分记账，数量单独保存。字段名里的 fen 就是在提醒读者不要把元直接填进去。

</details>

| 名称 | 含义 | 如何提供 |
| --- | --- | --- |
| `receipt` | 一张小票的字典 | check 必填 |
| `unit_fen` | 单价，单位为分 | 字典字段 |
| `qty` | 购买件数 | 字典字段 |
| `paid_fen` | 实付金额，单位为分 | 字典字段 |
| `raw` | 例如 "76.00" 的金额文本 | to_fen 必填 |

### 把字典里的数字取出来算一次

~~~python
ticket = {"unit_fen": 3800, "qty": 2, "paid_fen": 76000}
unit = ticket["unit_fen"]   # 3800 分
quantity = ticket["qty"]   # 两包
expected = unit * quantity
actual = ticket["paid_fen"]
assert expected == 7600
assert actual - expected == 68400  # 多出 684 元
~~~

如果小票没有 qty，直接用方括号取值会触发 KeyError。改用 `ticket.get("qty")`，缺失时会得到 None，程序可以指出究竟哪个字段要复核。

<h2 id="part-2">进阶：为什么把类型检查写在前面</h2>

`or` 左边成立时，Python 会直接跳过右边。遇到 None，左边已经判断出它不是整数，就不用再拿它和 0 比较。这种执行方式叫短路求值。把两个条件颠倒，遇到缺失字段反而可能在给出提示前就报错。

~~~python
def check(receipt):
    for key in ("unit_fen", "qty", "paid_fen"):
        value = receipt.get(key)
        # 拒绝缺失值、布尔值和非正整数
        if type(value) is not int or value <= 0:
            return "请复核字段 " + key
    # 单价和实付都用分计算，避免单位混用
    if receipt["unit_fen"] * receipt["qty"] != receipt["paid_fen"]:
        return "请复核单价、数量和实付"
    return "算术一致"
~~~

我特意把最后的返回值写成「算术一致」。把单价也多写一个零，单价 380 元乘以 2 正好是 760 元，这段代码就会放行。

<h2 id="part-3">给数字留一条回去的路</h2>

抽取时可以让模型同时给出实付对应的原文片段，例如「实付 76 元」。程序先在输入里定位这段文字，再独立完成元到分的换算，与抽取值比较。找不到原文或同一页有多张票时，把相关区域交给人复核。

如果输入来自 OCR，文字本身也可能错。这时保留原图位置就很有用。最后再给测试集加一张「满 70 减 10」的小票：它应该转去处理优惠的流程，不能被上面的等式误判为抽取失败。

<h2 id="part-4">怎样避免把小数点再弄错一次</h2>

如果原文写的是 76.00 元，我希望转换结果始终是整数分。这里先限定只接收非负、最多两位小数的普通金额文本。遇到三位小数、货币符号或模糊字符，进入复核，不在这一步擅自舍入。

~~~python
import re

def to_fen(raw):
    # 只允许整数或一到两位小数，异常格式交给人复核
    if not re.fullmatch(r"[0-9]+(?:\.[0-9]{1,2})?", raw):
        raise ValueError("金额格式待复核")
    # 按小数点拆开，没有小数点时 cents 是空字符串
    yuan, _, cents = raw.partition(".")
    # 小数部分右侧补零，例如 5 角写成 50 分
    return int(yuan) * 100 + int(cents.ljust(2, "0"))

assert to_fen("76") == 7600
assert to_fen("76.0") == 7600
assert to_fen("0.09") == 9
~~~

我喜欢用 0.09 做测试，因为把小数部分先转成数字再补零，很容易把 09 当成 9 角。这里先在字符串右边补齐两位，再转成整数。转换器允许零，前面那张只接受正金额的示例小票仍然可以在业务层拒绝零。

<h2 id="part-5">给失败安排一个明确去处</h2>

一张票如果连结构都没返回完整，先留在待解析队列。如果只是实付金额和原文对不上，复核页面就把对应区域和候选值摆在一起。若识别到优惠券，交给支持折扣的校验逻辑。把这些情况混成一个「解析失败」会让人反复重传同一张清楚的票。

我会额外留一张同时印着「应付 76.00」和「实付 66.00」的样本。两个数字都能在原文找到，只有标签和数值一起定位，才知道抽取的是哪一项。

<h2 id="part-6">三道校验各自能发现什么</h2>

| 核对层次 | 能抓住的问题 | 仍会漏掉的情况 |
| --- | --- | --- |
| 结构检查 | 缺少数量或类型错误 | 多了一个零 |
| 算术检查 | 单价乘数量与实付不一致 | 单价与总额同时放大 |
| 原文定位 | 应付和实付混用 | 原图本身模糊 |

<h2 id="part-7">让原始小票走完校验流程</h2>

把原文的 76 元独立换成 7600 分，与抽取值 76000 分对照。此时先标记复核，别直接覆盖原结果。复核人确认实付字段后，再计算单价乘数量。下面把这两条判断写成能重复跑的检查。

~~~python
# 原始结果先拦截，另存复核后的新记录
assert ticket["paid_fen"] != to_fen("76.00")
assert "复核" in check(ticket)
reviewed = dict(ticket, paid_fen=to_fen("76.00"))
assert check(reviewed) == "算术一致"
~~~
