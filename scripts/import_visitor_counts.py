"""用本地 CSV 中的国家和地区汇总数据替换访客地图数据。请勿使用个人访问记录。"""

import argparse
import csv
from datetime import date
import json
from pathlib import Path
import re
import tempfile


ASSETS = Path(__file__).resolve().parents[1] / "assets" / "visitors"
REGIONS = ASSETS / "regions.json"


def parse_date(value):
    if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value):
        raise argparse.ArgumentTypeError("日期格式应为 YYYY-MM-DD")
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError:
        raise argparse.ArgumentTypeError("日期不存在") from None


def aggregate(source):
    regions = json.loads(REGIONS.read_text(encoding="utf-8-sig"))
    if not isinstance(regions, dict) or not regions:
        raise ValueError("地区代码表为空或格式有误")
    counts = {}
    with source.open(encoding="utf-8-sig", newline="") as stream:
        rows = csv.reader(stream, strict=True)
        if next(rows, None) != ["country_code", "visits"]:
            raise ValueError("CSV 表头必须为 country_code,visits，不能包含其他列")
        for row in rows:
            if not row:
                continue
            if len(row) != 2:
                raise ValueError(f"第 {rows.line_num} 行必须恰好有两列")
            code, value = (field.strip() for field in row)
            if not re.fullmatch("[A-Za-z]{2}", code) or code.upper() not in regions:
                raise ValueError(f"第 {rows.line_num} 行的国家或地区代码无效")
            if not re.fullmatch("[0-9]+", value) or int(value) <= 0:
                raise ValueError(f"第 {rows.line_num} 行的访问次数必须为正整数")
            code = code.upper()
            counts[code] = counts.get(code, 0) + int(value)
    if not counts:
        raise ValueError("CSV 中没有汇总数据")
    if sum(counts.values()) > 2**53 - 1:
        raise ValueError("访问总数超出浏览器可精确显示的整数范围")
    return dict(sorted(counts.items()))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path, help="UTF-8 CSV，表头为 country_code,visits")
    parser.add_argument("--start", type=parse_date, metavar="YYYY-MM-DD", help="统计开始日期")
    parser.add_argument("--end", type=parse_date, metavar="YYYY-MM-DD", help="统计结束日期")
    parser.add_argument("--output", type=Path, default=ASSETS / "counts.json",
                        help="输出文件，默认为网站 assets/visitors/counts.json")
    args = parser.parse_args()
    if bool(args.start) != bool(args.end):
        parser.error("请同时提供 --start 和 --end，或同时省略")
    if args.start and args.start > args.end:
        parser.error("统计开始日期不能晚于结束日期")
    try:
        output = args.output.resolve()
        if output in (args.csv.resolve(), REGIONS.resolve()):
            parser.error("输出路径不能覆盖 CSV 或地区代码表")
        visits = aggregate(args.csv)
        data = {"start": args.start, "end": args.end, "visits": visits}
        output.parent.mkdir(parents=True, exist_ok=True)
        # Write alongside the destination so a failed import preserves the old data.
        tmp = tempfile.NamedTemporaryFile(dir=output.parent, mode="w", encoding="utf-8", delete=False)
        try:
            with tmp:
                json.dump(data, tmp, indent=2)
                tmp.write("\n")
            Path(tmp.name).replace(output)
        finally:
            Path(tmp.name).unlink(missing_ok=True)
    except (ValueError, OSError, csv.Error) as error:
        parser.error(str(error))
    print(f"已写入 {len(visits)} 个国家和地区的 {sum(visits.values())} 次访问。")


if __name__ == "__main__":
    main()
