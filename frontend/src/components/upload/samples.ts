export interface SampleDish {
  id: string;
  name: string;
  emoji: string;
  imagePath: string;
  category: string;
}

export const SAMPLE_DISHES: SampleDish[] = [
  { id: 'pizza', name: 'Pizza', emoji: '🍕', imagePath: '/samples/pizza.jpg', category: 'Italian / Baked' },
  { id: 'hamburger', name: 'Hamburger', emoji: '🍔', imagePath: '/samples/hamburger.jpg', category: 'American / Grill' },
  { id: 'sushi', name: 'Sushi', emoji: '🍣', imagePath: '/samples/sushi.jpg', category: 'Japanese / Raw' },
  { id: 'apple_pie', name: 'Apple Pie', emoji: '🥧', imagePath: '/samples/apple_pie.jpg', category: 'Dessert / Pastry' },
  { id: 'ramen', name: 'Ramen', emoji: '🍜', imagePath: '/samples/ramen.jpg', category: 'Noodle / Broth' },
  { id: 'macarons', name: 'Macarons', emoji: '🧁', imagePath: '/samples/macarons.jpg', category: 'Confectionery' },
];
