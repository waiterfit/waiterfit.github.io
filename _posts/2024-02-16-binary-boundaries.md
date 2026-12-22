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

## 先把函数的括号读懂

我把两个问题合成了一个函数。先用三行代码把第三个参数单独拎出来，看看 Python 怎么给它填值。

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

## 先找中间，再决定哪半边不用看

| 参数 | 含义 | 是否必须传入 |
| --- | --- | --- |
| `a` | 升序列表，例如 [1, 4, 4, 4, 9] | 必填 |
| `x` | 要查找的数，例如 4 | 必填 |
| `after` | 相等时是否继续向右走 | 可省略，默认 False |

### Python 除法到底写 / 还是 //？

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

留意括号。`(lo + hi) // 2` 先加后除。写成 `lo + hi // 2` 就会先除后加。用第二轮可能遇到的 lo = 3、hi = 5 试一下，正确中点是 4，漏掉括号却算出 5，已经越界了。

### 普通除法能保留精确值吗？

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

### 如果想向上取整呢？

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

回到二分查找，这里不能直接把中点改成向上取整。举个只剩一个元素的例子，lo = 0、hi = 1，向上取整会得到 1，访问下标 1 就越界了。

### 把最难的一句拆成两次判断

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

原来写成一行的 `assert boundary(a, 4, True) - boundary(a, 4) == 3`，就是先算右边界，再减去左边界，最后检查差是不是 3。这里的 `=` 给变量赋值，`==` 比较两边是否相等。

## 最绕的条件，只看相等的那一轮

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

实际写 Python 时，我会直接用 `bisect_left` 和 `bisect_right`。自己写一遍最大的收获，是知道该拿哪些输入去测边界。

## 换成日志查询，右端点该不该算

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

## 最后一个隐含条件

两次查找各自只需对数级别的比较，但前提是输入已经有序。若一条迟到的日志被追加到末尾，时间变成 1、4、4、4、9、2，二分就不能保证结果。遇到真实数据我会先看返回顺序是否有保证，还会确认比较的是同一时区、同一精度的时间。

试着把所有时间都换成 4。查 [3, 4) 应该为零，查 [4, 5) 应该拿到全部事件。这一对测试比随机挑几条互不重复的时间更能说明边界有没有写对。
