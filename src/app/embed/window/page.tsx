'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import { useState, useRef, useEffect } from 'react';
import { toEmbedRequestBody } from './embed-request';
import { EmbedRating, embedRatingToken } from './embed-rating';
import { renderEmbedMarkdown } from '@/lib/embed/render-markdown';
import { EMBED_UNAVAILABLE_STRINGS, embedRatingLocale } from '../embed-rating-strings';

const EMBED_MODEL = 'openai/gpt-4o-mini';

const embedTransport = new DefaultChatTransport<UIMessage>({
  api: '/api/embed/chat',
  prepareSendMessagesRequest: ({ messages }) => ({
    body: toEmbedRequestBody(messages, EMBED_MODEL, typeof navigator === 'undefined' ? undefined : navigator.language),
  }),
});

function messageText(message: UIMessage): string {
  return message.parts.map((part) => (part.type === 'text' ? part.text : '')).join('');
}

interface EmbedConfig {
  embedEnabled: boolean;
  appName: string;
  chatTitle: string;
  welcomeMessage: string;
  primaryColor: string;
  chatPosition: string;
  autoOpen: boolean;
  allowedDomains: string[];
  requireAuth: boolean;
  showSuggestions: boolean;
}

export default function EmbedWindow() {
  const [config, setConfig] = useState<EmbedConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [input, setInput] = useState('');
  const { messages, sendMessage, status, setMessages } = useChat({
    transport: embedTransport,
  });
  const isLoading = status === 'submitted' || status === 'streaming';

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || isLoading) return;
    setInput('');
    sendMessage({ text });
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    async function loadConfiguration() {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const configUrl = `/api/config/embed/live?${urlParams.toString()}`;
        
        console.log('Loading embed configuration from:', configUrl);
        
        const response = await fetch(configUrl);
        const data = await response.json();
        
        console.log('Configuration response:', data);
        
        if (!response.ok) {
          throw new Error(data.error || `HTTP ${response.status}`);
        }
        
        if (!data.success) {
          throw new Error(data.error || 'Failed to load configuration');
        }
        
        if (!data.config.embedEnabled) {
          throw new Error('embed_disabled');
        }
        
        setConfig(data.config);
        
        // Add greeting message after config loads
        if (data.config.welcomeMessage) {
          setMessages([{
            id: 'greeting',
            role: 'assistant',
            parts: [{ type: 'text', text: data.config.welcomeMessage }],
          }]);
        }
        
      } catch (err) {
        console.error('Error loading embed configuration:', err);
        setError(err instanceof Error ? err.message : 'Unknown error occurred');
      } finally {
        setLoading(false);
      }
    }

    loadConfiguration();
  }, [setMessages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-100 text-gray-900 [color-scheme:light]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-600 mx-auto mb-2"></div>
          <p className="text-gray-500">Loading chat…</p>
        </div>
      </div>
    );
  }

  // Error state: a generic, localized message. The cause is logged to the console here and, for configuration
  // problems, to the server log by /api/config/embed/live; visitors never see setting names.
  if (error || !config) {
    const unavailable = EMBED_UNAVAILABLE_STRINGS[embedRatingLocale(typeof navigator === 'undefined' ? '' : navigator.language)];
    return (
      <div className="flex items-center justify-center h-screen bg-gray-100 text-gray-900 [color-scheme:light]">
        <div role="alert" className="text-center max-w-md p-6">
          <h1 className="text-xl font-semibold text-gray-900 mb-2">{unavailable.title}</h1>
          <p className="text-gray-600 mb-4">{unavailable.body}</p>
          {error !== 'embed_disabled' && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-full border border-gray-300 bg-white text-gray-900 text-sm font-medium hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900"
            >
              {unavailable.retry}
            </button>
          )}
        </div>
      </div>
    );
  }

  // Main chat interface
  return (
    <div className="flex flex-col h-screen bg-gray-50 text-gray-900 [color-scheme:light]">
      {/* Header */}
      <div 
        className="flex items-center justify-center p-4 text-white font-semibold"
        style={{ backgroundColor: config.primaryColor }}
      >
        <h1 className="text-lg">{config.chatTitle}</h1>
      </div>
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message, index) => {
          // The start event's messageMetadata.feedbackToken (D-11); only a finished answer gets the rating.
          const feedbackToken = embedRatingToken({ message, isLast: index === messages.length - 1, status });
          return (
          <div
            key={message.id}
            className={
              feedbackToken
                ? 'flex flex-col items-start'
                : `flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`
            }
          >
            <div
              className={`max-w-[80%] px-4 py-2 rounded-lg ${
                message.role === 'user'
                  ? 'text-white rounded-br-sm'
                  : 'bg-white border border-gray-200 rounded-bl-sm'
              }`}
              style={{
                backgroundColor: message.role === 'user' ? config.primaryColor : undefined,
              }}
            >
              <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                {renderEmbedMarkdown(messageText(message))}
              </div>
            </div>
            {feedbackToken && <EmbedRating token={feedbackToken} />}
          </div>
          );
        })}
        
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white border border-gray-200 rounded-lg rounded-bl-sm px-4 py-2">
              <div className="flex items-center space-x-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>
      {/* Input */}
      <div className="border-t border-gray-200 bg-white p-4">
        <form onSubmit={handleSubmit} className="flex space-x-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            name="message"
            aria-label="Message"
            autoComplete="off"
            placeholder="Type your message…"
            className="flex-1 px-4 py-2 border border-gray-300 rounded-full bg-white text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-opacity-50"
            style={{ 
              '--tw-ring-color': config.primaryColor + '80'
            } as React.CSSProperties}
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="px-6 py-2 text-white rounded-full font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
            style={{ backgroundColor: config.primaryColor }}
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}