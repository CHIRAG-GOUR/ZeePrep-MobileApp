# ─── ZeePrep: Hostinger Deployment Guide ──────────────────────────────
# This guide is specific to deploying a Next.js 16 standalone app on Hostinger VPS.

## Prerequisites
- Hostinger VPS with Node.js 20+ installed
- SSH access to your VPS
- Domain pointed to your VPS IP

## Step 1: Build Locally
```bash
npm run build
```

This creates a `.next/standalone/` directory containing a self-contained
Node.js server with only the necessary dependencies.

## Step 2: Files to Upload

Upload these to your Hostinger VPS (e.g., `/var/www/zeeprep/`):
```
.next/standalone/     → /var/www/zeeprep/
.next/static/         → /var/www/zeeprep/.next/static/
public/               → /var/www/zeeprep/public/
.env.local            → /var/www/zeeprep/.env.local
```

## Step 3: Environment Variables

Create `.env.local` on the server with your production values:
```env
NEXT_PUBLIC_FIREBASE_API_KEY=your_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_domain
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_bucket
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
GEMINI_API_KEY=your_gemini_key
NEXT_PUBLIC_APP_URL=https://yourdomain.com
NODE_ENV=production
PORT=3000
```

## Step 4: Start the Server
```bash
cd /var/www/zeeprep
node .next/standalone/server.js
```

## Step 5: Use PM2 for Process Management
```bash
# Install PM2 globally
npm install -g pm2

# Start the app
pm2 start .next/standalone/server.js --name zeeprep

# Auto-restart on crash
pm2 startup
pm2 save
```

## Step 6: Nginx Reverse Proxy (if using Hostinger VPS)
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Serve static files directly for better performance
    location /_next/static/ {
        alias /var/www/zeeprep/.next/static/;
        expires 365d;
        access_log off;
    }

    location /public/ {
        alias /var/www/zeeprep/public/;
        expires 30d;
        access_log off;
    }
}
```

## Common Hostinger Issues & Fixes

### Port Already in Use
```bash
# Find and kill the process
lsof -i :3000
kill -9 <PID>
```

### Memory Issues on Shared Hosting
- The standalone build is ~50MB vs ~500MB for full node_modules
- Set Node.js memory limit: `NODE_OPTIONS=--max-old-space-size=512`

### Static Files 404
- Ensure `.next/static/` is copied alongside the standalone build
- Ensure `public/` folder is at the same level as `server.js`

### Environment Variables Not Loading
- Ensure `.env.local` is in the same directory as `server.js`
- Or set them via PM2 ecosystem file:
```js
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'zeeprep',
    script: '.next/standalone/server.js',
    env: {
      NODE_ENV: 'production',
      PORT: 3000,
    }
  }]
}
```
