# Snack Shack

A simple pre-order site for selling snacks at school.

- **Customers** browse items, pick one, enter their name and where/when to meet, and place a pre-order. Stock goes down automatically, and items show **Sold out** at 0.
- **Admins** log in at `/admin` to add, edit, and remove items (name, price, photo, stock) and to move orders through **New → Getting ready → Ready → Delivered**.

Built with Next.js, Supabase (database, logins, photo storage), and Tailwind. Hosted on Vercel.

---

## One-time setup (about 15 minutes)

### 1. Create the Supabase project (database + logins)

1. Go to [supabase.com](https://supabase.com), sign in, and click **New project**. Pick any name and a strong database password (you won't need it day to day).
2. When it's ready, open **SQL Editor** in the left sidebar, then click **New query**.
3. Open [`supabase/migrations/20261013000000_init.sql`](supabase/migrations/20261013000000_init.sql) from this repo, copy **all** of it, paste it in, and click **Run**. You should see "Success". This creates the tables, the security rules, and the photo bucket.
4. **Turn off public sign-ups** so random people can't create accounts:
   **Authentication → Sign In / Providers** → turn off **Allow new users to sign up** → Save. (Leave the **Email** provider itself turned on.)
5. **Create logins for you and Dom:**
   **Authentication → Users → Add user → Create new user**. Enter the email and a password, check **Auto Confirm User**, and click Create. Do this once for each of you.
6. **Put both of you on the admin list.** Back in the **SQL Editor**, run this with your real emails (all lowercase):
   ```sql
   insert into admins (email) values ('you@example.com'), ('dom@example.com');
   ```
7. Go to **Project Settings → API Keys** and **Data API**, and copy two things for the next step:
   - **Project URL** (looks like `https://abcdxyz.supabase.co`)
   - **Publishable key** (starts with `sb_publishable_`). The older "anon public" key works too.

### 2. Put the site online with Vercel

1. Make sure this code is on the `main` branch on GitHub (merge the pull request if it's on another branch).
2. Go to [vercel.com](https://vercel.com), sign in with GitHub, click **Add New… → Project**, and **Import** the `snack-shack` repository.
3. Before clicking Deploy, open **Environment Variables** and add:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | your Project URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | your publishable key |
   | `SCHOOL_TIMEZONE` *(optional)* | e.g. `America/Chicago`. Order times use this. Defaults to `America/New_York`. |

4. Click **Deploy**. After a minute or two you'll get a link like `https://snack-shack-xyz.vercel.app`. That's your shop!
5. Back in Supabase: **Authentication → URL Configuration** → set **Site URL** to that Vercel link.

From now on, every time code is pushed to `main`, Vercel updates the site automatically.

---

## Using it

- **Shop:** share the main link with everyone.
- **Admin:** go to `your-link/admin` and log in.
  - **Orders** tab: new orders show up on their own (the page refreshes every 30 seconds). Tap **Getting ready**, **Ready**, or **Delivered**. Delivered orders move to the **Delivered** filter.
  - **Items** tab: **+ Add item**, or tap an item to edit it, restock it, change its photo, or remove it. Photos taken on a phone are shrunk automatically before uploading.
- **Adding another admin later:** create their user (step 1.5) and add their email (step 1.6).
- **Removing an admin:** in the SQL Editor run `delete from admins where email = 'them@example.com';`

Customers pay when they pick up. The site doesn't handle money.

---

## How it works (the short version)

| Piece | What it does |
| --- | --- |
| `src/app/page.tsx` | Home page: the list of items |
| `src/app/order/[id]/` | The order page and form for one item |
| `src/app/actions.ts` | Runs on the server when someone places an order |
| `src/app/thanks/` | "You're all set" page with the order number |
| `src/app/admin/login/` | Admin login |
| `src/app/admin/(dashboard)/` | Admin Orders and Items screens, plus their actions |
| `src/lib/auth.ts` | The "is this person an admin?" check |
| `supabase/migrations/…_init.sql` | The database: tables, security rules, and the `place_order` function |

**Security:** the database enforces the rules itself (Supabase "Row Level Security"). So even someone poking at the site directly can only *read* items. They can't change items, read orders, or skip the stock check. Orders go through one database function (`place_order`) that lowers stock and creates the order in a single step, so two people can't both buy the last one.

---

## Working on it on your computer (optional)

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
cp .env.example .env.local   # then paste your Supabase URL and key into .env.local
npm run dev                  # open http://localhost:3000
```

If you have Docker, you can run a private copy of Supabase instead with `npx supabase start`. It applies the database setup automatically and prints a local URL and key to put in `.env.local`.
