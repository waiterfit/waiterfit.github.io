---
title: "从顺序查找到二分边界：怎样在千万条日志里查十分钟的流量？"
categories: [算法]
tags: [Python, 二分查找]
summary: "先比较遍历、哈希和二分，再用两次边界查找实现时间窗口计数与分页。"
lesson: 1
---

从一堆日志里找一条请求，我最初会按 Ctrl + F。可查一次请求编号、统计某一秒的请求量、画出一小时的流量曲线，虽然都叫「查日志」，最合适的做法却不一样。

先拿五条记录练手。文中的 Python 片段可以按顺序在同一个解释器里运行，折叠内容也可以跳过。读完前四节，你可以判断什么时候直接扫一遍，什么时候值得建索引。后半篇把这些办法放进一个千万条记录的查询需求里，最后用 Python 标准库交付一个可以反复查询的函数。

<section class="contents" id="contents" aria-label="本篇目录">
<strong>本篇目录</strong>
<ol>
<li><a href="#part-1">顺序查找：没有任何准备也能查</a></li>
<li><a href="#part-2">哈希查找：把反复问的问题提前算好</a></li>
<li><a href="#part-3">有序查找：为什么看见 9 就能停</a></li>
<li><a href="#part-4">经典二分查找：先练习找一个确定的值</a></li>
<li><a href="#part-5">工程需求：千万条日志里查十分钟的流量</a></li>
<li><a href="#part-6">同一份数据，哪种查法划算</a></li>
<li><a href="#part-7">进阶：遇到三个 4，怎么找到两个切口</a></li>
<li><a href="#part-8">写一个能切换左右边界的函数</a></li>
<li><a href="#part-9">最绕的条件，只看相等的那一轮</a></li>
<li><a href="#part-10">换成日志查询，右端点该不该算</a></li>
<li><a href="#part-11">交付查询函数：统计和翻页共用一对边界</a></li>
<li><a href="#part-12">验收：让最朴素的办法当裁判</a></li>
</ol>
</section>

<h2 id="part-1">顺序查找：没有任何准备也能查</h2>

日志刚从几台机器汇总过来，暂时没有排序。先只看每条请求发生在第几秒。输入 [9, 4, 1, 4, 4]，要找第一条出现在第 4 秒的请求。

~~~python
def first_seen(times, target):
    # enumerate 同时给出位置和该位置的时间
    for index, second in enumerate(times):
        if second == target:
            return index  # 只要第一条，找到就停
    return None           # 扫完仍未找到

raw = [9, 4, 1, 4, 4]
assert first_seen(raw, 4) == 1
assert first_seen(raw, 8) is None
assert raw.count(4) == 3  # 要知道总数，得看完全部记录
~~~

第一步看下标 0，9 不符合。第二步看下标 1，4 符合，立刻返回。若第一条恰好就符合，只需要一次比较。若目标不存在，必须看到末尾才能下结论。

这里的「第一条」指输入顺序。排序会改变位置。如果还要回到原始日志，记得一起保存记录编号。

<h2 id="part-2">哈希查找：把反复问的问题提前算好</h2>

值班同事每隔几秒就问一次某一秒有几条请求。每问一次都扫全表有点浪费。可以先用字典记一份「秒数 → 条数」的对照表。

~~~python
counts = {}
for second in raw:
    # 第一次见到这个秒数，从 0 开始加
    previous = counts.get(second, 0)
    counts[second] = previous + 1

assert counts == {9: 1, 4: 3, 1: 1}
assert counts.get(8, 0) == 0  # 没有记录的秒返回 0

from collections import Counter
# 进阶写法：标准库一行完成同样的频数统计
assert Counter(raw) == counts
~~~

读到三个 4 时，同一个键下的值从 1 到 2 再到 3。建好后，查一个已知秒数平均只要常数时间。代价是额外保存每个不同秒数的计数，而且只留计数会丢掉请求正文。若读者要看某次请求的详情，可以另建「请求编号 → 日志记录」的字典。

<h2 id="part-3">有序查找：为什么看见 9 就能停</h2>

把时间排成 [1, 4, 4, 4, 9]，任务改成找到第一条时间大于等于 6 的日志。原本没有出现 6，字典查 6 只会告诉你「没有」。顺着有序列表往后走，看见 9 就能给出答案。

~~~python
def scan_start(times, target):
    for i, value in enumerate(times):
        if value >= target:
            return i       # 升序保证这是第一个符合条件的位置
    return len(times)      # 全部都小于目标，位置在末尾

times = sorted(raw)        # 得到新列表，raw 的原始顺序保留
assert scan_start(times, 6) == 4
assert scan_start(times, 10) == 5
~~~

要是列表只有五项，这样写已经很清楚。但想查一天中最后一分钟的日志，就可能先读完整整一天。能不能利用已经付过代价的排序，一次跳过一大段？

<h2 id="part-4">经典二分查找：先练习找一个确定的值</h2>

假设探查中间位置，看到 4，目标却是 9。因为列表按升序排列，中间及左侧的数全都不超过 4，可以一起排除。反过来，中间值太大就排除它和右侧。这里先允许命中任意一个相同值。

~~~python
def binary_find(times, target):
    lo, hi = 0, len(times) - 1  # 左右两端都是待检查的下标
    while lo <= hi:            # 只剩一个时仍要检查
        mid = (lo + hi) // 2
        if times[mid] == target:
            return mid         # 命中任意一个即可
        if times[mid] < target:
            lo = mid + 1       # 丢掉左半段和中点
        else:
            hi = mid - 1       # 丢掉右半段和中点
    return None

assert binary_find(times, 9) == 4
assert binary_find(times, 6) is None
assert binary_find([], 4) is None
~~~

<details class="primer" markdown="1">
<summary>基础补充 · Python 除法到底写 / 还是 //？</summary>

两种都能用。试着把 5 颗糖平分给 2 个人。糖能切开，每人 2.5 颗。只分完整的糖，每人 2 颗，还剩 1 颗。

| 表达式 | 结果 | 读法 |
| --- | --- | --- |
| `5 / 2` | 2.5 | 普通除法 |
| `5 // 2` | 2 | 商向下取整 |
| `5 % 2` | 1 | 取余数 |
| `4 / 2` | 2.0 | 两个整数相除，结果仍是浮点数 |
| `-5 // 2` | -3 | 从 -2.5 向数轴左侧取整 |

为什么二分查找要用双斜线？第一轮两端是 0 和 5。下标 2 和 3 都能取值，下标 2.5 却没有对应元素。哪怕刚好整除，普通列表也不接受浮点数 2.0 作为下标。

~~~python
a = [1, 4, 4, 4, 9]
lo, hi = 0, len(a)
total = lo + hi          # 先把两个端点相加，得到 5
mid = total // 2         # 两个操作数都是整数，结果是整数 2
value = a[mid]           # 下标从 0 开始，取到第三个元素 4
assert (mid, value) == (2, 4)
assert -5 // 2 == -3     # int(-5 / 2) 则是 -2，向零截断
~~~

留意括号。`(lo + hi) // 2` 先加后除。写成 `lo + hi // 2` 就会先除后加。用后面查右边界时会遇到的 lo = 3、hi = 5 试一下，正确中点是 4，漏掉括号却算出 5，已经越界了。

</details>

<details class="primer" markdown="1">
<summary>基础补充 · 普通除法能保留精确值吗？</summary>

两个 Python 整数用 `/` 相除，结果是浮点数。2.5 可以用二进制精确表示，但三分之一写成二进制也是无限循环小数，只能在有限的位数里保存一个近似值。

~~~python
from fractions import Fraction

approx = 1 / 3          # 浮点近似值
exact = Fraction(1, 3)  # 直接传入分子 1 和分母 3
print(approx)            # 0.3333333333333333
print(exact)             # 1/3
assert Fraction(5, 2) == 5 / 2
assert Fraction(1, 3) != 1 / 3
~~~

要保留精确分数，请直接传入两个整数。写成 `Fraction(1 / 3)` 时，括号里的除法已经先算完了，得到的是那个近似值对应的分数。

</details>

<details class="primer" markdown="1">
<summary>基础补充 · 如果想向上取整呢？</summary>

想象数轴从左往右越来越大。向下取整取左边最近的整数，向上取整取右边最近的整数。如果本来就是整数，两种方法都会停在原地。

| 普通除法 | 向下取整 | 向上取整 |
| --- | --- | --- |
| 5 / 2 = 2.5 | 2 | 3 |
| -5 / 2 = -2.5 | -3 | -2 |
| 4 / 2 = 2.0 | 2 | 2 |

用博客分页试试。12 篇文章，每页最多 5 篇。前两页各放 5 篇，剩下 2 篇也需要一页，因此总页数是 3。

~~~python
import math  # ceil 在 Python 自带的 math 模块里

total_posts = 12
page_size = 5
ratio = total_posts / page_size  # 普通除法得到 2.4
pages = math.ceil(ratio)         # 大于等于 2.4 的最小整数是 3
assert pages == 3
assert math.ceil(-5 / 2) == -2
assert math.ceil(10 / 5) == 2    # 刚好放满，不额外加一页
~~~

注意括号里要写普通除法。如果先算 `12 // 5`，得到的 2 已经丢掉了小数部分，再对 2 向上取整还是 2。四舍五入也不合适，2.4 会被舍到 2。

**进阶写法：只用整数计算页数**

~~~python
def page_count(total, size):
    # 总数是非负整数，每页容量是正整数
    if total < 0 or size <= 0:
        raise ValueError("请检查总数和每页容量")
    return (total + size - 1) // size

assert page_count(12, 5) == 3
assert page_count(10, 5) == 2
assert page_count(0, 5) == 0
~~~

为什么加 4？每页 5 篇时，余数可能是 0、1、2、3、4。余数为 0，加 4 还凑不出一页。余数只要大于 0，加 4 就刚好能多算一页。这样连很大的整数也不用先转成浮点数。

后面找插入位置时，hi 可以指向列表末尾的空位。只有一个元素时，lo = 0、hi = 1，向上取整会得到 1，访问下标 1 就越界了。

</details>

| 找 9 的轮次 | 候选下标（两端都含） | 中点与看到的值 | 下一步 |
| --- | --- | --- | --- |
| 1 | 0 到 4 | 下标 2，值 4 | 只留 3 到 4 |
| 2 | 3 到 4 | 下标 3，值 4 | 只留 4 |
| 3 | 4 到 4 | 下标 4，值 9 | 返回 4 |

把目标换成 4，第一轮就返回下标 2。它左右还有两个 4，程序却停了。这个行为满足「找任意一条」，用来截取全部相关日志就会漏数据。

<h2 id="part-5">工程需求：千万条日志里查十分钟的流量</h2>

假设后台已经把一天的日志按时间排好，常驻内存。值班同事拖动图表选区，希望看到 10:00 到 10:10 的总请求数，点开还能翻看明细。要求 10:10 整的记录归下一段，两段加起来不能重算。

先缩小到五条数据。用相对秒数 [1, 4, 4, 4, 9]，查从第 4 秒起到第 9 秒之前的记录。最直接的方案是逐条判断，正好也能拿它核对后面的优化。

~~~python
def slow_count(times, start, stop):
    count = 0
    for t in times:
        if start <= t < stop:  # 含起点，不含终点
            count += 1
    return count

assert slow_count(times, 4, 9) == 3
~~~

区间只有五秒也得看完一千万条记录。经典二分可以很快命中一个 4，但只要有一百万条请求挤在同一秒，命中后向两边逐条找仍然费时。真正需要的是两个切口：从哪里开始取，到哪里停止取。

<h2 id="part-6">同一份数据，哪种查法划算</h2>

设 n 是总记录数，u 是不同秒数的个数，w 是查询跨过的整数秒数。下表只比较计数和定位，暂时不复制明细。

| 方法 | 准备成本 | 单次查询 | 适合的需求 |
| --- | --- | --- | --- |
| 顺序扫描 | 无 | 最坏 O(n) | 乱序数据只查一次 |
| 哈希计数 | 平均 O(n)，额外 O(u) 空间 | 单秒平均 O(1)，逐秒求和平均 O(w) | 频繁查某秒的次数 |
| 有序顺扫 | 已有序 | 最坏 O(n) | 小列表或经常命中开头 |
| 经典二分 | 已有序 | 最坏 O(log n) | 找到任意一条匹配记录 |
| 两次边界查找 | 已有序 | 最坏 O(log n) | 任意时间范围的数量和位置 |

如果数据无序，先排序一般要付出 O(n log n) 的时间。只查一次我会用遍历。若只有固定的 86400 个秒桶、只需要数量，还可以给每一秒保存截至当时的累计值，两次读数相减即可。这里还要定位明细，选择保留排好序的时间列表。

对一千万条已经有序的记录，每次把候选范围减半，约 24 轮就能定位一个边界。两个边界约 48 轮。这个数字是循环次数的估算，不是实测耗时，也没有包括读文件、排序和传输结果。

<h2 id="part-7">进阶：遇到三个 4，怎么找到两个切口</h2>

先把问题缩到单独一秒。若要取走所有 4，左边从第一个 4 开始，右边停在第一个大于 4 的位置。两个位置相减就是条数。

<figure class="lesson-chart">
<svg viewBox="0 0 600 251" role="img" aria-label="高亮区域是所有等于 4 的元素，两条线标出插入位置。" xmlns="http://www.w3.org/2000/svg">
<rect x="0" y="0" width="600" height="251" rx="7" fill="var(--panel)"/>
<rect x="22" y="101" width="104.8" height="42" rx="7" fill="var(--tint)"/>
<text x="74.4" y="129" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">1</text>
<rect x="134.8" y="101" width="104.8" height="42" rx="7" fill="var(--brand)"/>
<text x="187.20000000000002" y="129" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">4</text>
<rect x="247.6" y="101" width="104.8" height="42" rx="7" fill="var(--brand)"/>
<text x="300" y="129" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">4</text>
<rect x="360.4" y="101" width="104.8" height="42" rx="7" fill="var(--brand)"/>
<text x="412.79999999999995" y="129" fill="var(--on-brand)" text-anchor="middle" font-size="20" font-weight="600">4</text>
<rect x="473.2" y="101" width="104.8" height="42" rx="7" fill="var(--tint)"/>
<text x="525.6" y="129" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">9</text>
<text x="74" y="83" fill="var(--brand)" text-anchor="middle" font-size="17" font-weight="600">0</text>
<text x="186.8" y="83" fill="var(--brand)" text-anchor="middle" font-size="17" font-weight="600">1</text>
<text x="299.6" y="83" fill="var(--brand)" text-anchor="middle" font-size="17" font-weight="600">2</text>
<text x="412.4" y="83" fill="var(--brand)" text-anchor="middle" font-size="17" font-weight="600">3</text>
<text x="525.2" y="83" fill="var(--brand)" text-anchor="middle" font-size="17" font-weight="600">4</text>
<path d="M131 90 L131 178" stroke="var(--sun)" stroke-width="3" fill="none"/>
<path d="M469 90 L469 178" stroke="var(--sun)" stroke-width="3" fill="none"/>
<path d="M131 170 L469 170" stroke="var(--sun)" stroke-width="3" fill="none"/>
<text x="300" y="207" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">右端 4 − 左端 1 = 3 个</text>
<text x="300" y="40" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">下标从 0 开始</text>
</svg>
<figcaption>图 1 · 高亮区域是所有等于 4 的元素，两条线标出插入位置。</figcaption>
</figure>

### 想象往队伍里再塞一个 4

排在所有 4 前面，新来的 4 应该站在下标 1。排在所有 4 后面，它应该站在下标 4。两处位置之间恰好有三个位置，对应原来的三个 4。

<h2 id="part-8">写一个能切换左右边界的函数</h2>

前面找任意值时，hi 是最后一个可读下标。现在要找插入位置，末尾空位也合法，hi 从列表长度开始。等到 lo 和 hi 相等就返回，不再读取该位置。

| 参数 | 含义 | 是否必须传入 |
| --- | --- | --- |
| `a` | 升序列表，例如 [1, 4, 4, 4, 9] | 必填 |
| `x` | 要查找的数，例如 4 | 必填 |
| `after` | 相等时是否继续向右走 | 可省略，默认 False |

<details class="primer" markdown="1">
<summary>基础补充 · 默认参数和调用方式</summary>

先用三行代码把第三个参数单独拎出来，看看 Python 怎么给它填值。

~~~python
def show_mode(after=False):
    # 打印这一次调用里，after 实际拿到的值
    print(after)

show_mode()            # False，没传值，用默认值
show_mode(True)        # True，按位置传值
show_mode(after=True)  # True，点名给 after 传值
show_mode()            # False，上一行不会修改默认值
~~~

`def` 那一行在定义函数，`after=False` 的意思是「如果调用者省略了 after，就用 False」。调用时写 `after=True`，意思是「这次请用 True」。布尔值的拼写是 `True` 和 `False`，首字母大写。

换回 `def boundary(a, x, after=False)`，前两个参数没有默认值，调用时必须提供。第一个接收升序排列的列表，第二个接收要查的数，第三个决定遇到相等的数时，要不要越过它。

- `boundary(a, 4)` 等价于 `boundary(a, 4, after=False)`。停在第一个大于等于 4 的位置。
- `boundary(a, 4, True)` 等价于 `boundary(a, 4, after=True)`。越过所有 4，停在第一个大于 4 的位置。

`after` 是我给参数起的名字。它之所以能改变查找方向，是因为下面的条件明确用到了它。

</details>

### 先单独判断中间元素该不该跳过

~~~python
def should_skip(value, x, after=False):
    if value < x:
        return True    # 太小，肯定要跳过
    if value == x:
        return after   # 相等时才需要看第三个参数
    return False       # 已经比目标大，不能直接跳过

assert should_skip(4, 4) == False
assert should_skip(4, 4, after=True) == True
~~~

下面保留合并写法。看到 `if` 后面那串条件时，可以先在心里把它读成 `should_skip(a[mid], x, after)`。

~~~python
def boundary(a, x, after=False):
    # 可能的插入位置从 0 到 len(a)，包括末尾空位
    lo, hi = 0, len(a)

    # 两端重合时，只剩一个可能的位置
    while lo < hi:
        # // 是向下取整除法，例如 5 // 2 得到 2
        mid = (lo + hi) // 2

        # 小于目标一定跳过。相等时，只有找右边界才跳过
        if a[mid] < x or (after and a[mid] == x):
            lo = mid + 1  # 中间和它左边的数都可以跳过
        else:
            hi = mid      # mid 可能正是答案，保留这个位置

    return lo  # 返回插入下标，不是该下标上的值


a = [1, 4, 4, 4, 9]
left = boundary(a, 4)               # 1，第一个 4 的下标
right = boundary(a, 4, after=True)  # 4，最后一个 4 后面的位置
count = right - left                # 下标 1、2、3，一共三个
print(left, right, count)           # 输出 1 4 3
assert count == 3                   # 验证结果，正确时不额外输出
~~~

把最后几步压缩成一行，得到 `assert boundary(a, 4, True) - boundary(a, 4) == 3`。它会先算右边界，再减去左边界，最后检查差是不是 3。这里的 `=` 给变量赋值，`==` 比较两边是否相等。

<h2 id="part-9">最绕的条件，只看相等的那一轮</h2>

`or` 表示两边有一边成立就行，`and` 要求两边都成立。第一轮 `mid = 2`，所以 `a[mid]` 和目标都是 4。把数字代入，原条件就成了 `4 < 4 or (after and 4 == 4)`。前半句为假，后面的相等判断为真，整个条件就取决于 `after`。

**找左边界，after 为 False**

1. 从 lo = 0、hi = 5 开始。mid = 2，看到 4，左边可能还有 4，令 hi = 2。
2. 现在 lo = 0、hi = 2。mid = 1，仍是 4，令 hi = 1。
3. 现在 lo = 0、hi = 1。mid = 0，看到 1，小于 4，令 lo = 1。两端重合，返回 1。

**找右边界，after 为 True**

1. 重新从 lo = 0、hi = 5 开始。mid = 2，看到 4，这次要跳过它，令 lo = 3。
2. 现在 lo = 3、hi = 5。mid = 4，看到 9，令 hi = 4。
3. 现在 lo = 3、hi = 4。mid = 3，看到 4，令 lo = 4。两端重合，返回 4。

为什么一开始可以写 `hi = 5`？五个元素只有下标 0 到 4，但最后一个元素后面还可以插入。只要 lo 小于 hi，向下取整得到的 mid 就一定小于 hi，所以循环里不会访问 `a[5]`。

把目标换成 6，两次都会停在 9 前面，下标同为 4，相减正好是零。再换成 10，两个结果都是 5。这里的 5 可以作为插入位置，却不能拿去访问数组。

后面交付分页函数时，我会用 `bisect_left` 和 `bisect_right`。自己写一遍最大的收获，是知道该拿哪些输入去测边界。

<h2 id="part-10">换成日志查询，右端点该不该算</h2>

假设监控页面把事件时间按秒排好，同一秒可能有很多条。现在想知道从第 4 秒开始，到第 9 秒之前一共有多少条事件。我会先写出区间 [4, 9)，然后找两个「第一个大于等于」。右边用 9 的左边界，才不会把下一段的第一条事件也算进来。

~~~python
def count_window(times, start, stop):
    # 空窗口和反向窗口都没有事件
    if start >= stop:
        return 0
    # 起点算在内，终点不算，所以两端都找左边界
    return boundary(times, stop) - boundary(times, start)

assert count_window(a, 4, 9) == 3
assert count_window(a, 9, 10) == 1
assert count_window([], 0, 1) == 0
~~~

把这两个相邻窗口加起来，应该等于直接查 [4, 10) 的结果。这是一个很好用的自检方法，因为不用事先知道每一段的正确答案，照样能揪出重复计数。

### 如果日志乱序到达

两次查找各自只需对数级别的比较，但前提是输入已经有序。若一条迟到的日志被追加到末尾，时间变成 1、4、4、4、9、2，二分就不能保证结果。遇到真实数据我会先看返回顺序是否有保证，还会确认比较的是同一时区、同一精度的时间。

试着把所有时间都换成 4。查 [3, 4) 应该为零，查 [4, 5) 应该拿到全部事件。这一对测试比随机挑几条互不重复的时间更能说明边界有没有写对。

<h2 id="part-11">交付查询函数：统计和翻页共用一对边界</h2>

生产代码里可以直接用标准库的 bisect_left 和 bisect_right。前者对应 after=False，后者对应 after=True。查单个值的全部重复项，用一左一右。查半开区间 [start, stop)，起点和终点都用左边界。

| 需求 | 起始位置 | 停止位置 |
| --- | --- | --- |
| 时间恰好等于 4 | left(4) = 1 | right(4) = 4 |
| 从 4 到 9，不含 9 | left(4) = 1 | left(9) = 4 |
| 从 4 到 9，包含 9 | left(4) = 1 | right(9) = 5 |

~~~python
from bisect import bisect_left, bisect_right

def window(times, start, stop, offset=0, limit=50):
    # times 是升序时间戳，offset 是已读条数，limit 是本页上限
    if offset < 0 or limit < 0:
        raise ValueError("分页参数不能为负")
    if stop <= start:
        return 0, []
    left = bisect_left(times, start)
    right = bisect_left(times, stop)
    begin = left + offset
    end = min(begin + limit, right)  # 不把下一段的记录带进来
    return right - left, times[begin:end]

# 用当天零点以来的秒数模拟 09:59:59、10:00、10:00、10:09:59、10:10
day = [35999, 36000, 36000, 36599, 36600]
assert window(day, 36000, 36600, limit=2) == (3, [36000, 36000])
assert window(day, 36000, 36600, offset=2) == (3, [36599])
assert bisect_right(day, 36000) - bisect_left(day, 36000) == 2
~~~

第一条断言给出图表上的总数 3 和第一页两条明细。第二页剩下 10:09:59 那一条。若需要完整日志，就让记录与时间数组一一对应，用相同的 begin 和 end 切记录数组。返回 k 条明细还要 O(k) 的复制时间。连续翻页要读同一份快照，避免新插入的旧日志把后续页面挤偏。

<h2 id="part-12">验收：让最朴素的办法当裁判</h2>

~~~python
# 覆盖空表、全是重复值、恰好落在窗口边缘等情况
for sample in ([], [4] * 5, [1, 4, 4, 4, 9]):
    for start in range(11):
        for stop in range(11):
            expected = slow_count(sample, start, stop)
            assert count_window(sample, start, stop) == expected
            assert window(sample, start, stop)[0] == expected
~~~

最后留个反例。把 [9, 4, 1, 4, 4] 原样传给窗口函数，它没有义务替调用者检查顺序。若每次查询都先遍历一遍检查有序性，省下来的时间又花回去了。我会在导入批次时检查，迟到的记录先合并排序，再交给查询端。
