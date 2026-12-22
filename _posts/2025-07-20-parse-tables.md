---
title: "借阅手册写着 14 天，知识库为什么答成了 3 天？"
categories: [RAG]
tags: [知识库, 文档解析]
summary: "排查表格解析中的列错位，用表头、单位和页码把答案追溯到原表。"
lesson: 4
---

把文件导入流程理顺后，我想把图书馆的借阅手册做成一个能回答问题的小知识库。RAG 可以拆成两件事理解：先从资料里检索证据，再让模型依据证据组织回答。我先把模型放到一边，看看第一步交出去的材料够不够用。

读者问「校外读者能借几天？」我手上的模拟手册第 7 页有张表，第一行是校内读者，能借 10 册、30 天。第二行是校外读者，能借 3 册、14 天。

<figure class="lesson-chart">
<svg viewBox="0 0 600 251" role="img" aria-label="读表时把行标题、列标题和单位一起带走。" xmlns="http://www.w3.org/2000/svg">
<rect x="0" y="0" width="600" height="251" rx="7" fill="var(--panel)"/>
<rect x="22" y="17" width="180" height="42" rx="7" fill="var(--tint)"/>
<text x="112" y="45" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">对象</text>
<rect x="210" y="17" width="180" height="42" rx="7" fill="var(--tint)"/>
<text x="300" y="45" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">上限（册）</text>
<rect x="398" y="17" width="180" height="42" rx="7" fill="var(--tint)"/>
<text x="488" y="45" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">借期（天）</text>
<rect x="22" y="68" width="180" height="42" rx="7" fill="var(--tint)"/>
<text x="112" y="96" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">校内</text>
<rect x="210" y="68" width="180" height="42" rx="7" fill="var(--tint)"/>
<text x="300" y="96" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">10</text>
<rect x="398" y="68" width="180" height="42" rx="7" fill="var(--tint)"/>
<text x="488" y="96" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">30</text>
<rect x="22" y="119" width="180" height="42" rx="7" fill="var(--brand)"/>
<text x="112" y="147" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">校外</text>
<rect x="210" y="119" width="180" height="42" rx="7" fill="var(--tint)"/>
<text x="300" y="147" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">3</text>
<rect x="398" y="119" width="180" height="42" rx="7" fill="var(--brand)"/>
<text x="488" y="147" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">14</text>
<path d="M110 162 L205 195" stroke="var(--sun)" stroke-width="3" fill="none"/>
<path d="M490 162 L395 195" stroke="var(--sun)" stroke-width="3" fill="none"/>
<rect x="95" y="195" width="410" height="42" rx="7" fill="var(--brand)"/>
<text x="300" y="223" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">校外读者最多借 3 册，借期 14 天</text>
</svg>
<figcaption>图 4 · 读表时把行标题、列标题和单位一起带走。</figcaption>
</figure>

<section class="contents" id="contents" aria-label="本篇目录">
<strong>本篇目录</strong>
<ol>
<li><a href="#part-1">拿掉格子，试着把表读回来</a></li>
<li><a href="#part-2">留两份表示，各做一件事</a></li>
<li><a href="#part-3">进阶：一次拆出三列</a></li>
<li><a href="#part-4">一个故意能通过校验的错误</a></li>
<li><a href="#part-5">该把表格保存成什么样</a></li>
<li><a href="#part-6">让校外读者的问题重新跑一遍</a></li>
</ol>
</section>

<h2 id="part-1">拿掉格子，试着把表读回来</h2>

假设提取程序按列读出「校内 校外 10 3 30 14」，另一个程序按行读出「校内 10 30 校外 3 14」。两份结果都一个数字没少，第一份却很容易把校外和 10 连在一起。第二份稍好，可如果表头留在上一页，3 到底指天数还是册数？

我给自己定了一个验收办法。随机抽走一行，交给一个看不到原表的人。只凭这一行，能否答出谁、什么指标、多少、单位是什么？如果不能，先别急着算向量。

<h2 id="part-2">留两份表示，各做一件事</h2>

结构化的行方便程序校验和计算，带语义的句子方便检索。两份表示共用同一个来源定位。下面假定表头和单元格已经正确配对，演示从这一刻开始怎么处理。

<details class="primer" markdown="1">
<summary>基础补充 · 表头、单位和行号各管什么</summary>

一行记录说的是哪位读者，列标题决定数字表示的属性，单位决定数字怎么读。row_no 用来帮人回到原文，和 Python 列表从 0 开始的下标没有必然关系。

</details>

| 参数 | 含义 | 是否必须传入 |
| --- | --- | --- |
| `row` | 按读者、册数、天数排列的三个字符串 | 必填 |
| `page` | 原手册页码，例如 7 | 必填 |
| `row_no` | 该页数据行号，从 1 开始 | 必填 |

### 两个数字为什么先带引号

原表读出来的 "3" 和 "14" 都是文字。先把一行拆开，再试着做一次加法，区别就很明显。

~~~python
row = ("校外读者", "3", "14")
reader = row[0]     # 第一个位置是读者类型
books = row[1]
days = row[2]
assert days + "1" == "141"  # 字符串相加会拼接
assert int(days) + 1 == 15  # 转成整数才能计算
~~~

如果识别结果是 "I4"，直接转数字会失败。先用 `days.isdecimal()` 判断是否全是十进制数字，能把这行送回原表复核。它检查不了列顺序，也不会自动去掉“天”字。

<h2 id="part-3">进阶：一次拆出三列</h2>

下面的 `reader, books, days = row` 把三次取值合并了，这叫序列解包。右边必须刚好有三项。返回的字典里，source 负责溯源，limit 和 days 用来计算，text 交给搜索。

~~~python
def convert(row, page, row_no):
    # 按原表列顺序拆开一行，避免混淆册数和天数
    reader, books, days = row
    if not reader or not books.isdecimal() or not days.isdecimal():
        raise ValueError("回原表复核")
    return {
        # 保存原文位置，方便核对提取结果
        "source": ("借阅手册", "v1", page, row_no),
        "limit": int(books), "days": int(days),
        "text": f"{reader}最多借{books}册，借期{days}天。"
    }

item = convert(("校外读者", "3", "14"), 7, 2)
assert item["days"] == 14
assert item["text"] == "校外读者最多借3册，借期14天。"
~~~

这里的行号按数据行从 1 开始。版本也放进定位里，因为下一版手册可能把整张表移到第 8 页。真实 PDF 如果能拿到单元格坐标，我还会保留原页区域，方便读者点回去核对。

<h2 id="part-4">一个故意能通过校验的错误</h2>

把输入改成「校外读者、14、3」，程序照样通过。全是合法数字，意义却反了。于是验收时要再加一层：固定几行人工对照样本，逐字段比对，尤其覆盖跨页后第一行、合并单元格下面的一行和带脚注的最后一行。

<h2 id="part-5">该把表格保存成什么样</h2>

| 保存方式 | 能回答什么 | 容易丢掉什么 |
| --- | --- | --- |
| 整页纯文本 | 页面里有哪些字 | 表头和数值的关系 |
| 结构化行 | 比较借期长短 | 页脚的适用限制 |
| 带出处的完整句 | 谁能借几天 | 复杂合并表头仍需核对 |

<h2 id="part-6">让校外读者的问题重新跑一遍</h2>

只问普通图书时，命中第 7 页第 2 条数据，应答「校外读者可借 14 天，最多 3 册」。再追问特藏书时，若脚注排除了它，就不能继续复用 14 天。若这两次都答 14 天，下一步应检查脚注有没有跟着表格进入检索片段。

~~~python
# 人工核对过的字段值可以捕捉列交换
def matches_sample(record):
    return (record["limit"], record["days"]) == (3, 14)

assert matches_sample(item)
assert not matches_sample(convert(("校外读者", "14", "3"), 7, 2))
~~~
