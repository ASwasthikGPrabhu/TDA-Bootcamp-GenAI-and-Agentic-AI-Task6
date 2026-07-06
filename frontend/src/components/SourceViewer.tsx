import React, { useEffect, useRef } from 'react';
import { BookOpen, X, Award, FileText } from 'lucide-react';
import { SearchResult } from '../App';

interface SourceViewerProps {
  isOpen: boolean;
  citations: SearchResult[];
  highlightedId: string | null;
  onClose: () => void;
}

const SourceViewer: React.FC<SourceViewerProps> = ({
  isOpen,
  citations,
  highlightedId,
  onClose,
}) => {
  const containerRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});

  // Auto-scroll highlighted citation card into view
  useEffect(() => {
    if (highlightedId && containerRefs.current[highlightedId]) {
      containerRefs.current[highlightedId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [highlightedId]);

  if (!isOpen) return null;

  return (
    <aside className="sources-sidebar">
      <div className="sources-header">
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px' }}>
          <BookOpen size={16} style={{ color: 'var(--accent-primary)' }} /> Grounding Sources
        </h3>
        <button className="close-sources-btn" onClick={onClose} title="Close Panel">
          <X size={16} />
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', flex: 1, paddingRight: '2px' }}>
        {citations.length === 0 ? (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '150px',
            color: 'var(--text-muted)',
            fontSize: '12px',
            textAlign: 'center'
          }}>
            <FileText size={24} style={{ marginBottom: '8px', opacity: 0.4 }} />
            No citations retrieved for this message.
          </div>
        ) : (
          citations.map((citation, index) => {
            const { chunk, similarity } = citation;
            const matchPercentage = Math.round(similarity * 100);
            const isHighlighted = highlightedId === chunk.id;

            return (
              <div
                key={chunk.id}
                ref={el => (containerRefs.current[chunk.id] = el)}
                className={`source-item ${isHighlighted ? 'highlighted' : ''}`}
              >
                {/* Header info */}
                <div className="source-meta">
                  <span className="source-badge">
                    <span>#{index + 1}</span>
                  </span>
                  <span className="source-badge score">
                    <Award size={10} style={{ marginRight: '2px' }} />
                    <span>{matchPercentage}% Match</span>
                  </span>
                </div>

                {/* File title */}
                <div className="source-filename" title={chunk.filename}>
                  {chunk.filename}
                </div>

                {/* Character Range details */}
                <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                  Offsets: Chars {chunk.startIndex} - {chunk.endIndex}
                </div>

                {/* Extracted snippet */}
                <div className="source-content">
                  {chunk.content}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};

export default SourceViewer;
