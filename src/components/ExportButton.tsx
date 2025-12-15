import React from 'react';
import { DataRow } from '../types';

interface ExportButtonProps {
  data: DataRow[];
}

const ExportButton: React.FC<ExportButtonProps> = ({ data }) => {
  const handleExport = () => {
    if (data.length === 0) {
      alert('No data to export');
      return;
    }

    try {
      // Convert each data row to JSON string, then join with newlines
      const jsonlContent = data.map(row => {
        // Check if this was converted from the new format
        if (row._original) {
          // Export in new format with citations added
          const citations = row.msgs[3]?.qwen3_8b_citations?.citations || [];
          return JSON.stringify({
            ...row._original,
            annotations: {
              citations: citations
            }
          });
        }
        // Old format: export as-is (without internal fields)
        const { _original, _inputPositionMap, ...exportRow } = row;
        return JSON.stringify(exportRow);
      }).join('\n');
      
      // Create Blob object
      const blob = new Blob([jsonlContent], { type: 'application/jsonl' });
      
      // Create download link
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      
      // Set filename (using timestamp)
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      link.download = `annotated_data_${timestamp}.jsonl`;
      
      // Trigger download
      document.body.appendChild(link);
      link.click();
      
      // Cleanup
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      alert('Export successful!');
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed. Please try again.');
    }
  };

  return (
    <button
      onClick={handleExport}
      className="px-4 py-2 bg-green-500 text-white text-sm rounded hover:bg-green-600"
    >
      Export JSONL
    </button>
  );
};

export default ExportButton;