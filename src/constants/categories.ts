import type { Category } from '../types';

export const DEFAULT_CATEGORIES: Omit<Category, 'updatedAt' | 'syncStatus'>[] = [
  {
    id: 'mess-food',
    name: 'Hostel Mess / Canteen & Outside Food',
    shortName: 'Mess & Food',
    icon: 'restaurant-outline',
    color: '#EA580C',
    isDefault: true,
  },
  {
    id: 'fruits',
    name: 'Fruits',
    shortName: 'Fruits',
    icon: 'nutrition-outline',
    color: '#16A34A',
    isDefault: true,
  },
  {
    id: 'travel',
    name: 'Travel / Auto / Bus',
    shortName: 'Travel',
    icon: 'bus-outline',
    color: '#2563EB',
    isDefault: true,
  },
  {
    id: 'recharge',
    name: 'Mobile Recharge / Subscriptions',
    shortName: 'Recharge',
    icon: 'phone-portrait-outline',
    color: '#7C3AED',
    isDefault: true,
  },
  {
    id: 'stationery',
    name: 'Books / Printouts / Stationery',
    shortName: 'Books & Print',
    icon: 'book-outline',
    color: '#0891B2',
    isDefault: true,
  },
  {
    id: 'outing',
    name: 'Outing',
    shortName: 'Outing',
    icon: 'cafe-outline',
    color: '#DB2777',
    isDefault: true,
  },
  {
    id: 'misc',
    name: 'Misc',
    shortName: 'Misc',
    icon: 'ellipsis-horizontal-circle-outline',
    color: '#475569',
    isDefault: true,
  },
];

export const CUSTOM_CATEGORY_COLORS = [
  '#0D9488',
  '#D97706',
  '#4F46E5',
  '#DC2626',
  '#059669',
  '#9333EA',
];
