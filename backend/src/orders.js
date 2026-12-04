export function normalizeItems(body) {
  if (!Array.isArray(body?.items) || body.items.length === 0 || body.items.length > 100) return null;
  const quantities = new Map();
  for (const item of body.items) {
    if (!Number.isSafeInteger(item?.id) || item.id < 1 || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) return null;
    const quantity = (quantities.get(item.id) || 0) + item.quantity;
    if (quantity > 99) return null;
    quantities.set(item.id, quantity);
  }
  return [...quantities].map(([id, quantity]) => ({ id, quantity }));
}
export function priceOrder(items, catalog) {
  const byId = new Map(catalog.map(row => [row.id, row]));
  const lines = items.map(({ id, quantity }) => {
    const item = byId.get(id);
    return item ? { id, name: item.name, quantity, unitPrice: item.price, subtotal: item.price * quantity } : null;
  });
  if (lines.some(line => !line)) return null;
  return { lines, total: lines.reduce((sum, line) => sum + line.subtotal, 0) };
}
