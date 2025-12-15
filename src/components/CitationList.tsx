import React, { useState, useEffect } from 'react';
import { Citation, CitedEvidenceSnippet, SelectedTextInfo } from '../types';

interface CitationListProps {
  citations: Citation[];
  editingIndex: number | null;
  editingEvidenceIndex?: number | null;
  onEdit: (index: number) => void;
  onDelete: (index: number) => void;
  onSave: (citation: Citation) => void;
  onEditEvidence?: (evidenceIndex: number | null) => void;
  onUpdateCitation?: (citation: Citation) => void;
  selectedText: {
    input?: SelectedTextInfo;
    output?: SelectedTextInfo;
  };
  mode: 'browse' | 'edit' | 'select';
  onModeChange: (mode: 'browse' | 'edit' | 'select') => void;
}

const CitationList: React.FC<CitationListProps> = ({
  citations,
  editingIndex,
  editingEvidenceIndex,
  onEdit,
  onDelete,
  onSave,
  onEditEvidence,
  onUpdateCitation,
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
      onEditEvidence?.(null);
      setManualInput({
        outputStart: citation.statement_start_index_in_analysis.toString(),
        outputEnd: citation.statement_end_index_in_analysis.toString(),
        inputStart: '',
        inputEnd: ''
      });
    } else {
      setEditingCitation(null);
      onEditEvidence?.(null);
    }
  }, [editingIndex, citations, onEditEvidence]);

  useEffect(() => {
    if (editingCitation && selectedText.output) {
      const outputText = selectedText.output;
      setEditingCitation(prev => prev ? {
        ...prev,
        statement_from_analysis: outputText.text,
        statement_start_index_in_analysis: outputText.start,
        statement_end_index_in_analysis: outputText.end
      } : null);
      setManualInput(prev => ({
        ...prev,
        outputStart: outputText.start.toString(),
        outputEnd: outputText.end.toString()
      }));
      
      // Don't update parent component here - wait for manual input changes
    }
  }, [selectedText.output, editingCitation]);

  useEffect(() => {
    if (editingCitation && selectedText.input && typeof editingEvidenceIndex === 'number') {
      const inputText = selectedText.input;
      const evidenceIndex = editingEvidenceIndex; // Assert the type for clarity
      const newSnippets = [...editingCitation.cited_evidence_snippets];
      // @ts-ignore - TypeScript can't narrow the type here
      if (newSnippets[evidenceIndex]) {
        // Use relative indices if path_in_input is available, otherwise use display indices
        const startIdx = inputText.relativeStart !== undefined ? inputText.relativeStart : inputText.start;
        const endIdx = inputText.relativeEnd !== undefined ? inputText.relativeEnd : inputText.end;

        // @ts-ignore - TypeScript can't narrow the type here
        newSnippets[evidenceIndex] = {
          // @ts-ignore - TypeScript can't narrow the type here
          ...newSnippets[evidenceIndex],
          text: inputText.text,
          path_in_input: inputText.path_in_input !== undefined ? inputText.path_in_input : null,
          start_index_in_input: startIdx,
          end_index_in_input: endIdx
        };

        setEditingCitation(prev => prev ? {
          ...prev,
          cited_evidence_snippets: newSnippets
        } : null);
        setManualInput(prev => ({
          ...prev,
          inputStart: startIdx.toString(),
          inputEnd: endIdx.toString()
        }));

        // Don't update parent component here - wait for manual input changes
      }
    }
  }, [selectedText.input, editingCitation, editingEvidenceIndex]);

  const handleManualInputChange = (field: string, value: string) => {
    setManualInput(prev => ({ ...prev, [field]: value }));
    
    if (!editingCitation) return;
    
    const num = parseInt(value) || 0;
    let updatedCitation: Citation;
    
    if (field === 'outputStart') {
      updatedCitation = {
        ...editingCitation,
        statement_start_index_in_analysis: num
      };
      setEditingCitation(updatedCitation);
    } else if (field === 'outputEnd') {
      updatedCitation = {
        ...editingCitation,
        statement_end_index_in_analysis: num
      };
      setEditingCitation(updatedCitation);
    } else if ((field === 'inputStart' || field === 'inputEnd') && typeof editingEvidenceIndex === 'number') {
      const evidenceIndex = editingEvidenceIndex; // Assert the type for clarity
      const newSnippets = [...editingCitation.cited_evidence_snippets];
      // @ts-ignore - TypeScript can't narrow the type here
      if (newSnippets[evidenceIndex]) {
        if (field === 'inputStart') {
          // @ts-ignore - TypeScript can't narrow the type here
          newSnippets[evidenceIndex].start_index_in_input = num;
        } else {
          // @ts-ignore - TypeScript can't narrow the type here
          newSnippets[evidenceIndex].end_index_in_input = num;
        }
      }
      
      updatedCitation = {
        ...editingCitation,
        cited_evidence_snippets: newSnippets
      };
      setEditingCitation(updatedCitation);
    }
    
    // Update the parent component's data immediately for real-time highlighting
    if (updatedCitation! && onUpdateCitation) {
      onUpdateCitation(updatedCitation);
    }
  };

  const handleAddEvidence = () => {
    if (!editingCitation) return;

    const newSnippet: CitedEvidenceSnippet = {
      text: '',
      path_in_input: null,
      start_index_in_input: 0,
      end_index_in_input: 0,
      found_multiple_occurrences: false,
      occurrence_chosen: 0
    };

    setEditingCitation(prev => prev ? {
      ...prev,
      cited_evidence_snippets: [...prev.cited_evidence_snippets, newSnippet]
    } : null);
  };

  const handleDeleteEvidence = (evidenceIndex: number) => {
    if (!editingCitation) return;
    
    const newSnippets = editingCitation.cited_evidence_snippets.filter((_, i) => i !== evidenceIndex);
    setEditingCitation(prev => prev ? {
      ...prev,
      cited_evidence_snippets: newSnippets
    } : null);
    
    if (editingEvidenceIndex === evidenceIndex) {
      onEditEvidence?.(null);
      setManualInput(prev => ({
        ...prev,
        inputStart: '',
        inputEnd: ''
      }));
    }
  };

  const handleEditEvidence = (evidenceIndex: number) => {
    onEditEvidence?.(evidenceIndex);
    if (editingCitation && editingCitation.cited_evidence_snippets[evidenceIndex]) {
      const snippet = editingCitation.cited_evidence_snippets[evidenceIndex];
      setManualInput(prev => ({
        ...prev,
        inputStart: snippet.start_index_in_input.toString(),
        inputEnd: snippet.end_index_in_input.toString()
      }));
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
    onEditEvidence?.(null);
    onEdit(-1);
    onModeChange('browse');
  };

  const colors = ['bg-yellow-200', 'bg-green-200', 'bg-blue-200', 'bg-pink-200', 'bg-purple-200'];

  return (
    <div className="space-y-2 h-full overflow-y-auto">
      {citations.length === 0 ? (
        <p className="text-sm text-gray-500">No citations yet</p>
      ) : (
        citations.map((citation, index) => {
          const isEditing = editingIndex === index;
          const color = colors[index % colors.length];
          
          if (isEditing && editingCitation) {
            return (
              <div key={index} className="border border-blue-500 rounded p-4 bg-blue-50">
                <div className="space-y-4">
                  <div className="text-sm font-medium text-gray-700">Edit Citation #{index + 1}</div>
                  
                  {/* Statement editing section */}
                  <div className="border-b pb-3">
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Statement (Output Text)</h4>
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
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      Current: "{editingCitation.statement_from_analysis.substring(0, 100)}..."
                    </div>
                  </div>
                  
                  {/* Evidence snippets section */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-sm font-medium text-gray-700">Evidence Snippets ({editingCitation.cited_evidence_snippets.length})</h4>
                      <button
                        onClick={handleAddEvidence}
                        className="px-2 py-1 text-xs bg-green-500 text-white rounded hover:bg-green-600"
                      >
                        Add Evidence
                      </button>
                    </div>
                    
                    {editingCitation.cited_evidence_snippets.length === 0 ? (
                      <p className="text-xs text-gray-500 italic">No evidence snippets yet</p>
                    ) : (
                      <div className="space-y-2">
                        {editingCitation.cited_evidence_snippets.map((snippet, snippetIndex) => (
                          <div key={snippetIndex} className={`border rounded p-2 ${editingEvidenceIndex === snippetIndex ? 'border-blue-400 bg-blue-50' : 'border-gray-200'}`}>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-medium">Evidence #{snippetIndex + 1}</span>
                              <div className="flex space-x-1">
                                {editingEvidenceIndex === snippetIndex ? (
                                  <>
                                    <button
                                      onClick={() => onEditEvidence?.(null)}
                                      className="px-2 py-1 text-xs bg-green-500 text-white rounded hover:bg-green-600"
                                      title="Confirm selection"
                                    >
                                      ✓
                                    </button>
                                    <button
                                      onClick={() => {
                                        onEditEvidence?.(null);
                                        setManualInput(prev => ({
                                          ...prev,
                                          inputStart: '',
                                          inputEnd: ''
                                        }));
                                      }}
                                      className="px-2 py-1 text-xs bg-gray-500 text-white rounded hover:bg-gray-600"
                                      title="Cancel editing"
                                    >
                                      ✗
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    onClick={() => handleEditEvidence(snippetIndex)}
                                    className="px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600"
                                  >
                                    Edit
                                  </button>
                                )}
                                <button
                                  onClick={() => handleDeleteEvidence(snippetIndex)}
                                  className="px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                            
                            {editingEvidenceIndex === snippetIndex && (
                              <div className="grid grid-cols-2 gap-2 mb-2">
                                <div>
                                  <label className="block text-xs text-gray-600 mb-1">Input Start</label>
                                  <input
                                    type="number"
                                    value={manualInput.inputStart}
                                    onChange={(e) => handleManualInputChange('inputStart', e.target.value)}
                                    className="w-full px-2 py-1 text-xs border rounded"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs text-gray-600 mb-1">Input End</label>
                                  <input
                                    type="number"
                                    value={manualInput.inputEnd}
                                    onChange={(e) => handleManualInputChange('inputEnd', e.target.value)}
                                    className="w-full px-2 py-1 text-xs border rounded"
                                  />
                                </div>
                              </div>
                            )}
                            
                            <div className="text-xs text-gray-500">
                              {snippet.path_in_input && (
                                <div className="text-blue-600 font-mono mb-1">Path: {snippet.path_in_input}</div>
                              )}
                              [{snippet.start_index_in_input}:{snippet.end_index_in_input}] "{snippet.text.substring(0, 60)}{snippet.text.length > 60 ? '...' : ''}"
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  
                  {editingEvidenceIndex !== null && typeof editingEvidenceIndex === 'number' && (
                    <div className="text-xs text-gray-600 bg-blue-100 p-2 rounded">
                      <strong>Currently editing Evidence #{(editingEvidenceIndex as number) + 1}</strong> - Select text in the left panel or adjust indices above
                    </div>
                  )}
                  
                  <div className="flex space-x-2 pt-2">
                    <button
                      onClick={handleSave}
                      className="px-4 py-2 text-sm bg-green-500 text-white rounded hover:bg-green-600"
                    >
                      Save Citation
                    </button>
                    <button
                      onClick={handleCancel}
                      className="px-4 py-2 text-sm bg-gray-500 text-white rounded hover:bg-gray-600"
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
                    <div className="mt-1">
                      <strong>Evidence ({citation.cited_evidence_snippets.length} snippets):</strong>
                      {citation.cited_evidence_snippets.map((snippet, i) => (
                        <div key={i} className="ml-2 mt-1">
                          #{i+1} {snippet.path_in_input && <span className="text-blue-600 font-mono text-xs">[{snippet.path_in_input}]</span>} [{snippet.start_index_in_input}:{snippet.end_index_in_input}]:
                          <span className="italic"> {snippet.text.substring(0, 40)}...</span>
                        </div>
                      ))}
                    </div>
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