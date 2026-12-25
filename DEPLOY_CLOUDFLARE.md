# Deploying ilgustokalamata.gr to Cloudflare Pages + Cloudflare Email (No Secrets in GitHub)

This repository is an exact static migration of the live `ilgustokalamata.gr` WordPress site paired with a Cloudflare Pages Function (`functions/api/contact.ts`) for the bottom contact form.

**Privacy & Security:** You do **not** put your Gmail address, API keys, or secrets anywhere in this repository (`wrangler.toml` only declares the binding name `SEND_EMAIL`). All sensitive values live strictly inside your Cloudflare Pages Dashboard as encrypted secrets.

---

## 1. Verify your Sender & Destination in Cloudflare (No API keys needed)

Cloudflare's native `SEND_EMAIL` binding authenticates automatically inside Cloudflare's network, so there is **no SMTP password or API token** to copy. You only verify two things in the **Cloudflare Dashboard**:

1. **Check your Destination Gmail (Recipient):**
   - Open **Cloudflare Dashboard** → select **`ilgustokalamata.gr`** → **Email** → **Email Routing** → **Destination addresses**.
   - Confirm your personal Gmail address is listed with status **Verified** (this is the Gmail where `info@ilgustokalamata.gr` already forwards).
2. **Enable Sender Domain DNS (SPF & DKIM):**
   - Under **Email** → **Email Routing** → **Settings**, verify **Email Routing status** is **Enabled** (Cloudflare adds the MX and SPF records automatically).
   - If your Cloudflare account shows **Compute / Email Service → Email Sending**, click **Add domain / Enable** for `ilgustokalamata.gr` so Cloudflare automatically adds the DKIM records for sending from `website@ilgustokalamata.gr`.
   - You do **not** need to create a mailbox for `website@ilgustokalamata.gr` — any address on your Cloudflare-managed domain (`ilgustokalamata.gr`) can be used as `CONTACT_FROM_EMAIL`.

---

## 2. Deploy the GitHub Repo to Cloudflare Pages

1. Push this repository to GitHub (private or public — no personal email or secret is in the code).
2. Open **Cloudflare Dashboard** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Select your repository and set:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Click **Save and Deploy**.

---

## 3. Add Your Hidden Values in Cloudflare Pages (Not in GitHub)

1. Open your new Pages project in **Cloudflare Dashboard** → **Workers & Pages** → **`ilgustokalamata`**.
2. Go to **Settings** → **Variables and Secrets** (or **Environment variables**) → **Production** → **Add**:

| Variable name | Type | Value |
| :--- | :--- | :--- |
| `CONTACT_TO_EMAIL` | **Secret** (click **Encrypt**) | Your verified Gmail address from Step 1 |
| `CONTACT_FROM_EMAIL` | Text (or Secret) | `website@ilgustokalamata.gr` |
| `ALLOWED_ORIGIN` | Text | `https://ilgustokalamata.gr` |

3. *(Optional)* Add the same variables under **Preview** if you want to test the contact form on `*.pages.dev` preview URLs (omit `ALLOWED_ORIGIN` on Preview, or set it to the preview URL).
4. Click **Save**, then open **Deployments** → click `...` on the latest deployment → **Retry deployment** so the new secrets take effect.

> **Why this stays invisible on GitHub:** Cloudflare injects `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`, and `ALLOWED_ORIGIN` into `context.env` only at runtime on Cloudflare's servers. Nothing is written to your Git repository or shipped to the browser (`dist/`).

---

## 4. Connect `ilgustokalamata.gr` Custom Domain

1. In your Pages project → **Custom domains** → **Set up a custom domain**.
2. Add `ilgustokalamata.gr` (and optionally `www.ilgustokalamata.gr`).
3. Cloudflare updates the web DNS record away from your OVH VPS while **keeping your Email Routing MX/SPF/DKIM records intact**.
4. Test the contact form at the bottom of `https://ilgustokalamata.gr`. Messages will arrive in your Gmail with `Reply-To` set to the visitor's email.

---

## 5. Local Testing (Optional, Never Committed)

If you ever test locally with `npx wrangler pages dev dist`, create a local `.dev.vars` file (already listed in `.gitignore` so Git never tracks it):

```env
CONTACT_FROM_EMAIL=website@ilgustokalamata.gr
CONTACT_TO_EMAIL=your-verified-gmail@gmail.com
```
