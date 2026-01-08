import React, { useRef } from 'react';
import { DataRow, PositionMapEntry, InputPositionMap } from '../types';
import { parseSourceLocator, formatOutputPath } from '../utils/jsonPathUtils';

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

interface FormatResult {
  text: string;
  positionMap: InputPositionMap;
}

// Format input_data object into readable text with position mapping
const formatInputDataWithMapping = (inputData: Record<string, any>): FormatResult => {
  const entries: PositionMapEntry[] = [];
  let currentPosition = 0;
  const parts: string[] = [];

  const appendText = (text: string) => {
    parts.push(text);
    currentPosition += text.length;
  };

  const appendFieldValue = (jsonPath: string, value: string) => {
    const fieldStartInDisplay = currentPosition;
    appendText(value);
    const fieldEndInDisplay = currentPosition;

    entries.push({
      jsonPath,
      fieldStartInDisplay,
      fieldEndInDisplay,
      originalValue: value
    });
  };

  for (const [key, value] of Object.entries(inputData)) {
    // Parse the key to determine if it's a JSONPath expression
    const locator = parseSourceLocator(key);

    // Extract section name from key (e.g., "$.opdNote[0]" -> "OPD Note")
    const sectionName = key
      .replace(/^\$\./, '')
      .replace(/\[\*?\d*,?\d*\]$/, '')
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim();

    if (Array.isArray(value) && value.length > 0) {
      for (let itemIndex = 0; itemIndex < value.length; itemIndex++) {
        const item = value[itemIndex];
        if (typeof item === 'object' && item !== null) {
          // Add section header
          if (parts.length > 0) {
            appendText('\n');
          }
          appendText(`=== ${sectionName} ===`);

          for (const [fieldKey, fieldValue] of Object.entries(item)) {
            if (fieldValue && typeof fieldValue === 'string' && fieldValue.trim()) {
              const fieldName = fieldKey
                .replace(/([A-Z])/g, ' $1')
                .replace(/^./, str => str.toUpperCase())
                .trim();

              // Build JSONPath for this field using SourceLocator
              const jsonPath = formatOutputPath(locator, key, itemIndex, fieldKey, true);

              appendText(`\n\n[${fieldName}]\n`);
              appendFieldValue(jsonPath, fieldValue);

            } else if (fieldValue && typeof fieldValue === 'object' && !Array.isArray(fieldValue)) {
              // Handle nested objects like reviewOfSystems or physicalExamination
              const fieldName = fieldKey
                .replace(/([A-Z])/g, ' $1')
                .replace(/^./, str => str.toUpperCase())
                .trim();

              appendText(`\n\n[${fieldName}]`);

              for (const [subKey, subValue] of Object.entries(fieldValue as Record<string, any>)) {
                if (subValue && typeof subValue === 'string' && subValue.trim()) {
                  const subFieldName = subKey
                    .replace(/([A-Z])/g, ' $1')
                    .replace(/^./, str => str.toUpperCase())
                    .trim();

                  // Build JSONPath for nested field using SourceLocator
                  const jsonPath = formatOutputPath(locator, key, itemIndex, `${fieldKey}.${subKey}`, true);

                  appendText(`\n  ${subFieldName}: `);
                  appendFieldValue(jsonPath, subValue);
                }
              }
            }
          }
        }
      }
    }
  }

  return {
    text: parts.join(''),
    positionMap: { entries }
  };
};

// Check if data is in the new format (has input_data and generated_response)
const isNewFormat = (json: any): boolean => {
  return json.input_data !== undefined && json.generated_response !== undefined;
};

// Convert new format to internal DataRow format
const convertNewFormatToDataRow = (json: any): DataRow => {
  const { text: inputText, positionMap } = formatInputDataWithMapping(json.input_data);
  const outputText = json.generated_response || '';

  // Load existing annotations if present
  const existingCitations = json.annotations?.citations || [];

  // Extract instruction and inst_name if present
  const instruction = json.instruction ? decodeUnicodeEscapes(json.instruction) : undefined;
  const instName = json.inst_name ? decodeUnicodeEscapes(json.inst_name) : undefined;

  return {
    msgs: [
      { role: 'system', content: '' },
      { role: 'user', content: decodeUnicodeEscapes(inputText) },
      { role: 'assistant', content: decodeUnicodeEscapes(outputText) },
      { qwen3_8b_citations: { citations: existingCitations } }
    ],
    _original: json, // Keep original data for export
    _inputPositionMap: positionMap, // Store position mapping for resolving selections
    _instruction: instruction, // Store instruction for display
    _instName: instName // Store instruction name for display
  };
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

          // Check if this is the new format
          if (isNewFormat(json)) {
            const converted = convertNewFormatToDataRow(json);
            parsedData.push(converted);
            continue;
          }

          // Old format: Validate data format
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