export interface TextChunk {
  content: string;
  startIndex: number;
  endIndex: number;
}

export class RecursiveCharacterTextSplitter {
  private chunkSize: number;
  private chunkOverlap: number;
  private separators: string[];

  constructor(options: { chunkSize?: number; chunkOverlap?: number; separators?: string[] } = {}) {
    this.chunkSize = options.chunkSize ?? 1000;
    this.chunkOverlap = options.chunkOverlap ?? 200;
    this.separators = options.separators ?? ['\n\n', '\n', ' ', ''];
    
    if (this.chunkOverlap >= this.chunkSize) {
      throw new Error('Chunk overlap cannot be greater than or equal to chunk size.');
    }
  }

  /**
   * Splits a document into text chunks based on the configured size and overlap.
   */
  splitText(text: string): TextChunk[] {
    const splits = this.split(text, this.separators);
    return this.mergeSplits(splits, text);
  }

  private split(text: string, separators: string[]): string[] {
    if (text.length <= this.chunkSize || separators.length === 0) {
      return [text];
    }

    const separator = separators[0];
    const nextSeparators = separators.slice(1);

    // Split text by the current separator
    let parts: string[];
    if (separator === '') {
      parts = Array.from(text);
    } else {
      parts = text.split(separator);
    }

    const finalSplits: string[] = [];
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      // Re-attach the separator if it was not an empty string and not the last element
      const adjustedPart = separator !== '' && i < parts.length - 1 ? part + separator : part;
      
      if (adjustedPart.length <= this.chunkSize) {
        if (adjustedPart.length > 0) {
          finalSplits.push(adjustedPart);
        }
      } else {
        // Recursively split the part using subsequent separators
        const subSplits = this.split(adjustedPart, nextSeparators);
        finalSplits.push(...subSplits);
      }
    }

    return finalSplits;
  }

  private mergeSplits(splits: string[], originalText: string): TextChunk[] {
    const chunks: TextChunk[] = [];
    let currentChunkDocs: string[] = [];
    let currentLen = 0;
    
    // Track original character positions
    let currentSearchIndex = 0;

    for (const split of splits) {
      const splitLen = split.length;

      if (currentLen + splitLen > this.chunkSize) {
        if (currentChunkDocs.length > 0) {
          // Commit current chunk
          const content = currentChunkDocs.join('');
          const startIndex = originalText.indexOf(content, currentSearchIndex);
          if (startIndex !== -1) {
            chunks.push({
              content,
              startIndex,
              endIndex: startIndex + content.length
            });
            // Update search index to prevent matching previous occurrences
            currentSearchIndex = startIndex + 1;
          } else {
            // Fallback if index matching fails (e.g. whitespace differences)
            chunks.push({
              content,
              startIndex: currentSearchIndex,
              endIndex: currentSearchIndex + content.length
            });
          }

          // Compute overlap
          // Keep items from the end of currentChunkDocs that sum up to <= overlap
          let overlapDocs: string[] = [];
          let overlapLen = 0;
          for (let i = currentChunkDocs.length - 1; i >= 0; i--) {
            const doc = currentChunkDocs[i];
            if (overlapLen + doc.length <= this.chunkOverlap) {
              overlapDocs.unshift(doc);
              overlapLen += doc.length;
            } else {
              break;
            }
          }
          currentChunkDocs = overlapDocs;
          currentLen = overlapLen;
        }
      }

      currentChunkDocs.push(split);
      currentLen += splitLen;
    }

    // Add remaining chunk
    if (currentChunkDocs.length > 0) {
      const content = currentChunkDocs.join('');
      const startIndex = originalText.indexOf(content, currentSearchIndex);
      chunks.push({
        content,
        startIndex: startIndex !== -1 ? startIndex : currentSearchIndex,
        endIndex: (startIndex !== -1 ? startIndex : currentSearchIndex) + content.length
      });
    }

    return chunks;
  }
}
