import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import './Login.css';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  `http://${window.location.hostname}:5000`;

const LoginForm = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [status, setStatus] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setStatus({ type: '', message: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) {
      setStatus({ type: 'error', message: 'Please fill in all fields.' });
      return;
    }

    setLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/api/login`, form);
      const { token } = res.data;
      localStorage.setItem('token', token);
      setStatus({ type: 'success', message: 'Login successful! Redirecting...' });
      setForm({ email: '', password: '' });

      setTimeout(() => {
        navigate('/dashboard');
      }, 900);
    } catch (err) {
      setStatus({
        type: 'error',
        message: err.response?.data?.message || 'Login failed. Check your credentials.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="login-form" onSubmit={handleSubmit}>
        <h2>Log In</h2>
        <input
          type="email"
          name="email"
          placeholder="Email"
          value={form.email}
          onChange={handleChange}
          required
        />
        <input
          type="password"
          name="password"
          placeholder="Password"
          value={form.password}
          onChange={handleChange}
          required
        />

        {status.message && (
          <div className={`auth-alert ${status.type === 'success' ? 'auth-alert-success' : 'auth-alert-error'}`}>
            {status.message}
          </div>
        )}

        <button type="submit" disabled={loading}>
          {loading ? 'Logging in...' : 'Log In'}
        </button>

        <p className="auth-switch">
          Don&apos;t have an account? <Link to="/signup">Sign Up</Link>
        </p>
      </form>
    </div>
  );
};

export default LoginForm;