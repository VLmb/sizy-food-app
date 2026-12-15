const meals = [
  { id: "breakfast", name: "Завтрак", icon: "sunrise" },
  { id: "lunch", name: "Обед", icon: "sun" },
  { id: "dinner", name: "Ужин", icon: "moon" },
  { id: "snack", name: "Перекус", icon: "coffee" },
  { id: "unspecified", name: "Без категории", icon: "minus" },
];
const mealInfo = (id) => meals.find((m) => m.id === id) || meals[4];
function groupMeals(entries) {
  return meals
    .map((m) => ({
      ...m,
      items: entries.filter((x) => mealInfo(x.meal).id === m.id),
    }))
    .filter((group) => group.items.length);
}
module.exports = { meals, mealInfo, groupMeals };
