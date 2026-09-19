/* The seller's side: collect orders, show what to grab, tick them off. */

(function () {
  "use strict";

  const ORDERS_KEY = "snackshack.orders.v1";
  const STATUSES = ["new", "making", "ready", "done"];
  const STATUS_LABEL = { new: "New", making: "Getting it", ready: "Ready", done: "Picked up" };
  const NEXT_LABEL = { new: "Start it", making: "Mark ready", ready: "Picked up" };

  let orders = loadOrders();
  let showDone = false;

  const ticketsEl = document.getElementById("tickets");
  const prepPanel = document.getElementById("prep-panel");
  const prepList = document.getElementById("prep-list");
  const summaryEl = document.getElementById("queue-summary");
  const toggleDoneBtn = document.getElementById("toggle-done");
  const pasteInput = document.getElementById("paste-input");
  const toastEl = document.getElementById("toast");

  /* ---------- storage ---------- */

  function loadOrders() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
    } catch (err) {
      return [];
    }
    if (!Array.isArray(saved)) return [];
    return saved.filter(function (order) {
      return order && Array.isArray(order.lines) && order.lines.length;
    }).map(function (order) {
      return {
        id: String(order.id),
        name: String(order.name || "Someone"),
        note: String(order.note || ""),
        placedAt: Number(order.placedAt) || Date.now(),
        status: STATUSES.indexOf(order.status) === -1 ? "new" : order.status,
        lines: order.lines.filter(function (line) { return ITEMS[line.itemId]; })
      };
    }).filter(function (order) { return order.lines.length; });
  }

  function saveOrders() {
    try {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    } catch (err) {
      toast("Couldn't save — this browser is blocking storage");
    }
  }

  /* ---------- adding orders ---------- */

  function addOrder(raw, quiet) {
    const order = decodeOrder(raw);
    if (!order) {
      if (!quiet) toast("That doesn't look like an order code");
      return false;
    }
    if (orders.some(function (existing) { return existing.id === order.id; })) {
      if (!quiet) toast(order.name + "'s order is already on the board");
      return false;
    }
    order.status = "new";
    orders.unshift(order);
    saveOrders();
    render();
    toast("Added " + order.name + "'s order 🛎️");
    return true;
  }

  function readFromHash() {
    const match = window.location.hash.match(/order=([A-Za-z0-9\-_]+)/);
    if (!match) return;
    addOrder(match[1], false);
    /* Drop the code from the address bar so a refresh doesn't re-ask. */
    history.replaceState(null, "", window.location.pathname + window.location.search);
  }

  /* ---------- rendering ---------- */

  function visibleOrders() {
    return orders.filter(function (order) { return showDone || order.status !== "done"; });
  }

  function openOrders() {
    return orders.filter(function (order) { return order.status !== "done"; });
  }

  function render() {
    renderSummary();
    renderPrep();
    renderTickets();
  }

  function renderSummary() {
    const open = openOrders();
    const owed = open.reduce(function (sum, order) { return sum + orderTotal(order); }, 0);
    summaryEl.textContent = open.length === 0
      ? "All caught up 🎉"
      : open.length + (open.length === 1 ? " order to fill · " : " orders to fill · ") + money(owed) + " to collect";
    toggleDoneBtn.textContent = showDone ? "Hide picked up" : "Show picked up";
  }

  function renderPrep() {
    const tally = {};
    openOrders().forEach(function (order) {
      order.lines.forEach(function (line) {
        tally[line.itemId] = (tally[line.itemId] || 0) + line.qty;
      });
    });

    const ids = Object.keys(tally).sort(function (a, b) {
      const catDiff = MENU.findIndex(function (c) { return c.id === ITEMS[a].categoryId; }) -
                      MENU.findIndex(function (c) { return c.id === ITEMS[b].categoryId; });
      return catDiff !== 0 ? catDiff : ITEMS[a].name.localeCompare(ITEMS[b].name);
    });

    prepPanel.hidden = ids.length === 0;
    prepList.textContent = "";
    ids.forEach(function (id) {
      const item = ITEMS[id];
      const li = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = item.emoji + " " + item.name;
      const n = document.createElement("span");
      n.className = "n";
      n.textContent = tally[id];
      li.append(label, n);
      prepList.appendChild(li);
    });
  }

  function renderTickets() {
    ticketsEl.textContent = "";
    const list = visibleOrders();

    if (!list.length) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = orders.length
        ? "Nothing waiting — everything has been picked up."
        : "No orders yet. Share the order page and they'll show up here.";
      ticketsEl.appendChild(empty);
      return;
    }

    list.forEach(function (order) { ticketsEl.appendChild(renderTicket(order)); });
  }

  function renderTicket(order) {
    const el = document.createElement("article");
    el.className = "ticket";
    el.dataset.status = order.status;

    const head = document.createElement("header");
    const title = document.createElement("h3");
    title.textContent = order.name;
    const right = document.createElement("div");
    const pill = document.createElement("span");
    pill.className = "pill";
    pill.textContent = STATUS_LABEL[order.status];
    const when = document.createElement("div");
    when.className = "when";
    when.textContent = timeOf(order.placedAt);
    right.append(pill, when);
    head.append(title, right);

    const ul = document.createElement("ul");
    order.lines.forEach(function (line) {
      const item = ITEMS[line.itemId];
      const li = document.createElement("li");
      const q = document.createElement("span");
      q.className = "q";
      q.textContent = line.qty + "×";
      const name = document.createElement("span");
      name.textContent = item.emoji + " " + item.name;
      li.append(q, name);
      ul.appendChild(li);
    });

    el.append(head, ul);

    if (order.note) {
      const note = document.createElement("p");
      note.className = "note";
      note.textContent = "📝 " + order.note;
      el.appendChild(note);
    }

    const foot = document.createElement("footer");
    const total = document.createElement("span");
    total.className = "money";
    const n = orderItemCount(order);
    total.textContent = money(orderTotal(order)) + " · " + n + (n === 1 ? " item" : " items");
    foot.appendChild(total);

    const buttons = document.createElement("div");
    buttons.className = "actions";
    buttons.style.flex = "0 0 auto";

    if (order.status !== "done") {
      const next = document.createElement("button");
      next.className = "btn small" + (order.status === "ready" ? " mint" : "");
      next.textContent = NEXT_LABEL[order.status];
      next.addEventListener("click", function () {
        order.status = STATUSES[STATUSES.indexOf(order.status) + 1];
        saveOrders();
        render();
      });
      buttons.appendChild(next);
    } else {
      const back = document.createElement("button");
      back.className = "btn ghost small";
      back.textContent = "Put back";
      back.addEventListener("click", function () {
        order.status = "ready";
        saveOrders();
        render();
      });
      buttons.appendChild(back);
    }

    const remove = document.createElement("button");
    remove.className = "btn ghost small";
    remove.textContent = "Delete";
    remove.addEventListener("click", function () {
      if (!confirm("Delete " + order.name + "'s order?")) return;
      orders = orders.filter(function (other) { return other !== order; });
      saveOrders();
      render();
    });
    buttons.appendChild(remove);

    foot.appendChild(buttons);
    el.appendChild(foot);
    return el;
  }

  function timeOf(ms) {
    const d = new Date(ms);
    const today = new Date();
    const sameDay = d.toDateString() === today.toDateString();
    const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return sameDay ? time : d.toLocaleDateString([], { month: "short", day: "numeric" }) + " " + time;
  }

  let toastTimer = null;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }

  /* ---------- wiring ---------- */

  document.getElementById("paste-btn").addEventListener("click", function () {
    if (addOrder(pasteInput.value, false)) pasteInput.value = "";
  });

  pasteInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      document.getElementById("paste-btn").click();
    }
  });

  toggleDoneBtn.addEventListener("click", function () {
    showDone = !showDone;
    render();
  });

  document.getElementById("print-btn").addEventListener("click", function () {
    window.print();
  });

  document.getElementById("clear-btn").addEventListener("click", function () {
    if (!orders.length) return;
    if (!confirm("Clear every order off the board?")) return;
    orders = [];
    saveOrders();
    render();
  });

  /* Another tab adding an order should show up here too. */
  window.addEventListener("storage", function (event) {
    if (event.key !== ORDERS_KEY) return;
    orders = loadOrders();
    render();
  });

  window.addEventListener("hashchange", readFromHash);

  render();
  readFromHash();
})();
