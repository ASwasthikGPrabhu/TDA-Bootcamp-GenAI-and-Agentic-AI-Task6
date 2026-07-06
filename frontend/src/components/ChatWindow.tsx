import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, Brain, Loader2, Info, Database } from 'lucide-react';
import { Message, SearchResult } from '../App';

interface ChatWindowProps {
  messages: Message[];
  onSendQuery: (text: string) => Promise<void>;
  apiKeyConfigured: boolean;
  documentsIndexed: boolean;
  onCitationClick: (citations: SearchResult[], citationIndex: number) => void;
}

const ChatWindow: React.FC<ChatWindowProps> = ({
  messages,
  onSendQuery,
  apiKeyConfigured,
  documentsIndexed,
  onCitationClick,
}) => {
  const [queryInput, setQueryInput] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryInput.trim() || isSending) return;

    const queryText = queryInput.trim();
    setQueryInput('');
    setIsSending(true);
    await onSendQuery(queryText);
    setIsSending(false);
  };

  const handleSuggestionClick = (suggestionText: string) => {
    setQueryInput(suggestionText);
  };

  // Custom text renderer to parse bold, lists, code, and source citations
  const renderMessageContent = (text: string, citations?: SearchResult[]) => {
    if (!text) return null;

    // Split text by lines
    const lines = text.split('\n');
    let insideCodeBlock = false;
    let codeBlockContent: string[] = [];

    const parsedElements: React.ReactNode[] = [];

    lines.forEach((line, lineIdx) => {
      // 1. Code Block Handling
      if (line.trim().startsWith('```')) {
        if (insideCodeBlock) {
          // Commit code block
          parsedElements.push(
            <pre key={`code-${lineIdx}`} className="md-code-block">
              <code>{codeBlockContent.join('\n')}</code>
            </pre>
          );
          codeBlockContent = [];
          insideCodeBlock = false;
        } else {
          insideCodeBlock = true;
        }
        return;
      }

      if (insideCodeBlock) {
        codeBlockContent.push(line);
        return;
      }

      // 2. List Item Handling
      if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
        const cleanContent = line.replace(/^[-*]\s+/, '');
        parsedElements.push(
          <ul key={`list-${lineIdx}`} className="md-list">
            <li className="md-list-item">{renderInlineElements(cleanContent, citations)}</li>
          </ul>
        );
        return;
      }

      // 3. Header Item Handling
      if (line.trim().startsWith('### ')) {
        const cleanContent = line.replace(/^###\s+/, '');
        parsedElements.push(
          <h3 key={`h3-${lineIdx}`} style={{ margin: '14px 0 8px 0', fontSize: '15px', color: 'var(--text-primary)' }}>
            {renderInlineElements(cleanContent, citations)}
          </h3>
        );
        return;
      }
      if (line.trim().startsWith('## ')) {
        const cleanContent = line.replace(/^##\s+/, '');
        parsedElements.push(
          <h2 key={`h2-${lineIdx}`} style={{ margin: '16px 0 10px 0', fontSize: '17px', color: 'var(--text-primary)' }}>
            {renderInlineElements(cleanContent, citations)}
          </h2>
        );
        return;
      }

      // 4. Standard Paragraph
      if (line.trim() !== '') {
        parsedElements.push(
          <p key={`p-${lineIdx}`} className="md-paragraph">
            {renderInlineElements(line, citations)}
          </p>
        );
      }
    });

    return parsedElements;
  };

  // Helper to parse bold (**), inline code (`), and citations ([Source X])
  const renderInlineElements = (text: string, citations?: SearchResult[]) => {
    const regex = /(\*\*.*?\*\*|`.*?`|\[Source \d+\])/gi;
    const parts = text.split(regex);

    return parts.map((part, idx) => {
      // Bold Markdown check
      if (part.startsWith('**') && part.endsWith('**')) {
        const boldText = part.slice(2, -2);
        return <strong key={idx} style={{ color: 'var(--text-primary)', fontWeight: 650 }}>{boldText}</strong>;
      }
      
      // Inline Code check
      if (part.startsWith('`') && part.endsWith('`')) {
        const codeText = part.slice(1, -1);
        return <code key={idx} className="md-code">{codeText}</code>;
      }
      
      // Citation check
      const citationMatch = part.match(/^\[Source (\d+)\]$/i);
      if (citationMatch) {
        const sourceNum = parseInt(citationMatch[1]);
        const citationIndex = sourceNum - 1;
        
        if (citations && citations[citationIndex]) {
          return (
            <span
              key={idx}
              className="citation-pill"
              onClick={() => onCitationClick(citations, citationIndex)}
            >
              Source {sourceNum}
            </span>
          );
        }
      }

      // Default string literal
      return part;
    });
  };

  return (
    <main className="main-chat">
      {/* Header */}
      <header className="chat-header">
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700 }}>AI Grounded Assistant</h2>
        </div>
        <div className="header-status">
          <div className={`status-dot ${(!apiKeyConfigured || !documentsIndexed) ? 'inactive' : ''}`} />
          <span>
            {!apiKeyConfigured 
              ? 'Awaiting API Key' 
              : !documentsIndexed 
                ? 'Awaiting Documents' 
                : 'System Ready'}
          </span>
        </div>
      </header>

      {/* Messages */}
      <div className="messages-container">
        {messages.length === 0 ? (
          <div className="empty-state">
            <div className="avatar" style={{ width: '48px', height: '48px', background: 'var(--bg-tertiary)', color: 'var(--accent-primary)', marginBottom: '8px' }}>
              <Brain size={24} />
            </div>
            <h2 className="empty-title">Retrieval-Augmented Assistant</h2>
            <p className="empty-desc">
              Upload your reference documents in the Knowledge Base panel. AeroRAG will run high-speed embeddings, index the chunks, and generate answers citing the sources.
            </p>

            {!apiKeyConfigured && (
              <div className="warning-container" style={{ margin: '10px 0', width: '100%' }}>
                <Info size={16} className="warning-icon" />
                <span style={{ textAlign: 'left' }}>
                  <strong>API Key Required:</strong> Enter a Gemini API Key in the configuration panel to enable LLM capabilities.
                </span>
              </div>
            )}

            {apiKeyConfigured && !documentsIndexed && (
              <div className="warning-container" style={{ margin: '10px 0', width: '100%', borderColor: 'rgba(139, 92, 246, 0.2)', color: '#c084fc', background: 'rgba(139, 92, 246, 0.05)' }}>
                <Database size={16} className="warning-icon" style={{ color: '#c084fc' }} />
                <span style={{ textAlign: 'left' }}>
                  <strong>Load Documents:</strong> Drag and drop your PDFs or TXT files to query semantic answers.
                </span>
              </div>
            )}

            {documentsIndexed && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%', marginTop: '16px' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Suggested Queries</span>
                <button className="doc-card" style={{ cursor: 'pointer', textAlign: 'left' }} onClick={() => handleSuggestionClick('Summarize the main points of the document.')}>
                  "Summarize the main points of the document."
                </button>
                <button className="doc-card" style={{ cursor: 'pointer', textAlign: 'left' }} onClick={() => handleSuggestionClick('What are the key facts or requirements outlined in the file?')}>
                  "What are the key facts or requirements outlined in the file?"
                </button>
              </div>
            )}
          </div>
        ) : (
          messages.map((message) => (
            <div key={message.id} className={`message-row ${message.role}`}>
              <div className="avatar">
                {message.role === 'user' ? 'U' : <Sparkles size={16} />}
              </div>
              <div className="message-bubble">
                {message.isLoading ? (
                  <div style={{ width: '220px' }}>
                    <div className="skeleton-line" style={{ width: '90%' }} />
                    <div className="skeleton-line" style={{ width: '100%' }} />
                    <div className="skeleton-line" style={{ width: '60%' }} />
                  </div>
                ) : (
                  renderMessageContent(message.text, message.citations)
                )}
                
                {/* Embedded Citation footer if citations exist */}
                {!message.isLoading && message.citations && message.citations.length > 0 && (
                  <div style={{
                    marginTop: '12px',
                    paddingTop: '8px',
                    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
                    fontSize: '11px',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '6px',
                    alignItems: 'center'
                  }}>
                    <span>Retrieved:</span>
                    {message.citations.map((c, i) => (
                      <span
                        key={c.chunk.id}
                        className="citation-pill"
                        title={c.chunk.filename}
                        style={{ margin: 0 }}
                        onClick={() => onCitationClick(message.citations!, i)}
                      >
                        {i + 1}. {c.chunk.filename.substring(0, 12)}{c.chunk.filename.length > 12 ? '...' : ''} ({Math.round(c.similarity * 100)}%)
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input section */}
      <div className="input-section">
        <form onSubmit={handleSubmit}>
          <div className="input-container">
            <input
              type="text"
              className="chat-input"
              placeholder={
                !apiKeyConfigured 
                  ? 'Please configure your API Key...' 
                  : !documentsIndexed 
                    ? 'Please index a document first...' 
                    : 'Ask a question about your knowledge base...'
              }
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              disabled={!apiKeyConfigured || !documentsIndexed || isSending}
            />
            <button
              type="submit"
              className="send-btn"
              disabled={!queryInput.trim() || isSending || !apiKeyConfigured || !documentsIndexed}
            >
              {isSending ? (
                <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
              ) : (
                <Send size={16} />
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
};

export default ChatWindow;
