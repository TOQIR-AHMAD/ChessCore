import { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../services/api.js';
import { getSocket } from '../services/socketService.js';
import { useAuthStore } from '../store/authStore.js';

export default function Messages() {
  const { userId: paramUserId } = useParams();
  const { user } = useAuthStore();
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    api.get('/messages').then(r => {
      setConversations(r.data);
      if (paramUserId) {
        const found = r.data.find(c => c.user.id === paramUserId);
        if (found) openConversation(found.user);
      }
    }).catch(() => {});

    const socket = getSocket();
    if (!socket) return;

    const handleNewMessage = (msg) => {
      setMessages(prev => [...prev, msg]);
      setConversations(prev => prev.map(c =>
        c.user.id === msg.senderId ? { ...c, lastMessage: msg, unreadCount: activeConv?.id === msg.senderId ? 0 : c.unreadCount + 1 } : c
      ));
    };

    const handleTyping = ({ userId: typingUserId, typing }) => {
      if (typingUserId === activeConv?.id) setOtherTyping(typing);
    };

    socket.on('new_message', handleNewMessage);
    socket.on('typing_indicator', handleTyping);
    return () => {
      socket.off('new_message', handleNewMessage);
      socket.off('typing_indicator', handleTyping);
    };
  }, [activeConv]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const openConversation = async (convUser) => {
    setActiveConv(convUser);
    try {
      const { data } = await api.get(`/messages/${convUser.id}`);
      setMessages(data);
    } catch {}
  };

  const sendMessage = async () => {
    if (!input.trim() || !activeConv) return;
    const content = input.trim();
    setInput('');
    try {
      const { data } = await api.post(`/messages/${activeConv.id}`, { content });
      setMessages(prev => [...prev, data]);
    } catch {
      toast.error('Failed to send message');
      setInput(content);
    }
  };

  const handleInputChange = (e) => {
    setInput(e.target.value);
    const socket = getSocket();
    if (!socket || !activeConv) return;
    if (!typing) {
      setTyping(true);
      socket.emit('typing_start', { roomId: `dm-${activeConv.id}` });
    }
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      setTyping(false);
      socket.emit('typing_stop', { roomId: `dm-${activeConv.id}` });
    }, 1000);
  };

  return (
    <div className="h-full flex flex-col px-4 py-6 max-w-5xl mx-auto w-full">
      <h1 className="font-display text-2xl font-bold mb-4">Messages</h1>

      <div className="card overflow-hidden flex flex-1 min-h-0">
        {/* Conversation list */}
        <div className="w-72 border-r border-charcoal-700 flex flex-col shrink-0">
          <div className="p-4 border-b border-charcoal-700">
            <p className="font-semibold text-sm">Conversations</p>
          </div>
          <div className="flex-1 overflow-y-auto">
            {conversations.length === 0 ? (
              <div className="p-4 text-center text-muted text-sm">
                No conversations yet.<br />
                <Link to="/friends" className="text-gold hover:underline">Find friends</Link>
              </div>
            ) : (
              conversations.map(conv => (
                <button
                  key={conv.user.id}
                  onClick={() => openConversation(conv.user)}
                  className={`w-full flex items-center gap-3 p-4 hover:bg-charcoal-700 transition-colors text-left border-b border-charcoal-700/50 ${
                    activeConv?.id === conv.user.id ? 'bg-gold/5 border-l-2 border-l-gold' : ''
                  }`}
                >
                  <div className="w-9 h-9 rounded-full bg-gold/20 border border-gold/30 flex items-center justify-center font-bold text-gold shrink-0 overflow-hidden">
                    {conv.user.avatar ? <img src={conv.user.avatar} alt="" className="w-full h-full object-cover" /> : conv.user.username[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between">
                      <span className="font-medium text-sm">{conv.user.username}</span>
                      {conv.unreadCount > 0 && (
                        <span className="w-5 h-5 bg-gold text-charcoal text-xs font-bold rounded-full flex items-center justify-center">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted truncate">{conv.lastMessage?.content}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Message area */}
        {activeConv ? (
          <div className="flex-1 flex flex-col">
            {/* Header */}
            <div className="p-4 border-b border-charcoal-700 flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gold/20 border border-gold/30 flex items-center justify-center font-bold text-gold text-sm">
                {activeConv.username[0].toUpperCase()}
              </div>
              <div>
                <p className="font-semibold text-sm">{activeConv.username}</p>
                {otherTyping && <p className="text-xs text-muted animate-pulse">typing...</p>}
              </div>
              <Link to={`/profile/${activeConv.username}`} className="ml-auto btn-ghost text-xs">View Profile</Link>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map(msg => {
                const isMe = msg.senderId === user.id;
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-xs lg:max-w-md px-4 py-2.5 rounded-2xl text-sm ${
                      isMe ? 'bg-gold text-charcoal rounded-br-none' : 'bg-charcoal-700 rounded-bl-none'
                    }`}>
                      <p>{msg.content}</p>
                      <p className={`text-xs mt-1 ${isMe ? 'text-charcoal/60' : 'text-muted'}`}>
                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 border-t border-charcoal-700">
              <div className="flex gap-3">
                <input
                  type="text"
                  className="input flex-1"
                  placeholder="Type a message..."
                  value={input}
                  onChange={handleInputChange}
                  onKeyDown={e => e.key === 'Enter' && sendMessage()}
                  maxLength={1000}
                />
                <button onClick={sendMessage} className="btn-primary px-5">Send</button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-center text-muted">
            <div>
              <p className="text-4xl mb-3">💬</p>
              <p>Select a conversation to start chatting</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
