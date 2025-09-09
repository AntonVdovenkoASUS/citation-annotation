import React, { useRef } from 'react';
import { DataRow } from '../types';

interface FileUploadProps {
  onFileUpload: (data: DataRow[]) => void;
}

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
          
          parsedData.push(json);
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
        <div>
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
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            Choose File
          </label>
        </div>
        <p className="mt-2 text-sm text-gray-500">Select a JSONL file to start annotating</p>
      </div>
    </div>
  );
};

export default FileUpload;