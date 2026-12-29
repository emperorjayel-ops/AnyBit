/* ============================================================
   AnyBit — Kroger live catalog connection (Products + Locations).

   What this is: the complete client-side code path that lets the
   Kroger and Smith's store pages in AnyBit search Kroger's real
   catalog — real products, real store prices at a real store —
   through Kroger's public developer APIs, alongside the shelf
   data already on the pages. Live results feed the same cart as
   everything else in AnyBit (odAddToCart), at the shelf price the
   API returns; the 11% markup is applied by the cart math exactly
   like every other store.

   Account facts (Dec 25–29, 2026): the Kroger Developer app
   "Omni-Present Solutions" is registered in Production
   (appid e9ff7f43-5ade-4408-8a04-7110e76c48cb) with the Products
   (product.compact), Locations and Cart (cart.basic:write) APIs
   granted, all Public, no approval outstanding. The Client ID is
   recorded below. The client SECRET value was never recorded —
   it goes in the CONFIG SLOT in KROGER_CONFIG, and nowhere else.
   While the slot is empty, this file makes no calls and the pages
   behave exactly as they do today.

   API shape (Kroger's public developer documentation,
   developer.kroger.com):
   - Token: POST https://api.kroger.com/v1/connect/oauth2/token
     with HTTP Basic auth base64(clientId:clientSecret) and form
     body grant_type=client_credentials&scope=product.compact.
     Returns access_token with expires_in (1800 seconds observed).
   - Locations: GET /v1/locations?filter.zipCode.near=<zip>
     &filter.chain=<banner>&filter.limit=<n> returns data[] with
     locationId (8 characters), name, address, chain. A product
     search needs a locationId — without one it returns no price.
   - Products: GET /v1/products?filter.term=<term>
     &filter.locationId=<id>&filter.limit=<n> returns data[] with
     productId (the UPC), description, brand, categories[], and
     items[] carrying price.regular / price.promo and size.
   - Cart API (PUT /v1/cart/add) is granted to the app but runs on
     a customer's own Kroger sign-in (authorization-code flow,
     scope cart.basic:write) — it is not part of this public
     client-credentials path and no server piece is added for it,
     per the standing rule. AnyBit's own cart stays the cart.
   - Published limits: Products 10,000 calls/day, Locations
     1,600 calls/day per endpoint.

   One fact to know before the secret is placed: a static web page
   cannot hide a secret — anything in this file is visible to
   anyone who opens the page. That is the trade Jay accepts if the
   secret goes in the slot; the slot stays empty until he puts it
   there.
   ============================================================ */

var KROGER_CONFIG = {
  clientId: "omni-presentsolutions-bbckjct6",  /* issued to Omni-Present Solutions (Production app) */

  /* ===== CONFIG SLOT — KROGER CLIENT SECRET =====================
     Paste the client secret for the Production app
     "Omni-Present Solutions" here (Kroger Developer Portal -> the
     app -> credentials). Leave as null until the real secret is
     placed — a null secret means NOT live: no token is requested
     and no product is fetched. */
  clientSecret: null,

  baseUrl: "https://api.kroger.com/v1",
  tokenUrl: "https://api.kroger.com/v1/connect/oauth2/token",
  scope: "product.compact",
  limit: 10                 /* products per live search */
};

/* Smith's is a Kroger banner: the Smith's page sets
   KROGER_CHAIN = "Smith's"; the Kroger page leaves it "Kroger". */
function krogerChain() { return (typeof KROGER_CHAIN !== "undefined" && KROGER_CHAIN) || (typeof STORE !== "undefined" ? STORE : "Kroger"); }
function krogerReady() { return !!(KROGER_CONFIG.clientId && KROGER_CONFIG.clientSecret); }

/* ---------- token (client credentials, cached to its expiry) ---- */
var _krogerToken = null, _krogerTokenExp = 0;
function krogerToken() {
  if (_krogerToken && Date.now() < _krogerTokenExp - 60000) return Promise.resolve(_krogerToken);
  var basic = btoa(KROGER_CONFIG.clientId + ":" + KROGER_CONFIG.clientSecret);
  return fetch(KROGER_CONFIG.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Authorization": "Basic " + basic },
    body: "grant_type=client_credentials&scope=" + encodeURIComponent(KROGER_CONFIG.scope)
  }).then(function (r) {
    if (!r.ok) throw new Error("Kroger token request failed (" + r.status + ")");
    return r.json();
  }).then(function (j) {
    _krogerToken = j.access_token;
    _krogerTokenExp = Date.now() + (Number(j.expires_in) || 1800) * 1000;
    return _krogerToken;
  });
}
function krogerGet(path) {
  return krogerToken().then(function (tok) {
    return fetch(KROGER_CONFIG.baseUrl + path, {
      headers: { "Accept": "application/json", "Authorization": "Bearer " + tok }
    });
  }).then(function (r) {
    if (!r.ok) throw new Error("Kroger API call failed (" + r.status + ") for " + path);
    return r.json();
  });
}

/* ---------- Locations: ZIP -> the store whose prices we show ---- */
function krogerLocationsNear(zip, chain) {
  var p = "/locations?filter.zipCode.near=" + encodeURIComponent(zip) +
          "&filter.chain=" + encodeURIComponent(chain || krogerChain()) +
          "&filter.limit=5";
  return krogerGet(p).then(function (j) { return (j && j.data) || []; });
}
function krogerLocation(zip, chain) {
  var key = "anybit_kroger_loc_" + (chain || krogerChain()) + "_" + zip;
  try {
    var cached = localStorage.getItem(key);
    if (cached) return Promise.resolve(JSON.parse(cached));
  } catch (e) {}
  return krogerLocationsNear(zip, chain).then(function (list) {
    if (!list.length) throw new Error("No " + (chain || krogerChain()) + " store found near ZIP " + zip);
    var loc = list[0];
    try { localStorage.setItem(key, JSON.stringify(loc)); } catch (e) {}
    return loc;
  });
}

/* ---------- Products --------------------------------------------- */
function krogerProducts(term, locationId) {
  var p = "/products?filter.term=" + encodeURIComponent(term) +
          "&filter.locationId=" + encodeURIComponent(locationId) +
          "&filter.limit=" + KROGER_CONFIG.limit;
  return krogerGet(p).then(function (j) { return (j && j.data) || []; });
}
function krogerProduct(upc, locationId) {
  var p = "/products/" + encodeURIComponent(upc) + (locationId ? "?filter.locationId=" + encodeURIComponent(locationId) : "");
  return krogerGet(p).then(function (j) { return (j && j.data) || null; });
}

/* Kroger product -> the AnyBit shelf item shape the store pages
   already render ({name, desc, price, cat, page}). The price is
   the store's own price for that item at that store: promo when
   Kroger shows one, otherwise regular. */
function krogerNormalize(prod) {
  var item = (prod.items && prod.items[0]) || {};
  var price = item.price ? (item.price.promo || item.price.regular || 0) : 0;
  var desc = [];
  if (prod.brand) desc.push(prod.brand);
  if (item.size) desc.push(item.size);
  return {
    name: prod.description || "Kroger item",
    desc: desc.join(" · "),
    price: Number(price) || 0,
    cat: (prod.categories && prod.categories[0]) || "Groceries",
    upc: prod.productId || null
  };
}

/* High-level: live search for a term near a ZIP.
   done({live:true, store, location, items}) on success;
   done({live:false, status}) when the connection is not in place
   or the call fails — the page then keeps its built-in shelf. */
function odKrogerLiveSearch(term, zip, done) {
  if (!krogerReady()) { done({ live: false, status: "Live Kroger catalog: connection built — waiting on the client secret (Kroger Developer Portal, Production app). The shelf below is AnyBit's standing list." }); return; }
  if (!zip) { done({ live: false, status: "Enter your ZIP code so the live search can price items at your store." }); return; }
  var chain = krogerChain();
  krogerLocation(zip, chain).then(function (loc) {
    return krogerProducts(term, loc.locationId).then(function (list) {
      done({ live: true, store: chain, location: loc, items: list.map(krogerNormalize) });
    });
  }).catch(function (err) {
    done({ live: false, status: "Live Kroger catalog did not answer — " + (err && err.message ? err.message : err) + " The shelf below is AnyBit's standing list." });
  });
}

/* ---------- page wiring (Kroger + Smith's store pages) ---------- */
/* Renders live results into #krogerLiveResults in the same item
   rows the pages already use, adding to the same AnyBit cart. */
function krogerLiveSearch() {
  var qEl = document.getElementById("krogerLiveQ");
  var zipEl = document.getElementById("krogerLiveZip");
  var box = document.getElementById("krogerLiveResults");
  var status = document.getElementById("krogerLiveStatus");
  if (!qEl || !box) return;
  var term = qEl.value.trim();
  if (!term) { if (status) status.textContent = "Type what you are looking for first."; return; }
  if (status) status.textContent = "Searching the live " + krogerChain() + " catalog…";
  odKrogerLiveSearch(term, zipEl ? zipEl.value.trim() : "", function (res) {
    if (!res.live) { if (status) status.textContent = res.status; box.innerHTML = ""; return; }
    var locName = (res.location && (res.location.name || "")) || res.store;
    if (status) status.textContent = "Live from " + locName + " — store prices at that store, with the AnyBit markup added in the cart.";
    if (!res.items.length) { box.innerHTML = '<p class="note">No live matches at that store. The request form on this page still covers anything else.</p>'; return; }
    box.innerHTML = res.items.map(function (it) {
      var withM = odMoney(it.price * (1 + OPS_SETTINGS.MARKUP_RATE));
      return '<div class="item"><div class="ii"><h3>' + odEsc(it.name) + '</h3><p>' + odEsc(it.desc) + (it.cat ? ' · ' + odEsc(it.cat) : '') + '</p>' +
        '<p class="priceline">Store price ' + odMoney(it.price) + ' · with markup <span class="mprice">' + withM + '</span></p></div>' +
        '<input class="qty" type="number" value="1" min="1" aria-label="Quantity">' +
        '<button class="add" type="button" onclick="krogerLiveAdd(this,\'' + it.name.replace(/['\\]/g, "") + '\',' + it.price + ')">Add</button></div>';
    }).join("");
  });
}
function krogerLiveAdd(btn, name, price) {
  var qty = btn.parentElement.querySelector(".qty").value;
  odAddToCart(krogerChain(), name, price, qty);
  if (typeof refreshCart === "function") refreshCart();
}
function krogerApiBoot() {
  var status = document.getElementById("krogerLiveStatus");
  if (status && !krogerReady()) status.textContent = "Live " + krogerChain() + " catalog: connection built — waiting on the client secret. The shelf below is AnyBit's standing list.";
  var zipEl = document.getElementById("krogerLiveZip");
  if (zipEl) { try { zipEl.value = localStorage.getItem("anybit_kroger_zip") || ""; } catch (e) {} }
  if (zipEl) zipEl.addEventListener("change", function () { try { localStorage.setItem("anybit_kroger_zip", zipEl.value.trim()); } catch (e) {} });
  var btn = document.getElementById("krogerLiveBtn");
  if (btn) btn.addEventListener("click", krogerLiveSearch);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", krogerApiBoot);
else krogerApiBoot();

/* Flip the AnyBit API registry the moment the secret is in place,
   so search.html's shelf logic (odShelfLive) tells the truth. */
(function () {
  var src = (typeof odApiSource === "function") ? odApiSource("kroger") : null;
  if (src && krogerReady()) { src.key = KROGER_CONFIG.clientId; src.status = "Live — Products and Locations wired into the Kroger and Smith's pages"; }
})();
