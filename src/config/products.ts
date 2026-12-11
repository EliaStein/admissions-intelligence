// Credits a brand-new account starts with. The homepage promises "Your first
// essay review is completely free", so every sign-up path must grant this —
// Google sign-ups were created with 0 for over a year and hit the paywall
// before ever seeing a review.
export const FREE_SIGNUP_CREDITS = 1;

export interface CreditPackage {
  id: string; // Stripe product ID
  priceId: string; // Stripe price ID
  name: string;
  credits: number;
  price: number;
  popular?: boolean;
  discount?: number;
  originalPrice?: number;
}

const devProducts = [
  {
    id: 'prod_SZ9ZrKVp8D4ChN',
    name: 'Single Review',
    credits: 1,
    price: 49,
    originalPrice: 99,
    discount: 50,
    priceId: 'price_1SRwBP03wFCvtmnbg5sSQwOZ',
  },
  {
    id: 'prod_SZ9fokXOBwQhDd',
    name: '3 Review Pack',
    credits: 3,
    price: 282,
    originalPrice: 297,
    discount: 5,
    priceId: 'price_1Re1Ma02R5keeXtZT13yayvt',
  },
  {
    id: 'prod_SZ9nIXNbOIMBv2',
    name: '5 Review Pack',
    credits: 5,
    price: 200,
    originalPrice: 495,
    discount: 60,
    priceId: 'price_1Re1UG02R5keeXtZEBVyIsRG',
    popular: true,
  },
  {
    id: 'prod_SZ9oRH3K1aueQv',
    name: '10 Review Pack',
    credits: 10,
    price: 350,
    originalPrice: 990,
    discount: 65,
    priceId: 'price_1Re1US02R5keeXtZaOHxoeTL',
  }
];
const prodProducts = [
  {
    id: 'prod_Sc8zf33MR0t3SZ',
    name: 'Single Review',
    credits: 1,
    price: 49,
    originalPrice: 99,
    discount: 50,
    priceId: 'price_1SRwBP03wFCvtmnbg5sSQwOZ',
  },
  {
    id: 'prod_Sc8zmJkbM4aT23',
    name: '3 Review Pack',
    credits: 3,
    price: 282,
    originalPrice: 297,
    discount: 5,
    priceId: 'price_1RguhP03wFCvtmnbTFmCBQHU',
  },
  {
    id: 'prod_Sc90kY3c9LLDL8',
    name: '5 Review Pack',
    credits: 5,
    price: 200,
    originalPrice: 495,
    discount: 60,
    priceId: 'price_1SRwU503wFCvtmnb7PeXdGCG',
    popular: true,
  },
  {
    id: 'prod_Sc92ZeDwkx5Igc',
    name: '10 Review Pack',
    credits: 10,
    price: 350,
    originalPrice: 990,
    discount: 65,
    priceId: 'price_1SYuQS03wFCvtmnbU1phNKFl',
  }
];

export const creditPackages: CreditPackage[] = process.env.NODE_ENV === 'production' ? prodProducts : devProducts;
