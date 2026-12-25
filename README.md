# TRON Head/Tail Game (Shasta Testnet)

A full-stack Web3 **Head/Tail** betting web application built with **React (Vite)**, **Node.js / Express**, **MongoDB (Mongoose)**, **Socket.io**, and **TronWeb** on the **TRON Shasta Testnet**.

Users can register with auto-generated TRON wallets, deposit Shasta TRX, play real-time **30-second** Head/Tail rounds with live countdown synchronization, and withdraw their balance to any valid external TRON (TRC20) wallet address.

---

## Features

- **Authentication & Auto Wallet Generation:** JWT-based signup and login with `bcrypt` password hashing. Each new user automatically receives a unique TRON wallet (`publicKey` & `privateKey`) via TronWeb.
- **Deposit & Automated Hot-Wallet Sweep:** Generates a deposit address per user, checks on-chain Shasta TRX deposits, sweeps funds to the configured hot wallet, and credits the user's off-chain balance in MongoDB.
- **Real-Time 30-Second Game Loop:** Powered by **Socket.io** for synchronized live countdown timers (`countdown`) and instant round result broadcasts (`roundResult`).
- **Persistent Active Bets:** Active bets are stored in MongoDB and remain visible even across page refreshes.
- **Custom Dark-Theme UI & Mobile Responsive:** GitHub-inspired dark interface across Login, Signup, Dashboard, Deposit, Withdraw, and Play Game views, with inline status banners (no native browser `alert()` popups) and animated win/loss result cards.
- **TRX Withdrawals:** Hot-wallet-backed withdrawals on the Shasta Testnet with address validation, balance checks, private-key-to-address verification, and clear error reporting.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React (Vite), Axios, Socket.io-client, React Router |
| **Backend** | Node.js, Express, MongoDB (Mongoose), Socket.io, TronWeb |
| **Auth & Security** | JWT (`jsonwebtoken`), `bcrypt`, `dotenv`, CORS |
| **Blockchain** | TRON Shasta Testnet (`https://api.shasta.trongrid.io`) |

---

## Project Structure

```text
day-06/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── DepositTRX.css
│   │   │   ├── DepositTRX.jsx
│   │   │   ├── PlayGame.css
│   │   │   ├── PlayGame.jsx
│   │   │   ├── sidebar.css
│   │   │   ├── Sidebar.jsx
│   │   │   ├── WithdrawTRX.css
│   │   │   └── WithdrawTRX.jsx
│   │   ├── pages/
│   │   │   ├── Dashboard.css
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Login.css
│   │   │   ├── Login.jsx
│   │   │   ├── Signup.css
│   │   │   └── Signup.jsx
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .gitignore
│   ├── eslint.config.js
│   ├── index.html
│   ├── package-lock.json
│   ├── package.json
│   ├── README.md
│   └── vite.config.js
└── server/
    ├── .env
    ├── index.js
    ├── package-lock.json
    └── package.json
```

---

## Environment Variables

Create a `.env` file inside `server/` (never commit this file to GitHub):

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
TRON_FULL_HOST=https://api.shasta.trongrid.io
HOT_WALLET_ADDRESS=your_shasta_hot_wallet_address
PRIVATE_KEY=your_shasta_hot_wallet_private_key
```

---

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/<your-username>/<your-repo-name>.git
cd <your-repo-name>/day-06
```

### 2. Start the Backend (`server/`)

```bash
cd server
npm install
npm start
```

The server runs on `http://localhost:5000` (binds to `0.0.0.0:5000`).

### 3. Start the Frontend (`client/`)

Open a new terminal:

```bash
cd client
npm install
npm run dev
```

The frontend runs on `http://localhost:5173`.

---

## API Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/signup` | Public | Register a new user and generate a TRON wallet |
| `POST` | `/api/login` | Public | Authenticate user and return a JWT token (1h expiry) |
| `GET` | `/get-address` | Bearer | Get the logged-in user's TRON deposit address |
| `GET` | `/get-balance` / `/trx-balance` | Bearer | Get the user's current MongoDB TRX balance |
| `GET` | `/update-balance` | Bearer | Check on-chain deposit and sweep TRX to the hot wallet |
| `POST` | `/withdraw-trx` | Bearer | Withdraw TRX from the hot wallet to an external address |
| `POST` | `/place-bet` | Bearer | Place a `Head` or `Tail` bet for the current round |
| `GET` | `/my-bet` | Bearer | Retrieve the user's active bet and last round result |
| `GET` | `/winning-bet` | Bearer | Retrieve the winning side of the most recent round |

---

## Socket.io Events

| Event | Direction | Payload | Description |
| --- | --- | --- | --- |
| `countdown` | Server -> Client | `{ remainingTime }` | Broadcasts seconds remaining in the 30s round |
| `roundResult` | Server -> Client | `{ winningBet, bets }` | Broadcasts the winning side and settled bet results |

---

## How It Works (Off-Chain Architecture)

1. **Deposit:** Users send Shasta TRX to their assigned in-app address. When checked via `/update-balance`, deposits (`>= 1.05 TRX`) are swept to `HOT_WALLET_ADDRESS` (leaving `1 TRX` for fees) and credited to `User.balance` in MongoDB.
2. **Play:** Bets are placed and settled every **30 seconds** off-chain in MongoDB for instant, fee-free gameplay. Winners receive `2x` their bet amount.
3. **Withdraw:** Users withdraw from their MongoDB balance to any valid TRON address. The server verifies that `PRIVATE_KEY` matches `HOT_WALLET_ADDRESS` and sends real Shasta TRX from the hot wallet.

> **Important:** The application balance (`User.balance`) is tracked off-chain in MongoDB. For withdrawals to succeed, the configured `HOT_WALLET_ADDRESS` must hold enough **Shasta Testnet TRX** to cover the withdrawal amount plus network fees.

---

## Security Reminder

Before pushing to GitHub, ensure `server/.env` and `node_modules/` are listed in `.gitignore` so your `MONGO_URI`, `JWT_SECRET`, and `PRIVATE_KEY` are never exposed publicly.

---

## Disclaimer

This project is built strictly for **educational and demonstration purposes** on the **TRON Shasta Testnet**. Do not use mainnet funds or real money.
