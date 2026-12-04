import React, { useEffect, useState } from "react";
import { restaurants as sampleRestaurants, menu as sampleMenu, filterMenu, changeQuantity, cartSummary } from "./catalog.js";

const money = n => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
const storageKey = "foodrush-cart-v1";

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter(([id, n]) => /^\d+$/.test(id) && Number.isInteger(n) && n > 0).map(([id, n]) => [id, Math.min(n, 99)]));
  } catch { return {}; }
}

function FoodImage({ item, restaurants }) {
  const [failed, setFailed] = useState(false);
  return <div className="food-image" style={{ "--food-color": restaurants.find(r => r.id === item.restaurantId)?.color || "#65784c" }}>
    {item.image && !failed ? <img src={item.image} alt={item.name} loading="lazy" onError={() => setFailed(true)} /> : <span>{item.name}</span>}
  </div>;
}

function Quantity({ quantity, onChange, name }) {
  return quantity > 0 ? <div className="quantity">
    <button onClick={() => onChange(-1)} aria-label={"Remove one " + name}>−</button><span>{quantity}</span><button onClick={() => onChange(1)} aria-label={"Add one " + name}>+</button>
  </div> : <button className="add" onClick={() => onChange(1)} aria-label={"Add " + name}>Add <span>+</span></button>;
}

export default function App() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [restaurantId, setRestaurantId] = useState(null);
  const [vegOnly, setVegOnly] = useState(false);
  const [cart, setCart] = useState(readCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [restaurants, setRestaurants] = useState(sampleRestaurants);
  const [menu, setMenu] = useState(sampleMenu);
  const [apiState, setApiState] = useState("loading");
  const [placing, setPlacing] = useState(false);
  const [order, setOrder] = useState(null);
  const [orderError, setOrderError] = useState("");
  const categories = ["All", ...new Set(restaurants.map(r => r.category))];
  const summary = cartSummary(cart, menu);
  const items = filterMenu({ search, category, restaurantId, vegOnly }, menu, restaurants);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const responses = await Promise.all(["/api/restaurants", "/api/menu"].map(url => fetch(url, { signal: controller.signal })));
        if (responses.some(response => !response.ok)) throw new Error("Catalog unavailable");
        const [nextRestaurants, nextMenu] = await Promise.all(responses.map(response => response.json()));
        if (!Array.isArray(nextRestaurants) || !Array.isArray(nextMenu)) throw new Error("Invalid catalog");
        setRestaurants(nextRestaurants);
        setMenu(nextMenu);
        setRestaurantId(null);
        setCategory("All");
        setApiState("connected");
      } catch {
        if (!controller.signal.aborted) setApiState("offline");
      }
    }
    void load();
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!cartOpen) return;
    function handleEscape(event) {
      if (event.key === "Escape") setCartOpen(false);
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [cartOpen]);
  async function placeOrder() {
    if (placing || apiState !== "connected" || !summary.count) return;
    setPlacing(true);
    setOrderError("");
    setOrder(null);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: summary.lines.map(({ id, quantity }) => ({ id, quantity })) })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Order failed");
      setOrder(result);
      setCart({});
    } catch (error) {
      setOrderError(error.message || "Unable to place order. Check your connection.");
    } finally {
      setPlacing(false);
    }
  }
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(cart)); } catch {} }, [cart]);
  const update = (id, delta) => setCart(current => changeQuantity(current, id, delta, menu));
  const clearFilters = () => { setSearch(""); setCategory("All"); setRestaurantId(null); setVegOnly(false); };

  return <>
    <header className="header"><div className="header-inner">
      <a className="brand" href="#" aria-label="FoodRush home"><span className="brand-mark">f.</span>food<span>rush</span></a>
      <div className="location"><strong>Vijayawada</strong><small>Explore local favourites</small></div>
      <a className="nav-link" href="#restaurants">Restaurants</a>
      <button className="cart-button" onClick={() => setCartOpen(true)}>Your cart <span>{summary.count}</span></button>
    </div></header>
    <main className="container">
      {apiState !== "connected" && <p role="status" className="muted">{apiState === "loading" ? "Connecting to the food catalog…" : "Preview mode: API unavailable. Checkout is disabled."}</p>}
      <section className="hero">
        <div className="hero-copy"><p className="eyebrow">YOUR NEIGHBOURHOOD, ON A PLATE</p><h1>Good food.<br/><em>Better days.</em></h1><p>Discover local favourites, comforting classics and something new for every craving.</p><a className="primary" href="#menu" onClick={clearFilters}>Explore the menu <span>↗</span></a></div>
        <div className="hero-photo" role="img" aria-label="Fresh pizza on a table"><div className="hero-note"><span>FRESH PICKS</span><strong>Made for your cravings.</strong></div></div>
      </section>
      <section id="restaurants" className="section">
        <div className="section-heading"><div><p className="eyebrow">THE LOCAL EDIT</p><h2>Popular restaurants</h2></div><button className="text-button" onClick={() => { clearFilters(); document.getElementById("menu").scrollIntoView(); }}>View all menus →</button></div>
        <div className="restaurant-grid">{restaurants.map(r => <button key={r.id} className={"restaurant " + (restaurantId === r.id ? "selected" : "")} aria-pressed={restaurantId === r.id} style={{ "--accent": r.color }} onClick={() => { setRestaurantId(restaurantId === r.id ? null : r.id); setCategory("All"); setSearch(""); document.getElementById("menu").scrollIntoView(); }}>
          <span className="restaurant-kicker">{r.category}</span><strong>{r.name}</strong><small>{r.cuisine}</small><span className="restaurant-meta"><span>★ {r.rating.toFixed(1)}</span><span>{r.eta}</span></span>
        </button>)}</div>
      </section>
      <section id="menu" className="section">
        <div className="section-heading"><div><p className="eyebrow">FIND YOUR FAVOURITE</p><h2>{restaurantId ? restaurants.find(r => r.id === restaurantId)?.name || "Menu" : "What's on the menu?"}</h2></div><span className="muted">{items.length} dishes</span></div>
        <div className="filters"><input type="search" aria-label="Search menu" placeholder="Search dishes or restaurants" value={search} onChange={e => setSearch(e.target.value)} /><label className="veg-filter"><input type="checkbox" checked={vegOnly} onChange={e => setVegOnly(e.target.checked)} /> Veg only</label></div>
        <div className="categories">{categories.map(c => <button key={c} aria-pressed={category === c} className={category === c ? "active" : ""} onClick={() => { setCategory(c); setRestaurantId(null); }}>{c}</button>)}<button className="text-button" onClick={clearFilters}>Reset</button></div>
        {items.length ? <div className="menu-grid">{items.map(item => <article className="dish" key={item.id}><FoodImage item={item} restaurants={restaurants}/><div className="dish-content"><span className={"diet " + (item.veg ? "veg" : "nonveg")}>{item.veg ? "VEGETARIAN" : "NON-VEGETARIAN"}</span><h3>{item.name}</h3><p>{item.description}</p><small>{restaurants.find(r => r.id === item.restaurantId)?.name}</small><div className="dish-bottom"><strong>{money(item.price)}</strong><Quantity quantity={cart[item.id] || 0} name={item.name} onChange={delta => update(item.id, delta)}/></div></div></article>)}</div> : <div className="empty"><h3>No dishes found</h3><p>Try another search or clear your filters.</p><button className="primary" onClick={clearFilters}>Clear filters</button></div>}
      </section>
    </main>
    <footer><div className="container footer-inner"><strong>FoodRush</strong><span>Independent educational food-ordering demo. Sample menus and prices.</span><span>Built for cloud & DevOps practice.</span></div></footer>
    {cartOpen && <div className="overlay"><button type="button" className="cart-backdrop" aria-label="Dismiss cart overlay" tabIndex={-1} onClick={() => setCartOpen(false)} /><aside className="cart-panel" role="dialog" aria-modal="true" aria-label="Your cart">
      <div className="section-heading"><div><p className="eyebrow">YOUR SELECTION</p><h2>Your cart</h2></div><button className="close" autoFocus aria-label="Close cart" onClick={() => setCartOpen(false)}>×</button></div>
      <div className="cart-lines">{order && <div role="status"><h3>Order placed!</h3><p>Demo order ID: {order.id}</p><p>Total: {money(order.total)}</p></div>}{orderError && <p role="alert">{orderError}</p>}{summary.lines.length ? summary.lines.map(item => <div className="cart-line" key={item.id}><div><strong>{item.name}</strong><p>{money(item.subtotal)}</p></div><Quantity name={item.name} quantity={item.quantity} onChange={delta => update(item.id, delta)}/></div>) : <div className="empty"><h3>Your cart is empty</h3><p>Add something delicious to get started.</p><button className="primary" onClick={() => setCartOpen(false)}>Browse food</button></div>}</div>
      {summary.count > 0 && <div className="cart-total"><div><strong>Subtotal</strong><strong>{money(summary.total)}</strong></div><p>Demo order only. No payment or actual delivery.</p><button className="primary" disabled={placing || apiState !== "connected"} onClick={() => { void placeOrder(); }}>{placing ? "Placing order…" : "Place demo order"}</button><button className="text-button" disabled={placing} onClick={() => setCart({})}>Clear cart</button></div>}
    </aside></div>}
  </>;
}
