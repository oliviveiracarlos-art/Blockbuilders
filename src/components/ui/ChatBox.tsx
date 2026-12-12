import React, { useState, useRef, useEffect } from 'react';
import { Send, X, MessageSquare, Terminal } from 'lucide-react';
import { ChatMessage } from '../../types/game';

interface ChatBoxProps {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
}

export const ChatBox: React.FC<ChatBoxProps> = ({
  isOpen,
  onClose,
  messages,
  onSendMessage,
}) => {
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  const sendQuickChat = (phrase: string) => {
    onSendMessage(phrase);
  };

  return (
    <div className="absolute top-14 left-3 z-30 w-80 sm:w-96 bg-slate-900/95 border border-slate-700 rounded-xl shadow-2xl flex flex-col text-xs text-white overflow-hidden pointer-events-auto">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-slate-800/90 border-b border-slate-700">
        <div className="flex items-center gap-1.5 font-bold text-slate-200">
          <MessageSquare className="w-4 h-4 text-emerald-400" />
          <span>Chat do Servidor</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white cursor-pointer transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Messages Scroll Area */}
      <div className="p-3 h-52 overflow-y-auto space-y-1.5 font-sans">
        {messages.map((m) => {
          const isSystem = m.sender === 'SYSTEM';
          const isTycoon = m.sender === 'TYCOON';

          return (
            <div
              key={m.id}
              className={`leading-relaxed text-[11px] ${
                isSystem
                  ? 'bg-amber-500/10 border-l-2 border-amber-400 pl-2 py-0.5 text-amber-200'
                  : isTycoon
                  ? 'bg-emerald-500/10 border-l-2 border-emerald-400 pl-2 py-0.5 text-emerald-200'
                  : 'text-slate-200'
              }`}
            >
              <span className="text-[10px] text-slate-500 mr-1.5">{m.timestamp}</span>
              {!isSystem && !isTycoon && (
                <span
                  className={`font-bold mr-1.5 ${
                    m.senderRole === 'admin'
                      ? 'text-red-400'
                      : m.senderRole === 'vip'
                      ? 'text-fuchsia-400'
                      : m.senderRole === 'bot'
                      ? 'text-cyan-400'
                      : 'text-sky-400'
                  }`}
                >
                  [{m.sender}]:
                </span>
              )}
              <span>{m.text}</span>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick chat shortcuts */}
      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800/60 border-t border-slate-800 overflow-x-auto text-[10px]">
        {['OOF!', 'GG!', '1v1 me', '/e dance', '/e wave', '/reset'].map((quick) => (
          <button
            key={quick}
            onClick={() => sendQuickChat(quick)}
            className="px-2 py-0.5 bg-slate-700/80 hover:bg-slate-600 rounded text-slate-300 font-semibold cursor-pointer shrink-0 transition"
          >
            {quick}
          </button>
        ))}
      </div>

      {/* Input bar */}
      <form onSubmit={handleSubmit} className="flex items-center gap-1.5 p-2 bg-slate-800/90 border-t border-slate-700">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Digite mensagem ou /e dance..."
          className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
        />
        <button
          type="submit"
          className="p-1.5 bg-sky-600 hover:bg-sky-500 rounded-lg text-white cursor-pointer transition"
          title="Enviar Mensagem"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
