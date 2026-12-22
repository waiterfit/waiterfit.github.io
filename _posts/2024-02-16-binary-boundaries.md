---
title: "二分查找遇到三个 4，应该停在哪一个？"
categories: [算法]
tags: [Python, 二分查找]
summary: "把重复值的个数写成两个插入位置之差，顺手解决找不到目标的情况。"
lesson: 1
---

在 `[1, 4, 4, 4, 9]` 里查找 4，第一轮就命中了下标 2。可如果题目问的是「4 出现了几次」，这个下标几乎没帮上忙。往两边扫当然可以，碰到一整页相同的数字，二分省下的时间又花回去了。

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

## 想象往队伍里再塞一个 4

排在所有 4 前面，新来的 4 应该站在下标 1。排在所有 4 后面，它应该站在下标 4。两处位置之间恰好有三个位置，对应原来的三个 4。

我把两个问题合成了一个函数。默认找第一个大于等于目标的位置，打开 `after` 就找第一个严格大于目标的位置。

~~~python
def boundary(a, x, after=False):
    lo, hi = 0, len(a)
    while lo < hi:
        mid = (lo + hi) // 2
        if a[mid] < x or (after and a[mid] == x):
            lo = mid + 1
        else:
            hi = mid
    return lo

a = [1, 4, 4, 4, 9]
assert boundary(a, 4, True) - boundary(a, 4) == 3
~~~

## 等号决定往哪边走

第一次看到下标 2 的 4，找左边界时要保留它成为答案的可能，所以让 `hi = 2`。找右边界时可以确定它太靠左，直接让 `lo = 3`。之后每一轮都遵守同一个约定，左端之前的数都该跳过，右端及以后的数都不用再查。

把目标换成 6，两次都会停在 9 前面，下标同为 4，相减正好是零。再换成 10，两个结果都是 5。这里的 5 可以作为插入位置，却不能拿去访问数组。

实际写 Python 时，我会直接用 `bisect_left` 和 `bisect_right`。自己写一遍最大的收获，是知道该拿哪些输入去测边界。

## 换成日志查询，右端点该不该算

假设监控页面把事件时间按秒排好，同一秒可能有很多条。现在想知道从第 4 秒开始，到第 9 秒之前一共有多少条事件。我会先写出区间 [4, 9)，然后找两个「第一个大于等于」。右边用 9 的左边界，才不会把下一段的第一条事件也算进来。

~~~python
def count_window(times, start, stop):
    if start >= stop:
        return 0
    return boundary(times, stop) - boundary(times, start)

assert count_window(a, 4, 9) == 3
assert count_window(a, 9, 10) == 1
assert count_window([], 0, 1) == 0
~~~

把这两个相邻窗口加起来，应该等于直接查 [4, 10) 的结果。这是一个很好用的自检方法，因为不用事先知道每一段的正确答案，照样能揪出重复计数。

## 最后一个隐含条件

两次查找各自只需对数级别的比较，但前提是输入已经有序。若一条迟到的日志被追加到末尾，时间变成 1、4、4、4、9、2，二分就不能保证结果。遇到真实数据我会先看返回顺序是否有保证，还会确认比较的是同一时区、同一精度的时间。

试着把所有时间都换成 4。查 [3, 4) 应该为零，查 [4, 5) 应该拿到全部事件。这一对测试比随机挑几条互不重复的时间更能说明边界有没有写对。
