import React, { useRef } from 'react';
import { DataRow } from '../types';

interface FileUploadProps {
  onFileUpload: (data: DataRow[]) => void;
}

// Decode Unicode escape sequences like \u5343\u79a7\u5149
const decodeUnicodeEscapes = (str: string): string => {
  try {
    // Replace Unicode escape sequences with actual characters
    return str.replace(/\\u([0-9a-fA-F]{4})/g, (match, code) => {
      return String.fromCharCode(parseInt(code, 16));
    });
  } catch (error) {
    console.warn('Failed to decode Unicode escapes:', error);
    return str;
  }
};

const FileUpload: React.FC<FileUploadProps> = ({ onFileUpload }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.jsonl')) {
      alert('Please upload a .jsonl file');
      return;
    }

    try {
      const text = await file.text();
      const lines = text.trim().split('\n');
      const parsedData: DataRow[] = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        try {
          const json = JSON.parse(line);
          
          // Validate data format
          if (!json.msgs || !Array.isArray(json.msgs) || json.msgs.length < 3) {
            console.warn(`Invalid data format on line ${i + 1}, skipping`);
            continue;
          }
          
          // Decode Unicode escape sequences in content fields and citations
          const processedJson = { ...json };
          processedJson.msgs = json.msgs.map((msg: any) => {
            const processedMsg = { ...msg };
            
            // Decode content field
            if (msg && typeof msg.content === 'string') {
              processedMsg.content = decodeUnicodeEscapes(msg.content);
            }
            
            // Decode citation fields
            if (msg?.qwen3_8b_citations?.citations) {
              processedMsg.qwen3_8b_citations = {
                ...msg.qwen3_8b_citations,
                citations: msg.qwen3_8b_citations.citations.map((citation: any) => ({
                  ...citation,
                  statement_from_analysis: typeof citation.statement_from_analysis === 'string' 
                    ? decodeUnicodeEscapes(citation.statement_from_analysis) 
                    : citation.statement_from_analysis,
                  explanation: typeof citation.explanation === 'string'
                    ? decodeUnicodeEscapes(citation.explanation)
                    : citation.explanation,
                  cited_evidence_snippets: citation.cited_evidence_snippets?.map((snippet: any) => ({
                    ...snippet,
                    text: typeof snippet.text === 'string' 
                      ? decodeUnicodeEscapes(snippet.text) 
                      : snippet.text
                  })) || []
                }))
              };
            }
            
            return processedMsg;
          });
          
          parsedData.push(processedJson);
        } catch (error) {
          console.error(`Failed to parse line ${i + 1}:`, error);
        }
      }

      if (parsedData.length === 0) {
        alert('No valid data found in file');
        return;
      }

      onFileUpload(parsedData);
    } catch (error) {
      console.error('Failed to read file:', error);
      alert('Failed to read file. Please check file format.');
    }

    // Clear input to allow re-uploading the same file
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="bg-white p-8 rounded-lg shadow-md">
      <div className="text-center">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Upload JSONL File</h3>
        <div className="relative">
          <input
            ref={fileInputRef}
            type="file"
            accept=".jsonl"
            onChange={handleFileChange}
            className="hidden"
            id="file-upload"
          />
          <label
            htmlFor="file-upload"
            className="inline-flex items-center px-6 py-3 border border-gray-300 rounded-lg bg-blue-500 hover:bg-blue-600 text-sm font-medium text-white cursor-pointer transition-all"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            Choose File
          </label>
        </div>
        <p className="mt-4 text-sm text-gray-500">Select a JSONL file to start annotating</p>
      </div>
    </div>
  );
};

export default FileUpload;