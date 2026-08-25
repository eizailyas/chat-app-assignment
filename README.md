# WhatsApp Style Chat App

Assessment 8 — MERN + Socket.IO

## Technology
- React JS + Vite
- Node.js + Express
- MongoDB + Mongoose
- Socket.IO
- JWT stored in an httpOnly cookie

## Project structure
- `/client` — React frontend
- `/server` — Express API, MongoDB and Socket.IO
- `/screenshots` — assessment screenshots

## How to run

### 1. Server
```bash
cd server
npm install
```

Create `server/.env` from the root `.env.example` and set your MongoDB connection string and JWT secret.

Then:
```bash
npm run dev
```

### 2. Client
Open a second terminal:
```bash
cd client
npm install
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173`.

## Required socket events
- `connection`
- `disconnect`
- `online:count`
- `chat:history`
- `chat:send`
- `chat:message`
- `chat:unread`
- `chat:read`
- `chat:unread:update`
- `chat:typing` (bonus)

## GitHub checklist
- Public repository named `chat-app-assignment`
- 6+ meaningful commits
- `.env` is not pushed
- `node_modules` is not pushed
- Add your own screenshots:
  - `screenshots/01-login.png`
  - `screenshots/02-userlist.png`
  - `screenshots/03-chat.png`
  - `screenshots/04-unread.png`
  - `screenshots/05-mobile.png`
  - `screenshots/06-two-users.png`

## Notes
Do not put real passwords, MongoDB credentials, or JWT secrets in GitHub.
