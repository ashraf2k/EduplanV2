# EduPlan (Flat-file, One-Folder)

A simple website to manage weekly teaching plans:

- **Parent view** to see plans by *Class (1–12)* and *Week (1–52)*
- **Teacher portal** to register/login and create or edit weekly plans
- **Admin dashboard** to view all users, add plans, and see a **report** (who saved what & when)
- **Export** parent plan view as **PDF** (print) or **Image** (PNG)
- All files in **one folder**; backend stores data in flat JSON files (`users.json`, `plans.json`, `logs.json`).

> Default admin is created automatically at first run: **admin / Admin@123**  
> Please change this password after first login.

---

## Quick Start (Local)

1) Install Node.js (v18+ recommended).  
2) In this folder, run:
```bash
npm init -y
npm install express cors bcryptjs jsonwebtoken
node server.js
```
3) Open `http://localhost:3000` in your browser.
4) Use the **Teacher** page to register & login, then create a plan.  
5) Use the **Parent** page to view by Class and Week.  
6) Use the **Admin** page to login with the admin account and see the report/users.

---

## Deploying

### Option A — Any Node host (Render, Railway, etc.)
- Push this folder to a GitHub repository (see steps below).
- Create a new **Web Service** on your hosting provider that pulls from your repo.
- Use Start command: `node server.js`
- Set env var `JWT_SECRET` to a strong value.
- After deploy, visit the public URL (e.g. `https://yourapp.onrender.com`).

### Option B — Self-host / VPS
- Copy the folder to your server.
- Run `npm install` then `node server.js` (or a process manager like PM2).

> **Note:** GitHub Pages is static-only and cannot run this Node backend. Use a Node-capable host for a complete site.

---

## PDF & Image Export
- **PDF:** Click **Download as PDF** → uses browser print dialog with a clean print stylesheet.
- **Image:** Click **Download as Image** → uses an SVG `foreignObject` technique to render the plan box as PNG.

If your browser blocks the image export, use the PDF option.

---

## File List (all in this single folder)

- `index.html` — Parent view
- `teacher.html` — Teacher portal (register/login + editor)
- `admin.html` — Admin dashboard (users + report + add plan)
- `styles.css` — Shared styles (light green inputs)
- `client.js` — Shared frontend logic
- `server.js` — Node/Express backend (flat-file storage)
- `users.json`, `plans.json`, `logs.json` — Data files (auto-created/used by server)
- `README.md` — This file

---

## Step-by-step: Upload to GitHub

1. Create a new **GitHub repository** (public or private).
2. On your computer, put **all files** in one folder (no subfolders).
3. In that folder, run:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: EduPlan flat-file app"
   git branch -M main
   git remote add origin https://github.com/<YOUR-USERNAME>/<REPO-NAME>.git
   git push -u origin main
   ```
4. Your code is now on GitHub.

### Make it live
- Use a Node-capable host (Render/Railway/Heroku-like) and connect it to your GitHub repo.  
- Deploy with `node server.js`.  
- Visit your provided URL — the site will serve `index.html`, `teacher.html`, `admin.html` directly.

---

## Admin Notes

- **Default admin:** `admin / Admin@123` (seeded if no admin exists). Change it after login:
  - Use the teacher registration to create a new teacher account.
  - (For a production-grade admin password change UI, extend the backend to update `users.json`.)

- **Security:** Passwords are **bcrypt**-hashed. JWT tokens expire in 12h.
- **Data files:** Flat JSON files in the same folder. Back up `users.json`, `plans.json`, `logs.json` regularly.
