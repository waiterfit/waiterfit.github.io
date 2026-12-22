---
title: "RAG 切块时，别把「除外」留在下一段"
categories: [RAG]
tags: [知识库, 文档切块]
summary: "用两句虚构的借阅规则，检查检索结果有没有丢掉例外条件。"
lesson: 5
---

假设图书馆的借阅手册里写了两句话。

> 普通图书到期前可在线续借一次。已被其他读者预约的图书除外。

读者问「我借的书明天到期，已经有人预约了，还能续借吗？」如果检索结果只带回第一句，模型很容易答出一句有出处的错话。

<section class="contents" id="contents" aria-label="本篇目录">
<strong>本篇目录</strong>
<ol>
<li><a href="#part-1">把检索结果单独拿出来读</a></li>
<li><a href="#part-2">给例外条件找个归属</a></li>
<li><a href="#part-3">做一次最小的父子块实验</a></li>
<li><a href="#part-4">进阶：从三段循环读回一行</a></li>
<li><a href="#part-5">固定重叠能不能解决</a></li>
<li><a href="#part-6">三种切块策略怎么选</a></li>
<li><a href="#part-7">用三位读者验收同一条规则</a></li>
</ol>
</section>

<h2 id="part-1">把检索结果单独拿出来读</h2>

我给这个问题做了一个小测试。先盖住原文，只看送给模型的片段，试着自己回答。

- 只有第一句，知道可以续借几次，却不知道预约会改变结果。
- 只有第二句，甚至不知道「除外」指的是哪项服务。
- 两句放在一起，才能判断这本书不能在线续借。

这个测试还有个用处。如果解析后的纯文本里已经没有第二句，再调切块长度也找不回来。先看原始页面，再看解析文本，最后看检索片段，能很快找到信息消失的那一步。

<figure class="lesson-chart">
<svg viewBox="0 0 600 251" role="img" aria-label="只命中例外条件时，沿父编号找回完整规则。" xmlns="http://www.w3.org/2000/svg">
<rect x="0" y="0" width="600" height="251" rx="7" fill="var(--panel)"/>
<rect x="132" y="18" width="336" height="42" rx="7" fill="var(--brand)"/>
<text x="300" y="46" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">续借条款 · 完整上下文</text>
<path d="M300 61 L151 110" stroke="var(--sun)" stroke-width="3" fill="none"/>
<path d="M300 61 L449 110" stroke="var(--sun)" stroke-width="3" fill="none"/>
<rect x="20" y="110" width="264" height="42" rx="7" fill="var(--tint)"/>
<text x="152" y="138" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">普通图书可续借一次</text>
<rect x="316" y="110" width="264" height="42" rx="7" fill="var(--tint)"/>
<text x="448" y="138" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">已被预约的图书除外</text>
<path d="M448 154 L448 190" stroke="var(--sun)" stroke-width="3" fill="none"/>
<text x="449" y="218" fill="var(--brand)" text-anchor="middle" font-size="20" font-weight="600">命中子句</text>
<text x="150" y="218" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">沿父编号取回整条</text>
</svg>
<figcaption>图 5 · 只命中例外条件时，沿父编号找回完整规则。</figcaption>
</figure>

<h2 id="part-2">给例外条件找个归属</h2>

对这份手册，我会先按「借阅 → 续借」这样的标题路径分组，把规则和紧随其后的例外放在一起。若整个章节太长，可以检索短段落，命中后再按段落编号取回所属条款，连同标题一起交给模型。

扩大上下文也有代价。假如下一节讲的是电子书，整节拼进来反倒多出另一套期限。所以我会再加两个对照问题：没人预约的普通图书能续借几次？这两句话能判断电子书能否续借吗？

前一个应该答一次，后一个应该说明材料不足。三个问题一起看，才能知道修复有没有把适用范围也改掉。

<h2 id="part-3">做一次最小的父子块实验</h2>

假定解析已经保留条款编号。检索时可以让每个短句独立参与匹配，拼接上下文时再按父编号找完整条款。一个容易忽略的细节是两个子句可能同时命中，这时不必重复拼两遍。

<details class="primer" markdown="1">
<summary>基础补充 · 父块、子块与命中位置</summary>

父块是一条完整规定，子块是它的一部分。每个子块带着父编号和句子下标。检索先找具体句子，再按父编号取回条件。下标用来定位命中位置，不决定原文的先后顺序。

</details>

| 名称 | 含义 | 如何提供 |
| --- | --- | --- |
| `hits` | 命中的（父条款编号，句子下标）列表 | 必填 |
| `clauses` | 从父编号查完整句子的字典 | 函数外准备 |

### 为什么命中两次只返回一条

假设搜索先找到例外，再找到一般规则。我们只想知道该回去读哪些条款，因此先记下编号，句子顺序留给原文决定。

~~~python
matches = [("v1/续借", 1), ("v1/续借", 0)]
parents = []
for key, pos in matches:
    if key not in parents:  # 第二次看到同一编号就跳过
        parents.append(key)
assert parents == ["v1/续借"]
sentences = ["可以续借。", "已预约除外。"]
assert "".join(sentences) == "可以续借。已预约除外。"
~~~

第一次取到下标 1，记下父编号。第二次取到下标 0，父编号已经在列表里。最后按父编号取出原文的第 0 句和第 1 句，先后顺序就恢复了。

<h2 id="part-4">进阶：从三段循环读回一行</h2>

`key for key, pos in hits` 依次给出父编号。`dict.fromkeys(...)` 用这些编号建字典，重复键只留一个位置，保留首次出现的次序。最后的方括号把每个编号对应的句子拼成整条，再收集成列表。

~~~python
clauses = {
    "v1/续借": ["普通图书到期前可在线续借一次。",
                "已被其他读者预约的图书除外。"],
    "v1/电子书": ["电子书到期自动归还。"]
}

def expand(hits):
    # 只取父条款编号，按首次出现的顺序去重
    keys = dict.fromkeys(key for key, pos in hits)
    # 按原文顺序拼回整条规则，包括例外
    return ["".join(clauses[key]) for key in keys]

hits = [("v1/续借", 1), ("v1/续借", 0)]
assert len(expand(hits)) == 1
assert "除外" in expand(hits[:1])[0]
~~~

这个小实验绕过了向量检索，直接喂给程序两次命中结果。这样就算线上更换了模型，也能单独验证「只命中后半句时，能不能取回前半句」。真实系统取父块时还要沿用当前读者可见的资料范围和版本，不能因为扩大上下文读到别的资料。

<h2 id="part-5">固定重叠能不能解决</h2>

如果第二句刚好只有十几个字，给相邻片段留一小段重叠往往就能奏效。现在往一般规则和例外之间插入一段很长的操作步骤，再看重叠区。只要步骤足够长，前半句就又掉出去了。

我的取舍是先按标题、编号、列表层级找自然边界，再给过长的条款做细分。验收时分别记录完整条款找回率、重复字符量和拼接后的总长度。只看命中率，很容易把每一条都扩成整本手册。

<h2 id="part-6">三种切块策略怎么选</h2>

| 切分方式 | 优点 | 容易失败的输入 |
| --- | --- | --- |
| 固定长度 | 实现简单 | 跨边界的例外 |
| 相邻重叠 | 短句可能被保留 | 中间插入很长的说明 |
| 按父条款回取 | 保留条件和限制 | 一个父条款本身过长 |

<h2 id="part-7">用三位读者验收同一条规则</h2>

第一位读者的书已经被预约，回答应指出例外，不能在线续借。第二位借普通书且无人预约，能续借一次。第三位问电子书，不能从普通书条款推断。把三道题同时放进测试集，才能防止修好漏答后又把适用范围扩大了。

~~~python
# 单独命中任一句，都应能恢复同一条完整规则
for pos in (0, 1):
    result = expand([("v1/续借", pos)])
    assert len(result) == 1
    assert "续借一次" in result[0] and "预约" in result[0]
    assert "电子书" not in result[0]
~~~
