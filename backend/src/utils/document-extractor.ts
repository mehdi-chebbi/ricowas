import fs from 'fs/promises';
import path from 'path';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';

/**
 * Extract text content from a file (PDF or Word .docx).
 * Returns empty string for unsupported file types or on error.
 */
export async function extractText(filePath: string): Promise<string> {
  try {
    const ext = path.extname(filePath).toLowerCase();

    if (ext === '.pdf') {
      const buf = await fs.readFile(filePath);
      const parser = new PDFParse({ data: buf });
      const result = await parser.getText();
      const text = result.pages.map((p: { text: string }) => p.text).join('\n');
      await parser.destroy();
      return text.trim();
    }

    if (ext === '.docx') {
      const buf = await fs.readFile(filePath);
      const result = await mammoth.extractRawText({ buffer: buf });
      return (result.value || '').trim();
    }

    // Unsupported file type
    console.warn(`[DocumentExtractor] Unsupported file type: ${ext}`);
    return '';
  } catch (err) {
    console.warn(`[DocumentExtractor] Failed to extract text from ${filePath}:`, err);
    return '';
  }
}