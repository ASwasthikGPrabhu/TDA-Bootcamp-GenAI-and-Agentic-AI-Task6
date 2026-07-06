import React, { useRef, useState } from 'react';
import { Database, UploadCloud, Trash2, FileText, Loader2 } from 'lucide-react';
import { DocumentMeta } from '../App';

interface DocManagerProps {
  documents: DocumentMeta[];
  isUploading: boolean;
  onUpload: (file: File) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const DocManager: React.FC<DocManagerProps> = ({
  documents,
  isUploading,
  onUpload,
  onDelete,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // File size formatter utility
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  // Date formatter utility
  const formatDate = (dateString: string): string => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString(undefined, { 
        month: 'short', 
        day: 'numeric', 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    } catch {
      return dateString;
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onUpload(files[0]);
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      onUpload(files[0]);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="glass-panel" style={{ display: 'flex', flex: '1', flexDirection: 'column', minHeight: '300px' }}>
      <div className="panel-title">
        <Database size={16} /> Knowledge Base
      </div>

      {/* Drag & Drop Upload Zone */}
      <div 
        className={`upload-zone ${isDragging ? 'dragging' : ''}`}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={triggerFileInput}
        style={{ marginBottom: '16px' }}
      >
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileChange} 
          style={{ display: 'none' }}
          accept=".pdf,.docx,.txt,.md,.markdown,.json,.csv"
          disabled={isUploading}
        />
        {isUploading ? (
          <>
            <Loader2 size={32} className="upload-icon" style={{ animation: 'spin 1s linear infinite' }} />
            <span className="upload-text" style={{ fontWeight: 500 }}>Processing Document...</span>
            <span className="upload-subtext">Parsing, chunking, and embedding</span>
          </>
        ) : (
          <>
            <UploadCloud size={32} className="upload-icon" />
            <span className="upload-text">
              Drag & drop or <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>browse</span>
            </span>
            <span className="upload-subtext">PDF, DOCX, TXT, MD up to 10MB</span>
          </>
        )}
      </div>

      {/* Active Indexed Documents Title */}
      <div className="panel-title" style={{ fontSize: '11px', marginBottom: '8px' }}>
        Indexed Files ({documents.length})
      </div>

      {/* List of Documents */}
      <div className="doc-list" style={{ flex: 1 }}>
        {documents.length === 0 ? (
          <div style={{
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            justifyContent: 'center', 
            height: '100px',
            color: 'var(--text-muted)',
            fontSize: '12px'
          }}>
            <FileText size={20} style={{ marginBottom: '6px', opacity: 0.5 }} />
            No documents uploaded yet
          </div>
        ) : (
          documents.map(doc => (
            <div key={doc.id} className="doc-card">
              <div className="doc-info">
                <span className="doc-name" title={doc.filename}>{doc.filename}</span>
                <span className="doc-stats">
                  <span>{formatBytes(doc.fileSize)}</span>
                  <span>•</span>
                  <span>{doc.chunkCount} chunks</span>
                  <span>•</span>
                  <span>{formatDate(doc.uploadDate)}</span>
                </span>
              </div>
              <button 
                className="delete-btn"
                title="Remove from database"
                onClick={() => onDelete(doc.id)}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))
        )}
      </div>
      
      {/* Styles for spinner animation */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default DocManager;
export {};
