import React, { useState } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import './Signup.css';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  `http://${window.location.hostname}:5000`;

const Signup = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [status, setStatus] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setStatus({ type: '', message: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      setStatus({ type: 'error', message: 'Passwords do not match.' });
      return;
    }

    setLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/api/signup`, {
        username: form.username,
        email: form.email,
        password: form.password,
      });

      if (res.data?.token) {
        localStorage.setItem('token', res.data.token);
        setStatus({ type: 'success', message: 'Account created! Redirecting...' });
        setTimeout(() => navigate('/dashboard'), 900);
        return;
      }

      setStatus({ type: 'success', message: 'Signup successful! Redirecting to login...' });
      setForm({ username: '', email: '', password: '', confirmPassword: '' });
      setTimeout(() => navigate('/login'), 1000);
    } catch (err) {
      setStatus({
        type: 'error',
        message: err.response?.data?.message || 'Signup failed. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="signup-form" onSubmit={handleSubmit}>
        <h2>Sign Up</h2>
        <input
          type="text"
          name="username"
          placeholder="Username"
          value={form.username}
          onChange={handleChange}
          required
        />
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
        <input
          type="password"
          name="confirmPassword"
          placeholder="Confirm Password"
          value={form.confirmPassword}
          onChange={handleChange}
          required
        />

        {status.message && (
          <div className={`auth-alert ${status.type === 'success' ? 'auth-alert-success' : 'auth-alert-error'}`}>
            {status.message}
          </div>
        )}

        <button type="submit" disabled={loading}>
          {loading ? 'Creating account...' : 'Sign Up'}
        </button>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Log In</Link>
        </p>
      </form>
    </div>
  );
};

export default Signup;