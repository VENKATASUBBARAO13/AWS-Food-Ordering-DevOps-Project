import express from "express";
import { randomUUID } from "node:crypto";
import { pool } from "./db.js";
import { normalizeItems, priceOrder } from "./orders.js";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch {
    res.status(503).json({ status: "unavailable", database: "disconnected" });
  }
});

app.get("/api/restaurants", async (_req, res) => {
  const [rows] = await pool.query("SELECT id, name, cuisine, rating, eta, category, color FROM restaurants ORDER BY id");
  res.json(rows.map(row => ({ ...row, rating: Number(row.rating) })));
});

app.get("/api/menu", async (req, res) => {
  const id = req.query.restaurantId;
  if (id !== undefined && (typeof id !== "string" || !/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) < 1)) {
    return res.status(400).json({ error: "Invalid restaurant ID" });
  }
  const sql = "SELECT id, restaurant_id AS restaurantId, name, description, price, veg, image FROM menu_items";
  const [rows] = await pool.execute(sql + (id === undefined ? "" : " WHERE restaurant_id = ?") + " ORDER BY id", id === undefined ? [] : [Number(id)]);
  res.json(rows.map(row => ({ ...row, veg: Boolean(row.veg) })));
});

app.post("/api/orders", async (req, res) => {
  const items = normalizeItems(req.body);
  if (!items) return res.status(400).json({ error: "Provide valid menu item IDs and quantities" });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const placeholders = items.map(() => "?").join(",");
    const [rows] = await connection.execute("SELECT id, name, price FROM menu_items WHERE id IN (" + placeholders + ") FOR SHARE", items.map(item => item.id));
    const order = priceOrder(items, rows);
    if (!order) {
      await connection.rollback();
      return res.status(400).json({ error: "One or more menu items are unavailable" });
    }
    const id = randomUUID();
    await connection.execute("INSERT INTO orders (id, total) VALUES (?, ?)", [id, order.total]);
    for (const line of order.lines) {
      await connection.execute("INSERT INTO order_items (order_id, menu_item_id, item_name, quantity, unit_price) VALUES (?, ?, ?, ?, ?)", [id, line.id, line.name, line.quantity, line.unitPrice]);
    }
    await connection.commit();
    res.status(201).json({ id, status: "placed", ...order });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
});

app.get("/api/orders/:id", async (req, res) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id)) return res.status(404).json({ error: "Order not found" });
  const [orders] = await pool.execute("SELECT id, status, total, created_at AS createdAt FROM orders WHERE id = ?", [req.params.id]);
  if (!orders.length) return res.status(404).json({ error: "Order not found" });
  const [lines] = await pool.execute("SELECT menu_item_id AS id, item_name AS name, quantity, unit_price AS unitPrice, quantity * unit_price AS subtotal FROM order_items WHERE order_id = ? ORDER BY id", [req.params.id]);
  res.json({ ...orders[0], lines });
});

app.use((_req, res) => res.status(404).json({ error: "Not found" }));
app.use((error, _req, res, _next) => {
  console.error("Request failed:", error.code || error.type || error.name);
  if (error.status === 400 || error.status === 413) return res.status(error.status).json({ error: "Invalid request body" });
  res.status(500).json({ error: "Internal server error" });
});
const port = Number(process.env.PORT || 5000);
const server = app.listen(port, "0.0.0.0", () => console.log("FoodRush API listening on port " + port));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close(async () => { await pool.end(); }));
}
