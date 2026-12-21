import {
  Briefcase,
  Car,
  CreditCard,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  MoreHorizontal,
  Receipt,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Store,
  Utensils,
  Wallet,
} from 'lucide-react';
import { CategoryId } from '../types/budget';

interface CategoryIconProps {
  category: CategoryId;
  className?: string;
}

export function CategoryIcon({ category, className = 'w-4 h-4' }: CategoryIconProps) {
  switch (category) {
    case 'alimentation':
      return <Utensils className={className} />;
    case 'logement':
      return <Home className={className} />;
    case 'transport':
      return <Car className={className} />;
    case 'factures':
      return <Receipt className={className} />;
    case 'sante':
      return <HeartPulse className={className} />;
    case 'loisirs':
      return <Sparkles className={className} />;
    case 'shopping':
      return <ShoppingBag className={className} />;
    case 'education':
      return <GraduationCap className={className} />;
    case 'salaire':
      return <Wallet className={className} />;
    case 'freelance':
      return <Briefcase className={className} />;
    case 'commerce':
      return <Store className={className} />;
    case 'remboursement':
      return <RotateCcw className={className} />;
    case 'cadeau':
      return <Gift className={className} />;
    case 'autres_revenus':
      return <CreditCard className={className} />;
    case 'autres_depenses':
    default:
      return <MoreHorizontal className={className} />;
  }
}
