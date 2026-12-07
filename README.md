# Sri Balaji Industries – website

One-page website for Sri Balaji Industries (tamarind seed kernel, husk and pieces), with a contact form that emails enquiries through [Resend](https://resend.com).

## Run locally

```bash
npm install
cp .env.example .env   # then fill in RESEND_API_KEY
npm run dev            # http://localhost:3001
```

## Structure

- `server.js` – Express server: serves `public/` and handles `POST /api/contact` (rate limited, honeypot, input sanitising).
- `public/index.html`, `public/styles.css`, `public/main.js` – the site (mobile-first layout).
- `public/img/` – optimised WebP images, icons and the social-share image.

## Email (Resend)

While there is no custom domain, the site sends from Resend's test sender `onboarding@resend.dev`.
That sender **only delivers to the email address that owns the Resend account**, so `EMAIL_TO` must be that address.
Once a domain is bought and verified in Resend, set `EMAIL_FROM` to an address on it (e.g. `enquiries@yourdomain.com`) and any `EMAIL_TO` will work.

## Deploy

Hosted on Render as a Node web service: build `npm install`, start `npm start`, and set the variables from `.env.example`.
