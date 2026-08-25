import React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, MessageSquare, Search, Send, X } from 'lucide-react';
import { api } from '../api';
import { socket } from '../socket';

function initials(name = '') {
  return name.trim().slice(0, 1).toUpperCase() || '?';
}

function formatTime(dateValue) {
  const date = new Date(dateValue);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function ChatPage({ user, onLogout }) {
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unread, setUnread] = useState({});
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [typingUsers, setTypingUsers] = useState({});
  const [error, setError] = useState('');
  const bottomRef = useRef(null);
  const typingTimer = useRef(null);

  const loadUsers = useCallback(async () => {
    try {
      const data = await api.users();
      setUsers(data.users);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const openChat = useCallback((otherUser) => {
    setSelected(otherUser);
    setMessages([]);
    socket.emit('chat:history', otherUser._id);
    socket.emit('chat:read', otherUser._id);
  }, []);

  useEffect(() => {
    loadUsers();
    socket.connect();

    const onOnlineCount = (count) => setOnlineCount(count);
    const onOnlineUsers = (ids) => setOnlineUsers(ids);
    const onUnread = (counts) => {
      const map = {};
      counts.forEach(({ userId, count }) => { map[userId] = count; });
      setUnread(map);
    };
    const onUnreadUpdate = ({ userId, count }) => {
      setUnread((prev) => ({ ...prev, [userId]: count }));
    };
    const onHistory = (history) => setMessages(history);
    const onMessage = (message) => {
      setMessages((prev) => {
        const exists = prev.some((item) => item._id === message._id);
        return exists ? prev : [...prev, message];
      });
      if (message.from !== user._id && message.from === selected?._id) {
        socket.emit('chat:read', message.from);
      }
      loadUsers();
    };
    const onTyping = ({ from, isTyping }) => {
      setTypingUsers((prev) => ({ ...prev, [from]: isTyping }));
    };

    socket.on('online:count', onOnlineCount);
    socket.on('online:users', onOnlineUsers);
    socket.on('chat:unread', onUnread);
    socket.on('chat:unread:update', onUnreadUpdate);
    socket.on('chat:history', onHistory);
    socket.on('chat:message', onMessage);
    socket.on('chat:typing', onTyping);

    socket.emit('chat:unread');

    return () => {
      socket.off('online:count', onOnlineCount);
      socket.off('online:users', onOnlineUsers);
      socket.off('chat:unread', onUnread);
      socket.off('chat:unread:update', onUnreadUpdate);
      socket.off('chat:history', onHistory);
      socket.off('chat:message', onMessage);
      socket.off('chat:typing', onTyping);
      socket.disconnect();
    };
  }, [loadUsers, selected?._id, user._id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, selected]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users;
    return users.filter(
      (item) => item.name.toLowerCase().includes(term) ||
        item.email.toLowerCase().includes(term)
    );
  }, [users, search]);

  const sendMessage = (e) => {
    e?.preventDefault();
    const clean = text.trim();
    if (!clean || !selected) return;
    socket.emit('chat:send', { to: selected._id, text: clean });
    setText('');
    socket.emit('chat:typing', { to: selected._id, isTyping: false });
  };

  const handleTyping = (e) => {
    setText(e.target.value);
    if (!selected) return;
    socket.emit('chat:typing', { to: selected._id, isTyping: true });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      socket.emit('chat:typing', { to: selected._id, isTyping: false });
    }, 900);
  };

  const logout = async () => {
    await api.logout().catch(() => {});
    onLogout();
  };

  const isOnline = (id) => onlineUsers.includes(id);

  return (
    <div className="chat-shell">
      <aside className={`sidebar ${selected ? 'mobile-hidden' : ''}`}>
        <div className="sidebar-header">
          <div className="profile-row">
            <div className="avatar avatar-main">{initials(user.name)}</div>
            <div className="profile-info">
              <strong>{user.name}</strong>
              <span>Logged in</span>
            </div>
            <button className="icon-btn" onClick={logout} title="Logout">
              <LogOut size={17} />
            </button>
          </div>
          <div className="online-count"><span>•</span> Online: {onlineCount}</div>
        </div>

        <div className="search-wrap">
          <Search size={15} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users"
          />
        </div>

        <div className="user-list">
          {filteredUsers.map((item) => (
            <button
              key={item._id}
              className={`user-row ${selected?._id === item._id ? 'active' : ''}`}
              onClick={() => openChat(item)}
            >
              <div className={`avatar avatar-${item._id.slice(-1)}`}>
                {initials(item.name)}
                {isOnline(item._id) && <span className="online-dot" />}
              </div>
              <div className="user-details">
                <div className="user-top">
                  <strong>{item.name}</strong>
                  {item.lastMessageAt && <time>{formatTime(item.lastMessageAt)}</time>}
                </div>
                <div className="user-bottom">
                  <span>{typingUsers[item._id] ? 'Typing...' : (item.lastMessageText || 'Start chatting')}</span>
                  {unread[item._id] > 0 && <b className="unread-badge">{unread[item._id]}</b>}
                </div>
              </div>
            </button>
          ))}
          {!filteredUsers.length && <div className="empty-list">No users found.</div>}
        </div>
      </aside>

      <main className={`chat-panel ${selected ? 'chat-open' : ''}`}>
        {!selected ? (
          <div className="empty-chat">
            <MessageSquare size={38} strokeWidth={1.5} />
            <h2>WhatsApp Style Chat</h2>
            <p>Select a user from the left to start chatting.</p>
            <span>Online users: {onlineCount}</span>
          </div>
        ) : (
          <>
            <header className="chat-header">
              <button className="back-btn" onClick={() => setSelected(null)}>←</button>
              <div className="avatar small-avatar">
                {initials(selected.name)}
                {isOnline(selected._id) && <span className="online-dot" />}
              </div>
              <div>
                <strong>{selected.name}</strong>
                <span>{typingUsers[selected._id] ? 'typing...' : (isOnline(selected._id) ? 'online' : 'offline')}</span>
              </div>
            </header>

            <section className="messages">
              {messages.length === 0 && (
                <div className="no-messages">No messages yet. Say hello!</div>
              )}
              {messages.map((message) => {
                const mine = message.sender === user._id || message.from === user._id;
                return (
                  <div key={message._id} className={`message-row ${mine ? 'mine' : 'theirs'}`}>
                    <div className="message-bubble">
                      <p>{message.text}</p>
                      <small>
                        {formatTime(message.createdAt)}
                        {mine && <span className="ticks">{message.read ? '✓✓' : '✓'}</span>}
                      </small>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </section>

            <form className="composer" onSubmit={sendMessage}>
              <input
                value={text}
                onChange={handleTyping}
                placeholder="Type a message"
                autoComplete="off"
              />
              <button type="submit" aria-label="Send"><Send size={18} /></button>
            </form>
          </>
        )}
      </main>

      {error && (
        <div className="toast">
          {error}
          <button onClick={() => setError('')}><X size={15} /></button>
        </div>
      )}
    </div>
  );
}
