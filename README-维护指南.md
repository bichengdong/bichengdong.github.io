# 网站维护指南

## 网站结构

```
bichengdong.github.io/
├── index.md                 # 中文首页
├── cv.md                    # 中文简历
├── publications.md          # 中文论文
├── teaching.md              # 中文教学
├── statistics.md            # 统计宇宙
├── statistics/map/          # 统计学派世界地图
├── games.md                 # 游戏栏目
├── games/biostatistics/     # 生物统计奇妙对决
├── en/                      # 英文页面
│   ├── index.md
│   ├── cv.md
│   ├── publications.md
│   ├── statistics.md
│   ├── games.md
│   └── teaching.md
├── photo.jpg                # 中英文首页的圆形照片
├── assets/images/           # 图片资源
│   ├── publication-map.png
│   ├── google-scholar.png
│   └── researchgate.png
├── _includes/               # 页面组件
│   ├── header.html          # 导航栏
│   ├── footer.html          # 页脚
│   └── language-switcher.html
├── assets/main.scss         # 全站样式
└── _config.yml              # 网站配置
```

Zotero 文献导出和其他仅供本机使用的资料放在 `_local/`。Git 和 Jekyll 都会忽略这个目录。

---

## 页面 Front Matter 说明

每个 `.md` 文件开头必须包含 front matter（YAML 格式）：

```yaml
---
layout: page
title: 页面标题
lang: zh          # 中文页面用 zh，英文页面用 en
permalink: /en/cv/  # 英文页面需要设置永久链接
---
```

**重要：** `lang` 字段决定导航栏显示中文还是英文菜单。

---

## 常见修改操作

### 1. 添加新论文

同时编辑 `publications.md` 和 `en/publications.md`。按论文发表语言选“中文论文”或“英文论文”，将条目放入相应年份的 `<ol reversed="reversed" start="…">`。每个语言分区独立编号，最新一篇的编号等于该分区总篇数，随后逐篇递减。补录旧文时，同步调整受影响年份的 `start`。

以 2017 年的一篇英文论文为例。

```html
<li class="pub-entry" id="pub-10-1111-1442-1984-12141" data-language="en" data-year="2017">
  Liu, L. &amp; <strong>Dong, B.-C.</strong><sup>*</sup> (2017).
  <span class="pub-title">Effects of soil heterogeneity and clonal integration on <em>Alternanthera philoxeroides</em> populations with a radial ramet aggregation</span>.
  <em>Plant Species Biology</em>, 32(3), 189–199.
  <a href="https://doi.org/10.1111/1442-1984.12141" target="_blank" rel="noopener">DOI: 10.1111/1442-1984.12141</a>
</li>
```

- 同一论文在两页使用相同且稳定的 `id`。沿用 `pub-` 加 DOI 的格式，将 DOI 转为小写，标点替换为连字符。无 DOI 时用期刊、年份和题名关键词组成唯一标识。
- `data-language` 填论文语言（`zh` 或 `en`），`data-year` 填条目所列年份。用 `.pub-title` 包住题名。英文页的中文论文将中文原题和英文译题一并包入。
- 董必成为第一、共同第一或通讯作者时加粗姓名。用 `<sup>†</sup>` 标记共同第一作者，用 `<sup>*</sup>` 标记董必成的通讯作者身份。
- 在 `_data/publication_topics.yml` 中按“研究方向 → 子主题”维护专题图。将符合主题的论文 `id` 加入一个子主题的 `ids` 列表。如同时研究另一子主题，可将该 `id` 加入后者的 `related_ids`。符合时间线署名和语言条件的待归类论文，暂列在与 `Clonal plant ecology` 和 `Plant invasions` 并列的 `others` 大类中。将论文分配给子主题后，站点会自动移至该主题。

### 2. 更新论文统计与地图


更新两个页面顶部的总篇数以及中、英文篇数，核对各语言分区的条目数和起始编号。研究时间线展示董必成担任第一或通讯作者（含共同第一和共同通讯）的英文论文，以站点表示论文，以换乘线表示交叉主题。在植物入侵的控制实验与野外调查专题下，将野外调查的论文 ID 记入 `field_ids`。运行 `python scripts/render_publication_map.py` 可重新生成时间线的 PNG。运行 `python scripts/render_publication_map.py --html research-map.html` 可导出独立的交互预览。

### 3. 修改 CV 信息

在 `cv.md` 和 `en/cv.md` 顶部修改姓名、职务和单位。在正文的教育或工作经历中，依照已有记录添加日期、学位或职务及单位。

```markdown
2020 – 至今
: **副教授**<br>北京林业大学
```

### 4. 更换头像

两种语言的首页共用根目录中的 `photo.jpg`。更换照片时可沿用这个文件名，并在 `_includes/profile-portrait.html` 中更新照片描述和原图尺寸。

### 5. 添加学术兼职

在 CV 页面的学术兼职部分添加：

```markdown
2023–至今
: **青年编委**<br><i>期刊名</i>
```

### 6. 更新统计宇宙

中英文入口分别为 `/statistics/` 和 `/en/statistics/`。入口文案在两份 `statistics.md` 中，栏目导航在 `_layouts/statistics.html` 中。互动地图与游戏保留各自的独立页面。更换地图时，同步更新 `assets/statistics/` 下的预览图、资料与肖像授权清单、课堂包。课堂包包含可离线打开的完整 HTML、高清海报和署名文件。

### 7. 更新首页访客来源

中英文首页共用 `assets/visitors/counts.json`。地图只读取本站静态文件，没有自动采集功能。统计单位为访问次数，无法据此计算独立访客数。没有汇总数据时，页面显示“暂无访客来源数据”。

1. 将已有的地区汇总表放在 `_local/visits.csv`。使用 UTF-8 编码，首行为 `country_code,visits`，每行填一个国家或地区的两位 ISO 代码和正整数访问次数。只使用可以公开的汇总数据，不要放入 IP、姓名、时间戳或逐条访问记录。
2. 在仓库根目录运行下列命令。需要标明统计时段时，追加 `--start YYYY-MM-DD --end YYYY-MM-DD`，将日期替换成实际的起止日期。

```powershell
python scripts/import_visitor_counts.py _local/visits.csv
git diff -- assets/visitors/counts.json
```

3. 检查总数和时段，确认后提交并推送 `assets/visitors/counts.json`。每次导入会合并 CSV 中的重复地区并替换整份旧数据。源 CSV 留在本机。

底图使用 Natural Earth 低分辨率陆地数据和 Equal Earth 投影。地区名称来自 Babel 的 CLDR 数据。小岛等地区的示意点参考 IANA 时区表。地图点阵表示陆地，气泡表示地区访问量，位置只代表国家或地区。

---

## 提交更改

### 方法一：命令行

```bash
cd bichengdong.github.io
git add .
git commit -m "描述你的修改"
git push
```

### 方法二：GitHub 网页

1. 在 GitHub 仓库页面直接编辑文件
2. 点击 "Commit changes"

---

## 注意事项

1. **中英文同步**：修改中文页面后，记得同步修改对应的英文页面
2. **lang 字段**：确保每个页面都有正确的 `lang: zh` 或 `lang: en`
3. **图片大小**：建议图片压缩后上传，避免加载过慢
4. **本地预览**：

```bash
bundle exec jekyll serve
# 访问 http://localhost:4000
```

---

## 文件对应关系

| 中文              | 英文                 | 说明  |
| --------------- | ------------------ | --- |
| index.md        | en/index.md        | 首页  |
| cv.md           | en/cv.md           | 简历  |
| publications.md | en/publications.md | 论文  |
| teaching.md     | en/teaching.md     | 教学  |
| statistics.md   | en/statistics.md   | 统计宇宙 |
| games.md        | en/games.md        | 游戏  |

---

## 联系方式修改

中英文简历共用 `_config.yml` 中的 `email`。电话及拨号链接位于 `_layouts/cv.html`。两种语言的邮寄地址分别在 `cv.md` 和 `en/cv.md` 的 `address` 字段中维护。

---

*最后更新于 2026 年 12 月*
