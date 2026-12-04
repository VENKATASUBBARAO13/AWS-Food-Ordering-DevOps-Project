import React from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "../src/App.jsx";
import { restaurants, menu } from "../src/catalog.js";

const key = "foodrush-cart-v1";
const response = (data, ok = true) => ({ ok, json: async () => data });
function mockApi(orderResponse = response({ id: "demo-123", total: 249 })) {
  const fetchMock = vi.fn(async url => {
    if (url === "/api/restaurants") return response(restaurants);
    if (url === "/api/menu") return response(menu);
    if (url === "/api/orders") return orderResponse;
    throw new Error("Unexpected request: " + url);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
function openCart() {
  fireEvent.click(screen.getByRole("button", { name: /Your cart/ }));
  return screen.getByRole("dialog", { name: "Your cart" });
}
async function readyToOrder() {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Add Hyderabadi chicken biryani" }));
  const dialog = openCart();
  const checkout = within(dialog).getByRole("button", { name: "Place demo order" });
  await waitFor(() => expect(checkout.disabled).toBe(false));
  return { dialog, checkout };
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("FoodRush checkout and API integration", () => {
  test("loads the live menu and places an order with IDs and quantities", async () => {
    const fetchMock = mockApi();
    const { dialog, checkout } = await readyToOrder();
    fireEvent.click(checkout);
    expect(await within(dialog).findByText("Order placed!")).toBeTruthy();
    expect(within(dialog).getByText("Demo order ID: demo-123")).toBeTruthy();
    expect(within(dialog).getByText("Your cart is empty")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/orders", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ items: [{ id: 101, quantity: 1 }] })
    }));
    expect(JSON.parse(localStorage.getItem(key))).toEqual({});
  });

  test("keeps the cart when an order is rejected", async () => {
    mockApi(response({ error: "Item unavailable" }, false));
    const { dialog, checkout } = await readyToOrder();
    fireEvent.click(checkout);
    expect((await within(dialog).findByRole("alert")).textContent).toBe("Item unavailable");
    expect(within(dialog).getByText("Hyderabadi chicken biryani")).toBeTruthy();
    expect(checkout.disabled).toBe(false);
  });

  test("shows a fallback error for a failed response without a message", async () => {
    mockApi(response({}, false));
    const { dialog, checkout } = await readyToOrder();
    fireEvent.click(checkout);
    expect((await within(dialog).findByRole("alert")).textContent).toBe("Order failed");
  });

  test("disables checkout when the catalog API is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => response({}, false)));
    render(<App />);
    expect(await screen.findByText(/Preview mode: API unavailable/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add Hyderabadi chicken biryani" }));
    const dialog = openCart();
    expect(within(dialog).getByRole("button", { name: "Place demo order" }).disabled).toBe(true);
  });

  test("handles invalid catalog data", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => response({ unexpected: true })));
    render(<App />);
    expect(await screen.findByText(/Preview mode: API unavailable/)).toBeTruthy();
  });

  test("restores valid saved quantities and ignores invalid entries", async () => {
    localStorage.setItem(key, JSON.stringify({ 101: 2, 102: -1, invalid: 4, 201: 1.5 }));
    mockApi();
    render(<App />);
    const dialog = openCart();
    expect(within(dialog).getByText("Hyderabadi chicken biryani")).toBeTruthy();
    expect(within(dialog).queryByText("Paneer biryani")).toBeNull();
    expect(within(dialog).getByText("2")).toBeTruthy();
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Place demo order" }).disabled).toBe(false));
  });

  test("recovers from malformed stored cart JSON", async () => {
    localStorage.setItem(key, "{invalid");
    mockApi();
    render(<App />);
    const dialog = openCart();
    expect(within(dialog).getByText("Your cart is empty")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(/Connecting to the food catalog/)).toBeNull());
  });

  test("rejects non-object cart storage", async () => {
    localStorage.setItem(key, "[]");
    mockApi();
    render(<App />);
    const dialog = openCart();
    expect(within(dialog).getByText("Your cart is empty")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(/Connecting to the food catalog/)).toBeNull());
  });

  test("closes the cart using the close button, backdrop or Escape", async () => {
    mockApi();
    render(<App />);
    await waitFor(() => expect(screen.queryByText(/Connecting to the food catalog/)).toBeNull());
    let dialog = openCart();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close cart" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    openCart();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss cart overlay" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    dialog = openCart();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("filters API data and updates cart quantities", async () => {
    mockApi();
    render(<App />);
    await waitFor(() => expect(screen.queryByText(/Connecting to the food catalog/)).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Biryani", exact: true }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Veg only" }));
    expect(screen.queryByText("Hyderabadi chicken biryani")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add Paneer biryani" }));
    fireEvent.click(screen.getByRole("button", { name: "Add one Paneer biryani" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove one Paneer biryani" }));
    const dialog = openCart();
    expect(within(dialog).getByText("Paneer biryani")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Clear cart" }));
    expect(within(dialog).getByText("Your cart is empty")).toBeTruthy();
  });

  test("limits restored cart quantities and tolerates null storage", async () => {
    mockApi();
    localStorage.setItem(key, JSON.stringify({ 101: 150 }));
    const view = render(<App />);
    let dialog = openCart();
    expect(within(dialog).getByText("99")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(/Connecting to the food catalog/)).toBeNull());
    view.unmount();
    localStorage.setItem(key, "null");
    render(<App />);
    dialog = openCart();
    expect(within(dialog).getByText("Your cart is empty")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(/Connecting to the food catalog/)).toBeNull());
  });
});
