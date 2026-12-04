import test from "node:test";
import assert from "node:assert/strict";
import { normalizeItems, priceOrder } from "../src/orders.js";

test("merges duplicate IDs", () => {
  assert.deepEqual(normalizeItems({items:[{id:101,quantity:2},{id:101,quantity:1}]}), [{id:101,quantity:3}]);
});
test("rejects malformed items and excess quantities", () => {
  for (const body of [{}, {items:[]}, {items:[{id:"101",quantity:1}]}, {items:[{id:101,quantity:0}]}, {items:[{id:101,quantity:99},{id:101,quantity:1}]}]) assert.equal(normalizeItems(body),null);
});
test("calculates price on the server, ignoring client prices", () => {
  const items = normalizeItems({items:[{id:101,quantity:2,price:1},{id:201,quantity:1}]});
  assert.equal(priceOrder(items,[{id:101,name:"Biryani",price:249},{id:201,name:"Pizza",price:229}]).total,727);
});
test("rejects unavailable products", () => {
  assert.equal(priceOrder([{id:999,quantity:1}],[]),null);
});
