import React, { useState, useCallback } from 'react';
import { DataRow, Citation } from './types';
import FileUpload from './components/FileUpload';
import TextPanel from './components/TextPanel';
import CitationList from './components/CitationList';
import NavigationControls from './components/NavigationControls';
import Statistics from './components/Statistics';
import ExportButton from './components/ExportButton';

function App() {
  const [data, setData] = useState<DataRow[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [editingCitation, setEditingCitation] = useState<number | null>(null);
  const [mode, setMode] = useState<'browse' | 'edit' | 'select'>('browse');
  const [selectedText, setSelectedText] = useState<{
    input?: { start: number; end: number; text: string };
    output?: { start: number; end: number; text: string };
  }>({});

  const handleFileUpload = useCallback((parsedData: DataRow[]) => {
    setData(parsedData);
    setCurrentIndex(0);
    setEditingCitation(null);
    setMode('browse');
  }, []);

  const handleNavigate = useCallback((direction: 'prev' | 'next') => {
    if (direction === 'prev' && currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setEditingCitation(null);
      setMode('browse');
    } else if (direction === 'next' && currentIndex < data.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setEditingCitation(null);
      setMode('browse');
    }
  }, [currentIndex, data.length]);

  const handleTextSelection = useCallback((panel: 'input' | 'output', start: number, end: number, text: string) => {
    if (mode === 'select' || mode === 'edit') {
      setSelectedText(prev => ({
        ...prev,
        [panel]: { start, end, text }
      }));
    }
  }, [mode]);

  const handleEditCitation = useCallback((index: number) => {
    setEditingCitation(index);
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
    const citations = newData[currentIndex].msgs[3].qwen3_8b_citations!.citations;
    citations.push(newCitation);
    setData(newData);
    setEditingCitation(citations.length - 1);
    setMode('edit');
  }, [data, currentIndex]);

  const currentRow = data[currentIndex];
  const inputText = currentRow?.msgs[1]?.content || '';
  const outputText = currentRow?.msgs[2]?.content || '';
  const citations = currentRow?.msgs[3]?.qwen3_8b_citations?.citations || [];

  return (
    <div className="min-h-screen bg-gray-50">
      {data.length === 0 ? (
        <div className="flex items-center justify-center min-h-screen">
          <FileUpload onFileUpload={handleFileUpload} />
        </div>
      ) : (
        <div className="h-screen flex flex-col">
          <header className="bg-white border-b px-6 py-4">
            <div className="flex items-center justify-between">
              <h1 className="text-xl font-semibold text-gray-900">Data Annotation Tool</h1>
              <div className="flex items-center space-x-4">
                <Statistics totalRows={data.length} currentRow={currentIndex + 1} citationsCount={citations.length} />
                <ExportButton data={data} />
              </div>
            </div>
          </header>

          {/* Main Content */}
          <div className="flex-1 flex overflow-hidden">
            {/* Left Panel - Input Text */}
            <div className="w-1/2 border-r bg-white">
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
                  />
                </div>
              </div>
            </div>

            {/* Right Panel - Output Text */}
            <div className="w-1/2 bg-white">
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
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border-t">
            <div className="px-4 py-3">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">Citations</h3>
                <button
                  onClick={handleAddCitation}
                  className="px-3 py-2 bg-blue-500 text-white text-sm rounded hover:bg-blue-600"
                >
                  Add Citation
                </button>
              </div>
              <CitationList
                citations={citations}
                editingIndex={editingCitation}
                onEdit={handleEditCitation}
                onDelete={handleDeleteCitation}
                onSave={handleSaveCitation}
                selectedText={selectedText}
                mode={mode}
                onModeChange={setMode}
              />
            </div>
          </div>

          {/* Navigation */}
          <NavigationControls
            currentIndex={currentIndex}
            totalCount={data.length}
            onNavigate={handleNavigate}
          />
        </div>
      )}
    </div>
  );
}

export default App;