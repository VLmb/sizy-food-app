const { barcode, valid } = require("./foods");
const fields =
  "code,product_name_ru,product_name,brands,nutriments,data_quality_errors_tags";
function parseProduct(code, body) {
  const p = body?.product;
  const returned = barcode(p?.code);
  if (
    !barcode(code) ||
    !returned ||
    returned.padStart(14, "0") !== code.padStart(14, "0")
  )
    return null;
  const clean = (value) =>
    typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  let name = clean(p.product_name_ru) || clean(p.product_name);
  if (!name || name.length > 300) return null;
  const brand = clean(p.brands).split(",")[0];
  if (
    brand &&
    brand.length <= 48 &&
    !name.toLowerCase().includes(brand.toLowerCase())
  )
    name += " · " + brand;
  const v = ["energy-kcal", "proteins", "fat", "carbohydrates"].map(
    (k) => p.nutriments?.[k + "_100g"],
  );
  const food = { id: "off" + returned, code: returned, name, v };
  const [k, protein, fat, carbs] = v;
  if (
    !valid(food) ||
    p.data_quality_errors_tags?.length ||
    k > 930 ||
    protein + fat + carbs > 102 ||
    Math.abs(4 * (protein + carbs) + 9 * fat - k) > Math.max(25, k * 0.3)
  )
    return { name };
  return food;
}

async function fetchProduct(code, signal, native) {
  if (!barcode(code) || barcode(code) !== code) return null;
  const gtin = code.length === 12 ? "0" + code : code;
  const response = await fetch(
    "https://world.openfoodfacts.org/api/v2/product/" +
      gtin +
      ".json?fields=" +
      fields +
      "&app_name=SizyFood&app_version=0.1",
    {
      signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: native
        ? {
            "User-Agent":
              "SizyFood/0.1 (https://github.com/VLmb/sizy-food-app)",
          }
        : {},
    },
  );
  if (response.status === 404) return null;
  if (!response.ok) throw Error("OFF " + response.status);
  return parseProduct(code, await response.json());
}
module.exports = { fetchProduct, parseProduct };
