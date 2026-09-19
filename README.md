# 🍬 The Snack Shack

A little ordering website for a snack stand. Customers tap the candy, chips and
drinks they want and send their order over; you open the **Kitchen** page and
see exactly what to pull off the shelf.

- **`index.html`** — the menu customers order from.
- **`kitchen.html`** — your order board: tickets, a shelf list, and money owed.

## How an order gets to you

There's no server behind this site, so an order travels as a **link** (or a
short code) instead:

1. The customer picks their snacks and taps **Send order**.
2. Their phone offers **text**, **email**, or **copy the link**.
3. You open that link — it goes straight to your Kitchen board. If they read
   you the code instead, paste it into the **Add an order** box.

Orders are saved in your browser on that one device, so keep the Kitchen page
on whichever phone or laptop sits at the stand. Nothing is uploaded anywhere.

## Running it

It's plain HTML, CSS and JavaScript — no build step, no dependencies.

- **Try it on your computer:** `python3 -m http.server 8777`, then open
  <http://localhost:8777>. (Opening the files directly with `file://` works
  too, but a local server behaves more like the real thing.)
- **Put it online free:** in this repo, go to **Settings → Pages**, pick the
  branch and the root folder, and GitHub gives you a link to share.

## Making it yours

**Your snacks and prices** live in `menu.js`. Each line is one item:

```js
{ id: "c-snickers", name: "Snickers", price: 1.5, emoji: "🍫" }
```

Change names, prices and emoji freely, and add or delete lines to match what's
actually on your shelf. Give every new item its own `id` — and don't reuse an
old one, since order links refer to items by `id`.

**Your contact info** lives in `config.js`. Fill in your phone number and email
and the "Send by text" / "Send by email" buttons will already be addressed to
you. Leave them blank and the customer picks the contact themselves.

**Colors** are the variables at the top of `styles.css`.

## On the Kitchen board

- Each order moves **New → Getting it → Ready → Picked up**.
- The **shelf list** adds up every open order, so you can grab it all in one
  trip.
- **Print** gives you paper tickets; **Show picked up** brings back finished
  orders in case you need to check one.
