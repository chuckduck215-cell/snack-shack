/* The customer side: build a bag, then hand it off as a link or a code. */

(function () {
  "use strict";

  const CART_KEY = "snackshack.cart.v1";
  const NAME_KEY = "snackshack.name.v1";

  /* itemId -> qty */
  let cart = loadCart();
  let lastOrder = null;

  const menuEl = document.getElementById("menu");
  const countEl = document.getElementById("cart-count");
  const totalEl = document.getElementById("cart-total");
  const reviewBtn = document.getElementById("review-btn");
  const cartDialog = document.getElementById("cart-dialog");
  const sendDialog = document.getElementById("send-dialog");
  const linesEl = document.getElementById("cart-lines");
  const dialogTotalEl = document.getElementById("dialog-total");
  const nameInput = document.getElementById("customer-name");
  const noteInput = document.getElementById("customer-note");
  const toastEl = document.getElementById("toast");

  /* ---------- storage ---------- */

  function loadCart() {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
      const clean = {};
      Object.keys(saved).forEach(function (id) {
        if (ITEMS[id] && saved[id] > 0) clean[id] = Math.min(99, Math.round(saved[id]));
      });
      return clean;
    } catch (err) {
      return {};
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (err) {
      /* Private browsing and friends — the cart just won't survive a reload. */
    }
  }

  /* ---------- menu ---------- */

  function renderMenu() {
    MENU.forEach(function (cat) {
      const section = document.createElement("section");
      section.className = "category";

      const heading = document.createElement("h2");
      heading.textContent = cat.emoji + " " + cat.name;
      section.appendChild(heading);

      const grid = document.createElement("div");
      grid.className = "grid";
      cat.items.forEach(function (item) {
        grid.appendChild(renderCard(item));
      });
      section.appendChild(grid);
      menuEl.appendChild(section);
    });
  }

  function renderCard(item) {
    const card = document.createElement("div");
    card.className = "card";
    card.dataset.itemId = item.id;

    const emoji = document.createElement("div");
    emoji.className = "emoji";
    emoji.textContent = item.emoji;

    const name = document.createElement("div");
    name.className = "name";
    name.textContent = item.name;

    const price = document.createElement("div");
    price.className = "price";
    price.textContent = money(item.price);

    const add = document.createElement("button");
    add.className = "add-btn";
    add.type = "button";
    add.textContent = "Add";
    add.addEventListener("click", function () { bump(item.id, 1); });

    const stepper = document.createElement("div");
    stepper.className = "stepper";

    const minus = document.createElement("button");
    minus.type = "button";
    minus.textContent = "−";
    minus.setAttribute("aria-label", "One less " + item.name);
    minus.addEventListener("click", function () { bump(item.id, -1); });

    const count = document.createElement("span");
    count.className = "count";

    const plus = document.createElement("button");
    plus.type = "button";
    plus.textContent = "+";
    plus.setAttribute("aria-label", "One more " + item.name);
    plus.addEventListener("click", function () { bump(item.id, 1); });

    stepper.append(minus, count, plus);
    card.append(emoji, name, price, add, stepper);
    return card;
  }

  function bump(itemId, delta) {
    const next = (cart[itemId] || 0) + delta;
    if (next <= 0) delete cart[itemId];
    else cart[itemId] = Math.min(99, next);
    saveCart();
    refresh();
  }

  /* ---------- totals ---------- */

  function cartLines() {
    return Object.keys(cart).map(function (id) {
      return { itemId: id, qty: cart[id] };
    });
  }

  function cartTotal() {
    return cartLines().reduce(function (sum, line) {
      return sum + ITEMS[line.itemId].price * line.qty;
    }, 0);
  }

  function cartCount() {
    return cartLines().reduce(function (sum, line) { return sum + line.qty; }, 0);
  }

  function refresh() {
    document.querySelectorAll(".card").forEach(function (card) {
      const qty = cart[card.dataset.itemId] || 0;
      const stepper = card.querySelector(".stepper");
      const add = card.querySelector(".add-btn");
      card.classList.toggle("picked", qty > 0);
      stepper.style.display = qty > 0 ? "flex" : "none";
      add.style.display = qty > 0 ? "none" : "block";
      card.querySelector(".count").textContent = qty;
    });

    const n = cartCount();
    countEl.textContent = n === 0
      ? "Nothing in your bag yet"
      : n + (n === 1 ? " thing in your bag" : " things in your bag");
    totalEl.textContent = money(cartTotal());
    reviewBtn.disabled = n === 0;
  }

  /* ---------- review dialog ---------- */

  function renderCartDialog() {
    linesEl.textContent = "";
    cartLines().forEach(function (line) {
      const item = ITEMS[line.itemId];
      const li = document.createElement("li");

      const left = document.createElement("span");
      const qty = document.createElement("span");
      qty.className = "qty";
      qty.textContent = line.qty + " × ";
      left.append(qty, document.createTextNode(item.emoji + " " + item.name));

      const right = document.createElement("span");
      right.append(document.createTextNode(money(item.price * line.qty) + " "));

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove";
      remove.textContent = "remove";
      remove.addEventListener("click", function () {
        delete cart[line.itemId];
        saveCart();
        refresh();
        if (cartCount() === 0) cartDialog.close();
        else renderCartDialog();
      });
      right.appendChild(remove);

      li.append(left, right);
      linesEl.appendChild(li);
    });
    dialogTotalEl.textContent = money(cartTotal());
  }

  /* ---------- placing the order ---------- */

  function placeOrder() {
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.focus();
      toast("Add your name first");
      return;
    }
    if (cartCount() === 0) return;

    try { localStorage.setItem(NAME_KEY, name); } catch (err) { /* fine */ }

    lastOrder = {
      id: "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: name,
      note: noteInput.value.trim(),
      placedAt: Date.now(),
      lines: cartLines()
    };

    const code = encodeOrder(lastOrder);
    const link = kitchenLink(code);
    const body = orderAsText(lastOrder) + "\n\n" + link;

    const textBtn = document.getElementById("send-text");
    const emailBtn = document.getElementById("send-email");
    textBtn.href = "sms:" + (SHACK.phone || "") + "?&body=" + encodeURIComponent(body);
    emailBtn.href = "mailto:" + (SHACK.email || "") +
      "?subject=" + encodeURIComponent("Snack Shack order for " + name) +
      "&body=" + encodeURIComponent(body);
    document.getElementById("order-code").textContent = code;

    document.getElementById("copy-link").onclick = function () {
      copy(body, "Order copied — paste it to the Snack Shack");
    };

    cartDialog.close();
    sendDialog.showModal();
  }

  let finishing = false;
  function finishUp() {
    if (finishing) return;
    finishing = true;
    sendDialog.close();
    cart = {};
    saveCart();
    noteInput.value = "";
    refresh();
    toast("Order sent! Pick it up at " + SHACK.pickupSpot + " 🎉");
    finishing = false;
  }

  /* ---------- odds and ends ---------- */

  function copy(text, message) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { toast(message); },
        function () { fallbackCopy(text, message); }
      );
    } else {
      fallbackCopy(text, message);
    }
  }

  function fallbackCopy(text, message) {
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    document.body.removeChild(helper);
    toast(ok ? message : "Copy the code below by hand");
  }

  let toastTimer = null;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }

  /* ---------- wiring ---------- */

  renderMenu();
  refresh();

  try {
    nameInput.value = localStorage.getItem(NAME_KEY) || "";
  } catch (err) { /* fine */ }

  reviewBtn.addEventListener("click", function () {
    renderCartDialog();
    cartDialog.showModal();
  });
  document.getElementById("keep-shopping").addEventListener("click", function () {
    cartDialog.close();
  });
  document.getElementById("place-btn").addEventListener("click", placeOrder);
  document.getElementById("send-done").addEventListener("click", finishUp);
  sendDialog.addEventListener("close", function () {
    /* Closing with Esc after sending should still clear the bag. */
    if (!finishing && lastOrder && cartCount() > 0) finishUp();
  });
})();
