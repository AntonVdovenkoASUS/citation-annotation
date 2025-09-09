import React, { useState, useEffect } from 'react';
import { Citation, CitedEvidenceSnippet } from '../types';

interface CitationListProps {
  citations: Citation[];
  editingIndex: number | null;
  onEdit: (index: number) => void;
  onDelete: (index: number) => void;
  onSave: (citation: Citation) => void;
  selectedText: {
    input?: { start: number; end: number; text: string };
    output?: { start: number; end: number; text: string };
  };
  mode: 'browse' | 'edit' | 'select';
  onModeChange: (mode: 'browse' | 'edit' | 'select') => void;
}

const CitationList: React.FC<CitationListProps> = ({
  citations,
  editingIndex,
  onEdit,
  onDelete,
  onSave,
  selectedText,
  mode,
  onModeChange
}) => {
  const [editingCitation, setEditingCitation] = useState<Citation | null>(null);
  const [manualInput, setManualInput] = useState({
    outputStart: '',
    outputEnd: '',
    inputStart: '',
    inputEnd: ''
  });

  useEffect(() => {
    if (editingIndex !== null && citations[editingIndex]) {
      const citation = { ...citations[editingIndex] };
      setEditingCitation(citation);
      setManualInput({
        outputStart: citation.statement_start_index_in_analysis.toString(),
        outputEnd: citation.statement_end_index_in_analysis.toString(),
        inputStart: citation.cited_evidence_snippets[0]?.start_index_in_input?.toString() || '',
        inputEnd: citation.cited_evidence_snippets[0]?.end_index_in_input?.toString() || ''
      });
    } else {
      setEditingCitation(null);
    }
  }, [editingIndex, citations]);

  useEffect(() => {
    if (editingCitation && selectedText.output) {
      setEditingCitation(prev => prev ? {
        ...prev,
        statement_from_analysis: selectedText.output!.text,
        statement_start_index_in_analysis: selectedText.output!.start,
        statement_end_index_in_analysis: selectedText.output!.end
      } : null);
      setManualInput(prev => ({
        ...prev,
        outputStart: selectedText.output!.start.toString(),
        outputEnd: selectedText.output!.end.toString()
      }));
    }
  }, [selectedText.output, editingCitation]);

  useEffect(() => {
    if (editingCitation && selectedText.input) {
      const newSnippet: CitedEvidenceSnippet = {
        text: selectedText.input!.text,
        start_index_in_input: selectedText.input!.start,
        end_index_in_input: selectedText.input!.end,
        found_multiple_occurrences: false,
        occurrence_chosen: 0
      };
      
      setEditingCitation(prev => prev ? {
        ...prev,
        cited_evidence_snippets: [newSnippet]
      } : null);
      setManualInput(prev => ({
        ...prev,
        inputStart: selectedText.input!.start.toString(),
        inputEnd: selectedText.input!.end.toString()
      }));
    }
  }, [selectedText.input, editingCitation]);

  const handleManualInputChange = (field: string, value: string) => {
    setManualInput(prev => ({ ...prev, [field]: value }));
    
    if (!editingCitation) return;
    
    const num = parseInt(value) || 0;
    
    if (field === 'outputStart') {
      setEditingCitation(prev => prev ? {
        ...prev,
        statement_start_index_in_analysis: num
      } : null);
    } else if (field === 'outputEnd') {
      setEditingCitation(prev => prev ? {
        ...prev,
        statement_end_index_in_analysis: num
      } : null);
    } else if (field === 'inputStart' || field === 'inputEnd') {
      const snippet = editingCitation.cited_evidence_snippets[0] || {
        text: '',
        start_index_in_input: 0,
        end_index_in_input: 0,
        found_multiple_occurrences: false,
        occurrence_chosen: 0
      };
      
      if (field === 'inputStart') {
        snippet.start_index_in_input = num;
      } else {
        snippet.end_index_in_input = num;
      }
      
      setEditingCitation(prev => prev ? {
        ...prev,
        cited_evidence_snippets: [snippet]
      } : null);
    }
  };

  const handleSave = () => {
    if (editingCitation) {
      onSave(editingCitation);
      onModeChange('browse');
    }
  };

  const handleCancel = () => {
    setEditingCitation(null);
    onEdit(-1);
    onModeChange('browse');
  };

  const colors = ['bg-yellow-200', 'bg-green-200', 'bg-blue-200', 'bg-pink-200', 'bg-purple-200'];

  return (
    <div className="space-y-2 max-h-48 overflow-y-auto">
      {citations.length === 0 ? (
        <p className="text-sm text-gray-500">No citations yet</p>
      ) : (
        citations.map((citation, index) => {
          const isEditing = editingIndex === index;
          const color = colors[index % colors.length];
          
          if (isEditing && editingCitation) {
            return (
              <div key={index} className="border border-blue-500 rounded p-3 bg-blue-50">
                <div className="space-y-2">
                  <div className="text-sm font-medium text-gray-700">Edit Citation #{index + 1}</div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">Output Start</label>
                      <input
                        type="number"
                        value={manualInput.outputStart}
                        onChange={(e) => handleManualInputChange('outputStart', e.target.value)}
                        className="w-full px-2 py-1 text-sm border rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">Output End</label>
                      <input
                        type="number"
                        value={manualInput.outputEnd}
                        onChange={(e) => handleManualInputChange('outputEnd', e.target.value)}
                        className="w-full px-2 py-1 text-sm border rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">Input Start</label>
                      <input
                        type="number"
                        value={manualInput.inputStart}
                        onChange={(e) => handleManualInputChange('inputStart', e.target.value)}
                        className="w-full px-2 py-1 text-sm border rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">Input End</label>
                      <input
                        type="number"
                        value={manualInput.inputEnd}
                        onChange={(e) => handleManualInputChange('inputEnd', e.target.value)}
                        className="w-full px-2 py-1 text-sm border rounded"
                      />
                    </div>
                  </div>
                  
                  <div className="text-xs text-gray-600">
                    Tip: You can drag to select text or manually input index positions
                  </div>
                  
                  <div className="flex space-x-2 pt-2">
                    <button
                      onClick={handleSave}
                      className="px-3 py-1 text-sm bg-green-500 text-white rounded hover:bg-green-600"
                    >
                      Save
                    </button>
                    <button
                      onClick={handleCancel}
                      className="px-3 py-1 text-sm bg-gray-500 text-white rounded hover:bg-gray-600"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            );
          }
          
          return (
            <div key={index} className={`border rounded p-2 ${color} ${color.replace('bg-', 'border-')}`}>
              <div className="flex items-start justify-between">
                <div className="flex-1 text-sm">
                  <div className="font-medium">Citation #{index + 1}</div>
                  <div className="text-xs text-gray-600 mt-1">
                    <div>Statement [{citation.statement_start_index_in_analysis}:{citation.statement_end_index_in_analysis}]: 
                      <span className="italic"> {citation.statement_from_analysis.substring(0, 50)}...</span>
                    </div>
                    {citation.cited_evidence_snippets.map((snippet, i) => (
                      <div key={i} className="mt-1">
                        Evidence [{snippet.start_index_in_input}:{snippet.end_index_in_input}]: 
                        <span className="italic"> {snippet.text.substring(0, 50)}...</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex space-x-1 ml-2">
                  <button
                    onClick={() => onEdit(index)}
                    className="px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => onDelete(index)}
                    className="px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};

export default CitationList;