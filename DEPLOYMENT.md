# Custom Domain & Production Deployment Guide

This guide covers deploying the StayEase backend API (`server/`) and frontend application (`client/`) and connecting your own custom domain (for example, `stays.example.com` and `api.stays.example.com`).

## 1. Architecture Overview

- **Frontend (`client/`)**: Static Vite React bundle served over HTTPS via Cloudflare Pages, Vercel, Netlify, or Nginx.
- **Backend (`server/`)**: Node.js Express API connected to MongoDB Atlas (or self-hosted MongoDB 7+) running behind TLS termination (Render, Railway, Fly.io, or Nginx reverse proxy).

## 2. Production Environment Variables

### Backend (`server/.env`)

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/linden_stays?retryWrites=true&w=majority
JWT_SECRET=<generate-a-64-char-random-secret>
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=https://stays.example.com
```

Note: If you support both apex and `www` domains, separate origins with commas:

```env
CLIENT_ORIGIN=https://stays.example.com,https://www.stays.example.com
```

### Frontend (`client/.env.production`)

```env
VITE_API_URL=https://api.stays.example.com/api
```

## 3. DNS Configuration for Custom Domain

In your DNS provider (Cloudflare, Route 53, Namecheap, etc.):

1. **Frontend Custom Domain (`stays.example.com`)**
   - Add a `CNAME` record:
     - Name: `stays` (or `@` via CNAME flattening / ALIAS for apex)
     - Target: your static hosting target (e.g. `cname.vercel-dns.com` or `<project>.pages.dev`)
2. **Backend API Subdomain (`api.stays.example.com`)**
   - Add a `CNAME` (or `A` record if pointing to a VPS IP):
     - Name: `api.stays`
     - Target: your backend host URL (e.g. `<service>.onrender.com` or your server IP)
3. **SSL/TLS Certificates**
   - Enable automatic Let's Encrypt / managed TLS on both frontend and backend hosts, and enforce HTTPS redirects so JWT `Authorization: Bearer` headers are always encrypted in transit.

## 4. SPA Routing Fallback (Frontend)

Because React Router handles client-side routes such as `/hotels/:id`, `/my-bookings`, `/admin`, `/privacy-policy`, and `/terms`, configure your static host to rewrite unknown paths to `/index.html`:

- **Nginx**:
  ```nginx
  location / {
    try_files $uri $uri/ /index.html;
  }
  ```
- **Vercel (`client/vercel.json`)**:
  ```json
  {
    "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
  }
  ```

## 5. Initial Database Seed in Production

Run the seed script once only if you want starter sample properties, or create your first admin user directly in MongoDB before opening `/admin`:

```bash
cd server
npm install --omit=dev
npm run seed
```
