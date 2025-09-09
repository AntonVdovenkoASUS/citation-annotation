import React from 'react';

interface NavigationControlsProps {
  currentIndex: number;
  totalCount: number;
  onNavigate: (direction: 'prev' | 'next') => void;
}

const NavigationControls: React.FC<NavigationControlsProps> = ({
  currentIndex,
  totalCount,
  onNavigate
}) => {
  return (
    <div className="bg-white border-t px-6 py-4">
      <div className="flex items-center justify-between">
        <button
          onClick={() => onNavigate('prev')}
          disabled={currentIndex === 0}
          className={`px-3 py-1 text-sm rounded ${
            currentIndex === 0
              ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
              : 'bg-blue-500 text-white hover:bg-blue-600'
          }`}
        >
          Previous
        </button>
        
        <span className="text-sm text-gray-600">
          {currentIndex + 1} of {totalCount}
        </span>
        
        <button
          onClick={() => onNavigate('next')}
          disabled={currentIndex === totalCount - 1}
          className={`px-3 py-1 text-sm rounded ${
            currentIndex === totalCount - 1
              ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
              : 'bg-blue-500 text-white hover:bg-blue-600'
          }`}
        >
          Next
        </button>
      </div>
    </div>
  );
};

export default NavigationControls;