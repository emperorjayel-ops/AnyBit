/* ============================================================
   AnyBit — shared settings and device-local state.
   No backend: cart and orders live in this browser's localStorage,
   the same pattern as the other Omni-Present Solutions apps.

   *** SETTINGS — the one place to change the money numbers ***
   MARKUP_RATE: the markup added to every item's store price.
   0.11 (11%) is a PLACEHOLDER — Jay's standard Omni markup —
   in place until Jay sets the AnyBit markup rate.
   ============================================================ */
var OPS_SETTINGS = {
  APP_NAME: "AnyBit",
  COMPANY: "Omni-Present Solutions, Inc.",
  CONTACT: "treasurerjayel@p3smartcity.com",
  APP_PRICE: "$1.99",
  MARKUP_RATE: 0.11,               /* <-- THE markup setting (placeholder, pending Jay's rate) */
  DELIVERY_FEE_PER_MILE: 0.80,     /* $0.80 per mile, by distance — the customer delivery fee and the delivery person's per-mile pay */
  MIN_ORDER: 30,                   /* minimum order: an order's items must total $30 or more (marked-up prices) */
  BTC_ADDRESS: "167g9GWFn3LwsgP75NzbGXJ6MKWNgd4Lno",
  COINS: ["Bitcoin", "PERFECTCERTS", "WEALTHTICKET", "BRICS COIN"]
};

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
   person is paid their rate either way. The dollar amount rides in `tip`. */
function odTotals(lines, miles, gratuityPct, mode) {
  var sub = lines.reduce(function (a, l) { return a + l.storePrice * l.qty; }, 0);
  var markup = sub * OPS_SETTINGS.MARKUP_RATE;
  var fee = (mode === "delivery") ? (Math.max(0, parseFloat(miles) || 0) * OPS_SETTINGS.DELIVERY_FEE_PER_MILE) : 0;
  var pct = [0, 5, 10, 15, 20].indexOf(parseFloat(gratuityPct)) >= 0 ? parseFloat(gratuityPct) : 0;
  var tip = (sub + markup) * pct / 100;
  return { subtotal: sub, markup: markup, fee: fee, tip: tip, gratuityPct: pct, total: sub + markup + fee + tip };
}

/* Minimum order (Jay, Dec 25): an order's items must total $30 or more at the
   marked-up prices the customer pays (store prices + markup). The delivery
   fee and gratuity do not count toward the $30. */
function odItemsTotal(lines) { var t = odTotals(lines, 0, 0, "pickup"); return t.subtotal + t.markup; }
function odMinShort(lines) { return Math.max(0, OPS_SETTINGS.MIN_ORDER - odItemsTotal(lines || [])); }

var OD_STATUSES = ["Placed", "Finding delivery person", "Accepted", "Shopping", "Out for delivery", "Delivered"];

/* Dispatch rules (set by Jay):
   1. A new order first pings delivery people available in the customer's area.
   2. If nobody in the area is available, it pings the Omni Rides people as the fallback pool.
   3. Refund rule: a refund happens only if no one picks up the order within 10 minutes.
      If the order is delivered, there is no refund. */
var OD_REFUND_MINUTES = 10;
function odRefundDue(order) {
  if (!order || order.status === "Delivered" || order.status === "Refunded") return false;
  if (["Accepted", "Shopping", "Out for delivery"].indexOf(order.status) >= 0) return false;
  return (Date.now() - (order.placedAt || 0)) > OD_REFUND_MINUTES * 60 * 1000;
}
