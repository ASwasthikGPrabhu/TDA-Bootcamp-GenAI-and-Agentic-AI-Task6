import fs from 'fs';
import path from 'path';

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
  embedding: number[];
  startIndex: number;
  endIndex: number;
}

export interface SearchResult {
  chunk: Omit<Chunk, 'embedding'>;
  similarity: number;
}

interface DatabaseSchema {
  documents: DocumentMeta[];
  chunks: Chunk[];
}

export class FileVectorDb {
  private dbPath: string;
  private documents: DocumentMeta[] = [];
  private chunks: Chunk[] = [];

  constructor(dbDir: string) {
    this.dbPath = path.join(dbDir, 'db.json');
    this.ensureDirectoryExists(dbDir);
    this.load();
  }

  private ensureDirectoryExists(dir: string) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  /**
   * Loads the database from disk.
   */
  load(): void {
    if (fs.existsSync(this.dbPath)) {
      try {
        const fileContent = fs.readFileSync(this.dbPath, 'utf-8');
        const data: DatabaseSchema = JSON.parse(fileContent);
        this.documents = data.documents || [];
        this.chunks = data.chunks || [];
        console.log(`Loaded vector DB with ${this.documents.length} documents and ${this.chunks.length} chunks.`);
      } catch (error) {
        console.error('Error loading database, initializing empty database:', error);
        this.documents = [];
        this.chunks = [];
      }
    } else {
      this.documents = [];
      this.chunks = [];
      this.save();
    }
  }

  /**
   * Saves the database to disk.
   */
  save(): void {
    try {
      const data: DatabaseSchema = {
        documents: this.documents,
        chunks: this.chunks
      };
      fs.writeFileSync(this.dbPath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (error) {
      console.error('Error saving database to disk:', error);
    }
  }

  /**
   * Adds a document and its text chunks with embeddings.
   */
  addDocument(doc: DocumentMeta, newChunks: Chunk[]): void {
    // Remove existing if duplicate ID
    this.deleteDocument(doc.id, false);

    this.documents.push(doc);
    this.chunks.push(...newChunks);
    this.save();
  }

  /**
   * Deletes a document and its chunks.
   */
  deleteDocument(docId: string, shouldSave = true): void {
    this.documents = this.documents.filter(d => d.id !== docId);
    this.chunks = this.chunks.filter(c => c.documentId !== docId);
    
    if (shouldSave) {
      this.save();
    }
  }

  /**
   * Lists all indexed documents.
   */
  getDocuments(): DocumentMeta[] {
    return this.documents;
  }

  /**
   * Finds chunks similar to the query embedding using Cosine Similarity.
   */
  search(queryEmbedding: number[], topK = 5): SearchResult[] {
    if (this.chunks.length === 0) return [];
    
    const results: SearchResult[] = this.chunks.map(chunk => {
      const similarity = this.cosineSimilarity(queryEmbedding, chunk.embedding);
      
      // Exclude embedding from the response to save bandwidth
      const { embedding, ...chunkWithoutEmbedding } = chunk;
      return {
        chunk: chunkWithoutEmbedding,
        similarity
      };
    });

    // Sort descending by similarity
    return results
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK);
  }

  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (vecA.length !== vecB.length) {
      // In case dimensional mismatch occurs, log and return 0
      return 0;
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}
