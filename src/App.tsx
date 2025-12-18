import React, { useState, useCallback } from 'react';
import { DataRow, Citation, SelectedTextInfo, InputPositionMap } from './types';
import FileUpload from './components/FileUpload';
import TextPanel from './components/TextPanel';
import CitationList from './components/CitationList';
import NavigationControls from './components/NavigationControls';
import Statistics from './components/Statistics';
import ExportButton from './components/ExportButton';

// Helper function to resolve display position to JSONPath and relative position
const resolveDisplayPositionToPath = (
  displayStart: number,
  displayEnd: number,
  text: string,
  positionMap: InputPositionMap | undefined
): { path: string | null; relativeStart: number; relativeEnd: number } => {
  if (!positionMap || positionMap.entries.length === 0) {
    // No position map - return null path (flat text mode)
    return { path: null, relativeStart: displayStart, relativeEnd: displayEnd };
  }

  // Find the entry that contains the selection start
  for (const entry of positionMap.entries) {
    if (displayStart >= entry.fieldStartInDisplay && displayStart < entry.fieldEndInDisplay) {
      // Selection starts in this field
      const relativeStart = displayStart - entry.fieldStartInDisplay;

      // Check if selection ends in the same field
      if (displayEnd <= entry.fieldEndInDisplay) {
        const relativeEnd = displayEnd - entry.fieldStartInDisplay;
        return {
          path: entry.jsonPath,
          relativeStart,
          relativeEnd
        };
      } else {
        // Selection spans multiple fields - use only the part in this field
        const relativeEnd = entry.fieldEndInDisplay - entry.fieldStartInDisplay;
        return {
          path: entry.jsonPath,
          relativeStart,
          relativeEnd
        };
      }
    }
  }

  // Selection is outside any mapped field (in headers/labels)
  return { path: null, relativeStart: displayStart, relativeEnd: displayEnd };
};

function App() {
  const [data, setData] = useState<DataRow[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [editingCitation, setEditingCitation] = useState<number | null>(null);
  const [editingEvidenceIndex, setEditingEvidenceIndex] = useState<number | null>(null);
  const [mode, setMode] = useState<'browse' | 'edit' | 'select'>('browse');
  const [selectedText, setSelectedText] = useState<{
    input?: SelectedTextInfo;
    output?: SelectedTextInfo;
  }>({});
  const [leftPanelWidth] = useState(50); // Percentage
  const [isBottomPanelCollapsed, setIsBottomPanelCollapsed] = useState(false);
  const [scrollToInputPosition, setScrollToInputPosition] = useState<number | undefined>(undefined);

  const handleFileUpload = useCallback((parsedData: DataRow[]) => {
    setData(parsedData);
    setCurrentIndex(0);
    setEditingCitation(null);
    setEditingEvidenceIndex(null);
    setMode('browse');
  }, []);

  const handleNavigate = useCallback((direction: 'prev' | 'next') => {
    if (direction === 'prev' && currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setEditingCitation(null);
      setEditingEvidenceIndex(null);
      setMode('browse');
    } else if (direction === 'next' && currentIndex < data.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setEditingCitation(null);
      setEditingEvidenceIndex(null);
      setMode('browse');
    }
  }, [currentIndex, data.length]);

  const handleTextSelection = useCallback((panel: 'input' | 'output', start: number, end: number, text: string) => {
    if (mode === 'select' || mode === 'edit') {
      if (panel === 'input') {
        // For input panel, resolve display position to JSONPath + relative position
        const positionMap = data[currentIndex]?._inputPositionMap as InputPositionMap | undefined;
        const { path, relativeStart, relativeEnd } = resolveDisplayPositionToPath(start, end, text, positionMap);

        setSelectedText(prev => ({
          ...prev,
          input: {
            start,
            end,
            text,
            path_in_input: path,
            relativeStart,
            relativeEnd
          }
        }));
      } else {
        // For output panel, no position mapping needed
        setSelectedText(prev => ({
          ...prev,
          output: { start, end, text }
        }));
      }
    }
  }, [mode, data, currentIndex]);

  const handleEditCitation = useCallback((index: number) => {
    setEditingCitation(index);
    setEditingEvidenceIndex(null);
    setMode('edit');
    setSelectedText({});
  }, []);

  const handleDeleteCitation = useCallback((index: number) => {
    if (!data[currentIndex]) return;
    
    const confirmDelete = window.confirm('Are you sure you want to delete this citation?');
    if (confirmDelete) {
      const newData = [...data];
      const citations = newData[currentIndex].msgs[3]?.qwen3_8b_citations?.citations || [];
      citations.splice(index, 1);
      setData(newData);
      setEditingCitation(null);
      setEditingEvidenceIndex(null);
      setMode('browse');
    }
  }, [data, currentIndex]);

  const handleSaveCitation = useCallback((updatedCitation: Citation) => {
    if (editingCitation === null || !data[currentIndex]) return;
    
    const newData = [...data];
    const citations = newData[currentIndex].msgs[3]?.qwen3_8b_citations?.citations || [];
    citations[editingCitation] = updatedCitation;
    setData(newData);
    setEditingCitation(null);
    setEditingEvidenceIndex(null);
    setMode('browse');
    setSelectedText({});
  }, [data, currentIndex, editingCitation]);

  const handleAddCitation = useCallback(() => {
    if (!data[currentIndex]) return;
    
    const newCitation: Citation = {
      statement_from_analysis: '',
      statement_start_index_in_analysis: 0,
      statement_end_index_in_analysis: 0,
      statement_found_multiple_occurrences: false,
      statement_occurrence_chosen: 0,
      cited_evidence_snippets: [],
      explanation: ''
    };
    
    const newData = [...data];
    if (!newData[currentIndex].msgs[3]) {
      newData[currentIndex].msgs[3] = {
        qwen3_8b_citations: {
          citations: []
        }
      };
    }
    if (!newData[currentIndex].msgs[3].qwen3_8b_citations) {
      newData[currentIndex].msgs[3].qwen3_8b_citations = {
        citations: []
      };
    }
    const citations = newData[currentIndex].msgs[3]?.qwen3_8b_citations?.citations || [];
    citations.push(newCitation);
    setData(newData);
    setEditingCitation(citations.length - 1);
    setEditingEvidenceIndex(null);
    setMode('edit');
  }, [data, currentIndex]);

  const handleEditEvidence = useCallback((evidenceIndex: number | null) => {
    setEditingEvidenceIndex(evidenceIndex);
  }, []);

  const handleToggleBottomPanel = useCallback(() => {
    setIsBottomPanelCollapsed(prev => !prev);
  }, []);

  const handleUpdateCitation = useCallback((updatedCitation: Citation) => {
    if (editingCitation === null || !data[currentIndex]) return;
    
    const newData = [...data];
    const citations = newData[currentIndex].msgs[3]?.qwen3_8b_citations?.citations || [];
    citations[editingCitation] = updatedCitation;
    setData(newData);
  }, [data, currentIndex, editingCitation]);

  const handleCitationClick = useCallback((citationIndex: number) => {
    if (!data[currentIndex]) return;

    const citations = data[currentIndex]?.msgs[3]?.qwen3_8b_citations?.citations || [];
    const citation = citations[citationIndex];

    if (!citation || citation.cited_evidence_snippets.length === 0) return;

    // Find the first valid evidence snippet with valid indices
    const validSnippet = citation.cited_evidence_snippets.find(snippet =>
      snippet.start_index_in_input >= 0 && snippet.end_index_in_input >= 0
    );

    if (validSnippet) {
      const positionMap = data[currentIndex]?._inputPositionMap as InputPositionMap | undefined;
      let displayPosition = validSnippet.start_index_in_input;

      // Convert relative position to display position if path_in_input is present
      if (validSnippet.path_in_input && positionMap && positionMap.entries.length > 0) {
        const entry = positionMap.entries.find(e => e.jsonPath === validSnippet.path_in_input);
        if (entry) {
          displayPosition = entry.fieldStartInDisplay + validSnippet.start_index_in_input;
        }
      }

      // Scroll to the display position of the first evidence snippet
      setScrollToInputPosition(displayPosition);
      // Reset scroll position after a short delay
      setTimeout(() => setScrollToInputPosition(undefined), 1000);
    }
  }, [data, currentIndex]);

  const currentRow = data[currentIndex];
  const inputText = currentRow?.msgs[1]?.content || '';
  const outputText = currentRow?.msgs[2]?.content || '';
  const citations = currentRow?.msgs[3]?.qwen3_8b_citations?.citations || [];
  const inputPositionMap = currentRow?._inputPositionMap as InputPositionMap | undefined;
  const instruction = currentRow?._instruction;
  const instName = currentRow?._instName;

  return (
    <div className="min-h-screen bg-gray-50">
      {data.length === 0 ? (
        <div className="flex items-center justify-center min-h-screen">
          <FileUpload onFileUpload={handleFileUpload} />
        </div>
      ) : (
        <div className="h-screen flex flex-col">
          <header className="bg-white border-b px-6 py-4 flex-shrink-0">
            <div className="flex items-center justify-between">
              <h1 className="text-xl font-semibold text-gray-900">Data Annotation Tool</h1>
              <div className="flex items-center space-x-4">
                <Statistics totalRows={data.length} currentRow={currentIndex + 1} citationsCount={citations.length} />
                <ExportButton data={data} />
              </div>
            </div>
          </header>

          {/* Instruction Section */}
          {instruction && (
            <div className="bg-amber-50 border-b border-amber-200 flex-shrink-0" style={{ maxHeight: '300px' }}>
              <div className="h-full overflow-y-auto px-6 py-3">
                <div className="flex items-start">
                  <div className="flex-shrink-0 mr-3">
                    <svg className="w-5 h-5 text-amber-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm font-semibold text-amber-800 mb-1">
                      {instName ? `Instruction: ${instName}` : 'Instruction'}
                    </h3>
                    <div className="text-sm text-amber-900 whitespace-pre-wrap">
                      {instruction}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Main Content */}
          <div 
            className="flex overflow-hidden main-content"
            style={{
              height: isBottomPanelCollapsed
                ? 'calc(100vh - 64px - 48px - 64px)' // header - collapsed panel - navigation
                : 'calc(65vh - 64px - 64px)' // 65% for main content (35% for citations)
            }}
          >
            {/* Left Panel - Input Text */}
            <div 
              className="border-r bg-white" 
              style={{ width: `${leftPanelWidth}%` }}
            >
              <div className="h-full flex flex-col">
                <div className="px-4 py-2 bg-blue-50 border-b">
                  <h2 className="text-sm font-medium text-gray-700">Source Text</h2>
                </div>
                <div className="flex-1 overflow-auto p-6">
                  <TextPanel
                    text={inputText}
                    citations={citations}
                    panel="input"
                    onTextSelect={handleTextSelection}
                    mode={mode}
                    editingCitation={editingCitation}
                    editingEvidenceIndex={editingEvidenceIndex}
                    scrollToPosition={scrollToInputPosition}
                    positionMap={inputPositionMap}
                  />
                </div>
              </div>
            </div>

            {/* Right Panel - Output Text */}
            <div 
              className="bg-white flex-1" 
              style={{ width: `${100 - leftPanelWidth}%` }}
            >
              <div className="h-full flex flex-col">
                <div className="px-4 py-2 bg-green-50 border-b">
                  <h2 className="text-sm font-medium text-gray-700">Generated Text</h2>
                </div>
                <div className="flex-1 overflow-auto p-6">
                  <TextPanel
                    text={outputText}
                    citations={citations}
                    panel="output"
                    onTextSelect={handleTextSelection}
                    mode={mode}
                    editingCitation={editingCitation}
                    editingEvidenceIndex={editingEvidenceIndex}
                    onCitationClick={handleCitationClick}
                  />
                </div>
              </div>
            </div>
          </div>

          <div 
            className="bg-white border-t overflow-hidden"
            style={{ 
              height: isBottomPanelCollapsed 
                ? '48px' 
                : '35vh'
            }}
          >
            <div className="h-full flex flex-col">
              <div className="flex items-center justify-between px-4 py-3 border-b bg-gray-50">
                <div className="flex items-center space-x-3">
                  <h3 className="text-lg font-medium text-gray-900">Citations</h3>
                  {isBottomPanelCollapsed && (
                    <span className="text-sm text-gray-500">({citations.length} citations)</span>
                  )}
                </div>
                <div className="flex items-center space-x-2">
                  {isBottomPanelCollapsed && (
                    <button
                      onClick={handleToggleBottomPanel}
                      className="w-8 h-8 bg-blue-100 text-blue-600 rounded-full hover:bg-blue-200 flex items-center justify-center transition-all"
                      title="Expand citation panel"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7" />
                      </svg>
                    </button>
                  )}
                  {!isBottomPanelCollapsed && (
                    <button
                      onClick={handleAddCitation}
                      className="px-3 py-2 bg-blue-500 text-white text-sm rounded hover:bg-blue-600"
                    >
                      Add Citation
                    </button>
                  )}
                </div>
              </div>
              {!isBottomPanelCollapsed && (
                <div className="flex-1 overflow-auto px-4 py-3">
                  <CitationList
                    citations={citations}
                    editingIndex={editingCitation}
                    editingEvidenceIndex={editingEvidenceIndex}
                    onEdit={handleEditCitation}
                    onDelete={handleDeleteCitation}
                    onSave={handleSaveCitation}
                    onEditEvidence={handleEditEvidence}
                    onUpdateCitation={handleUpdateCitation}
                    selectedText={selectedText}
                    mode={mode}
                    onModeChange={setMode}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Navigation - Fixed at bottom */}
          <div className="flex-shrink-0">
            <NavigationControls
              currentIndex={currentIndex}
              totalCount={data.length}
              onNavigate={handleNavigate}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;