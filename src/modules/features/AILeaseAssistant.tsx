import { useState, useRef, useEffect } from 'react';
import { aiService, LeaseContext } from '../../services/aiService';

interface Message {
  sender: 'user' | 'assistant';
  text: string;
  time: string;
}

interface AILeaseAssistantProps {
  leaseContext: LeaseContext;
}

export function AILeaseAssistant({ leaseContext }: AILeaseAssistantProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'assistant',
      text: `Hello! I am your Rentora AI Lease Assistant. I've analyzed your active **${leaseContext.propertyTitle}** agreement. Ask me any questions about your notice period, security deposit, lock-in terms, or maintenance liabilities!`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const presetSuggestions = [
    { label: '📄 Notice Terms', text: 'What is my notice period and how do I vacate?' },
    { label: '💰 Security Deposit', text: 'What is my security deposit refund policy?' },
    { label: '🔒 Lock-in Period', text: 'Is there a lock-in period and what are the penalties?' },
    { label: '🔧 Repairs Policy', text: 'Who handles plumbing and electrical repairs?' }
  ];

  // Auto-scroll to bottom of chat when new messages arrive
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = async (text: string) => {
    if (!text.trim() || loading) return;

    const userMsg: Message = {
      sender: 'user',
      text: text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setLoading(true);

    try {
      const reply = await aiService.askLeaseAssistant(text, leaseContext);
      
      const assistantMsg: Message = {
        sender: 'assistant',
        text: reply,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      
      setMessages(prev => [...prev, assistantMsg]);
    } catch (err) {
      const errorMsg: Message = {
        sender: 'assistant',
        text: "I'm having trouble retrieving that detail right now. Please confirm your network settings and try again.",
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend(inputText);
    }
  };

  return (
    <div className="chat-container" style={{ 
      background: 'white', 
      borderRadius: '1.5rem', 
      border: '1px solid var(--border-color)', 
      display: 'flex', 
      flexDirection: 'column', 
      height: '520px', 
      overflow: 'hidden',
      boxShadow: '0 10px 30px rgba(0, 0, 0, 0.04)',
      marginTop: '0' 
    }}>
      {/* AI Assistant Header */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        paddingBottom: '1rem', 
        borderBottom: '1px solid var(--border-color)',
        marginBottom: '0.75rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ 
            width: '10px', 
            height: '10px', 
            borderRadius: '50%', 
            background: 'var(--primary-green)',
            boxShadow: '0 0 10px var(--primary-green)',
            animation: 'pulse 2s infinite' 
          }} />
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>AI Lease Assistant</h3>
        </div>
        <span className="chip" style={{ fontSize: '0.7rem', padding: '0.2rem 0.6rem' }}>Powered by Claude</span>
      </div>

      {/* Chat History View */}
      <div style={{ 
        flex: 1, 
        overflowY: 'auto', 
        padding: '0.5rem', 
        background: '#f8fafc', 
        borderRadius: '1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        border: '1px solid var(--border-color)'
      }}>
        {messages.map((m, idx) => (
          <div 
            key={idx} 
            className={m.sender === 'user' ? 'chat-bubble me' : 'chat-bubble other'}
            style={{ 
              whiteSpace: 'pre-wrap', 
              wordBreak: 'break-word',
              alignSelf: m.sender === 'user' ? 'flex-end' : 'flex-start',
              marginLeft: m.sender === 'user' ? 'auto' : '0',
              marginRight: m.sender === 'assistant' ? 'auto' : '0',
              borderRadius: m.sender === 'user' ? '1.25rem 1.25rem 0.25rem 1.25rem' : '1.25rem 1.25rem 1.25rem 0.25rem',
              boxShadow: '0 2px 5px rgba(0,0,0,0.02)',
              fontSize: '0.9rem',
              padding: '0.85rem 1.1rem'
            }}
          >
            <div className="chat-meta" style={{ 
              fontSize: '0.65rem', 
              opacity: 0.7, 
              marginBottom: '0.35rem',
              color: m.sender === 'user' ? 'rgba(255,255,255,0.85)' : 'var(--text-muted)' 
            }}>
              {m.sender === 'user' ? 'You' : 'Rentora AI'} · {m.time}
            </div>
            <div 
              style={{ lineHeight: '1.45' }}
              dangerouslySetInnerHTML={{ 
                __html: m.text
                  .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                  .replace(/^- (.*)$/gm, '• $1')
              }}
            />
          </div>
        ))}
        {loading && (
          <div className="chat-bubble other" style={{ 
            alignSelf: 'flex-start', 
            borderRadius: '1.25rem 1.25rem 1.25rem 0.25rem', 
            fontSize: '0.9rem', 
            padding: '0.85rem 1.1rem',
            background: 'white',
            border: '1px solid var(--border-color)' 
          }}>
            <div style={{ display: 'flex', gap: '4px', padding: '4px 8px' }}>
              <span className="dot" style={{ animation: 'bounce 1.4s infinite both', animationDelay: '0s' }} />
              <span className="dot" style={{ animation: 'bounce 1.4s infinite both', animationDelay: '0.2s' }} />
              <span className="dot" style={{ animation: 'bounce 1.4s infinite both', animationDelay: '0.4s' }} />
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Preset Suggestion Chips */}
      <div style={{ 
        display: 'flex', 
        gap: '0.5rem', 
        overflowX: 'auto', 
        padding: '0.5rem 0',
        whiteSpace: 'nowrap',
        scrollbarWidth: 'none'
      }}>
        {presetSuggestions.map((s, idx) => (
          <button
            key={idx}
            className="status-pill neutral clickable"
            onClick={() => handleSend(s.text)}
            style={{ 
              fontSize: '0.75rem', 
              padding: '0.4rem 0.8rem',
              border: '1px solid var(--border-color)',
              background: 'white',
              boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Input Message Area */}
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'stretch' }}>
        <textarea
          className="textarea"
          value={inputText}
          onChange={e => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a question about notice terms, deposit, lock-in period..."
          rows={2}
          style={{ 
            flex: 1, 
            resize: 'none', 
            borderRadius: '0.85rem',
            padding: '0.65rem 0.85rem',
            fontSize: '0.9rem' 
          }}
        />
        <button
          className="btn btn-primary"
          onClick={() => handleSend(inputText)}
          disabled={!inputText.trim() || loading}
          style={{ borderRadius: '0.85rem', padding: '0 1.25rem' }}
        >
          Send
        </button>
      </div>

      {/* CSS Animations */}
      <style>{`
        @keyframes pulse {
          0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
          70% { transform: scale(1); box-shadow: 0 0 0 6px rgba(16, 185, 129, 0); }
          100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
        }
        @keyframes bounce {
          0%, 80%, 100% { transform: scale(0); }
          40% { transform: scale(1.0); }
        }
      `}</style>
    </div>
  );
}
