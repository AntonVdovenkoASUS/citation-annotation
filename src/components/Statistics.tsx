import React from 'react';

interface StatisticsProps {
  totalRows: number;
  currentRow: number;
  citationsCount: number;
}

const Statistics: React.FC<StatisticsProps> = ({
  totalRows,
  currentRow,
  citationsCount
}) => {
  return (
    <div className="flex items-center space-x-6">
      <div className="flex items-center space-x-2">
        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
        <span className="text-sm text-gray-600">Total:</span>
        <span className="text-sm font-semibold text-gray-900">{totalRows}</span>
      </div>
      <div className="flex items-center space-x-2">
        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
        <span className="text-sm text-gray-600">Current:</span>
        <span className="text-sm font-semibold text-gray-900">{currentRow}</span>
      </div>
      <div className="flex items-center space-x-2">
        <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
        <span className="text-sm text-gray-600">Citations:</span>
        <span className="text-sm font-semibold text-gray-900">{citationsCount}</span>
      </div>
    </div>
  );
};

export default Statistics;