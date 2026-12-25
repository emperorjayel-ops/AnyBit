/* AnyBit — DELIVERY SIDE free account gate (static site, localStorage only).
   A free account is required: sign up or sign in on this device to open the app.
   The account is stored only in this browser's localStorage.
   Every delivery person must have a FinSwap account and a SoFi account — the
   sign-up form states it and asks the delivery person to confirm both. The
   purchase money for an order is sent to the delivery person's SoFi account,
   and they pay at the store with their SoFi card.
   Delivery sign-up also carries the same identity and background check step
   Omni Rides drivers and Sleep Over hosts pass, and acceptance of the
   Delivery Agreement, before the account can take orders. */
(function () {
  "use strict";
  var AKEY = "anybit_account", SKEY = "anybit_session";
  function get(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function signedIn() { var a = get(AKEY), s = get(SKEY); return !!(a && s && s === a.email); }
  /* The delivery side opens only for an account that completed the DELIVERY
     sign-up — FinSwap + SoFi confirmed, identity/background check agreed, and
     the Delivery Agreement accepted. A user-side account alone does not open
     it: the delivery steps still have to be completed on the Sign Up tab. */
  function deliveryReady() { var a = get(AKEY), s = get(SKEY); return !!(a && s && s === a.email && a.idCheck === true && a.agreement === true); }

  var CSS = [
    ".od-gate{position:fixed;inset:0;z-index:2147483600;overflow-y:auto;background:radial-gradient(1200px 600px at 80% -10%,rgba(245,196,81,.14),transparent 60%),radial-gradient(900px 500px at -10% 0%,rgba(55,224,200,.10),transparent 55%),#070a14;color:#eef1ff;font-family:\"Avenir Next\",\"Segoe UI\",system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif;line-height:1.5;padding:28px 16px 48px}",
    ".od-gate .od-box{max-width:460px;margin:0 auto}",
    ".od-gate .od-brandrow{display:flex;align-items:center;gap:12px;margin-bottom:22px}",
    ".od-gate .od-mark{width:44px;height:44px;border-radius:12px;object-fit:cover;flex:none}",
    ".od-gate .od-brandrow b{font-size:19px;letter-spacing:.2px;display:block}",
    ".od-gate .od-brandrow span{display:block;font-size:12.5px;color:#a7b0d0;font-weight:500}",
    ".od-gate .od-kicker{color:#f5c451;font-size:12.5px;font-weight:700;letter-spacing:2.2px;text-transform:uppercase}",
    ".od-gate h1{font-size:30px;line-height:1.15;margin:10px 0 10px}",
    ".od-gate h1 em{color:#f5c451;font-style:normal}",
    ".od-gate .od-lede{color:#a7b0d0;font-size:15.5px;margin-bottom:20px}",
    ".od-gate .od-panel{background:#0e1530;border:1px solid rgba(167,176,208,.22);border-radius:18px;padding:22px}",
    ".od-gate .od-tabs{display:flex;gap:8px;margin-bottom:18px}",
    ".od-gate .od-tab{flex:1;background:transparent;color:#eef1ff;border:1px solid rgba(167,176,208,.35);border-radius:999px;padding:11px 10px;font-size:15px;font-weight:700;cursor:pointer;min-height:48px}",
    ".od-gate .od-tab[aria-selected=\"true\"]{background:#f5c451;color:#17100d;border-color:#f5c451}",
    ".od-gate label{display:block;font-size:13.5px;font-weight:600;color:#a7b0d0;margin:14px 0 6px}",
    ".od-gate label:first-of-type{margin-top:0}",
    ".od-gate input[type=text],.od-gate input[type=email],.od-gate input[type=password],.od-gate select{width:100%;box-sizing:border-box;background:#0a1022;border:1px solid rgba(167,176,208,.35);border-radius:10px;color:#eef1ff;font-size:16px;padding:12px 14px;min-height:48px}",
    ".od-gate .od-chk{display:flex;gap:8px;align-items:flex-start;font-size:14px;font-weight:500;color:#eef1ff;margin-top:14px}",
    ".od-gate .od-chk input{margin-top:3px}",
    ".od-gate .od-go{width:100%;margin-top:20px;background:#f5c451;color:#17100d;font-weight:700;border:0;border-radius:999px;padding:13px 20px;font-size:16px;cursor:pointer;min-height:52px}",
    ".od-gate .od-err{background:rgba(255,90,90,.12);border:1px solid rgba(255,90,90,.45);color:#ffb3b3;border-radius:10px;padding:10px 14px;font-size:14px;margin-top:14px}",
    ".od-gate .od-note{color:#a7b0d0;font-size:13px;margin-top:16px}",
    ".od-gate .od-note a{color:#eef1ff}"
  ].join("\n");

  function addSignOut() {
    var links = document.querySelector(".om-topbar .om-links");
    if (!links || document.getElementById("odSignOut")) return;
    var a = document.createElement("a");
    a.href = "#"; a.id = "odSignOut"; a.textContent = "Sign Out";
    a.addEventListener("click", function (e) { e.preventDefault(); del(SKEY); location.reload(); });
    links.appendChild(a);
  }

  function showGate() {
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    if (document.body) document.body.style.overflow = "hidden";

    var gate = document.createElement("div");
    gate.className = "od-gate";
    gate.innerHTML =
      '<div class="od-box">' +
      '<div class="od-brandrow"><img class="od-mark" src="../logo.jpg" alt="AnyBit logo"><div><b>AnyBit</b><span>Omni-Present Solutions, Inc.</span></div></div>' +
      '<div class="od-kicker">Delivery side — members only</div>' +
      '<h1>Shop the orders. Deliver them. <em>Get paid in BTC.</em></h1>' +
      '<p class="od-lede">AnyBit is free to join. Create your free delivery account — or sign in — to open the delivery side. Every delivery person must have a FinSwap account and a SoFi account: the purchase money for your orders is sent to your SoFi account, and you pay at the store with your SoFi card.</p>' +
      '<div class="od-panel">' +
      '<div class="od-tabs" role="tablist">' +
      '<button type="button" class="od-tab" id="odTabUp" role="tab" aria-selected="true">Sign Up</button>' +
      '<button type="button" class="od-tab" id="odTabIn" role="tab" aria-selected="false">Sign In</button>' +
      '</div>' +
      '<form id="odUpForm">' +
      '<label for="odUpName">Your name</label>' +
      '<input type="text" id="odUpName" autocomplete="name" required>' +
      '<label for="odUpEmail">Email</label>' +
      '<input type="email" id="odUpEmail" autocomplete="email" required>' +
      '<label for="odUpPass">Password</label>' +
      '<input type="password" id="odUpPass" autocomplete="new-password" required>' +
      '<label for="odUpPlan">Plan</label>' +
      '<select id="odUpPlan">' +
      '<option value="Free Member">Free Member</option>' +
      '<option value="$1.99 App Access">$1.99 App Access</option>' +
      '</select>' +
      '<label class="od-chk"><input type="checkbox" id="odUpFinswap"> <span>I have a FinSwap account. (Required — every delivery person must have one.)</span></label>' +
      '<label class="od-chk"><input type="checkbox" id="odUpSofi"> <span>I have a SoFi account. (Required — every delivery person must have one. Purchase money is sent to it, and I pay at the store with my SoFi card.)</span></label>' +
      '<label class="od-chk"><input type="checkbox" id="odUpCheck"> <span>I agree to the identity and background check — the same check Omni Rides drivers and Sleep Over hosts pass — before I take orders. (Required.)</span></label>' +
      '<label class="od-chk"><input type="checkbox" id="odUpAgree"> <span>I have read and I accept the <a href="agreement.html" style="color:#eef1ff">Delivery Agreement</a>. (Required — joining includes accepting it, before my account can take orders.)</span></label>' +
      '<p class="od-err" id="odUpErr" hidden></p>' +
      '<button class="od-go" type="submit">Create my free account</button>' +
      '<p class="od-note">Your delivery account starts pending. It activates after your identity and background check clears and Omni-Present Solutions approves your account — the same as Omni Rides and Sleep Over.</p>' +
      '</form>' +
      '<form id="odInForm" hidden>' +
      '<label for="odInEmail">Email</label>' +
      '<input type="email" id="odInEmail" autocomplete="email" required>' +
      '<label for="odInPass">Password</label>' +
      '<input type="password" id="odInPass" autocomplete="current-password" required>' +
      '<p class="od-err" id="odInErr" hidden></p>' +
      '<button class="od-go" type="submit">Sign in</button>' +
      '</form>' +
      '<p class="od-note">Your account is stored only on this device, in your browser. See the <a href="../privacy.html">Privacy Policy</a>.</p>' +
      '</div></div>';
    document.body.appendChild(gate);

    var upForm = gate.querySelector("#odUpForm"), inForm = gate.querySelector("#odInForm");
    var tabUp = gate.querySelector("#odTabUp"), tabIn = gate.querySelector("#odTabIn");
    function show(which) {
      var up = which === "up";
      upForm.hidden = !up; inForm.hidden = up;
      tabUp.setAttribute("aria-selected", up ? "true" : "false");
      tabIn.setAttribute("aria-selected", up ? "false" : "true");
    }
    tabUp.addEventListener("click", function () { show("up"); });
    tabIn.addEventListener("click", function () { show("in"); });

    upForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = gate.querySelector("#odUpName").value.trim();
      var email = gate.querySelector("#odUpEmail").value.trim();
      var pass = gate.querySelector("#odUpPass").value;
      var plan = gate.querySelector("#odUpPlan").value;
      var err = gate.querySelector("#odUpErr");
      if (!name || !email || !pass) {
        err.textContent = "Fill in your name, email, and a password.";
        err.hidden = false; return;
      }
      if (!gate.querySelector("#odUpFinswap").checked || !gate.querySelector("#odUpSofi").checked) {
        err.textContent = "Every delivery person must have a FinSwap account and a SoFi account. Confirm both to join.";
        err.hidden = false; return;
      }
      if (!gate.querySelector("#odUpCheck").checked) {
        err.textContent = "The identity and background check is required — the same check Omni Rides drivers and Sleep Over hosts pass — before a delivery account can take orders.";
        err.hidden = false; return;
      }
      if (!gate.querySelector("#odUpAgree").checked) {
        err.textContent = "Joining includes reading and accepting the Delivery Agreement. Confirm it to join.";
        err.hidden = false; return;
      }
      set(AKEY, { name: name, email: email, password: pass, plan: plan, finswap: true, sofi: true, idCheck: true, agreement: true, status: "Pending — identity and background check", created: Date.now() });
      set(SKEY, email);
      location.reload();
    });

    inForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = gate.querySelector("#odInEmail").value.trim();
      var pass = gate.querySelector("#odInPass").value;
      var err = gate.querySelector("#odInErr");
      var acct = get(AKEY);
      if (!acct) {
        err.textContent = "No account on this device yet — create your free account first.";
        err.hidden = false; show("up"); return;
      }
      if (acct.email !== email || acct.password !== pass) {
        err.textContent = "That email and password do not match the account on this device.";
        err.hidden = false; return;
      }
      if (acct.idCheck !== true || acct.agreement !== true) {
        err.textContent = "This account has not finished the delivery sign-up steps yet. Complete the Sign Up form — including the identity and background check and the Delivery Agreement — to open the delivery side.";
        err.hidden = false; show("up"); return;
      }
      set(SKEY, email);
      location.reload();
    });
  }

  function init() {
    if (deliveryReady()) { addSignOut(); return; }
    showGate();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
