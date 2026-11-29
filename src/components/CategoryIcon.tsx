import {
  Apple,
  BookOpen,
  Bus,
  Coffee,
  MoreHorizontal,
  Smartphone,
  Tag,
  Utensils,
} from 'lucide-react';

interface CategoryIconProps {
  icon: string;
  size?: number;
  color?: string;
}

export function CategoryIcon({ icon, size = 18, color = 'currentColor' }: CategoryIconProps) {
  switch (icon) {
    case 'restaurant-outline':
      return <Utensils size={size} color={color} />;
    case 'nutrition-outline':
      return <Apple size={size} color={color} />;
    case 'bus-outline':
      return <Bus size={size} color={color} />;
    case 'phone-portrait-outline':
      return <Smartphone size={size} color={color} />;
    case 'book-outline':
      return <BookOpen size={size} color={color} />;
    case 'cafe-outline':
      return <Coffee size={size} color={color} />;
    case 'ellipsis-horizontal-circle-outline':
      return <MoreHorizontal size={size} color={color} />;
    default:
      return <Tag size={size} color={color} />;
  }
}
