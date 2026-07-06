import { useState, useEffect } from 'react';
import { Sparkles, AlertTriangle } from 'lucide-react';
import DocManager from './components/DocManager';
import ConfigPanel from './components/ConfigPanel';
import ChatWindow from './components/ChatWindow';
import SourceViewer from './components/SourceViewer';

export interface DocumentMeta {
  id: string;
  filename: string;
  fileSize: number;
  uploadDate: string;
  chunkCount: number;
}

export interface Chunk {
  id: string;
  documentId: string;
  filename: string;
  content: string;
  startIndex: number;
  endIndex: number;
}

export interface SearchResult {
  chunk: Chunk;
  similarity: number;
}

export interface Message {
  id: string;
  role: 'user' | 'bot';
  text: string;
  citations?: SearchResult[];
  isLoading?: boolean;
  timestamp: Date;
}

function App() {
  // App Config States
  const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem('gemini_api_key') || '');
  const [groqApiKey, setGroqApiKey] = useState<string>(() => localStorage.getItem('groq_api_key') || '');
  const [provider, setProvider] = useState<string>(() => localStorage.getItem('llm_provider') || 'gemini');
  const [model, setModel] = useState<string>(() => localStorage.getItem('llm_provider') === 'groq' ? 'llama-3.3-70b-versatile' : 'gemini-1.5-flash');
  const [temperature, setTemperature] = useState<number>(0.3);
  const [systemPrompt, setSystemPrompt] = useState<string>('');
  
  // Ingestion Config States
  const [chunkSize, setChunkSize] = useState<number>(1000);
  const [chunkOverlap, setChunkOverlap] = useState<number>(200);
  
  // Retrieval Config States
  const [topK, setTopK] = useState<number>(5);

  // Data States
  const [documents, setDocuments] = useState<DocumentMeta[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // UI Selection States
  const [selectedCitations, setSelectedCitations] = useState<SearchResult[]>([]);
  const [highlightedCitationId, setHighlightedCitationId] = useState<string | null>(null);
  const [showSourcesPanel, setShowSourcesPanel] = useState<boolean>(false);

  // Sync API Keys and Provider to Local Storage
  useEffect(() => {
    localStorage.setItem('gemini_api_key', apiKey);
  }, [apiKey]);

  useEffect(() => {
    localStorage.setItem('groq_api_key', groqApiKey);
  }, [groqApiKey]);

  useEffect(() => {
    localStorage.setItem('llm_provider', provider);
  }, [provider]);

  // Fetch documents on load
  useEffect(() => {
    fetchDocuments();
  }, []);

  const fetchDocuments = async () => {
    try {
      const res = await fetch('/api/documents');
      if (res.ok) {
        const data = await res.json();
        setDocuments(data);
      } else {
        const err = await res.json();
        console.error('Failed to fetch documents:', err.error);
      }
    } catch (e) {
      console.error('Network error fetching documents:', e);
    }
  };

  const handleUpload = async (file: File) => {
    if (!apiKey) {
      setErrorMsg('Please configure your Gemini API Key first. It is required for text embedding.');
      return;
    }
    setErrorMsg(null);
    setIsUploading(true);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('chunkSize', chunkSize.toString());
    formData.append('chunkOverlap', chunkOverlap.toString());

    try {
      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        headers: {
          'x-gemini-api-key': apiKey,
        },
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to upload document');
      }

      await fetchDocuments();
    } catch (e: any) {
      console.error(e);
      setErrorMsg(e.message || 'Upload error occurred.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (docId: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/documents/${docId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to delete document');
      }
      // If the deleted document was part of the active search viewer, clear it
      setSelectedCitations([]);
      setShowSourcesPanel(false);
      await fetchDocuments();
    } catch (e: any) {
      setErrorMsg(e.message || 'Deletion failed.');
    }
  };

  const handleQuery = async (queryText: string) => {
    if (!apiKey) {
      setErrorMsg('Please configure your Gemini API Key in the settings first. It is required for text embedding.');
      return;
    }
    if (provider === 'groq' && !groqApiKey) {
      setErrorMsg('Please configure your Groq API Key in the settings first.');
      return;
    }
    setErrorMsg(null);

    // 1. Add User Message
    const userMsgId = `${Date.now()}-user`;
    const userMessage: Message = {
      id: userMsgId,
      role: 'user',
      text: queryText,
      timestamp: new Date()
    };

    // 2. Add Loading Bot Message
    const botMsgId = `${Date.now()}-bot`;
    const botPlaceholderMessage: Message = {
      id: botMsgId,
      role: 'bot',
      text: '',
      timestamp: new Date(),
      isLoading: true
    };

    setMessages(prev => [...prev, userMessage, botPlaceholderMessage]);

    try {
      const res = await fetch('/api/query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': apiKey,
          'x-groq-api-key': groqApiKey
        },
        body: JSON.stringify({
          query: queryText,
          topK,
          systemPrompt,
          model,
          temperature,
          provider
        })
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to get answer from server');
      }

      const data = await res.json();

      // 3. Update Bot Message with response & citations
      setMessages(prev => 
        prev.map(m => 
          m.id === botMsgId 
            ? { 
                ...m, 
                text: data.response, 
                citations: data.citations, 
                isLoading: false 
              } 
            : m
        )
      );

      // Auto display sources panel if response has matching sources
      if (data.citations && data.citations.length > 0) {
        setSelectedCitations(data.citations);
        setShowSourcesPanel(true);
      }
    } catch (e: any) {
      console.error(e);
      setErrorMsg(e.message || 'Query error occurred.');
      // Remove loading state on error
      setMessages(prev => 
        prev.map(m => 
          m.id === botMsgId 
            ? { 
                ...m, 
                text: `Error: ${e.message || 'Could not reach server'}`, 
                isLoading: false 
              } 
            : m
        )
      );
    }
  };

  const handleCitationClick = (citations: SearchResult[], citationIndex: number) => {
    setSelectedCitations(citations);
    const targetCitation = citations[citationIndex];
    if (targetCitation) {
      setHighlightedCitationId(targetCitation.chunk.id);
    }
    setShowSourcesPanel(true);
  };

  return (
    <div className={`app-container ${showSourcesPanel ? 'show-sources' : ''}`}>
      {/* Sidebar: Config and Doc List */}
      <aside className="sidebar">
        <div className="logo-section">
          <div className="logo-icon">
            <Sparkles size={20} />
          </div>
          <span className="logo-text">AeroRAG</span>
        </div>

        {errorMsg && (
          <div className="warning-container">
            <AlertTriangle size={16} className="warning-icon" />
            <span>{errorMsg}</span>
          </div>
        )}

        <ConfigPanel 
          apiKey={apiKey}
          setApiKey={setApiKey}
          groqApiKey={groqApiKey}
          setGroqApiKey={setGroqApiKey}
          provider={provider}
          setProvider={setProvider}
          model={model}
          setModel={setModel}
          temperature={temperature}
          setTemperature={setTemperature}
          systemPrompt={systemPrompt}
          setSystemPrompt={setSystemPrompt}
          chunkSize={chunkSize}
          setChunkSize={setChunkSize}
          chunkOverlap={chunkOverlap}
          setChunkOverlap={setChunkOverlap}
          topK={topK}
          setTopK={setTopK}
        />

        <DocManager 
          documents={documents}
          isUploading={isUploading}
          onUpload={handleUpload}
          onDelete={handleDelete}
        />
      </aside>

      {/* Main Chat Column */}
      <ChatWindow 
        messages={messages}
        onSendQuery={handleQuery}
        apiKeyConfigured={!!apiKey && (provider !== 'groq' || !!groqApiKey)}
        documentsIndexed={documents.length > 0}
        onCitationClick={handleCitationClick}
      />

      {/* Citations Column */}
      <SourceViewer 
        isOpen={showSourcesPanel}
        citations={selectedCitations}
        highlightedId={highlightedCitationId}
        onClose={() => setShowSourcesPanel(false)}
      />
    </div>
  );
}

export default App;
