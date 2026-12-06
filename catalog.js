// Starter recipe estimates per listed serving. Carbs use total carbohydrate.
// Values vary with ingredients and preparation, especially oil and gravy.
// Nutrition order: carbohydrate g, kcal, protein g, fat g, fibre g.
// Grocery quantities are approximate raw weights for one person.
export const meals = {
  breakfast: [
    ['pesarattu', 'Pesarattu, boiled egg & cucumber', 'Andhra', 1, 'plate', [27, 255, 15, 10, 7], { 'Whole green moong': 40, Cucumber: 80, Ginger: 5, Eggs: 1 }, 'Soak the moong tonight.'],
    ['idli', 'Idli, vegetable sambar & boiled egg', 'Andhra', 1, 'plate', [33, 260, 14, 9, 5], { 'Idli batter': 85, 'Toor dal': 20, 'Mixed vegetables': 100, Eggs: 1 }, 'Check that you have idli batter.'],
    ['dosa', 'Small dosa, sambar & plain curd', 'Telangana', 1, 'plate', [34, 265, 12, 9, 5], { 'Dosa batter': 75, 'Toor dal': 20, 'Mixed vegetables': 100, 'Plain curd': 100 }, 'Chop vegetables for sambar.'],
    ['upma', 'Vegetable upma & boiled egg', 'Andhra', 1, 'plate', [31, 265, 12, 11, 4], { 'Semolina': 32, 'Mixed vegetables': 120, Eggs: 1 }, 'Chop the vegetables.'],
    ['atukula', 'Atukula upma with peanuts & curd', 'Telangana', 1, 'plate', [34, 275, 10, 12, 4], { Poha: 30, Peanuts: 12, 'Mixed vegetables': 80, 'Plain curd': 100 }, 'Chop the vegetables.'],
  ],
  lunch: [
    ['palakura', 'Rice, palakura pappu & bendakaya kura', 'Andhra', 1, 'plate', [42, 305, 12, 9, 9], { Rice: 28, 'Toor dal': 30, Spinach: 100, Okra: 140 }, 'Wash the spinach and okra.'],
    ['gongura', 'Rice, gongura pappu & green beans', 'Andhra', 1, 'plate', [41, 300, 12, 9, 9], { Rice: 28, 'Toor dal': 30, 'Gongura leaves': 70, 'Green beans': 150 }, 'Wash the gongura and trim the beans.'],
    ['pappu', 'Tomato pappu, brown rice & cabbage kura', 'Telangana', 1, 'plate', [43, 310, 12, 9, 9], { 'Brown rice': 28, 'Toor dal': 35, Tomato: 80, Cabbage: 150 }, 'Shred the cabbage.'],
  ],
  snack: [
    ['curd', 'Plain curd & cucumber', 'Andhra', 1, 'bowl', [9, 100, 5, 5, 1], { 'Plain curd': 125, Cucumber: 80 }, ''],
    ['sundal', 'Senagalu with cucumber & lemon', 'Telangana', 1, 'bowl', [17, 105, 5, 2, 5], { Chickpeas: 25, Cucumber: 60, Lemon: 15 }, 'Soak the chickpeas tonight.'],
    ['peanuts', 'Roasted peanuts & cucumber', 'Telangana', 1, 'bowl', [6, 125, 5, 10, 2], { Peanuts: 20, Cucumber: 80 }, ''],
  ],
  dinner: [
    ['egg-rotte', 'Jonna rotte, tomato egg curry & greens', 'Telangana', 1, 'plate', [29, 280, 13, 13, 6], { 'Jowar flour': 30, Eggs: 1, Tomato: 100, Onion: 40, Spinach: 100 }, 'Wash the greens and chop the onion.'],
    ['tofu', 'Jonna rotte, vankaya kura & tofu', 'Telangana', 1, 'plate', [32, 300, 15, 13, 8], { 'Jowar flour': 30, Brinjal: 160, Tofu: 100, Tomato: 60 }, 'Set aside flour and tofu.'],
    ['gourd', 'Pesara pappu, sorakaya kura & small roti', 'Andhra', 1, 'plate', [39, 285, 12, 9, 8], { 'Wheat flour': 25, 'Split moong dal': 35, 'Bottle gourd': 160 }, 'Set aside the dal and flour.'],
    ['chicken', 'Jonna rotte, chicken kura & green beans', 'Telangana', 1, 'plate', [30, 340, 30, 12, 7], { 'Jowar flour': 30, Chicken: 125, 'Green beans': 150, Onion: 40, Tomato: 80 }, 'Check that you have chicken and green beans.'],
  ],
};

const logOnly = [
  ['egg', 'Boiled egg', '', 1, 'piece', [1, 78, 6, 5, 0]],
  ['rice', 'Cooked rice', '', 100, 'g', [28, 130, 3, 0, 0]],
  ['okra', 'Bendakaya kura', '', 100, 'g', [9, 95, 2, 7, 3]],
  ['dal', 'Palakura pappu', '', 100, 'g', [13, 105, 5, 4, 4]],
  ['bottle-gourd', 'Sorakaya kura', '', 100, 'g', [6, 69, 2, 5, 2]],
  ['egg-curry', 'Tomato egg curry', '', 100, 'g', [5, 127, 7, 9, 1]],
  ['idli-piece', 'Idli', '', 1, 'piece', [14, 69, 2, 0, 1]],
  ['dosa-piece', 'Plain dosa', '', 1, 'piece', [19, 112, 3, 4, 1]],
  ['rotte', 'Jonna rotte', '', 1, 'piece', [23, 108, 3, 1, 3]],
  ['plain-curd', 'Plain curd', '', 100, 'g', [5, 61, 4, 3, 0]],
];

export const foods = Object.fromEntries([...Object.values(meals).flat(), ...logOnly].map(
  ([id, name, region, amount, unit, nutrition, groceries = {}, prep = '']) =>
    [id, { id, name, region, amount, unit, nutrition, groceries, prep }],
));
