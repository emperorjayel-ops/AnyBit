/* ============================================================
   AnyBit — Best Buy live catalog connection (Products API).

   What this is: the complete client-side code path that lets
   AnyBit search Best Buy's real catalog — real products, real
   sale prices, real availability — through Best Buy's public
   developer API, from the all-store search page. Live results
   feed the same AnyBit cart as every other store (odAddToCart)
   at the Best Buy price the API returns; the 11% markup is
   applied by the cart math exactly like every other store.
   Best Buy becomes the electronics shelf AnyBit's API registry
   already lists (API_SOURCES id "bestbuy", shelf: null — this
   file is the shelf, on search.html).

   Account facts (Dec 25, 2026): a Best Buy developer account was
   created for Omni-Present Solutions and an API key was ISSUED
   (app "bestbuyapi"), but access is restricted pending Best Buy's
   approval and the key VALUE was never retrieved or recorded.
   The key goes in the CONFIG SLOT in BESTBUY_CONFIG below, and
   nowhere else. While the slot is empty, this file makes no
   calls and the search page behaves exactly as it does today.

   API shape (Best Buy's public developer documentation,
   bestbuyapis.github.io/api-documentation):
   - Base URL: https://api.bestbuy.com/v1
   - Auth: the key rides on every request as the apiKey query
     parameter. That is Best Buy's only documented way to send it.
   - Products: GET /products(search=<term>) with the filter in
     parentheses after the collection name; terms joined with &
     are ANDed. Add format=json (XML is the default), show= to
     pick fields, pageSize (max 100) and page to walk results.
     Response: {from, to, total, totalPages, products: [...]}.
   - One product: GET /products/<sku>.json?show=...&apiKey=...
   - Stores: GET /stores(postalCode=<zip>) for stores near a ZIP;
     GET /products/<sku>/stores.json?postalCode=<zip> for a
     product's in-store availability near a ZIP.
   - Fields used here: sku, name, salePrice, regularPrice,
     onSale, image, url, onlineAvailability, orderable,
     customerReviewAverage, shortDescription.
   - Published limits: 50,000 calls/day, 5 calls/second per key.
   - Best Buy's terms: response links (url, addToCartUrl) expire
     after 7 days and content may only be cached temporarily —
     this code caches nothing; every search is a fresh call.
   - Ordering is NOT in this API: placing orders lives in Best
     Buy's separate Commerce API, which is invite-only. AnyBit's
     model already covers that — a delivery person buys in store —
     so this connection is catalog, price and availability only.
   ============================================================ */

var BESTBUY_CONFIG = {
  /* ===== CONFIG SLOT — BEST BUY API KEY =========================
     Paste the API key for the Omni-Present Solutions developer
     account (app "bestbuyapi") here, once Best Buy approves the
     account's access and the key value is taken from
     developer.bestbuy.com. Leave as null until then — a null key
     means NOT live: no call is made. */
  apiKey: null,

  baseUrl: "https://api.bestbuy.com/v1",
  pageSize: 10,
  show: "sku,name,salePrice,regularPrice,onSale,image,url,onlineAvailability,orderable,customerReviewAverage,shortDescription"
};

function bbReady() { return !!BESTBUY_CONFIG.apiKey; }
function bbUrl(path, extra) {
  var qs = ["format=json", "apiKey=" + encodeURIComponent(BESTBUY_CONFIG.apiKey)];
  if (extra) for (var k in extra) qs.push(k + "=" + encodeURIComponent(extra[k]));
  return BESTBUY_CONFIG.baseUrl + path + "?" + qs.join("&");
}
function bbGet(url) {
  return fetch(url).then(function (r) {
    if (!r.ok) throw new Error("Best Buy API call failed (" + r.status + ")");
    return r.json();
  });
}

/* Keyword search across the Products API. Best Buy's syntax puts
   one search= term per keyword in the parentheses, ANDed. */
function bbSearchProducts(term, page) {
  var words = String(term || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return Promise.resolve({ products: [], total: 0 });
  var filter = words.map(function (w) { return "search=" + encodeURIComponent(w); }).join("&");
  var url = bbUrl("/products(" + filter + ")", { show: BESTBUY_CONFIG.show, pageSize: BESTBUY_CONFIG.pageSize, page: page || 1 });
  return bbGet(url).then(function (j) { return { products: (j && j.products) || [], total: (j && j.total) || 0 }; });
}
function bbProduct(sku) {
  return bbGet(BESTBUY_CONFIG.baseUrl + "/products/" + encodeURIComponent(sku) + ".json?show=" + encodeURIComponent(BESTBUY_CONFIG.show) + "&apiKey=" + encodeURIComponent(BESTBUY_CONFIG.apiKey));
}
function bbStoresNear(zip) {
  return bbGet(bbUrl("/stores(postalCode=" + encodeURIComponent(zip) + ")", { show: "storeId,name,city,region,postalCode,distance", pageSize: 5 }))
    .then(function (j) { return (j && j.stores) || []; });
}

/* Best Buy product -> the AnyBit shelf item shape the search page
   already renders ({store, name, desc, price, cat, page}). The
   price is Best Buy's own price: salePrice when the item is on
   sale, otherwise regularPrice. */
function bbNormalize(prod) {
  var onSale = !!prod.onSale && prod.salePrice != null;
  var price = onSale ? prod.salePrice : (prod.regularPrice != null ? prod.regularPrice : prod.salePrice);
  var desc = [];
  if (onSale) desc.push("On sale at Best Buy");
  if (prod.onlineAvailability) desc.push("Available online");
  else if (prod.orderable) desc.push(prod.orderable);
  if (prod.customerReviewAverage) desc.push("Rated " + prod.customerReviewAverage + " by customers");
  return {
    store: "Best Buy",
    name: prod.name || "Best Buy item",
    desc: desc.join(" · "),
    price: Number(price) || 0,
    cat: "Electronics",
    page: "search.html",
    sku: prod.sku || null,
    url: prod.url || null
  };
}

/* High-level: live Best Buy search.
   done({live:true, items, total}) on success;
   done({live:false, status}) when the connection is not in place
   or the call fails. */
function odBestBuyLiveSearch(term, done) {
  if (!bbReady()) { done({ live: false, status: "Best Buy live catalog: connection built — waiting on Best Buy's approval and the API key (developer.bestbuy.com, app \"bestbuyapi\")." }); return; }
  bbSearchProducts(term, 1).then(function (res) {
    done({ live: true, items: res.products.map(bbNormalize), total: res.total });
  }).catch(function (err) {
    done({ live: false, status: "Best Buy live catalog did not answer — " + (err && err.message ? err.message : err) });
  });
}

/* ---------- page wiring (search.html live Best Buy panel) ------- */
function bbLiveSearch() {
  var qEl = document.getElementById("bbQ");
  var box = document.getElementById("bbResults");
  var status = document.getElementById("bbStatus");
  if (!qEl || !box) return;
  var term = qEl.value.trim();
  if (!term) { if (status) status.textContent = "Type what you are looking for first."; return; }
  if (status) status.textContent = "Searching the live Best Buy catalog…";
  odBestBuyLiveSearch(term, function (res) {
    if (!res.live) { if (status) status.textContent = res.status; box.innerHTML = ""; return; }
    if (status) status.textContent = "Live from Best Buy — " + res.total + (res.total === 1 ? " product" : " products") + " match; showing " + res.items.length + ". Best Buy's price, with the AnyBit markup added in the cart.";
    if (!res.items.length) { box.innerHTML = '<p class="note">No live matches at Best Buy for that search.</p>'; return; }
    box.innerHTML = res.items.map(function (it) {
      var withM = odMoney(it.price * (1 + OPS_SETTINGS.MARKUP_RATE));
      return '<div class="item"><div class="ii"><h3>' + odEsc(it.name) + '</h3><p>Best Buy · ' + odEsc(it.desc) + ' · Electronics</p>' +
        '<p class="priceline">Store price ' + odMoney(it.price) + ' · with markup <span class="mprice">' + withM + '</span></p></div>' +
        '<input class="qty" type="number" value="1" min="1" aria-label="Quantity">' +
        '<button class="add" type="button" onclick="bbLiveAdd(this,\'' + it.name.replace(/['\\]/g, "") + '\',' + it.price + ')">Add</button></div>';
    }).join("");
  });
}
function bbLiveAdd(btn, name, price) {
  var qty = btn.parentElement.querySelector(".qty").value;
  odAddToCart("Best Buy", name, price, qty);
  if (typeof refreshCart === "function") refreshCart();
}
function bbApiBoot() {
  var status = document.getElementById("bbStatus");
  if (status && !bbReady()) status.textContent = "Best Buy live catalog: connection built — waiting on Best Buy's approval and the API key. Nothing is listed from Best Buy until the feed is real.";
  var btn = document.getElementById("bbBtn");
  if (btn) btn.addEventListener("click", bbLiveSearch);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bbApiBoot);
else bbApiBoot();

/* Flip the AnyBit API registry the moment the key is in place,
   so the registry's status tells the truth. */
(function () {
  var src = (typeof odApiSource === "function") ? odApiSource("bestbuy") : null;
  if (src && bbReady()) { src.key = BESTBUY_CONFIG.apiKey; src.status = "Live — Products API wired into search"; }
})();
