import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';

export function ChatbotMock() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<{role: string, content: string}[]>([{ role: 'ai', content: 'Hello! I am your AI assistant. How can I help you today?' }]);
  const [input, setInput] = useState('');

  if (!user) return null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setMessages(prev => [...prev, { role: 'user', content: input }]);
    const query = input;
    setInput('');

    setTimeout(() => {
      setMessages(prev => [...prev, { role: 'ai', content: `I have received your query about "${query}". (This is an AI mocked response).` }]);
    }, 1000);
  };

  return (
    <>
      <button 
        onClick={() => setOpen(!open)}
        style={{
          position: 'fixed',
          bottom: '2rem',
          right: '2rem',
          background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
          color: 'white',
          border: 'none',
          borderRadius: '50%',
          width: '60px',
          height: '60px',
          boxShadow: '0 10px 25px rgba(79, 70, 229, 0.5)',
          cursor: 'pointer',
          zIndex: 100,
          fontSize: '1.5rem'
        }}
      >
        💬
      </button>

      {open && (
        <div style={{
          position: 'fixed',
          bottom: '6rem',
          right: '2rem',
          width: '350px',
          height: '450px',
          background: 'rgba(15, 23, 42, 0.95)',
          border: '1px solid rgba(148, 163, 184, 0.45)',
          borderRadius: '1rem',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 100,
          boxShadow: '0 20px 45px rgba(0,0,0,0.5)',
          overflow: 'hidden'
        }}>
          <div style={{ padding: '1rem', background: 'rgba(15, 23, 42, 1)', borderBottom: '1px solid rgba(51, 65, 85, 0.9)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>AI Support Bot (Phase 5)</h3>
            <button onClick={() => setOpen(false)} style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer' }}>✖</button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
             {messages.map((m, i) => (
                <div key={i} style={{ 
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  background: m.role === 'user' ? 'rgba(79, 70, 229, 0.4)' : 'rgba(30, 41, 59, 0.8)',
                  padding: '0.6rem 0.8rem',
                  borderRadius: '0.5rem',
                  maxWidth: '80%',
                  fontSize: '0.85rem'
                }}>
                  {m.content}
                </div>
             ))}
          </div>
          <form style={{ padding: '0.8rem', borderTop: '1px solid rgba(51, 65, 85, 0.9)' }} onSubmit={handleSend}>
            <input 
              type="text" 
              placeholder="Type a message..." 
              style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid rgba(51, 65, 85, 0.9)', background: 'rgba(2, 6, 23, 0.8)', color: 'white' }}
              value={input}
              onChange={e => setInput(e.target.value)}
            />
          </form>
        </div>
      )}
    </>
  );
}
