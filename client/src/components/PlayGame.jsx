import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import './PlayGame.css';
import { io } from 'socket.io-client';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  `http://${window.location.hostname}:5000`;
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || API_BASE;

function getEmailFromToken() {
  try {
    const token = localStorage.getItem('token');
    if (!token) return '';
    const payload = JSON.parse(atob(token.split('.')[1]));
    return String(payload?.email || '').trim().toLowerCase();
  } catch {
    return '';
  }
}

function PlayGame() {
  const [trxBalance, setTrxBalance] = useState(null);
  const [betChoice, setBetChoice] = useState('');
  const [betAmount, setBetAmount] = useState('');
  const [winningBet, setWinningBet] = useState(null);
  const [countdown, setCountdown] = useState(30);
  const [animate, setAnimate] = useState(false);
  const [placedBet, setPlacedBet] = useState(null);
  const [placedAmount, setPlacedAmount] = useState(null);
  const [lastResult, setLastResult] = useState(null);

  const authHeaders = useCallback(() => {
    const token = localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, []);

  const fetchBalance = useCallback(() => {
    axios
      .get(`${API_BASE}/trx-balance`, { headers: authHeaders() })
      .then((response) => setTrxBalance(response.data.balance))
      .catch((error) => {
        console.error('Error fetching TRX balance:', error);
        setTrxBalance(0);
      });
  }, [authHeaders]);

  const fetchActiveState = useCallback(() => {
    axios
      .get(`${API_BASE}/my-bet`, { headers: authHeaders() })
      .then((response) => {
        if (response.data?.bet) {
          setPlacedBet(response.data.bet.choice);
          setPlacedAmount(response.data.bet.amount);
        } else {
          setPlacedBet(null);
          setPlacedAmount(null);
        }
        // refresh කළාම පරණ WIN/LOSE card එක auto-load නොවෙන්න clear කරනවා
        setLastResult(null);
      })
      .catch((err) => console.error('Error fetching active state:', err));

    axios
      .get(`${API_BASE}/winning-bet`, { headers: authHeaders() })
      .then((response) => {
        if (response.data?.winningBet) {
          setWinningBet(response.data.winningBet);
        }
      })
      .catch((err) => console.error('Error fetching winning bet:', err));
  }, [authHeaders]);

  useEffect(() => {
    fetchBalance();
    fetchActiveState();
  }, [fetchBalance, fetchActiveState]);

  const handlePlaceBet = () => {
    const amountNum = Number(betAmount);
    if (!betChoice || !Number.isFinite(amountNum) || amountNum <= 0) {
      alert("Please select 'Head' or 'Tail' and enter a valid amount to bet.");
      return;
    }

    axios
      .post(
        `${API_BASE}/place-bet`,
        { choice: betChoice, amount: amountNum },
        { headers: authHeaders() }
      )
      .then((response) => {
        if (response.data?.balance !== undefined) {
          setTrxBalance(response.data.balance);
        }
        setPlacedBet(betChoice);
        setPlacedAmount(amountNum);
        setBetAmount('');
        setLastResult(null);
      })
      .catch((error) => {
        console.error('Error placing bet:', error);
        alert(error.response?.data?.message || 'Failed to place bet. Please try again.');
      });
  };

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      reconnectionAttempts: 5,
      timeout: 5000,
    });

    socket.on('countdown', (data) => {
      if (typeof data?.remainingTime === 'number') {
        setCountdown(data.remainingTime);
      }
    });

    socket.on('roundResult', (data) => {
      setWinningBet(data.winningBet);
      setAnimate(true);

      const myEmail = getEmailFromToken();
      const myBet = data.bets?.find(
        (b) => String(b.email || '').trim().toLowerCase() === myEmail
      );

      if (myBet) {
        setLastResult({
          won: myBet.won,
          choice: myBet.choice,
          winningSide: data.winningBet,
          amount: myBet.amount,
          payout: myBet.payout,
        });
      }

      fetchBalance();
      setPlacedBet(null);
      setPlacedAmount(null);

      setTimeout(() => {
        setAnimate(false);
      }, 2500);
    });

    return () => {
      socket.off('countdown');
      socket.off('roundResult');
      socket.disconnect();
    };
  }, [fetchBalance]);

  const formattedCountdown = `${String(Math.floor(countdown / 60)).padStart(2, '0')}:${String(
    countdown % 60
  ).padStart(2, '0')}`;

  return (
    <div className="play-game-container">
      <h2>Play Game</h2>

      <div className="trx-balance">
        <strong>TRX Balance:</strong>{' '}
        {trxBalance !== null ? `${trxBalance} TRX` : 'Loading...'}
      </div>

      <div className="bet-choice">
        <label>Select your bet:</label>
        <div className="bet-choice-buttons">
          <button
            type="button"
            onClick={() => setBetChoice('Head')}
            className={betChoice === 'Head' ? 'selected' : ''}
          >
            Head
          </button>
          <button
            type="button"
            onClick={() => setBetChoice('Tail')}
            className={betChoice === 'Tail' ? 'selected' : ''}
          >
            Tail
          </button>
        </div>
      </div>

      <div className="bet-amount">
        <label>Amount to bet:</label>
        <input
          type="number"
          step="any"
          min="0"
          value={betAmount}
          onChange={(e) => setBetAmount(e.target.value)}
          placeholder="Enter amount"
        />
      </div>

      <button type="button" onClick={handlePlaceBet} className="place-bet-button">
        Place Bet
      </button>

      {placedBet && placedAmount && (
        <div className="selected-bet">
          <div className="active-bet-badge">ACTIVE BET</div>
          <p><strong>Bet Choice:</strong> {placedBet}</p>
          <p><strong>Bet Amount:</strong> {placedAmount} TRX</p>
        </div>
      )}

      {!placedBet && lastResult && lastResult.amount !== undefined && lastResult.winningSide && (
        <div className={`result-banner ${lastResult.won ? 'win-card' : 'lose-card'}`}>
          <div className="result-icon">{lastResult.won ? '🏆' : '😔'}</div>
          <div className="result-content">
            <h4>{lastResult.won ? 'WOW! YOU WON!' : 'OOPS! YOU LOST'}</h4>
            <p className="result-amount">
              {lastResult.won
                ? `+${lastResult.payout} TRX`
                : `-${lastResult.amount} TRX`}
            </p>
            <p className="result-meta">
              Your pick: <strong>{lastResult.choice}</strong> • Result:{' '}
              <strong>{lastResult.winningSide}</strong>
            </p>
          </div>
        </div>
      )}

      <div className="winning-bet">
        <h3>Last Round Winning Bet:</h3>
        <p className={animate ? 'pulse-effect' : 'winning-side-text'}>
          {winningBet ? winningBet : 'Fetching latest winning bet...'}
        </p>
        <p><strong>Next update in:</strong> {formattedCountdown}</p>
      </div>
    </div>
  );
}

export default PlayGame;