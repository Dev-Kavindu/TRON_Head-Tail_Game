import React, { useState } from 'react';
import axios from 'axios';
import './WithdrawTRX.css';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  `http://${window.location.hostname}:5000`;

function WithdrawTRX({ onBalanceUpdate }) {
  const [trc20Address, setTrc20Address] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: '', title: '', message: '' });

  const showStatus = (type, title, message) => {
    setStatus({ type, title, message });
    setTimeout(() => {
      setStatus((prev) => (prev.message === message ? { type: '', title: '', message: '' } : prev));
    }, 5000);
  };

  const handleWithdraw = (e) => {
    e.preventDefault();
    const amountNum = Number(withdrawAmount);

    if (!trc20Address.trim() || !Number.isFinite(amountNum) || amountNum <= 0) {
      showStatus('error', 'Invalid Input', 'Please enter a valid TRC20 address and amount to withdraw.');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      showStatus('error', 'Session Expired', 'Please log in again to continue.');
      return;
    }

    setSubmitting(true);
    setStatus({ type: '', title: '', message: '' });

    axios
      .post(
        `${API_BASE}/withdraw-trx`,
        {
          address: trc20Address.trim(),
          amount: amountNum,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )
      .then((response) => {
        if (response.status === 200) {
          showStatus(
            'success',
            'Withdrawal Successful',
            `${amountNum} TRX has been sent to your wallet.`
          );
          if (typeof onBalanceUpdate === 'function' && response.data?.balance !== undefined) {
            onBalanceUpdate(response.data.balance);
          }
          setTrc20Address('');
          setWithdrawAmount('');
        }
      })
      .catch((err) => {
        console.error('Error with withdrawal:', err);
        showStatus(
          'error',
          'Withdrawal Failed',
          err.response?.data?.message || 'Withdrawal failed. Please try again.'
        );
      })
      .finally(() => setSubmitting(false));
  };

  return (
    <form className="withdraw-trx-container" onSubmit={handleWithdraw}>
      <h2>Withdraw TRX</h2>

      <div className="input-group">
        <label>TRC20 Address:</label>
        <input
          type="text"
          value={trc20Address}
          onChange={(e) => setTrc20Address(e.target.value)}
          placeholder="Enter your TRC20 address"
          required
        />
      </div>

      <div className="input-group">
        <label>Amount to Withdraw:</label>
        <input
          type="number"
          step="any"
          min="0"
          value={withdrawAmount}
          onChange={(e) => setWithdrawAmount(e.target.value)}
          placeholder="Enter amount"
          required
        />
      </div>

      <button type="submit" className="withdraw-button" disabled={submitting}>
        {submitting ? 'Processing...' : 'Withdraw'}
      </button>

      {status.message && (
        <div className={`status-banner ${status.type === 'success' ? 'status-success' : 'status-error'}`}>
          <div className="status-icon">{status.type === 'success' ? '✅' : '⚠️'}</div>
          <div className="status-content">
            <h4>{status.title}</h4>
            <p>{status.message}</p>
          </div>
          <button
            type="button"
            className="status-close"
            onClick={() => setStatus({ type: '', title: '', message: '' })}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}
    </form>
  );
}

export default WithdrawTRX;