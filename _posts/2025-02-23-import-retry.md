---
title: "导入到第 81 页断了，重跑怎么多出 80 页？"
categories: [RAG]
tags: [数据导入, 知识库]
summary: "从半途失败的导入任务出发，实作断点重跑，再处理删页和版本切换。"
lesson: 3
---

给知识库做第一个导入器，我会先在测试里安排一次断电。假设一本手册有 100 页，前 80 页已经写进检索库，第 81 页解析失败。修好解析器，重新点「导入」。后台显示成功，库里却有 180 条记录。

按每页一条来算，多出来的刚好是第一次成功写入的 80 页。搜索时，同一段规定占了好几个名额，后面的例外条款反倒挤不进来。这个故障从搜索页看像是排序不好，查导入批次才能看明白。

## 先复现，再让重复写入落到同一行

把一百页缩成三页。第一次只传前两页，第二次把三页全传。直接追加会得到五条。现在试试给每页一个固定的位置。

| 参数 | 含义 | 是否必须传入 |
| --- | --- | --- |
| `doc` | 文档标识，示例用“手册” | 必填 |
| `version` | 这一批内容的版本 | 必填 |
| `rows` | 按（页码，正文）组成的列表 | 必填 |

### 手动重放两次写入

先只盯住第 2 页。字典很像一排有编号的抽屉。把文档、版本、页码绑成一个元组，三个值合起来决定打开哪个抽屉。

~~~python
store = {}
key = ("手册", "v1", 2)
store[key] = "借期"       # 新增一个位置
store[key] = "借期"       # 重试，仍写在同一个位置
assert len(store) == 1
store["手册", "v2", 2] = "新借期"  # 换版本才多一个位置
assert len(store) == 2
~~~

换回三页的例子，第一批写 1、2，记录数从 0 到 2。重跑先写 1、2，数量仍是 2，直到写第 3 页才变成 3。

### 进阶：用循环处理整批

`rows[:2]` 取下标 0、1 的两行。循环每次取出一对值，分别交给 number 和 text。函数直接更新外面的 pages，没有显式 return，所以要看 pages 的内容，打印函数返回值只能看到 None。

~~~python
pages = {}
def ingest(doc, version, rows):
    for number, text in rows:
        # 用文档、版本和页码作为同一个键，重试时覆盖旧值
        pages[doc, version, number] = text

rows = [(1, "总则"), (2, "借期"), (3, "例外")]
# 第一次只写前两页，模拟中断
ingest("手册", "v1", rows[:2])
ingest("手册", "v1", rows)
assert len(pages) == 3
assert pages["手册", "v1", 3] == "例外"
~~~

字典里的键对应数据库里的复合唯一约束。同一个版本、同一页再写一次，只会更新原来的值。真要拆成一页多块，还得带上块序号和切分方案版本。不同空间里同名的手册也得分开，文件名本身不够稳定。

<figure class="lesson-chart">
<svg viewBox="0 0 600 251" role="img" aria-label="同样的两次导入，追加和按唯一键更新会产生不同的行数。" xmlns="http://www.w3.org/2000/svg">
<rect x="0" y="0" width="600" height="251" rx="7" fill="var(--panel)"/>
<text x="300" y="40" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">失败后直接追加</text>
<text x="90" y="81" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">首次写入</text>
<rect x="180" y="55" width="375" height="36" rx="7" fill="var(--tint)"/>
<rect x="180" y="55" width="166.66666666666666" height="36" rx="7" fill="var(--brand)"/>
<text x="263.3333333333333" y="80" fill="var(--on-brand)" text-anchor="middle" font-size="18" font-weight="600">80 页</text>
<text x="90" y="128" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">重跑之后</text>
<rect x="180" y="102" width="375" height="36" rx="7" fill="var(--tint)"/>
<rect x="180" y="102" width="375" height="36" rx="7" fill="var(--brand)"/>
<text x="367.5" y="127" fill="var(--on-brand)" text-anchor="middle" font-size="18" font-weight="600">80 + 100 = 180 条</text>
<path d="M35 158 L565 158" stroke="var(--sun)" stroke-width="3" fill="none"/>
<text x="90" y="206" fill="var(--ink)" text-anchor="middle" font-size="20" font-weight="600">按键更新</text>
<rect x="180" y="180" width="375" height="36" rx="7" fill="var(--tint)"/>
<rect x="180" y="180" width="208.33333333333334" height="36" rx="7" fill="var(--brand)"/>
<text x="284.1666666666667" y="205" fill="var(--on-brand)" text-anchor="middle" font-size="18" font-weight="600">100 页</text>
</svg>
<figcaption>图 3 · 同样的两次导入，追加和按唯一键更新会产生不同的行数。</figcaption>
</figure>

## 第二版少了一页怎么办

第二版把第三页的例外并进第二页。只覆盖前两页，会留下幽灵般的第三页。先删旧版又会出现另一个问题：万一导到一半失败，读者手里连完整的旧版都没有了。

我倾向于让新版本先写到独立区域。记录清单里的预期页码，逐页核对解析状态和索引可见性。通过检查后，才把读者使用的版本指针从 v1 切到 v2。查询开始时读一次版本，取正文和引用都沿用这个值。旧版等在途请求结束、回滚窗口过去再清理。

## 我会盯住哪三个数字

一次运行里，成功写入次数可能是 180，去重后的页数是 100，真正能被搜索到的页数却可能只有 99。把三者分开记，才能看出故障停在写入前、去重时，还是索引刷新时。

最后再做一次反向测试。让新版漏掉第二页，却把第一页写两次。只看写入总数会误以为齐了，对比预期页码集合就能发现缺口。此时读者仍应看到完整旧版。

## 换成数据库后怎么查重

为了让问题在本地也能复现，下面用 SQLite 模拟一次旧导入器的写入。把文档、版本和页码一起分组，观察哪一组出现了多次。

~~~sql
CREATE TABLE staging(doc TEXT, ver TEXT, page_no INTEGER);
INSERT INTO staging VALUES
  ('手册','v1',1), ('手册','v1',2),
  ('手册','v1',1), ('手册','v1',2), ('手册','v1',3);

-- 每组对应一页，统计这页实际写了几次
SELECT doc, ver, page_no, count(*) AS copies
FROM staging
GROUP BY doc, ver, page_no
-- 分组以后只保留重复的页
HAVING count(*) > 1
ORDER BY page_no;
~~~

预期会返回第 1 页和第 2 页，每页各两份。若同一页的正文摘要不一样，我会先比对原文件版本和解析器版本，确定哪份正确。直接挑最后写入的记录可能留下重跑时产生的空白页。确认好数据后，再给正式表的键列加上非空和联合唯一约束。
