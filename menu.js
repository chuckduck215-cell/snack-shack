/* Shared menu data — edit the prices, names and emoji here and both the
   order page and the kitchen page pick up the change. Keep every id unique:
   old order links still refer to items by id. */
const MENU = [
  {
    id: "candy",
    name: "Candy",
    emoji: "🍬",
    items: [
      { id: "c-snickers",  name: "Snickers",          price: 1.5, emoji: "🍫" },
      { id: "c-mm",        name: "M&M's",             price: 1.5, emoji: "🍫" },
      { id: "c-skittles",  name: "Skittles",          price: 1.5, emoji: "🌈" },
      { id: "c-starburst", name: "Starburst",         price: 1.5, emoji: "🍭" },
      { id: "c-sour",      name: "Sour Patch Kids",   price: 1.75, emoji: "😝" },
      { id: "c-gummy",     name: "Gummy Worms",       price: 1.25, emoji: "🪱" },
      { id: "c-reeses",    name: "Reese's Cups",      price: 1.5, emoji: "🥜" },
      { id: "c-airheads",  name: "Airheads",          price: 0.75, emoji: "💨" },
      { id: "c-lolli",     name: "Lollipop",          price: 0.5, emoji: "🍭" }
    ]
  },
  {
    id: "chips",
    name: "Chips & Snacks",
    emoji: "🥔",
    items: [
      { id: "s-doritos",  name: "Doritos",          price: 1.5, emoji: "🔺" },
      { id: "s-cheetos",  name: "Cheetos",          price: 1.5, emoji: "🧀" },
      { id: "s-lays",     name: "Lay's Classic",    price: 1.25, emoji: "🥔" },
      { id: "s-fritos",   name: "Fritos",           price: 1.25, emoji: "🌽" },
      { id: "s-pringles", name: "Pringles",         price: 2.0, emoji: "🥫" },
      { id: "s-popcorn",  name: "Popcorn",          price: 1.0, emoji: "🍿" },
      { id: "s-pretzels", name: "Pretzels",         price: 1.0, emoji: "🥨" },
      { id: "s-goldfish", name: "Goldfish",         price: 1.25, emoji: "🐠" }
    ]
  },
  {
    id: "drinks",
    name: "Drinks",
    emoji: "🥤",
    items: [
      { id: "d-water",    name: "Water",            price: 1.0, emoji: "💧" },
      { id: "d-coke",     name: "Coke",             price: 1.75, emoji: "🥤" },
      { id: "d-sprite",   name: "Sprite",           price: 1.75, emoji: "🍋" },
      { id: "d-drpepper", name: "Dr Pepper",        price: 1.75, emoji: "🌶️" },
      { id: "d-rootbeer", name: "Root Beer",        price: 1.75, emoji: "🍺" },
      { id: "d-gatorade", name: "Gatorade",         price: 2.0, emoji: "⚡" },
      { id: "d-lemonade", name: "Lemonade",         price: 1.5, emoji: "🍋" },
      { id: "d-juice",    name: "Juice Box",        price: 1.0, emoji: "🧃" },
      { id: "d-hotcocoa", name: "Hot Cocoa",        price: 2.0, emoji: "☕" }
    ]
  }
];

/* Flat id -> item lookup, with the category stapled on. */
const ITEMS = {};
MENU.forEach(function (cat) {
  cat.items.forEach(function (item) {
    ITEMS[item.id] = Object.assign({ category: cat.name, categoryId: cat.id }, item);
  });
});

function money(n) {
  return "$" + n.toFixed(2);
}
