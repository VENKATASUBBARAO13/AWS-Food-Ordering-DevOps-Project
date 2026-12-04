// Sample menu for the frontend-only phase. Replace with API data in Phase 2.
export const restaurants = [
  { id: 1, name: "The Biryani House", cuisine: "Hyderabadi · North Indian", rating: 4.5, eta: "25–35 min", category: "Biryani", color: "#a34c26" },
  { id: 2, name: "Crust & Co.", cuisine: "Pizza · Italian", rating: 4.4, eta: "30–40 min", category: "Pizza", color: "#ab6238" },
  { id: 3, name: "The Burger Club", cuisine: "Burgers · American", rating: 4.3, eta: "20–30 min", category: "Burgers", color: "#84612d" },
  { id: 4, name: "Southern Table", cuisine: "South Indian · Vegetarian", rating: 4.6, eta: "20–30 min", category: "South Indian", color: "#65784c" },
  { id: 5, name: "Sweet Studio", cuisine: "Desserts · Bakery", rating: 4.5, eta: "25–35 min", category: "Desserts", color: "#985c69" }
];
export const menu = [
  { id: 101, restaurantId: 1, name: "Hyderabadi chicken biryani", description: "Fragrant basmati rice, slow-cooked chicken and spices.", price: 249, veg: false, image: "https://images.unsplash.com/photo-1563379091339-03246963d51a?w=640&auto=format&fit=crop&q=80" },
  { id: 102, restaurantId: 1, name: "Paneer biryani", description: "Spiced paneer, basmati rice and fresh herbs.", price: 219, veg: true, image: "https://images.unsplash.com/photo-1563379091339-03246963d51a?w=640&auto=format&fit=crop&q=80" },
  { id: 201, restaurantId: 2, name: "Margherita pizza", description: "Tomato, mozzarella and fresh basil.", price: 229, veg: true, image: "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=640&auto=format&fit=crop&q=80" },
  { id: 202, restaurantId: 2, name: "Farmhouse pizza", description: "Bell peppers, onion, mushrooms and cheese.", price: 329, veg: true, image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=640&auto=format&fit=crop&q=80" },
  { id: 301, restaurantId: 3, name: "Classic chicken burger", description: "Grilled chicken, crisp lettuce and house sauce.", price: 189, veg: false, image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=640&auto=format&fit=crop&q=80" },
  { id: 302, restaurantId: 3, name: "Crispy veg burger", description: "Crunchy vegetable patty and tangy dressing.", price: 149, veg: true, image: "https://images.unsplash.com/photo-1550547660-d9450f859349?w=640&auto=format&fit=crop&q=80" },
  { id: 401, restaurantId: 4, name: "Masala dosa", description: "Crispy dosa, potato masala, chutney and sambar.", price: 119, veg: true, image: "" },
  { id: 402, restaurantId: 4, name: "Idli and vada", description: "Steamed idli, golden vada and traditional sides.", price: 99, veg: true, image: "" },
  { id: 501, restaurantId: 5, name: "Chocolate brownie", description: "Rich chocolate brownie with a soft centre.", price: 139, veg: true, image: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=640&auto=format&fit=crop&q=80" },
  { id: 502, restaurantId: 5, name: "Vanilla ice cream", description: "Creamy vanilla ice cream, two scoops.", price: 109, veg: true, image: "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=640&auto=format&fit=crop&q=80" }
];
export const categories = ["All", ...restaurants.map(r => r.category)];
export function filterMenu({ search = "", category = "All", restaurantId = null, vegOnly = false } = {}, availableMenu = menu, availableRestaurants = restaurants) {
  const query = search.trim().toLowerCase();
  return availableMenu.filter(item => {
    const restaurant = availableRestaurants.find(r => r.id === item.restaurantId);
    if (!restaurant) return false;
    return (category === "All" || restaurant.category === category)
      && (restaurantId === null || item.restaurantId === restaurantId)
      && (!vegOnly || item.veg)
      && (!query || [item.name, item.description, restaurant.name, restaurant.cuisine].join(" ").toLowerCase().includes(query));
  });
}
export function changeQuantity(cart, id, delta, availableMenu = menu) {
  if (!availableMenu.some(item => item.id === id)) return cart;
  const quantity = Math.max(0, Math.min(99, (cart[id] || 0) + delta));
  const next = { ...cart };
  if (quantity) next[id] = quantity;
  else delete next[id];
  return next;
}
export function cartSummary(cart, availableMenu = menu) {
  const lines = availableMenu.filter(item => Number.isInteger(cart[item.id]) && cart[item.id] > 0)
    .map(item => ({ ...item, quantity: cart[item.id], subtotal: item.price * cart[item.id] }));
  return { lines, count: lines.reduce((n, line) => n + line.quantity, 0), total: lines.reduce((n, line) => n + line.subtotal, 0) };
}
