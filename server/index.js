require('dotenv').config();

const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const TronWeb = require('tronweb');
const { Server } = require('socket.io');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;
const JWT_SECRET = process.env.JWT_SECRET;
const TRON_FULL_HOST =
  process.env.TRON_FULL_HOST || 'https://api.shasta.trongrid.io';
const HOT_WALLET_ADDRESS =
  process.env.HOT_WALLET_ADDRESS || 'TGVLCTk7V4L97B9oZC1FxLs5bkrTm1Zo8i';
const HOT_WALLET_PRIVATE_KEY = process.env.PRIVATE_KEY;

if (!MONGO_URI || !JWT_SECRET) {
  console.error('Missing MONGO_URI or JWT_SECRET in .env');
  process.exit(1);
}

const tronWeb = new TronWeb({
  fullHost: TRON_FULL_HOST,
});

mongoose
  .connect(MONGO_URI)
  .then(() => console.log('MongoDB connected'))
  .catch((err) => console.error('MongoDB connection error:', err));

const User = mongoose.model('User', {
  username: String,
  email: { type: String, unique: true, index: true },
  password: String,
  publicKey: String,
  privateKey: String,
  balance: { type: Number, default: 0 },
  lastResult: {
    won: Boolean,
    choice: String,
    winningSide: String,
    amount: Number,
    payout: Number,
    settledAt: Date,
  },
});

const Bets = mongoose.model('Bets', {
  email: String,
  amount: Number,
  choice: String,
});

const createNewWallet = async () => {
  const newWallet = await tronWeb.createAccount();
  return {
    privateKey: newWallet.privateKey,
    publicKey: newWallet.address.base58,
  };
};

const authenticateToken = (req, res, next) => {
  const header = req.headers['authorization'];
  const token = header && header.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Access denied' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Invalid token' });
    req.user = user;
    next();
  });
};

app.post('/api/signup', async (req, res) => {
  try {
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ message: 'Email already used' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const { privateKey, publicKey } = await createNewWallet();

    await new User({
      username,
      email,
      password: hashedPassword,
      privateKey,
      publicKey,
    }).save();

    res.status(201).json({ message: 'Signup successful' });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: 'Invalid email or password' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid email or password' });

    const token = jwt.sign(
      { email: user.email, userId: user._id },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
    res.json({ message: 'Login successful', token });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/get-address', authenticateToken, async (req, res) => {
  try {
    const email = String(req.user.email || '').trim().toLowerCase();
    const userWallet = await User.findOne({ email });
    if (!userWallet) return res.status(404).json({ message: 'User not found' });

    if (!userWallet.publicKey || !userWallet.privateKey) {
      const wallet = await createNewWallet();
      userWallet.publicKey = wallet.publicKey;
      userWallet.privateKey = wallet.privateKey;
      await userWallet.save();
    }

    res.status(200).json({ address: userWallet.publicKey });
  } catch (err) {
    console.error('Get address error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

const handleGetBalance = async (req, res) => {
  try {
    const email = String(req.user.email || '').trim().toLowerCase();
    const userWallet = await User.findOne({ email });
    if (!userWallet) return res.status(404).json({ message: 'User not found' });
    res.json({ balance: userWallet.balance });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};
app.get('/get-balance', authenticateToken, handleGetBalance);
app.get('/trx-balance', authenticateToken, handleGetBalance);

const sendTrx = async (toAddress, amount, fromAddress, privateKey) => {
  const amountSun = Math.round(Number(amount) * 1_000_000);
  const tradeobj = await tronWeb.transactionBuilder.sendTrx(
    toAddress,
    amountSun,
    fromAddress
  );
  const signedtxn = await tronWeb.trx.sign(tradeobj, privateKey);
  return await tronWeb.trx.sendRawTransaction(signedtxn);
};

app.get('/update-balance', authenticateToken, async (req, res) => {
  try {
    const email = String(req.user.email || '').trim().toLowerCase();
    const userWallet = await User.findOne({ email });
    if (!userWallet) return res.status(404).json({ message: 'User not found' });

    if (!userWallet.publicKey || !userWallet.privateKey) {
      return res.status(400).json({ message: 'User wallet missing' });
    }

    const balanceSun = await tronWeb.trx.getBalance(userWallet.publicKey);
    const balance = Number(tronWeb.fromSun(balanceSun));

    if (balance >= 1.05) {
      const amountToSweep = Number((balance - 1).toFixed(6));
      const response = await sendTrx(
        HOT_WALLET_ADDRESS,
        amountToSweep,
        userWallet.publicKey,
        userWallet.privateKey
      );

      if (response && response.result === true) {
        const updatedBalance = Number((userWallet.balance + amountToSweep).toFixed(6));
        await User.updateOne({ email }, { $set: { balance: updatedBalance } });
        return res.status(200).json(amountToSweep);
      }
      return res.status(400).json({ message: 'Transaction failed' });
    }

    return res.status(200).json(0);
  } catch (err) {
    console.error('Update balance error:', err);
    return res.status(200).json('waiting');
  }
});

app.post('/withdraw-trx', authenticateToken, async (req, res) => {
  try {
    const email = String(req.user.email || '').trim().toLowerCase();
    const receiverAddress = String(req.body.address || '').trim();
    const amount = Number(req.body.amount);

    if (!tronWeb.isAddress(receiverAddress) || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ message: 'Invalid address or amount' });
    }
    if (!HOT_WALLET_PRIVATE_KEY) {
      return res.status(500).json({ message: 'Hot wallet private key missing' });
    }

    const userWallet = await User.findOne({ email });
    if (!userWallet) return res.status(404).json({ message: 'User not found' });
    if (amount > userWallet.balance) {
      return res.status(400).json({ message: 'Insufficient balance' });
    }

    // Check hot wallet balance & private key match
    const derivedAddress = tronWeb.address.fromPrivateKey(HOT_WALLET_PRIVATE_KEY);
    const hotBalanceSun = await tronWeb.trx.getBalance(HOT_WALLET_ADDRESS);
    const hotBalance = Number(tronWeb.fromSun(hotBalanceSun));
    console.log('Hot wallet check:', {
      configured: HOT_WALLET_ADDRESS,
      derivedFromKey: derivedAddress,
      hotBalance,
      requested: amount,
      receiverAddress,
    });

    if (derivedAddress !== HOT_WALLET_ADDRESS) {
      return res.status(500).json({
        message: 'Hot wallet PRIVATE_KEY does not match HOT_WALLET_ADDRESS',
      });
    }

    if (hotBalance < amount) {
      return res.status(400).json({
        message: `Hot wallet has only ${hotBalance} TRX`,
      });
    }

    const response = await sendTrx(
      receiverAddress,
      amount,
      HOT_WALLET_ADDRESS,
      HOT_WALLET_PRIVATE_KEY
    );

    console.log('Withdraw TX response:', response);

    if (response && response.result === true) {
      const updatedBalance = Number((userWallet.balance - amount).toFixed(6));
      await User.updateOne({ email }, { $set: { balance: updatedBalance } });
      return res.status(200).json({ message: 'success', balance: updatedBalance, txid: response.txid });
    }

    const errDetail = response?.message
      ? Buffer.from(response.message, 'hex').toString('utf8')
      : response?.code || 'Transaction failed';

    return res.status(400).json({ message: errDetail });
  } catch (err) {
    console.error('Withdraw error:', err);
    return res.status(500).json({ message: err.message || 'Withdrawal error' });
  }
});

const placeBet = async (req, res) => {
  try {
    const email = String(req.user.email || '').trim().toLowerCase();
    const choice = req.body.choice;
    const numericAmount = Number(req.body.amount);

    if (!['Head', 'Tail'].includes(choice) || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: 'Invalid bet data' });
    }

    const existingBet = await Bets.findOne({ email });
    if (existingBet) {
      return res.status(409).json({ message: 'Bet already placed' });
    }

    const updatedUser = await User.findOneAndUpdate(
      { email, balance: { $gte: numericAmount } },
      { $inc: { balance: -numericAmount } },
      { returnDocument: 'after' }
    );

    if (!updatedUser) {
      return res.status(400).json({ message: 'Insufficient balance' });
    }

    await new Bets({ email, amount: numericAmount, choice }).save();
    res.status(200).json({ message: 'bet placed successfully', balance: updatedUser.balance });
  } catch (err) {
    console.error('Place bet error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
app.post('/place-bet', authenticateToken, placeBet);

app.get('/my-bet', authenticateToken, async (req, res) => {
  try {
    const email = String(req.user.email || '').trim().toLowerCase();
    const [bet, user] = await Promise.all([
      Bets.findOne({ email }),
      User.findOne({ email }, { lastResult: 1 }),
    ]);

    res.json({
      bet: bet || null,
      lastResult: user?.lastResult || null,
    });
  } catch (err) {
    console.error('Get my bet error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

const validateBets = async (winningSide, activeBets) => {
  try {
    const now = new Date();
    for (const bet of activeBets) {
      const won = bet.choice === winningSide;
      const payout = won ? Number((bet.amount * 2).toFixed(6)) : 0;

      const update = {
        $set: {
          lastResult: {
            won,
            choice: bet.choice,
            winningSide,
            amount: bet.amount,
            payout,
            settledAt: now,
          },
        },
      };

      if (won) {
        update.$inc = { balance: payout };
      }

      await User.updateOne({ email: bet.email }, update);
    }
    await Bets.deleteMany({});
  } catch (error) {
    console.error('Error during bet validation:', error);
  }
};

let remainingTime = 30;
let winningBet = null;

function getRemainingTime() {
  return remainingTime;
}

app.get('/winning-bet', authenticateToken, (req, res) => {
  res.json({ winningBet });
});

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

setInterval(async () => {
  if (remainingTime > 0) {
    remainingTime--;
  } else {
    winningBet = Math.random() > 0.5 ? 'Head' : 'Tail';
    console.log('Winning bet:', winningBet);

    const activeBets = await Bets.find({});
    await validateBets(winningBet, activeBets);

    io.emit('roundResult', {
      winningBet,
      bets: activeBets.map((b) => ({
        email: String(b.email || '').trim().toLowerCase(),
        choice: b.choice,
        amount: b.amount,
        won: b.choice === winningBet,
        winningSide: winningBet,
        payout: b.choice === winningBet ? Number((b.amount * 2).toFixed(6)) : 0,
      })),
    });

    remainingTime = 30;
  }

  io.emit('countdown', { remainingTime: getRemainingTime() });
}, 1000);

io.on('connection', (socket) => {
  console.log('A client connected.');
  socket.emit('countdown', { remainingTime: getRemainingTime() });
  socket.on('disconnect', () => console.log('A client disconnected.'));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT} (${TRON_FULL_HOST})`);
});