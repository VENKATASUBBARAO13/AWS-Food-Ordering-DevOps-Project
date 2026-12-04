import test from "node:test";
import assert from "node:assert/strict";
import { filterMenu, changeQuantity, cartSummary } from "../src/catalog.js";
test("search matches dishes and restaurants", () => {
  assert.equal(filterMenu({search:"biryani"}).length, 2);
  assert.equal(filterMenu({search:"Crust & Co."}).length, 2);
});
test("vegetarian and category filters combine", () => {
  assert.deepEqual(filterMenu({category:"Biryani",vegOnly:true}).map(x=>x.id), [102]);
});
test("quantity, subtotal and removal", () => {
  let cart = changeQuantity({},101,1);
  cart = changeQuantity(cart,101,1);
  cart = changeQuantity(cart,201,1);
  assert.equal(cartSummary(cart).count,3);
  assert.equal(cartSummary(cart).total,727);
  cart = changeQuantity(cart,201,-1);
  assert.equal(cartSummary(cart).total,498);
  assert.equal(cart[201],undefined);
});
test("unknown products and invalid stored quantities are ignored", () => {
  assert.deepEqual(changeQuantity({},999,1),{});
  assert.equal(cartSummary({101:-1,102:1.5,999:2}).count,0);
});
