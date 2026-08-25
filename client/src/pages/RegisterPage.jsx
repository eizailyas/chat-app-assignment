import React from "react";
import { useState } from 'react';
import { api } from '../api';

export default function RegisterPage({ onRegistered, onGoLogin }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const data = await api.register(form);
      onRegistered(data.user);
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
        <h1>ChatApp Register</h1>
        <p className="auth-subtitle">Create your account</p>

        <label>Name</label>
        <input
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Your name"
          required
        />

        <label>Email</label>
        <input
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          placeholder="you@example.com"
          required
        />

        <label>Password</label>
        <input
          type="password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          placeholder="At least 6 characters"
          required
        />

        {error && <div className="form-error">{error}</div>}

        <button className="primary-btn" disabled={busy}>
          {busy ? 'Creating account...' : 'Register'}
        </button>

        <button type="button" className="text-btn" onClick={onGoLogin}>
          Already have an account? Login
        </button>
      </form>
    </div>
  );
}
