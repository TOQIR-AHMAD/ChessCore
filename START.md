# How to Run ChessMaster

## Every Time You Want to Run the Project

You need to open **2 PowerShell/Terminal windows**.

---

## Terminal 1 — Backend (API Server)

```
cd "C:\Users\junai\OneDrive\Desktop\New folder (3)\chess-platform\backend"
node src/server.js
```

You should see:
```
Chess Platform server running on port 3001
```

---

## Terminal 2 — Frontend (Website)

```
cd "C:\Users\junai\OneDrive\Desktop\New folder (3)\chess-platform\frontend"
npm run dev
```

You should see:
```
Local: http://localhost:5173
```

---

## Then Open Your Browser

Go to: **http://localhost:5173**

---

## Login Credentials

| Email | Password | Notes |
|-------|----------|-------|
| demo@chess.com | password123 | Regular player (rating 1450) |
| magnus@chess.com | password123 | Top player (rating 2847) |
| hikaru@chess.com | password123 | Top player (rating 2736) |

---

## To Stop the Servers

Press **Ctrl + C** in each terminal window.

---

## Notes

- Both terminals must stay open while you use the app
- No Docker or database server needed — uses a local SQLite file
- The database file is at: `backend\prisma\chess.db`
- If you close terminals accidentally, just run the commands again

---

## First Time Only (Already Done — Don't Repeat)

These were run once to set up the database:
```
npx prisma migrate dev --name init
node prisma/seed.js
```
Do NOT run these again unless you want to reset everything.
