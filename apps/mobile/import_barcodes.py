"""Build an additional barcode-only index from the same ODbL Open Food Facts TSV as off.json."""
import gzip
import html
import json
import math
import re
import sys
from collections import Counter

def valid(code):
    return (re.fullmatch(r"[0-9]{8}|[0-9]{12,14}", code)
            and code.strip("0")
            and sum(int(x) * (1 if i % 2 == 0 else 3) for i,x in enumerate(reversed(code))) % 10 == 0)

def nutrition(row):
    if row["data_quality_errors_tags"]:
        return []
    try:
        k,p,f,c = (round(float(row[key + "_100g"]), 2) for key in
                   ("energy-kcal", "proteins", "fat", "carbohydrates"))
    except ValueError:
        return []
    if (not all(math.isfinite(x) and x >= 0 for x in (k,p,f,c))
            or k > 930 or p+f+c > 102 or max(p,f,c) > 100
            or abs(4*(p+c)+9*f-k) > max(25,k*.30)):
        return []
    return [k,p,f,c]

def clean(value):
    return " ".join(html.unescape(value).split()).strip(" ,.")

with open("off.json", encoding="utf8") as source:
    known = {code.zfill(14) for code,*_ in json.load(source)}
extra = {}
with gzip.open(sys.argv[1]) as file:
    header = file.readline().decode("utf-8-sig").strip().split("\t")
    for line in file:
        # GS1 Russia prefixes are a discovery hint, not evidence of country of manufacture.
        if not (line.startswith(b"46") or b"en:russia" in line):
            continue
        fields = line.decode().rstrip("\r\n").split("\t")
        if len(fields) != len(header):
            continue
        row = dict(zip(header,fields))
        code = row["code"]
        if not (re.fullmatch(r"46[0-9]{11}",code) or "en:russia" in row["countries_tags"].split(",")):
            continue
        if not valid(code) or code.zfill(14) in known:
            continue
        name = clean(row["product_name"])
        if not 2 <= len(name) <= 140 or not re.search(r"[а-яёa-z]{2}",name,re.I):
            continue
        brand = clean(row["brands"].split(",")[0])
        if brand and len(brand)<48 and brand.lower() not in name.lower():
            name += " · " + brand
        item = [name,*nutrition(row)]
        key = code.zfill(14)
        if len(item) > len(extra.get(key,[])):
            extra[key] = item
print(len(extra),Counter(len(v) for v in extra.values()))
with open("barcodes.json","w",encoding="utf8") as out:
    json.dump(extra,out,ensure_ascii=False,separators=(",",":"),sort_keys=True)
