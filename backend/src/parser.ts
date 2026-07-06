import pdf from 'pdf-parse';
import mammoth from 'mammoth';

export async function parsePdf(buffer: Buffer): Promise<string> {
  try {
    const data = await pdf(buffer);
    return data.text || '';
  } catch (error) {
    console.error('Error parsing PDF:', error);
    throw new Error('Failed to parse PDF document.');
  }
}

export async function parseDocx(buffer: Buffer): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    return result.value || '';
  } catch (error) {
    console.error('Error parsing DOCX:', error);
    throw new Error('Failed to parse Word document.');
  }
}

export function parseText(buffer: Buffer): string {
  try {
    return buffer.toString('utf-8');
  } catch (error) {
    console.error('Error parsing plain text:', error);
    throw new Error('Failed to parse text document.');
  }
}

export async function parseDocument(filename: string, buffer: Buffer): Promise<string> {
  const extension = filename.split('.').pop()?.toLowerCase();
  
  switch (extension) {
    case 'pdf':
      return parsePdf(buffer);
    case 'docx':
      return parseDocx(buffer);
    case 'txt':
    case 'md':
    case 'markdown':
    case 'json':
    case 'csv':
      return parseText(buffer);
    default:
      // Try parsing as raw text if unknown, just in case
      try {
        return parseText(buffer);
      } catch {
        throw new Error(`Unsupported file type: .${extension}`);
      }
  }
}
