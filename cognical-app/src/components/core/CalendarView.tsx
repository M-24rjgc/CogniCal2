import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Clock, 
  AlertCircle, 
  Calendar as CalendarIcon,
  Edit3,
  Trash2,
  CheckCircle2,
  X,
  Save
} from 'lucide-react';
import { useTaskStore } from '../../store/useTaskStore';
import { Task } from '../../types/Task';

interface CalendarDay {
  date: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
  tasks: Task[];
}

interface CalendarViewProps {
  onTaskSelect?: (taskId: number) => void;
}

type ViewMode = 'month' | 'week' | 'day';

interface QuickTaskForm {
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  estimatedTime: number;
  dueDate?: string;
}

export default function CalendarView({ onTaskSelect }: CalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickTaskForm, setQuickTaskForm] = useState<QuickTaskForm>({
    title: '',
    description: '',
    priority: 'medium',
    estimatedTime: 1
  });
  const { tasks, addTask, updateTask } = useTaskStore();

  const monthNames = [
    '一月', '二月', '三月', '四月', '五月', '六月',
    '七月', '八月', '九月', '十月', '十一月', '十二月'
  ];

  const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  // 获取当月日历数据
  const getCalendarDays = (): CalendarDay[] => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - firstDay.getDay());
    
    const days: CalendarDay[] = [];
    const today = new Date();
    
    for (let i = 0; i < 42; i++) {
      const date = new Date(startDate);
      date.setDate(startDate.getDate() + i);
      
      const dayTasks = tasks.filter(task => {
        const taskDate = new Date(task.dueDate || new Date());
        return taskDate.toDateString() === date.toDateString();
      });
      
      days.push({
        date,
        isCurrentMonth: date.getMonth() === month,
        isToday: date.toDateString() === today.toDateString(),
        tasks: dayTasks
      });
    }
    
    return days;
  };

  const calendarDays = getCalendarDays();

  const navigateMonth = (direction: 'prev' | 'next') => {
    const newDate = new Date(currentDate);
    newDate.setMonth(currentDate.getMonth() + (direction === 'next' ? 1 : -1));
    setCurrentDate(newDate);
  };

  const getTaskPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-500';
      case 'medium': return 'bg-yellow-500';
      case 'low': return 'bg-green-500';
      default: return 'bg-blue-500';
    }
  };

  // 处理快速添加任务
  const handleQuickAddTask = () => {
    if (!quickTaskForm.title.trim() || !selectedDate) return;
    
    addTask({
      title: quickTaskForm.title,
      description: quickTaskForm.description,
      priority: quickTaskForm.priority as 'low' | 'medium' | 'high',
      status: 'pending',
      dueDate: quickTaskForm.dueDate || new Date().toISOString(),
      estimatedTime: quickTaskForm.estimatedTime,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    
    // 重置表单
    setQuickTaskForm({
      title: '',
      description: '',
      priority: 'medium',
      estimatedTime: 1
    });
    setShowQuickAdd(false);
  };

  // 处理任务状态切换
  const handleTaskStatusToggle = (taskId: number, currentStatus: string) => {
    const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';
    updateTask(taskId.toString(), { status: newStatus as any });
  };

  // 获取周视图数据
  const getWeekDays = (): CalendarDay[] => {
    const startOfWeek = new Date(currentDate);
    const day = startOfWeek.getDay();
    startOfWeek.setDate(currentDate.getDate() - day);
    
    const days: CalendarDay[] = [];
    const today = new Date();
    
    for (let i = 0; i < 7; i++) {
      const date = new Date(startOfWeek);
      date.setDate(startOfWeek.getDate() + i);
      
      const dayTasks = tasks.filter(task => {
        const taskDate = new Date(task.dueDate || new Date());
        return taskDate.toDateString() === date.toDateString();
      });
      
      days.push({
        date,
        isCurrentMonth: true,
        isToday: date.toDateString() === today.toDateString(),
        tasks: dayTasks
      });
    }
    
    return days;
  };

  // 获取日视图数据
  const getDayTasks = () => {
    return tasks.filter(task => {
      const taskDate = new Date(task.dueDate || new Date());
      return taskDate.toDateString() === currentDate.toDateString();
    });
  };

  return (
    <div className="space-y-6">
      {/* 日历头部 */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-2xl font-bold">
              {currentDate.getFullYear()}年 {monthNames[currentDate.getMonth()]}
            </CardTitle>
            <div className="flex items-center space-x-2">
              {/* 视图模式切换 */}
              <div className="flex items-center space-x-1 mr-4">
                <Button
                  variant={viewMode === 'month' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setViewMode('month')}
                >
                  月
                </Button>
                <Button
                  variant={viewMode === 'week' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setViewMode('week')}
                >
                  周
                </Button>
                <Button
                  variant={viewMode === 'day' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setViewMode('day')}
                >
                  日
                </Button>
              </div>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigateMonth('prev')}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentDate(new Date())}
              >
                今天
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigateMonth('next')}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* 星期标题 */}
          <div className="grid grid-cols-7 gap-1 mb-2">
            {weekDays.map(day => (
              <div key={day} className="p-2 text-center text-sm font-medium text-gray-500">
                {day}
              </div>
            ))}
          </div>
          
          {/* 日历网格 */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((day, index) => (
              <div
                key={index}
                className={`
                  min-h-[100px] p-2 border rounded-lg cursor-pointer transition-colors
                  ${day.isCurrentMonth ? 'bg-white hover:bg-gray-50' : 'bg-gray-50 text-gray-400'}
                  ${day.isToday ? 'ring-2 ring-blue-500' : ''}
                  ${selectedDate?.toDateString() === day.date.toDateString() ? 'bg-blue-50' : ''}
                `}
                onClick={() => setSelectedDate(day.date)}
              >
                <div className="flex justify-between items-start mb-1">
                  <span className={`text-sm font-medium ${day.isToday ? 'text-blue-600' : ''}`}>
                    {day.date.getDate()}
                  </span>
                  {day.tasks.length > 0 && (
                    <span className="text-xs bg-blue-100 text-blue-600 px-1 rounded">
                      {day.tasks.length}
                    </span>
                  )}
                </div>
                
                {/* 任务列表 */}
                <div className="space-y-1">
                  {day.tasks.slice(0, 3).map((task, taskIndex) => (
                    <div
                      key={taskIndex}
                      className={`text-xs p-1 rounded text-white truncate ${getTaskPriorityColor(task.priority)}`}
                      title={task.title}
                    >
                      {task.title}
                    </div>
                  ))}
                  {day.tasks.length > 3 && (
                    <div className="text-xs text-gray-500">
                      +{day.tasks.length - 3} 更多
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 选中日期的详细信息 */}
      {selectedDate && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>{selectedDate.toLocaleDateString('zh-CN', { 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric',
                weekday: 'long'
              })}</span>
              <Button 
                size="sm"
                onClick={() => setShowQuickAdd(true)}
              >
                <Plus className="h-4 w-4 mr-1" />
                添加任务
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(() => {
              const dayTasks = tasks.filter(task => {
                const taskDate = new Date(task.dueDate || new Date());
                return taskDate.toDateString() === selectedDate.toDateString();
              });

              if (dayTasks.length === 0) {
                return (
                  <div className="text-center py-8 text-gray-500">
                    <Clock className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>这一天还没有安排任务</p>
                  </div>
                );
              }

              return (
                <div className="space-y-3">
                  {dayTasks.map((task, index) => (
                    <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="p-1 h-auto"
                        onClick={() => handleTaskStatusToggle(task.id, task.status)}
                      >
                        <CheckCircle2 
                          className={`h-5 w-5 ${
                            task.status === 'completed' 
                              ? 'text-green-500 fill-current' 
                              : 'text-gray-400 hover:text-green-500'
                          }`} 
                        />
                      </Button>
                      <div className={`w-3 h-3 rounded-full ${getTaskPriorityColor(typeof task.priority === 'number' ? (task.priority === 3 ? 'high' : task.priority === 2 ? 'medium' : 'low') : task.priority)}`} />
                      <div className="flex-1">
                        <h4 className={`font-medium ${task.status === 'completed' ? 'line-through text-gray-500' : ''}`}>
                          {task.title}
                        </h4>
                        <p className="text-sm text-gray-600">{task.description}</p>
                        <div className="flex items-center space-x-4 mt-1 text-xs text-gray-500">
                          <span>预计时长: {task.estimatedTime}小时</span>
                          <span>优先级: {task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低'}</span>
                          <span className={`px-2 py-1 rounded-full text-xs ${
                            task.status === 'completed' ? 'bg-green-100 text-green-800' :
                            task.status === 'in-progress' ? 'bg-blue-100 text-blue-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {task.status === 'completed' ? '已完成' : 
                             task.status === 'in-progress' ? '进行中' : '待处理'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-1">
                        {task.priority === 'high' && (
                          <AlertCircle className="h-5 w-5 text-red-500" />
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="p-1 h-auto"
                          onClick={() => {
                            console.log('CalendarView 编辑按钮被点击，任务ID:', task.id);
                            onTaskSelect?.(task.id);
                          }}
                        >
                          <Edit3 className="h-4 w-4 text-gray-400 hover:text-blue-500" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </CardContent>
        </Card>
      )}

      {/* 快速添加任务弹窗 */}
      {showQuickAdd && selectedDate && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>添加任务</CardTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowQuickAdd(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-sm text-gray-600">
                {selectedDate.toLocaleDateString('zh-CN', { 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric',
                  weekday: 'long'
                })}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1 block">任务标题</label>
                <Input
                  placeholder="输入任务标题..."
                  value={quickTaskForm.title}
                  onChange={(e) => setQuickTaskForm(prev => ({ ...prev, title: e.target.value }))}
                />
              </div>
              
              <div>
                <label className="text-sm font-medium mb-1 block">任务描述</label>
                <Textarea
                  placeholder="输入任务描述..."
                  value={quickTaskForm.description}
                  onChange={(e) => setQuickTaskForm(prev => ({ ...prev, description: e.target.value }))}
                  rows={3}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1 block">优先级</label>
                  <Select
                    value={quickTaskForm.priority}
                    onValueChange={(value: 'low' | 'medium' | 'high') => 
                      setQuickTaskForm(prev => ({ ...prev, priority: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">低</SelectItem>
                      <SelectItem value="medium">中</SelectItem>
                      <SelectItem value="high">高</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <label className="text-sm font-medium mb-1 block">预计时长(小时)</label>
                  <Input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={quickTaskForm.estimatedTime}
                    onChange={(e) => setQuickTaskForm(prev => ({ 
                      ...prev, 
                      estimatedTime: parseFloat(e.target.value) || 1 
                    }))}
                  />
                </div>
              </div>
              
              <div className="flex justify-end space-x-2 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setShowQuickAdd(false)}
                >
                  取消
                </Button>
                <Button
                  onClick={handleQuickAddTask}
                  disabled={!quickTaskForm.title.trim()}
                >
                  <Save className="h-4 w-4 mr-1" />
                  保存任务
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
