import React from "react";
import { useState } from 'react';
import { api } from '../api';

export default function LoginPage({ onLoggedIn, onGoRegister }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await api.login(form);
      onLoggedIn(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="brand-circle">C</div>
        <h1>ChatApp Login</h1>
        <p className="auth-subtitle">Login to start chatting</p>

        <label>Email</label>
        <input
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          placeholder="ali@test.com"
          required
        />

        <label>Password</label>
        <input
          type="password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          placeholder="••••••••"
          required
        />

        {error && <div className="form-error">{error}</div>}

        <button className="primary-btn" disabled={busy}>
          {busy ? 'Logging in...' : 'Login'}
        </button>

        <button type="button" className="text-btn" onClick={onGoRegister}>
          No account? Register
        </button>
      </form>
    </div>
  );
}
