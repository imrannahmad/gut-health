import { PackOption } from "./product";

export interface CartItem {
  productId: string;
  productName: string;
  packOption: PackOption;
  quantity: number;
  image: string;
}

export interface CartProductMeta {
  productId: string;
  productName: string;
  image?: string;
}

export interface CartContextType {
  items: CartItem[];
  addItem: (packOption: PackOption, quantity?: number, productMeta?: CartProductMeta) => void;
  removeItem: (packOptionId: string, productId?: string) => void;
  updateQuantity: (packOptionId: string, quantity: number, productId?: string) => void;
  clearCart: () => void;
  totalItems: number;
  subtotal: number;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  validateCartWithServer?: () => Promise<any>;
  isSyncing?: boolean;
}

