import React, { useEffect, useState } from 'react';
import axios from 'axios';
import './DepositTRX.css';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  `http://${window.location.hostname}:5000`;

function DepositTRX() {
  const [trc20Address, setTrc20Address] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loadingAddress, setLoadingAddress] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setError('Please log in again.');
      setLoadingAddress(false);
      return;
    }

    axios
      .get(`${API_BASE}/get-address`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((response) => {
        const addr =
          typeof response.data === 'string'
            ? response.data
            : response.data?.address || response.data?.publicKey || '';
        setTrc20Address(addr);
        setError(addr ? '' : 'No address found');
      })
      .catch((err) => {
        console.error('Error fetching the TRC20 address:', err);
        setError(err.response?.data?.message || 'Failed to load TRC20 address.');
      })
      .finally(() => setLoadingAddress(false));
  }, []);

  const handleCopyAddress = async () => {
    if (!trc20Address) return;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(trc20Address);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = trc20Address;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      setCopied(true);
      setMessage('Address copied to clipboard.');
      setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      console.error('Copy failed:', err);
      setMessage('Failed to copy address.');
    }
  };

  const handleUpdateBalance = () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setMessage('Please log in again.');
      return;
    }

    setUpdating(true);
    axios
      .get(`${API_BASE}/update-balance`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((response) => {
        if (response.data === 'waiting') {
          setMessage('Transaction is still confirming...');
        } else if (Number(response.data) > 0) {
          setMessage(`${response.data} TRX added to your wallet.`);
        } else {
          setMessage('No TRX received yet.');
        }
      })
      .catch((err) => {
        console.error('Error updating balance:', err);
        setMessage(err.response?.data?.message || 'Failed to update balance.');
      })
      .finally(() => setUpdating(false));
  };

  const displayAddress = loadingAddress
    ? 'Loading...'
    : error || trc20Address || 'No address found';

  return (
    <div className="deposit-trx-container">
      <h2>Deposit TRX</h2>
      <p>Your TRC20 address:</p>

      <div className="trc20-address-box">
        <span className="trc20-address-text">{displayAddress}</span>
        {trc20Address && !error && !loadingAddress && (
          <button
            type="button"
            className={`copy-icon-btn ${copied ? 'copied' : ''}`}
            onClick={handleCopyAddress}
            title={copied ? 'Copied!' : 'Copy address'}
            aria-label={copied ? 'Copied!' : 'Copy address'}
          >
            {copied ? (
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            )}
          </button>
        )}
      </div>

      <button
        type="button"
        className="update-balance-btn"
        onClick={handleUpdateBalance}
        disabled={updating}
      >
        {updating ? 'Checking...' : 'Update Balance'}
      </button>

      {message && <p className="balance-message">{message}</p>}
    </div>
  );
}

export default DepositTRX;