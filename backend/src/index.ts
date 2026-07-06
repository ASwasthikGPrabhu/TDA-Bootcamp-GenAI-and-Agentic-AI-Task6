import express from 'express';
import cors from 'cors';
import multer from 'multer';
import dotenv from 'dotenv';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { parseDocument } from './parser';
import { RecursiveCharacterTextSplitter } from './splitter';
import { FileVectorDb, DocumentMeta, Chunk } from './vectorDb';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

// Set up directory for the vector database
const dataDir = path.join(__dirname, '..', 'data');
const db = new FileVectorDb(dataDir);

// Configure multer for memory storage uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  }
});

app.use(cors());
app.use(express.json());

// Helper function to initialize Gemini AI client dynamically
function getGenAIClient(req: express.Request): GoogleGenAI {
  const apiKey = (req.headers['x-gemini-api-key'] as string) || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Google Gemini API Key is required. Please set it in the configuration panel.');
  }
  return new GoogleGenAI({ apiKey });
}

// Utility to generate embedding for a single query
async function embedQuery(ai: GoogleGenAI, text: string): Promise<number[]> {
  try {
    const result = await ai.models.embedContent({
      model: 'gemini-embedding-001',
      contents: text,
    });
    
    if (result.embeddings && result.embeddings.length > 0 && result.embeddings[0].values) {
      return result.embeddings[0].values;
    }
    // Fallback if SDK shape is slightly different
    if (result.embeddings && (result.embeddings[0] as any).values) {
       return (result.embeddings[0] as any).values;
    }
    if ((result as any).embedding && (result as any).embedding.values) {
      return (result as any).embedding.values;
    }
    throw new Error('Could not find values array in embedding response.');
  } catch (error: any) {
    console.error('Error generating query embedding:', error);
    throw new Error(`Embedding API call failed: ${error.message || error}`);
  }
}

// Utility to generate embeddings for multiple chunks in batches
async function embedChunks(ai: GoogleGenAI, texts: string[]): Promise<number[][]> {
  const embeddings: number[][] = [];
  const batchSize = 15; // Safe batch size for Gemini rate limits & payload constraints
  
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    try {
      const response = await ai.models.embedContent({
        model: 'gemini-embedding-001',
        contents: batch,
      });
      
      if (response.embeddings) {
        for (const emb of response.embeddings) {
          if (emb.values) {
            embeddings.push(emb.values);
          } else if ((emb as any).values) {
            embeddings.push((emb as any).values);
          }
        }
      }
    } catch (error: any) {
      console.error(`Error generating batch embeddings at index ${i}:`, error);
      throw new Error(`Failed embedding batch: ${error.message || error}`);
    }
  }
  
  if (embeddings.length !== texts.length) {
    throw new Error(`Embedding counts mismatch. Expected ${texts.length}, got ${embeddings.length}`);
  }
  
  return embeddings;
}

// Check configuration / health endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    hasEnvKey: !!process.env.GEMINI_API_KEY,
    databasePath: db.getDocuments().length
  });
});

// List documents
app.get('/api/documents', (req, res) => {
  try {
    const docs = db.getDocuments();
    res.json(docs);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Ingest / Upload Document
app.post('/api/documents/upload', upload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: 'No file was uploaded.' });
    }

    const ai = getGenAIClient(req);
    
    // Parse configuration params
    const chunkSize = parseInt(req.body.chunkSize as string) || 1000;
    const chunkOverlap = parseInt(req.body.chunkOverlap as string) || 200;

    console.log(`Starting ingestion of ${file.originalname} (${file.size} bytes). ChunkSize: ${chunkSize}, Overlap: ${chunkOverlap}`);

    // 1. Extract Text
    const fullText = await parseDocument(file.originalname, file.buffer);
    if (!fullText.trim()) {
      return res.status(400).json({ error: 'The uploaded file is empty or text could not be extracted.' });
    }

    // 2. Chunk Text
    const splitter = new RecursiveCharacterTextSplitter({ chunkSize, chunkOverlap });
    const textChunks = splitter.splitText(fullText);
    
    if (textChunks.length === 0) {
      return res.status(400).json({ error: 'No chunks could be extracted from this document.' });
    }

    console.log(`Split document into ${textChunks.length} chunks. Generating embeddings...`);

    // 3. Generate Embeddings for Chunks
    const chunkTexts = textChunks.map(c => c.content);
    const embeddings = await embedChunks(ai, chunkTexts);

    // 4. Save to Vector DB
    const documentId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const docMeta: DocumentMeta = {
      id: documentId,
      filename: file.originalname,
      fileSize: file.size,
      uploadDate: new Date().toISOString(),
      chunkCount: textChunks.length
    };

    const dbChunks: Chunk[] = textChunks.map((c, index) => ({
      id: `${documentId}-chunk-${index}`,
      documentId,
      filename: file.originalname,
      content: c.content,
      embedding: embeddings[index],
      startIndex: c.startIndex,
      endIndex: c.endIndex
    }));

    db.addDocument(docMeta, dbChunks);
    
    console.log(`Document Ingestion Successful: ${file.originalname}`);
    res.json(docMeta);
  } catch (error: any) {
    console.error('Ingestion failed:', error);
    res.status(500).json({ error: error.message || 'An unexpected error occurred during document ingestion.' });
  }
});

// Delete Document
app.delete('/api/documents/:id', (req, res) => {
  try {
    const { id } = req.params;
    db.deleteDocument(id);
    res.json({ message: 'Document deleted successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Query / RAG Retrieval + Generation
app.post('/api/query', async (req, res) => {
  try {
    const { query, topK = 5, systemPrompt, model = 'gemini-1.5-flash', temperature = 0.3, provider = 'gemini' } = req.body;
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Query string is required.' });
    }

    const ai = getGenAIClient(req);

    // 1. Get Query Embedding
    console.log(`Query: "${query}" - generating query embedding...`);
    const queryEmb = await embedQuery(ai, query);

    // 2. Retrieve Similar Chunks from Vector DB
    console.log(`Searching vector DB for top ${topK} matches...`);
    const matchedResults = db.search(queryEmb, topK);

    if (matchedResults.length === 0) {
      return res.json({
        response: 'There are no documents uploaded yet. Please upload files in the Knowledge Base first.',
        citations: []
      });
    }

    // 3. Construct Context and Prompt
    // We construct a clean structure for the LLM to understand citations
    const contextText = matchedResults
      .map((match, idx) => `[Source ${idx + 1}] file: "${match.chunk.filename}"\nContent:\n${match.chunk.content}`)
      .join('\n\n---\n\n');

    const defaultSysPrompt = 'You are a highly helpful and analytical RAG assistant. You must answer the user\'s question based strictly on the provided context. Do not make up facts. For each claim, cite the source file using a markdown format link such as [Source 1], [Source 2], etc. indicating where the facts were retrieved from.';
    const finalSysPrompt = systemPrompt || defaultSysPrompt;

    const userPrompt = `Context information is provided below:
---------------------
${contextText}
---------------------

Based on the context details above and nothing else, please answer the user's question. Provide accurate inline citations like [Source 1], [Source 2], etc. pointing to the sources where you retrieved information from.
If the question cannot be answered using the provided context, state: "I cannot find the answer in the provided documents."

User Question: ${query}`;

    let responseText = '';

    if (provider === 'groq') {
      const groqApiKey = (req.headers['x-groq-api-key'] as string) || process.env.GROQ_API_KEY;
      if (!groqApiKey) {
        return res.status(400).json({ error: 'Groq API Key is required. Please set it in the configuration panel.' });
      }

      console.log(`Sending prompt to Groq API (${model}). Temperature: ${temperature}...`);
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${groqApiKey}`
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: 'system', content: finalSysPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: temperature
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        console.error('Groq API Error:', errText);
        throw new Error(`Groq API returned error: ${response.status} - ${errText}`);
      }

      const groqData = await response.json() as any;
      responseText = groqData.choices?.[0]?.message?.content || 'No response from Groq model.';
    } else {
      console.log(`Sending prompt to Gemini API (${model}). Temperature: ${temperature}...`);
      
      // 4. Call Gemini LLM
      const chatResponse = await ai.models.generateContent({
        model: model,
        contents: userPrompt,
        config: {
          systemInstruction: finalSysPrompt,
          temperature: temperature,
        }
      });

      responseText = chatResponse.text || 'No response returned from the model.';
    }

    console.log('Query response generated successfully.');
    res.json({
      response: responseText,
      citations: matchedResults
    });
  } catch (error: any) {
    console.error('Query processing failed:', error);
    res.status(500).json({ error: error.message || 'An error occurred while answering your query.' });
  }
});

// Run server
app.listen(port, () => {
  console.log(`RAG Server running at http://localhost:${port}`);
});
