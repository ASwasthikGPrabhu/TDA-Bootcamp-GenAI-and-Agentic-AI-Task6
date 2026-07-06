import { RecursiveCharacterTextSplitter } from './splitter';
import { FileVectorDb, Chunk, DocumentMeta } from './vectorDb';
import path from 'path';
import fs from 'fs';

function runTests() {
  console.log('--- STARTING RAG SYSTEM VERIFICATION TESTS ---');

  // Test 1: Recursive Text Splitter
  console.log('\n[Test 1] Verifying Text Splitter...');
  const testText = `Introduction to Antigravity.
Antigravity is an agentic AI coding assistant designed by Google DeepMind.
It operates in Planning and Execution modes.

Section 1: Architecture.
The architecture consists of a primary planner and multiple specialized subagents.
This allows parallel processing of complex code modifications.`;

  const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 100, chunkOverlap: 20 });
  const chunks = splitter.splitText(testText);

  console.log(`Split text into ${chunks.length} chunks.`);
  chunks.forEach((c, idx) => {
    console.log(`Chunk ${idx + 1} (${c.content.length} chars, starts at ${c.startIndex}): "${c.content.replace(/\n/g, '\\n')}"`);
  });

  if (chunks.length < 2) {
    throw new Error('Splitter failed: Expected multiple chunks.');
  }
  console.log('✓ Text Splitter Test Passed');

  // Test 2: Cosine Similarity Matching in FileVectorDb
  console.log('\n[Test 2] Verifying Vector DB Cosine Similarity...');
  const tempDbDir = path.join(__dirname, '..', 'temp_test_data');
  const vectorDb = new FileVectorDb(tempDbDir);

  const mockDoc: DocumentMeta = {
    id: 'doc-1',
    filename: 'test.txt',
    fileSize: 100,
    uploadDate: new Date().toISOString(),
    chunkCount: 3
  };

  // We use 3D vectors to verify easily:
  // Chunk 1 is purely pointing along X-axis [1, 0, 0]
  // Chunk 2 is purely pointing along Y-axis [0, 1, 0]
  // Chunk 3 is diagonal between X and Y [0.707, 0.707, 0]
  const mockChunks: Chunk[] = [
    {
      id: 'chunk-1',
      documentId: 'doc-1',
      filename: 'test.txt',
      content: 'This chunk is about apples and fruits.',
      embedding: [1.0, 0.0, 0.0],
      startIndex: 0,
      endIndex: 30
    },
    {
      id: 'chunk-2',
      documentId: 'doc-1',
      filename: 'test.txt',
      content: 'This chunk is about cars and driving.',
      embedding: [0.0, 1.0, 0.0],
      startIndex: 31,
      endIndex: 60
    },
    {
      id: 'chunk-3',
      documentId: 'doc-1',
      filename: 'test.txt',
      content: 'This chunk covers both driving and eating fruit.',
      embedding: [0.7071, 0.7071, 0.0],
      startIndex: 61,
      endIndex: 100
    }
  ];

  vectorDb.addDocument(mockDoc, mockChunks);

  // Query 1: Vector matching X-axis closely [0.9, 0.1, 0.0]
  // Should return chunk-1 (similarity ~0.99) followed by chunk-3 (similarity ~0.7), and chunk-2 last
  console.log('Querying close to X-axis: [1, 0.1, 0]...');
  const searchResults1 = vectorDb.search([1.0, 0.1, 0.0], 3);
  searchResults1.forEach((res, i) => {
    console.log(`Match ${i + 1}: ${res.chunk.id} - Sim: ${res.similarity.toFixed(4)} - "${res.chunk.content}"`);
  });

  if (searchResults1[0].chunk.id !== 'chunk-1') {
    throw new Error(`Vector DB failed: Expected chunk-1 to be top match, got ${searchResults1[0].chunk.id}`);
  }
  if (searchResults1[1].chunk.id !== 'chunk-3') {
    throw new Error(`Vector DB failed: Expected chunk-3 to be second match, got ${searchResults1[1].chunk.id}`);
  }

  // Cleanup temp files
  try {
    const testDbFile = path.join(tempDbDir, 'db.json');
    if (fs.existsSync(testDbFile)) {
      fs.unlinkSync(testDbFile);
    }
    if (fs.existsSync(tempDbDir)) {
      fs.rmdirSync(tempDbDir);
    }
  } catch (e) {
    console.error('Error cleaning up test directory:', e);
  }

  console.log('✓ Vector DB Similarity Search Test Passed');
  console.log('\n--- ALL RAG ENGINE TESTS PASSED SUCCESSFULLY ---');
}

try {
  runTests();
  process.exit(0);
} catch (error) {
  console.error('Test run failed:', error);
  process.exit(1);
}
