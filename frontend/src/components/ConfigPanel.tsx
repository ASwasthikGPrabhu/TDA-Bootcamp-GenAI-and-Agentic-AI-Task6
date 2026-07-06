import { useState } from 'react';
import { Settings, Eye, EyeOff, Key } from 'lucide-react';

interface ConfigPanelProps {
  apiKey: string;
  setApiKey: (val: string) => void;
  groqApiKey: string;
  setGroqApiKey: (val: string) => void;
  provider: string;
  setProvider: (val: string) => void;
  model: string;
  setModel: (val: string) => void;
  temperature: number;
  setTemperature: (val: number) => void;
  systemPrompt: string;
  setSystemPrompt: (val: string) => void;
  chunkSize: number;
  setChunkSize: (val: number) => void;
  chunkOverlap: number;
  setChunkOverlap: (val: number) => void;
  topK: number;
  setTopK: (val: number) => void;
}

const ConfigPanel: React.FC<ConfigPanelProps> = ({
  apiKey,
  setApiKey,
  groqApiKey,
  setGroqApiKey,
  provider,
  setProvider,
  model,
  setModel,
  temperature,
  setTemperature,
  systemPrompt,
  setSystemPrompt,
  chunkSize,
  setChunkSize,
  chunkOverlap,
  setChunkOverlap,
  topK,
  setTopK,
}) => {
  const [showKey, setShowKey] = useState<boolean>(false);
  const [showGroqKey, setShowGroqKey] = useState<boolean>(false);
  const [isOpen, setIsOpen] = useState<boolean>(true); // can toggle config view if needed

  return (
    <div className="glass-panel">
      <div className="panel-title" style={{ justifyContent: 'space-between', cursor: 'pointer' }} onClick={() => setIsOpen(!isOpen)}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Settings size={16} /> Configuration
        </span>
        <span style={{ fontSize: '10px', textTransform: 'none', opacity: 0.6 }}>
          {isOpen ? '[ Hide ]' : '[ Show ]'}
        </span>
      </div>

      {isOpen && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Gemini API Key Input (Always required for embedding!) */}
          <div className="input-group">
            <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Key size={10} /> Gemini API Key (Required)
            </label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type={showKey ? 'text' : 'password'}
                className="text-input"
                style={{ width: '100%', paddingRight: '36px' }}
                placeholder="AIzaSy... (for document embedding)"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                style={{
                  position: 'absolute',
                  right: '8px',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>
              Needed to generate vector embeddings. Get at <a href="https://aistudio.google.com/" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)', textDecoration: 'none' }}>AI Studio</a>.
            </span>
          </div>

          {/* LLM Provider Selection */}
          <div className="input-group">
            <label className="input-label">LLM Provider</label>
            <select
              className="select-input"
              value={provider}
              onChange={(e) => {
                const newProvider = e.target.value;
                setProvider(newProvider);
                // Set default model based on provider
                if (newProvider === 'groq') {
                  setModel('llama-3.3-70b-versatile');
                } else {
                  setModel('gemini-1.5-flash');
                }
              }}
            >
              <option value="gemini">Google Gemini (Default)</option>
              <option value="groq">Groq (Ultra-Fast & Free)</option>
            </select>
          </div>

          {/* Groq API Key (Only if Groq selected) */}
          {provider === 'groq' && (
            <div className="input-group">
              <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Key size={10} /> Groq API Key
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  type={showGroqKey ? 'text' : 'password'}
                  className="text-input"
                  style={{ width: '100%', paddingRight: '36px' }}
                  placeholder="gsk_..."
                  value={groqApiKey}
                  onChange={(e) => setGroqApiKey(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowGroqKey(!showGroqKey)}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  {showGroqKey ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>
                Get a free key from <a href="https://console.groq.com/" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)', textDecoration: 'none' }}>Groq Console</a>.
              </span>
            </div>
          )}

          {/* Model selection */}
          <div className="input-group">
            <label className="input-label">LLM Model</label>
            <select
              className="select-input"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            >
              {provider === 'gemini' ? (
                <>
                  <option value="gemini-1.5-flash">gemini-1.5-flash (Low Quota Use)</option>
                  <option value="gemini-2.0-flash">gemini-2.0-flash (Fast)</option>
                  <option value="gemini-2.5-flash">gemini-2.5-flash (Standard)</option>
                  <option value="gemini-1.5-pro">gemini-1.5-pro (Analytical)</option>
                </>
              ) : (
                <>
                  <option value="llama-3.3-70b-versatile">llama-3.3-70b-versatile (Smart)</option>
                  <option value="llama-3.1-8b-instant">llama-3.1-8b-instant (Fastest)</option>
                  <option value="mixtral-8x7b-32768">mixtral-8x7b-32768 (High Context)</option>
                  <option value="gemma2-9b-it">gemma2-9b-it (Google Gemma 2)</option>
                </>
              )}
            </select>
          </div>

          {/* Slider Parameters */}
          <div className="input-group">
            <div className="range-container">
              <label className="input-label">Temperature: {temperature}</label>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              className="range-slider"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
            />
          </div>

          {/* Chunk Sizes */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div className="input-group">
              <label className="input-label" style={{ fontSize: '9px' }}>Chunk Size</label>
              <input
                type="number"
                className="text-input"
                min="100"
                max="5000"
                step="100"
                value={chunkSize}
                onChange={(e) => setChunkSize(parseInt(e.target.value) || 1000)}
              />
            </div>
            <div className="input-group">
              <label className="input-label" style={{ fontSize: '9px' }}>Overlap</label>
              <input
                type="number"
                className="text-input"
                min="0"
                max="1000"
                step="50"
                value={chunkOverlap}
                onChange={(e) => setChunkOverlap(parseInt(e.target.value) || 0)}
              />
            </div>
          </div>

          {/* Top K */}
          <div className="input-group">
            <div className="range-container">
              <label className="input-label">Retrieve Sources (Top K): {topK}</label>
            </div>
            <input
              type="range"
              min="1"
              max="15"
              step="1"
              className="range-slider"
              value={topK}
              onChange={(e) => setTopK(parseInt(e.target.value))}
            />
          </div>

          {/* System Prompt Customization */}
          <div className="input-group">
            <label className="input-label">Custom Instructions (Optional)</label>
            <textarea
              className="text-input"
              rows={2}
              style={{ resize: 'none', fontSize: '11px', fontFamily: 'var(--font-body)' }}
              placeholder="e.g. You are a financial analyst. Summarize clearly..."
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ConfigPanel;
