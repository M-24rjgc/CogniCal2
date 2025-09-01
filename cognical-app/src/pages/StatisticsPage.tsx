/**
 * 统计页面
 * 展示任务数据的完整统计分析
 */

import React from 'react';
import TaskStatistics from '../components/analytics/TaskStatistics';

export default function StatisticsPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto p-6">
        <TaskStatistics />
      </div>
    </div>
  );
}