---
title: "提交工单超时了，还能再点一次吗？"
categories: [大模型应用]
tags: [工具调用, 幂等]
summary: "拆开一次丢失的响应，看看怎样让重试继续处理同一张工单。"
lesson: 11
---

让助手提交一张「会议室投影仪无法开机」的工单。等了十秒，页面显示超时。再点一次提交，维修人员会收到几张单？

有两种过程在页面上看起来一模一样。请求可能根本没到工单系统，也可能工单已经创建，只有返回单号的那条消息丢了。超时能告诉我的只有一件事：目前还没有拿到结果。

<figure class="lesson-chart">
<svg viewBox="0 0 600 251" role="img" aria-label="响应丢失后沿用同一编号，取回已经创建的工单。" xmlns="http://www.w3.org/2000/svg">
<rect x="0" y="0" width="600" height="251" rx="7" fill="var(--panel)"/>
<text x="98" y="36" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">客户端</text>
<text x="500" y="36" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">工单服务</text>
<path d="M98 48 L98 223" stroke="var(--brand)" stroke-width="3" fill="none"/>
<path d="M500 48 L500 223" stroke="var(--brand)" stroke-width="3" fill="none"/>
<path d="M98 85 L500 85" stroke="var(--sun)" stroke-width="3" fill="none"/>
<text x="488" y="82" fill="var(--brand)" text-anchor="middle" font-size="29" font-weight="600">›</text>
<text x="300" y="78" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">提交 repair-42</text>
<path d="M98 128 L500 128" stroke="var(--sun)" stroke-width="3" fill="none"/>
<text x="110" y="125" fill="var(--brand)" text-anchor="middle" font-size="29" font-weight="600">‹</text>
<text x="300" y="121" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">响应丢失 ×</text>
<path d="M98 171 L500 171" stroke="var(--sun)" stroke-width="3" fill="none"/>
<text x="488" y="168" fill="var(--brand)" text-anchor="middle" font-size="29" font-weight="600">›</text>
<text x="300" y="164" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">重试 repair-42</text>
<path d="M98 214 L500 214" stroke="var(--sun)" stroke-width="3" fill="none"/>
<text x="110" y="211" fill="var(--brand)" text-anchor="middle" font-size="29" font-weight="600">‹</text>
<text x="300" y="207" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">返回原单号 1</text>
</svg>
<figcaption>图 11 · 响应丢失后沿用同一编号，取回已经创建的工单。</figcaption>
</figure>

<section class="contents" id="contents" aria-label="本篇目录">
<strong>本篇目录</strong>
<ol>
<li><a href="#part-1">把一次确认和一次请求分开</a></li>
<li><a href="#part-2">在本地模拟一次响应丢失</a></li>
<li><a href="#part-3">进阶：让一次调用真的中途停下来</a></li>
<li><a href="#part-4">刷新页面以后呢</a></li>
<li><a href="#part-5">再演练一次编号冲突</a></li>
<li><a href="#part-6">如果真正建单的是另一个系统</a></li>
<li><a href="#part-7">超时后的三个选项</a></li>
<li><a href="#part-8">按钮最终应该显示什么</a></li>
</ol>
</section>

<h2 id="part-1">把一次确认和一次请求分开</h2>

假设用户确认报修时，应用给这次操作分配了编号 `repair-42`。第一次请求和后续重试都带上它。服务端在同一用户范围内记录编号、请求内容摘要和处理结果。

- 首次收到编号时，用数据库唯一约束占住这个位置，创建工单并把单号一起提交。
- 再次收到相同编号和相同内容时，返回已保存的单号。
- 相同编号却换了会议室时，提示内容已改，请用户重新确认。

这里有个容易忽略的细节。两次请求可能同时到达，先查一遍「没有记录」再各自插入，仍可能创建两张单。让数据库约束参与裁决，才能挡住这个时间差。

<h2 id="part-2">在本地模拟一次响应丢失</h2>

用一个字典扮演接收工单的服务。这个实验只验证顺序重试时的行为，字典不会替我们解决并发或进程重启。

<details class="primer" markdown="1">
<summary>基础补充 · 超时、失败和重复请求</summary>

超时只说明等待结束，服务端仍可能已经写入。操作编号标记用户确认的那一次意图，请求编号则可以随每次网络尝试改变。防重复需要前者跨重试保持不变。

</details>

| 参数 | 含义 | 是否必须传入 |
| --- | --- | --- |
| `key` | 一次已确认操作的唯一编号 | 必填 |
| `room` | 要报修的房间号 | 必填 |
| `lose_response` | 是否模拟建单成功后丢失响应 | 可省略，默认 False |

### 先把服务端和客户端分开看

| 发生的动作 | 服务端已有工单数 | 客户端看到什么 |
| --- | --- | --- |
| 提交 repair-42 | 1 | 还在等 |
| 返回途中丢包 | 1 | 超时 |
| 同一编号重试 | 1 | 收到单号 1 |

~~~python
saved = {}
key = "repair-42"
saved[key] = ("301", 1)    # 房号和单号已经一起保存
record = saved[key]         # 重试时按原编号读取
room = record[0]
number = record[1]
assert room == "301" and number == 1
~~~

<h2 id="part-3">进阶：让一次调用真的中途停下来</h2>

第一次调用传 `lose_response=True`，函数先写入记录，再用 `raise TimeoutError()` 中断返回。外层的 `except TimeoutError` 接住异常，程序就能继续模拟重试。这里的 pass 只是为了演示，实际页面还要展示待确认状态。

第二次调用省略第三个参数，它恢复默认值 False。此时同一个 key 已经存在，函数跳过新建流程，直接取回原单号。

~~~python
tickets = {}

def submit(key, room, lose_response=False):
    # 同一编号换了房间，需要重新确认
    if key in tickets and tickets[key][0] != room:
        raise ValueError("同一编号的内容已变化")
    # 只有第一次请求才创建工单
    if key not in tickets:
        tickets[key] = (room, len(tickets) + 1)
    # 默认不丢响应，传入 True 时模拟保存后超时
    if lose_response:
        raise TimeoutError()
    return tickets[key][1]

try:
    submit("repair-42", "301", lose_response=True)
except TimeoutError:
    pass

assert submit("repair-42", "301") == 1
assert len(tickets) == 1
~~~

现在把第二次请求换成 repair-43，会得到编号 2。两次请求的描述完全相同，系统却没有依据判断用户是重试还是又坏了一台设备。这也是我把操作编号放在确认那一步生成的原因。

<h2 id="part-4">刷新页面以后呢</h2>

如果编号只存在按钮的点击函数里，刷新一次就丢了。我会在服务端保存已确认的操作记录，让页面重新打开时可以查询处理状态。页面上的按钮也要跟着变：已受理就展示单号，结果未知时提供「查询进度」，内容修改后重新确认。

还有一条给自己的验收题。让两个客户端同时提交相同的操作编号，再在数据库里按编号数行，并核对下游实际创建的工单数量。两个客户端碰巧显示相同文案，不能证明后台只执行了一次。

<h2 id="part-5">再演练一次编号冲突</h2>

~~~python
try:
    # 复用旧编号却改了房号，应该触发异常
    submit("repair-42", "302")
except ValueError:
    assert tickets["repair-42"] == ("301", 1)
else:
    raise AssertionError("旧操作被新内容覆盖")
~~~

这个分支对聊天里的「改一下，刚才说错房号了」尤其重要。若原工单已经受理，应展示原单并走更正流程。若还没提交，就让旧确认失效，展示 302 的新摘要。把这两种状态混在一起，系统可能既留着 301 的旧单，又悄悄多开了一张 302 的新单。

<h2 id="part-6">如果真正建单的是另一个系统</h2>

本地事务管不到远端。远端已经建单、本地还没记下结果就中断，问题又回来了。能把操作编号传给下游做幂等处理最好。若下游只能按外部编号查询，就先查单，查不清时保留「待确认」，避免自动重复提交。

我会用一个刻意捣乱的测试收尾：让服务端成功保存工单，再丢掉响应。用原编号重试，检查两件事——页面能找回原来的单号，工单列表里也确实只有一条记录。

<h2 id="part-7">超时后的三个选项</h2>

| 处理动作 | 好处 | 风险 |
| --- | --- | --- |
| 用新编号重发 | 实现简单 | 可能多建一张单 |
| 原编号重试 | 能取回已有结果 | 下游也要识别同一编号 |
| 按原编号查状态 | 减少重复写入 | 查询暂时无结果仍要等待 |

<h2 id="part-8">按钮最终应该显示什么</h2>

回到投影仪报修页面。断网时保留 repair-42，按钮变成「查询进度」。恢复连接后，若已查到单号 1，直接展示原单。若查询仍在处理中，维持待确认。用两台设备同时操作时，验收还要检查后台单数，不能只看前端提示。

~~~python
# 重复查看同一笔确认，单号不变，后台总数也不变
for attempt in range(3):
    assert submit("repair-42", "301") == 1
assert len(tickets) == 1
~~~
