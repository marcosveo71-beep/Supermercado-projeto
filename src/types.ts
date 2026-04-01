export interface Product {
  id: string;
  name: string;
  price: number;
  oldPrice?: number;
  category: string;
  image: string;
  unit: string;
  rank?: number;
  description?: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  bgColor: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}
