import React from "react";
import { useEffect, useState } from 'react';
import { api } from './api';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ChatPage from './pages/ChatPage';

export default function App() {
  const [user, setUser] = useState(null);
  const [screen, setScreen] = useState('login');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.me()
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="loading-screen">Loading ChatApp...</div>;
  }

  if (user) {
    return <ChatPage user={user} onLogout={() => setUser(null)} />;
  }

  if (screen === 'register') {
    return (
      <RegisterPage
        onRegistered={(loggedInUser) => setUser(loggedInUser)}
        onGoLogin={() => setScreen('login')}
      />
    );
  }

  return (
    <LoginPage
      onLoggedIn={(loggedInUser) => setUser(loggedInUser)}
      onGoRegister={() => setScreen('register')}
    />
  );
}
