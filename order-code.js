/* Turning an order into a short code and back again.

   There is no server behind this site, so an order travels as text: the
   customer's phone packs the order into a code, they send it over text or
   email, and the kitchen page unpacks it. Same code, same order, no signup. */

/* Compact shape keeps the code short:
   v: format version, i: order id, n: name, w: when/note, t: placed at (ms),
   x: [[itemId, qty], ...] */

function encodeOrder(order) {
  const compact = {
    v: 1,
    i: order.id,
    n: order.name,
    w: order.note || "",
    t: order.placedAt,
    x: order.lines.map(function (line) { return [line.itemId, line.qty]; })
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  bytes.forEach(function (b) { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeOrder(code) {
  const cleaned = String(code).trim().replace(/\s+/g, "");
  if (!cleaned) return null;

  /* Accept a whole share link just as happily as a bare code. */
  const fromLink = cleaned.match(/order=([A-Za-z0-9\-_]+)/);
  const raw = fromLink ? fromLink[1] : cleaned;

  let padded = raw.replace(/-/g, "+").replace(/_/g, "/");
  while (padded.length % 4) padded += "=";

  let compact;
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    compact = JSON.parse(new TextDecoder().decode(bytes));
  } catch (err) {
    return null;
  }

  if (!compact || !Array.isArray(compact.x) || !compact.x.length) return null;

  const lines = compact.x
    .filter(function (pair) { return Array.isArray(pair) && ITEMS[pair[0]] && pair[1] > 0; })
    .map(function (pair) { return { itemId: pair[0], qty: Math.min(99, Math.round(pair[1])) }; });
  if (!lines.length) return null;

  return {
    id: String(compact.i || "order-" + compact.t),
    name: String(compact.n || "Someone"),
    note: String(compact.w || ""),
    placedAt: Number(compact.t) || Date.now(),
    lines: lines
  };
}

function orderTotal(order) {
  return order.lines.reduce(function (sum, line) {
    const item = ITEMS[line.itemId];
    return item ? sum + item.price * line.qty : sum;
  }, 0);
}

function orderItemCount(order) {
  return order.lines.reduce(function (sum, line) { return sum + line.qty; }, 0);
}

/* "kitchen.html" sits next to whatever page is asking, so build the share
   link off the current URL rather than hard-coding a domain. */
function kitchenLink(code) {
  const url = new URL("kitchen.html", window.location.href);
  url.hash = "order=" + code;
  return url.toString();
}

function orderAsText(order) {
  const parts = ["Snack Shack order for " + order.name, ""];
  order.lines.forEach(function (line) {
    const item = ITEMS[line.itemId];
    parts.push("  " + line.qty + " x " + item.name + "  " + money(item.price * line.qty));
  });
  parts.push("", "Total: " + money(orderTotal(order)));
  if (order.note) parts.push("Note: " + order.note);
  return parts.join("\n");
}
