export const ASSETS = {
  filmMp4:
    "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261219_061652_a83848ad-f985-4d9f-a404-dc7ef760ee03.mp4",
  startStillRaw:
    "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261219_061538_39776c38-ded0-41e8-b47f-e588d8ae75c7.png",
  pourStillRaw:
    "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261218_120031_f4dd9b2e-b4fd-4cba-a27c-e4a0f8d06a8d.png",
} as const;

export const CAFE_INFO = {
  name: "Fursat Café",
  hindiName: "फुरसत कैफे",
  tagline: "Tea · Coffee · Small Eats",
  motto: "Good Food, Good Mood",
  address: "Kutchery Rd, near Bata Showroom, opposite Kotak Mahindra Bank, Nirala Nagar, Raebareli, Uttar Pradesh 229001, India",
  shortAddress: "Kutchery Rd, near Bata Showroom, opposite Kotak Mahindra Bank, Raebareli",
  timings: "Mon–Sun: 11 AM – 10 PM",
  statusLabel: "Open daily · Closes 10 PM",
  phone: "+91 70817 70100",
  phoneRaw: "917081770100",
  telHref: "tel:+917081770100",
  mapsHref:
    "https://www.google.com/maps/search/?api=1&query=Fursat+Cafe+Kutchery+Rd+near+Bata+Showroom+Nirala+Nagar+Raebareli+229001",
  instagramHandle: "@fursateindia",
  instagramUrl: "https://www.instagram.com/fursateindia/",
  instagramQr: `${import.meta.env.BASE_URL}assets/fursat/instagram-qr.jpg`,
  reelUrl: "https://www.instagram.com/reel/DgmEZV7pncA/?evlk=djluNjFicmQ3MTB3",
  reelEmbedUrl: "https://www.instagram.com/reel/DgmEZV7pncA/embed/",
  amenities: [
    "Family-friendly seating",
    "WhatsApp support",
    "Cash & Google Pay accepted",
  ],
  offerings:
    "Pizza, burgers, pasta, sandwiches, Chinese, North Indian, fast food, snacks, coffee, cold coffee, mocktails & shakes",
} as const;

export function higgsWrap(url: string, width: number, quality = 85): string {
  return `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(url)}&w=${width}&q=${quality}`;
}

export const clamp = (v: number, lo = 0, hi = 1): number =>
  v < lo ? lo : v > hi ? hi : v;

export const lerp = (a: number, b: number, t: number): number =>
  a + (b - a) * t;

export const seg = (t: number, a: number, b: number): number =>
  clamp((t - a) / (b - a), 0, 1);

export const smooth = (t: number): number => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

export const eout = (t: number): number => {
  const x = 1 - clamp(t, 0, 1);
  return 1 - x * x * x;
};

export function sampleKnots(t: number, knots: readonly (readonly [number, number])[]): number {
  if (t <= knots[0][0]) return knots[0][1];
  for (let i = 1; i < knots.length; i++) {
    const [t1, v1] = knots[i];
    if (t <= t1) {
      const [t0, v0] = knots[i - 1];
      return lerp(v0, v1, seg(t, t0, t1));
    }
  }
  return knots[knots.length - 1][1];
}

export function createSeededRng(seed = 7): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export const SPLASH_RING_KNOTS: readonly (readonly [number, number])[] = [
  [1.16, 0.157],
  [1.24, 0.383],
  [1.32, 0.436],
  [1.4, 0.523],
  [1.48, 0.575],
  [1.56, 0.784],
  [1.64, 0.871],
  [1.8, 1.08],
  [2.05, 1.4],
];

export const FILM_REEL_KNOTS: readonly (readonly [number, number])[] = [
  [3.94, 0.84],
  [4.5, 1.1],
  [5.3, 2.1],
  [5.6, 2.55],
  [5.8, 2.95],
  [6.05, 3.25],
  [6.94, 5.16],
];

export interface SpokeBarDef {
  text: string;
  a: number;
  rf: number;
  rn: number;
  dn: number;
  w: number;
}

export const SPOKE_BARS: readonly SpokeBarDef[] = [
  { text: "CRAFT BURGERS", a: 17.7, rf: 113, rn: 226, dn: -400, w: 42 },
  { text: "COLD COFFEE", a: 4.0, rf: 239, rn: 370, dn: -350, w: 36 },
  { text: "PIZZA & PASTA", a: -170.4, rf: 198, rn: 351, dn: -380, w: 40 },
  { text: "FRESH BREWS", a: -27.0, rf: 171, rn: 346, dn: -360, w: 40 },
  { text: "", a: 154, rf: 199, rn: 370, dn: -250, w: 9 },
  { text: "", a: -10, rf: 60, rn: 120, dn: -250, w: 8 },
  { text: "", a: 75, rf: 70, rn: 150, dn: -250, w: 7 },
];

export interface SignatureShowcaseItem {
  id: string;
  tag: string;
  name: string;
  category: string;
  price: number | null;
  priceLabel: string;
  notes: string;
  description: string;
  image: string;
  accentColor: string;
  cardBg: string;
  cardInk: string;
}

// 6 Signature dishes & drinks featured in the 3D Ring Carousel
export const SIGNATURE_ITEMS: readonly SignatureShowcaseItem[] = [
  {
    id: "crispy-paneer-burger",
    tag: "House Favourite",
    name: "Crispy Paneer",
    category: "Burgers",
    price: 150,
    priceLabel: "₹150",
    notes: "Crunchy paneer patty, cheddar melt, jalapeños, house dip",
    description:
      "A visitor-recommended café staple on a toasted sesame bun with crisp lettuce, fresh tomato, red onion, and creamy sauce.",
    image: `${import.meta.env.BASE_URL}assets/fursat/crispy-burger.jpg`,
    accentColor: "#8B5E3C",
    cardBg: "#F5EFE7",
    cardInk: "#2F2219",
  },
  {
    id: "biscoff-cold-coffee",
    tag: "Signature Sip",
    name: "Biscoff Shake",
    category: "Cold Coffee & Shakes",
    price: null,
    priceLabel: "Ask price",
    notes: "Caramelized biscuit swirl, whipped cream, espresso chill",
    description:
      "Chilled, thick, and topped with spiced biscuit crumble and velvety cream — made for slow Raebareli evenings.",
    image: `${import.meta.env.BASE_URL}assets/fursat/biscoff-shake.jpg`,
    accentColor: "#B37A48",
    cardBg: "#EFE6DA",
    cardInk: "#2F2219",
  },
  {
    id: "full-house-pizza",
    tag: "9-Inch Loaded",
    name: "Full House 9\"",
    category: "Pizza",
    price: 300,
    priceLabel: "₹300",
    notes: "Hand-stretched crust, olives, peppers, corn, mushrooms",
    description:
      "Our heartiest wood-style pie loaded generously for sharing around a booth with friends and family.",
    image: `${import.meta.env.BASE_URL}assets/fursat/full-house-pizza.jpg`,
    accentColor: "#9E4632",
    cardBg: "#3A2C23",
    cardInk: "#F2ECE4",
  },
  {
    id: "hazelnut-latte",
    tag: "Hot Coffee",
    name: "Hazelnut Latte",
    category: "Coffee",
    price: null,
    priceLabel: "Ask price",
    notes: "Roasted hazelnut, velvety microfoam, crushed nuts",
    description:
      "Balanced espresso folded into warm milk with toasted hazelnut aroma and a gentle nutty finish.",
    image: `${import.meta.env.BASE_URL}assets/fursat/hazelnut-latte.jpg`,
    accentColor: "#C9A27E",
    cardBg: "#E6DACB",
    cardInk: "#2F2219",
  },
  {
    id: "white-sauce-pasta",
    tag: "Creamy Classic",
    name: "White Sauce Pasta",
    category: "Pasta",
    price: 160,
    priceLabel: "₹160",
    notes: "Penne, broccoli, sweet corn, mushrooms, herb cream",
    description:
      "Silky garlic-herb cream sauce tossed hot with garden vegetables and al dente penne.",
    image: `${import.meta.env.BASE_URL}assets/fursat/white-sauce-pasta.jpg`,
    accentColor: "#8B5E3C",
    cardBg: "#F7F2EB",
    cardInk: "#2F2219",
  },
  {
    id: "stuffed-garlic-bread",
    tag: "Table Share",
    name: "Stuffed Garlic Bread",
    category: "Small Eats",
    price: 140,
    priceLabel: "₹140",
    notes: "Pull-apart herb loaf, melted cheese, corn, dip",
    description:
      "Freshly baked garlic bread stuffed with warm spiced cheese and sweet corn, served beside our tangy dip.",
    image: `${import.meta.env.BASE_URL}assets/fursat/stuffed-garlic-bread.jpg`,
    accentColor: "#A66A3A",
    cardBg: "#2F2219",
    cardInk: "#F2ECE4",
  },
];

export type MenuCategory =
  | "All"
  | "Burgers"
  | "Pizza"
  | "Pasta & Maggie"
  | "Fries & Small Eats"
  | "Wraps & Momos"
  | "Coffee & Drinks"
  | "Desserts";

export interface MenuItem {
  id: string;
  name: string;
  category: Exclude<MenuCategory, "All">;
  price: number | null;
  note?: string;
  image?: string;
}

export const MENU_CATEGORIES: readonly MenuCategory[] = [
  "All",
  "Burgers",
  "Pizza",
  "Pasta & Maggie",
  "Fries & Small Eats",
  "Wraps & Momos",
  "Coffee & Drinks",
  "Desserts",
];

// Complete menu read directly from Fursat Café's printed menu card + café beverage offerings
export const FULL_MENU: readonly MenuItem[] = [
  // Burgers
  { id: "m-og-burger", name: "O.G. Burger", category: "Burgers", price: 50, note: "Classic crispy patty", image: `${import.meta.env.BASE_URL}assets/fursat/visitor-burgers.jpg` },
  { id: "m-masala-punch", name: "Masala Punch", category: "Burgers", price: 70, note: "Spiced Indian-style patty" },
  { id: "m-peri-peri-pop", name: "Peri Peri Pop", category: "Burgers", price: 80, note: "Zesty peri peri kick" },
  { id: "m-cheese-filled", name: "Cheese Filled", category: "Burgers", price: 100, note: "Molten cheese center" },
  { id: "m-crispy-paneer", name: "Crispy Paneer", category: "Burgers", price: 150, note: "House favourite", image: `${import.meta.env.BASE_URL}assets/fursat/crispy-burger.jpg` },
  { id: "m-mushroom-cheese", name: "Mushroom Cheese", category: "Burgers", price: 160, note: "Sautéed mushroom & cheese" },
  { id: "m-tangy-paneer", name: "Tangy Paneer", category: "Burgers", price: 180, note: "Signature tangy glaze" },
  { id: "m-double-trouble", name: "Double Trouble", category: "Burgers", price: 200, note: "Double stacked burger" },

  // Pizza
  { id: "m-margherita-7", name: "Margherita Pizza 7\"", category: "Pizza", price: 80, note: "Classic cheese & tomato" },
  { id: "m-capsicum-onion-7", name: "Capsicum Onion 7\"", category: "Pizza", price: 100, note: "Crisp capsicum & red onion" },
  { id: "m-garden-fresh-9", name: "Garden Fresh 9\"", category: "Pizza", price: 250, note: "Veggies, olives & cherry tomato", image: `${import.meta.env.BASE_URL}assets/fursat/garden-pizza.jpg` },
  { id: "m-full-house-9", name: "Full House 9\"", category: "Pizza", price: 300, note: "Loaded signature pie", image: `${import.meta.env.BASE_URL}assets/fursat/full-house-pizza.jpg` },
  { id: "m-smokey-paneer-9", name: "Smokey Paneer 9\"", category: "Pizza", price: 300, note: "Charred paneer & peppers" },

  // Pasta & Maggie
  { id: "m-white-pasta", name: "White Sauce Pasta", category: "Pasta & Maggie", price: 160, note: "Creamy herb & veggies", image: `${import.meta.env.BASE_URL}assets/fursat/white-sauce-pasta.jpg` },
  { id: "m-red-pasta", name: "Red Sauce Pasta", category: "Pasta & Maggie", price: 170, note: "Tangy tomato basil" },
  { id: "m-veg-maggie", name: "Veg Maggie", category: "Pasta & Maggie", price: 80, note: "Fresh veggies & masala", image: `${import.meta.env.BASE_URL}assets/fursat/veg-maggie.jpg` },
  { id: "m-cheese-maggie", name: "Cheese Maggie", category: "Pasta & Maggie", price: 100, note: "Loaded melted cheese", image: `${import.meta.env.BASE_URL}assets/fursat/cheese-maggie.jpg` },

  // Fries & Small Eats
  { id: "m-salted-fries", name: "Salted Fries", category: "Fries & Small Eats", price: 100, note: "Golden crisp fries", image: `${import.meta.env.BASE_URL}assets/fursat/salted-fries.jpg` },
  { id: "m-peri-fries", name: "Peri Peri Fries", category: "Fries & Small Eats", price: 120, note: "Spiced peri peri dusting", image: `${import.meta.env.BASE_URL}assets/fursat/peri-peri-fries.jpg` },
  { id: "m-cheesey-fries", name: "Cheesey Fries", category: "Fries & Small Eats", price: 150, note: "Warm cheese drizzle" },
  { id: "m-classic-wedges", name: "Classic Wedges", category: "Fries & Small Eats", price: 150, note: "Herb-roasted potato wedges", image: `${import.meta.env.BASE_URL}assets/fursat/classic-wedges.jpg` },
  { id: "m-peri-wedges", name: "Peri Peri Wedges", category: "Fries & Small Eats", price: 160, note: "Spicy seasoned wedges" },
  { id: "m-garlic-bread", name: "Garlic Bread", category: "Fries & Small Eats", price: 100, note: "Toasted garlic herb slices", image: `${import.meta.env.BASE_URL}assets/fursat/garlic-bread.jpg` },
  { id: "m-stuffed-gb", name: "Stuffed Garlic Bread", category: "Fries & Small Eats", price: 140, note: "Cheese & corn stuffed", image: `${import.meta.env.BASE_URL}assets/fursat/stuffed-garlic-bread.jpg` },
  { id: "m-loaded-nachos", name: "Loaded Nachos", category: "Fries & Small Eats", price: 130, note: "Cheese, salsa, jalapeños", image: `${import.meta.env.BASE_URL}assets/fursat/loaded-nachos.jpg` },
  { id: "m-vada-paw", name: "Vada Paw", category: "Fries & Small Eats", price: 50, note: "Chutney & fried chilli", image: `${import.meta.env.BASE_URL}assets/fursat/vada-paw.jpg` },

  // Wraps & Momos
  { id: "m-classic-wrap", name: "Classic Wrap", category: "Wraps & Momos", price: 80, note: "Grilled tortilla roll" },
  { id: "m-paneer-wrap", name: "Paneer Wrap", category: "Wraps & Momos", price: 90, note: "Spiced paneer & crunch", image: `${import.meta.env.BASE_URL}assets/fursat/paneer-wrap.jpg` },
  { id: "m-veg-momos", name: "Veg Steamed Momos", category: "Wraps & Momos", price: 100, note: "Served with red chutney" },
  { id: "m-paneer-momos", name: "Paneer Steamed Momos", category: "Wraps & Momos", price: 120, note: "Soft paneer filling" },

  // Coffee & Drinks (from café photos & offerings; pricing on request)
  { id: "m-hazelnut-latte", name: "Hazelnut Latte", category: "Coffee & Drinks", price: null, note: "Hot espresso & roasted nut", image: `${import.meta.env.BASE_URL}assets/fursat/hazelnut-latte.jpg` },
  { id: "m-hot-mocha", name: "Whipped Hot Mocha", category: "Coffee & Drinks", price: null, note: "Espresso, cocoa & cream", image: `${import.meta.env.BASE_URL}assets/fursat/hot-mocha.jpg` },
  { id: "m-marsh-cocoa", name: "Marshmallow Hot Cocoa", category: "Coffee & Drinks", price: null, note: "Warm chocolate & marshmallows", image: `${import.meta.env.BASE_URL}assets/fursat/marshmallow-cocoa.jpg` },
  { id: "m-biscoff-shake", name: "Biscoff Cold Coffee", category: "Coffee & Drinks", price: null, note: "Biscuit caramel shake", image: `${import.meta.env.BASE_URL}assets/fursat/biscoff-shake.jpg` },
  { id: "m-kitkat-shake", name: "KitKat Shake", category: "Coffee & Drinks", price: null, note: "Thick chocolate crunch", image: `${import.meta.env.BASE_URL}assets/fursat/kitkat-shake.jpg` },
  { id: "m-hazelnut-shake", name: "Hazelnut Shake", category: "Coffee & Drinks", price: null, note: "Chilled chocolate hazelnut", image: `${import.meta.env.BASE_URL}assets/fursat/hazelnut-shake.jpg` },
  { id: "m-strawberry-matcha", name: "Strawberry Matcha", category: "Coffee & Drinks", price: null, note: "Layered berry & green tea", image: `${import.meta.env.BASE_URL}assets/fursat/strawberry-matcha.jpg` },
  { id: "m-lemon-iced-tea", name: "Lemon Mint Iced Tea", category: "Coffee & Drinks", price: null, note: "Refreshing citrus cooler", image: `${import.meta.env.BASE_URL}assets/fursat/lemon-iced-tea.jpg` },

  // Desserts
  { id: "m-choco-lava", name: "Choco Lava", category: "Desserts", price: 80, note: "Warm molten cake" },
  { id: "m-ice-cream", name: "Ice Cream", category: "Desserts", price: 40, note: "Classic scoop" },
  { id: "m-brownie-tub", name: "Chocolate Brownie Tub", category: "Desserts", price: 140, note: "Rich fudge brownie" },
];

export const CAFE_GALLERY = [
  {
    src: `${import.meta.env.BASE_URL}assets/fursat/storefront.jpg`,
    title: "Kutchery Rd Entrance",
    caption: "Near Bata Showroom, Nirala Nagar, Raebareli",
  },
  {
    src: `${import.meta.env.BASE_URL}assets/fursat/interior-booths.jpg`,
    title: "Unfiltered Friends Booth",
    caption: "Plush red velvet seating for groups & family",
  },
  {
    src: `${import.meta.env.BASE_URL}assets/fursat/interior-lounge.jpg`,
    title: "Main Café Lounge",
    caption: "Relaxed indoor seating open 11 AM to 10 PM",
  },
  {
    src: `${import.meta.env.BASE_URL}assets/fursat/visitor-burgers.jpg`,
    title: "Guest Highlight — Burgers",
    caption: "Real photo shared by a visitor at Fursat Café",
  },
] as const;

export const isSmallScreen = (): boolean =>
  window.matchMedia("(max-width: 819px), (orientation: portrait) and (max-width: 1024px)").matches;
