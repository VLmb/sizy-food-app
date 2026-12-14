"""python import.py path/to/FoodData_Central_sr_legacy_food_csv_2018-04.zip"""
import csv, io, json, sys, zipfile

archive = zipfile.ZipFile(sys.argv[1])
def rows(name):
    path = next(p for p in archive.namelist() if p.endswith('/'+name+'.csv'))
    return csv.DictReader(io.TextIOWrapper(archive.open(path), encoding='utf-8-sig'))

values = {}
for r in rows('food_nutrient'):
    values.setdefault(r['fdc_id'], {})[r['nutrient_id']] = float(r['amount'])
keys = ['1008','1003','1004','1005']
with open('usda.json','w') as f:
    data = [[r['description'],*[values[r['fdc_id']][k] for k in keys],r['fdc_id']]
            for r in rows('food') if all(k in values.get(r['fdc_id'],{}) for k in keys)]
    print(len(data))
    json.dump(data,f,ensure_ascii=False,separators=(',',':'))
