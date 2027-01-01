export interface FilterOption {
  value: string;
  label: string;
}

export const CATALOG_CUISINES: FilterOption[] = [
  { value: '', label: 'All Cuisines' },
  { value: 'american', label: 'American' },
  { value: 'chinese', label: 'Chinese' },
  { value: 'french', label: 'French' },
  { value: 'indian', label: 'Indian' },
  { value: 'italian', label: 'Italian' },
  { value: 'japanese', label: 'Japanese' },
  { value: 'mediterranean', label: 'Mediterranean' },
  { value: 'mexican', label: 'Mexican' },
  { value: 'middle_eastern', label: 'Middle Eastern' },
  { value: 'thai', label: 'Thai' },
];

export const CATALOG_CATEGORIES: FilterOption[] = [
  { value: '', label: 'All Categories' },
  { value: 'main_course', label: 'Main Course' },
  { value: 'appetizer', label: 'Appetizer' },
  { value: 'dessert', label: 'Dessert' },
  { value: 'street_food', label: 'Street Food' },
  { value: 'soup', label: 'Soup' },
  { value: 'salad', label: 'Salad' },
  { value: 'baked_goods', label: 'Baked Goods' },
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'snack', label: 'Snack' },
  { value: 'beverage', label: 'Beverage' },
];
