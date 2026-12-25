/* ============================================================
   AnyBit — shared settings and device-local state.
   No backend: cart and orders live in this browser's localStorage,
   the same pattern as the other Omni-Present Solutions apps.

   *** SETTINGS — the one place to change the money numbers ***
   MARKUP_RATE: the markup added to every item's store price.
   0.11 (11%) flat on everything — the final rate, set by Jay.
   It keeps AnyBit's prices lower than everybody else's.
   ============================================================ */
var OPS_SETTINGS = {
  APP_NAME: "AnyBit",
  COMPANY: "Omni-Present Solutions, Inc.",
  CONTACT: "treasurerjayel@p3smartcity.com",
  APP_PRICE: "$1.99",
  MARKUP_RATE: 0.11,               /* <-- THE markup setting: 11% flat on everything (final, set by Jay) */
  DELIVERY_FEE_PER_MILE: 0.80,     /* $0.80 per mile, by distance — the customer delivery fee and the delivery person's per-mile pay */
  MIN_MARKUP: 4.00,                /* minimum order: the order's total markup must reach $4.00 paid to Omni-Present Solutions */
  BTC_ADDRESS: "167g9GWFn3LwsgP75NzbGXJ6MKWNgd4Lno",
  COINS: ["Bitcoin", "PERFECTCERTS", "WEALTHTICKET", "BRICS COIN"]
};

/* ============================================================
   API CONNECTIONS — every outside catalog/API source AnyBit is
   wiring in, in one place. `key` stays null until a real key is
   issued to Omni-Present Solutions and entered here — a null key
   means that source's shelf is NOT live: no feed is fetched, and
   the search page labels the shelf with its true status below.
   Do not put a key value in this file unless it was issued to us.
   ============================================================ */
var API_SOURCES = [
  { id: "cj",         name: "CJ Dropshipping", category: "General merchandise", shelf: "dropship-cj.html",         key: null, status: "Account open — email verified, API key activated" },
  { id: "eprolo",     name: "EPROLO",          category: "General merchandise", shelf: "dropship-eprolo.html",     key: null, status: "Account open — API document requested from their support" },
  { id: "aliexpress", name: "AliExpress",      category: "General merchandise", shelf: "dropship-aliexpress.html", key: null, status: "Account open — dropship center verification pending" },
  { id: "printful",   name: "Printful",        category: "Print-on-demand",     shelf: "dropship-printful.html",   key: null, status: "Account created — sign-in being fixed" },
  { id: "printify",   name: "Printify",        category: "Print-on-demand",     shelf: "dropship-printify.html",   key: null, status: "Account open — email verification pending" },
  { id: "alibaba",    name: "Alibaba",         category: "General merchandise", shelf: null,                       key: null, status: "Buyer account open — developer profile submitted, under review" },
  { id: "kroger",     name: "Kroger",          category: "Groceries",           shelf: "kroger.html",              key: null, status: "App registered — Products, Locations and Cart APIs granted" },
  { id: "bestbuy",    name: "Best Buy",        category: "Electronics",         shelf: null,                       key: null, status: "API key issued — access pending Best Buy approval" }
];
function odApiSource(id) { for (var i = 0; i < API_SOURCES.length; i++) if (API_SOURCES[i].id === id) return API_SOURCES[i]; return null; }
function odShelfLive(src) { return !!(src && src.key); } /* a shelf is live only when a real key is in place */

var OD_KEYS = { cart: "anybit_cart", orders: "anybit_orders" };

function odGet(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function odSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function odMoney(n) { return "$" + Number(n || 0).toFixed(2); }
function odEsc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

function odCart() { return odGet(OD_KEYS.cart) || []; }
function odSaveCart(c) { odSet(OD_KEYS.cart, c); }
function odAddToCart(store, name, storePrice, qty) {
  qty = Math.max(1, parseInt(qty, 10) || 1);
  var cart = odCart();
  for (var i = 0; i < cart.length; i++) {
    if (cart[i].store === store && cart[i].name === name) { cart[i].qty += qty; odSaveCart(cart); return cart; }
  }
  cart.push({ store: store, name: name, storePrice: Number(storePrice) || 0, qty: qty });
  odSaveCart(cart);
  return cart;
}
function odCartCount() { return odCart().reduce(function (a, l) { return a + l.qty; }, 0); }

function odOrders() { return odGet(OD_KEYS.orders) || []; }
function odSaveOrders(o) { odSet(OD_KEYS.orders, o); }

/* Totals for a set of cart/order lines: store prices, markup, fee, gratuity.
   Gratuity is the customer's choice: gratuityPct is one of 0, 5, 10, 15, 20,
   taken on the items total (store prices + markup). 0% is fine — the delivery
   person is paid their rate either way. The dollar amount rides in `tip`.
   The per-mile fee is charged only in "delivery" mode: "pickup" and
   "dropship" orders pay no delivery fee (a drop-ship order has no delivery
   person — the supplier ships it — so it carries no fee and no gratuity). */
function odTotals(lines, miles, gratuityPct, mode) {
  var sub = lines.reduce(function (a, l) { return a + l.storePrice * l.qty; }, 0);
  var markup = sub * OPS_SETTINGS.MARKUP_RATE;
  var fee = (mode === "delivery") ? (Math.max(0, parseFloat(miles) || 0) * OPS_SETTINGS.DELIVERY_FEE_PER_MILE) : 0;
  var pct = [0, 5, 10, 15, 20].indexOf(parseFloat(gratuityPct)) >= 0 ? parseFloat(gratuityPct) : 0;
  var tip = (sub + markup) * pct / 100;
  return { subtotal: sub, markup: markup, fee: fee, tip: tip, gratuityPct: pct, total: sub + markup + fee + tip };
}

/* Minimum order (Jay, Dec 25): the governing test is the order's markup
   payout, not a flat spend. Checkout requires the cart's total markup to be
   at least $4.00 paid to Omni-Present Solutions at the 11% rate — that is
   merchandise of $36.37 or more, and a single item whose own markup clears
   $4.00 (priced over $36.36) can be bought one at a time. Cheap items are
   added until the order's markup reaches $4.00. The delivery fee and
   gratuity are not markup and never count toward the $4.00. */
function odItemsTotal(lines) { var t = odTotals(lines, 0, 0, "pickup"); return t.subtotal + t.markup; }
function odMarkupTotal(lines) { return odTotals(lines || [], 0, 0, "pickup").markup; }
function odMarkupShort(lines) { var m = odMarkupTotal(lines); return m >= OPS_SETTINGS.MIN_MARKUP - 1e-9 ? 0 : OPS_SETTINGS.MIN_MARKUP - m; }
function odMinShort(lines) { return odMarkupShort(lines); } /* markup still needed before checkout */

var OD_STATUSES = ["Placed", "Finding delivery person", "Accepted", "Shopping", "Out for delivery", "Delivered"];

/* Dispatch rules (set by Jay):
   1. A new order first pings delivery people available in the customer's area.
   2. If nobody in the area is available, it pings the Omni Rides people as the fallback pool.
   3. Refund rule: a refund happens only if no one picks up the order within 10 minutes.
      If the order is delivered, there is no refund.
   Drop-ship orders (fulfillment: "dropship") follow the same rule in the same
   words: the order sits at status "Placed" with the supplier, and if the
   supplier never ships it, the same check below refunds it — an order nobody
   picks up and an order a supplier never ships are refunded the same way.
   Once a drop-ship order is delivered, there is no refund either. */
var OD_REFUND_MINUTES = 10;
function odRefundDue(order) {
  if (!order || order.status === "Delivered" || order.status === "Refunded") return false;
  if (["Accepted", "Shopping", "Out for delivery"].indexOf(order.status) >= 0) return false;
  return (Date.now() - (order.placedAt || 0)) > OD_REFUND_MINUTES * 60 * 1000;
}
