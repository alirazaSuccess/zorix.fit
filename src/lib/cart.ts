export type CartItem={id:string;title:string;slug:string;price_paisa:number;image_url?:string;quantity:number};
const KEY="zorix_cart";
export function readCart():CartItem[]{if(typeof window==="undefined")return[];try{const value=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(value)?value:[];}catch{return[];}}
export function addCartItem(item:Omit<CartItem,"quantity">){const cart=readCart();const found=cart.find(x=>x.id===item.id);if(found)found.quantity=Math.min(20,found.quantity+1);else cart.push({...item,quantity:1});localStorage.setItem(KEY,JSON.stringify(cart));window.dispatchEvent(new Event("zorix-cart-change"));return cart;}
export function updateCartQuantity(id:string,quantity:number){const cart=readCart().map(x=>x.id===id?{...x,quantity:Math.max(1,Math.min(20,quantity))}:x);localStorage.setItem(KEY,JSON.stringify(cart));window.dispatchEvent(new Event("zorix-cart-change"));return cart;}
export function removeCartItem(id:string){const cart=readCart().filter(x=>x.id!==id);localStorage.setItem(KEY,JSON.stringify(cart));window.dispatchEvent(new Event("zorix-cart-change"));return cart;}
export function clearCart(){localStorage.removeItem(KEY);window.dispatchEvent(new Event("zorix-cart-change"));}
