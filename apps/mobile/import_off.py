"""Extract a separate Russian-language Open Food Facts database (ODbL 1.0).
Run from apps/mobile: python import_off.py en.openfoodfacts.org.products.csv.gz
"""
import gzip
import json
import math
import re
import sys
from collections import Counter

regions = "russia belarus kazakhstan kyrgyzstan uzbekistan armenia azerbaijan tajikistan turkmenistan moldova".split()
tags = {"en:" + country for country in regions}
pattern = re.compile(b"en:(" + b"|".join(c.encode() for c in regions) + b")")
fields = ["energy-kcal_100g", "proteins_100g", "fat_100g", "carbohydrates_100g"]
food = {}
counts = Counter()

def clean(s):
    return " ".join(s.split()).strip(" ,.")

with gzip.open(sys.argv[1]) as file:
    header = file.readline().decode("utf-8-sig").strip().split("\t")
    idx = {s:i for i,s in enumerate(header)}
    for line in file:
        if not pattern.search(line):
            continue
        row = line.decode().rstrip("\r\n").split("\t")
        if len(row) != len(header):
            continue
        def value(key):
            return row[idx[key]]
        markets = set(value("countries_tags").split(",")) & tags
        if not markets:
            continue
        code = value("code")
        name = clean(value("product_name"))
        if (not re.fullmatch(r"[0-9]{8,14}",code) or not re.search("[А-Яа-яЁё]{2}",name)
                or len(name)>140 or value("data_quality_errors_tags")):
            continue
        try:
            v = [round(float(value(f)),2) for f in fields]
        except ValueError:
            continue
        k,p,f,c = v
        if (not all(math.isfinite(x) and x >= 0 for x in v) or k>930 or p+f+c>102
                or max(p,f,c)>100 or abs(4*(p+c)+9*f-k)>max(25,k*.30)):
            continue
        brand = clean(value("brands").split(",")[0])
        if brand and len(brand)<48 and brand.lower() not in name.lower():
            name += " · " + brand
        food[code] = [code,name,*v]
        counts.update(markets)
print(len(food),counts)
with open("off.json","w") as out:
    json.dump(list(food.values()),out,ensure_ascii=False,separators=(",",":"))
