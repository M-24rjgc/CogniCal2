import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { 
  CheckSquare, 
  Calendar, 
  Clock, 
  AlertCircle, 
  User, 
  Tag, 
  Save, 
  Trash2,
  Edit3,
  ArrowLeft
} from 'lucide-react';
import { useTaskStore } from '../../store/useTaskStore';
import { directDeleteConfirm } from '../../lib/dialog/DirectDeleteConfirm';

interface TaskDetailProps {
  taskId: number | null;
  onBack?: () => void;
}

export default function TaskDetail({ taskId, onBack }: TaskDetailProps) {
  const { tasks, updateTask, deleteTask } = useTaskStore();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  // 验证规则
  const validateField = (fieldName: string, value: string | number | boolean | Date | null | undefined): string => {
    switch (fieldName) {
      case 'title':
        if (!value || typeof value !== 'string' || value.trim().length === 0) {
          return '任务标题不能为空';
        }
        if (value.trim().length > 100) {
          return '任务标题不能超过100个字符';
        }
        return '';
      
      case 'description':
        if (value && typeof value === 'string' && value.length > 1000) {
          return '任务描述不能超过1000个字符';
        }
        return '';
      
      case 'estimatedTime':
        const time = Number(value);
        if (isNaN(time) || time <= 0) {
          return '预计时长必须大于0';
        }
        if (time > 999) {
          return '预计时长不能超过999小时';
        }
        return '';
      
      case 'dueDate':
        if (value && typeof value === 'string') {
          const date = new Date(value);
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          
          if (isNaN(date.getTime())) {
            return '请输入有效的日期';
          }
          
          if (date < today) {
            return '截止日期不能早于今天';
          }
        }
        return '';
      
      case 'tags':
        if (value && typeof value === 'string') {
          const tags = value.split(',').map(tag => tag.trim()).filter(tag => tag);
          if (tags.length > 10) {
            return '标签数量不能超过10个';
          }
          
          for (const tag of tags) {
            if (tag.length > 20) {
              return '单个标签长度不能超过20个字符';
            }
          }
        }
        return '';
      
      case 'notes':
        if (value && typeof value === 'string' && value.length > 2000) {
          return '备注信息不能超过2000个字符';
        }
        return '';
      
      default:
        return '';
    }
  };

  // 验证整个表单
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    
    Object.keys(editForm).forEach(field => {
      const error = validateField(field, editForm[field as keyof typeof editForm]);
      if (error) {
        errors[field] = error;
      }
    });
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // 实时验证单个字段
  const validateAndUpdateField = (fieldName: string, value: string | number | boolean | Date | null | undefined) => {
    const error = validateField(fieldName, value);
    
    setValidationErrors(prev => ({
      ...prev,
      [fieldName]: error
    }));
    
    setEditForm(prev => ({
      ...prev,
      [fieldName]: value
    }));
  };
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    priority: 'medium',
    estimatedTime: 1,
    dueDate: '',
    status: 'pending',
    tags: '',
    notes: ''
  });

  const task = taskId ? tasks.find(t => t.id === taskId) : null;

  useEffect(() => {
    if (task) {
      setEditForm({
        title: task.title || '',
        description: task.description || '',
        priority: typeof task.priority === 'number' 
          ? (task.priority === 3 ? 'high' : task.priority === 2 ? 'medium' : 'low')
          : (task.priority || 'medium'),
        estimatedTime: task.estimatedTime || 1,
        dueDate: task.dueDate || '',
        status: task.status || 'pending',
        tags: task.tags?.join(', ') || '',
        notes: task.notes || ''
      });
    }
  }, [task]);

  const handleSave = async () => {
    if (!task) return;
    
    setIsSaving(true);
    
    try {
      // 验证表单
      if (!validateForm()) {
        setIsSaving(false);
        return;
      }
      
      const updatedTask = {
        ...task,
        ...editForm,
        priority: editForm.priority as 'low' | 'medium' | 'high',
        status: editForm.status as 'pending' | 'in-progress' | 'completed' | 'cancelled',
        tags: editForm.tags.split(',').map(tag => tag.trim()).filter(tag => tag),
        updatedAt: new Date().toISOString()
      };
      
      await updateTask(task.id.toString(), updatedTask);
      setIsEditing(false);
      setValidationErrors({});
    } catch (error) {
      console.error('保存任务失败:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    console.log('=== TaskDetail 删除按钮被点击 ===');
    if (!task) {
      console.log('没有选中的任务，无法删除');
      return;
    }
    
    console.log('任务信息:', { id: task.id, title: task.title });
    
    try {
      const confirmed = await directDeleteConfirm();
      console.log('确认结果:', confirmed);
      
      if (confirmed) {
        console.log('开始执行删除操作...');
        await deleteTask(task.id.toString());
        console.log('删除操作已完成，准备返回上一页');
        onBack?.();
        console.log('返回函数已调用');
      } else {
        console.log('用户取消删除');
      }
    } catch (error) {
      console.error('删除过程出错:', error);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-red-600 bg-red-50';
      case 'medium': return 'text-yellow-600 bg-yellow-50';
      case 'low': return 'text-green-600 bg-green-50';
      default: return 'text-blue-600 bg-blue-50';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-600 bg-green-50';
      case 'in-progress': return 'text-blue-600 bg-blue-50';
      case 'pending': return 'text-gray-600 bg-gray-50';
      case 'cancelled': return 'text-red-600 bg-red-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  if (!task) {
    return (
      <div className="p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">任务详情</h1>
          <p className="text-gray-600">查看和编辑任务详细信息</p>
        </div>

        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-12">
              <CheckSquare className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">请选择一个任务查看详情</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* 头部操作栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          {onBack && (
            <Button variant="outline" size="sm" onClick={onBack}>
              <ArrowLeft className="h-4 w-4 mr-1" />
              返回
            </Button>
          )}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">任务详情</h1>
            <p className="text-gray-600">管理任务的详细信息</p>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          {!isEditing ? (
            <>
              <Button variant="outline" onClick={() => setIsEditing(true)}>
                <Edit3 className="h-4 w-4 mr-1" />
                编辑
              </Button>
              <Button variant="destructive" onClick={handleDelete}>
                <Trash2 className="h-4 w-4 mr-1" />
                删除
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setIsEditing(false)}>
                取消
              </Button>
              <Button 
                onClick={handleSave} 
                disabled={isSaving || Object.keys(validationErrors).some(key => validationErrors[key])}
                className="relative"
              >
                {isSaving ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-1"></div>
                    保存中...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-1" />
                    保存
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 主要信息 */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <CheckSquare className="w-5 h-5" />
                <span>基本信息</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {isEditing ? (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1">任务标题 <span className="text-red-500">*</span></label>
                    <Input
                      value={editForm.title}
                      onChange={(e) => validateAndUpdateField('title', e.target.value)}
                      placeholder="输入任务标题"
                      className={validationErrors.title ? 'border-red-500 focus:border-red-500' : ''}
                    />
                    {validationErrors.title && (
                      <p className="text-red-500 text-xs mt-1 flex items-center">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {validationErrors.title}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">任务描述</label>
                    <Textarea
                      value={editForm.description}
                      onChange={(e) => validateAndUpdateField('description', e.target.value)}
                      placeholder="输入任务描述"
                      rows={4}
                      className={validationErrors.description ? 'border-red-500 focus:border-red-500' : ''}
                    />
                    {validationErrors.description && (
                      <p className="text-red-500 text-xs mt-1 flex items-center">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {validationErrors.description}
                      </p>
                    )}
                    <p className="text-xs text-gray-500 mt-1">{editForm.description.length}/1000 字符</p>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <h3 className="text-lg font-semibold mb-2">{task.title}</h3>
                    <p className="text-gray-600">{task.description}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* 备注和详细信息 */}
          <Card>
            <CardHeader>
              <CardTitle>备注信息</CardTitle>
            </CardHeader>
            <CardContent>
              {isEditing ? (
                <div>
                  <Textarea
                    value={editForm.notes}
                    onChange={(e) => validateAndUpdateField('notes', e.target.value)}
                    placeholder="添加备注信息..."
                    rows={6}
                    className={validationErrors.notes ? 'border-red-500 focus:border-red-500' : ''}
                  />
                  {validationErrors.notes && (
                    <p className="text-red-500 text-xs mt-1 flex items-center">
                      <AlertCircle className="w-3 h-3 mr-1" />
                      {validationErrors.notes}
                    </p>
                  )}
                  <p className="text-xs text-gray-500 mt-1">{editForm.notes.length}/2000 字符</p>
                </div>
              ) : (
                <div className="min-h-[100px]">
                  {task.notes ? (
                    <p className="text-gray-700 whitespace-pre-wrap">{task.notes}</p>
                  ) : (
                    <p className="text-gray-400 italic">暂无备注信息</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* 侧边栏信息 */}
        <div className="space-y-6">
          {/* 任务属性 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">任务属性</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 优先级 */}
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium flex items-center">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  优先级
                </span>
                {isEditing ? (
                  <Select value={editForm.priority} onValueChange={(value) => setEditForm({...editForm, priority: value})}>
                    <SelectTrigger className="w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">低</SelectItem>
                      <SelectItem value="medium">中</SelectItem>
                      <SelectItem value="high">高</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getPriorityColor(typeof task.priority === 'number' ? (task.priority === 3 ? 'high' : task.priority === 2 ? 'medium' : 'low') : task.priority)}`}>
                    {task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低'}
                  </span>
                )}
              </div>

              {/* 状态 */}
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium flex items-center">
                  <CheckSquare className="w-4 h-4 mr-1" />
                  状态
                </span>
                {isEditing ? (
                  <Select value={editForm.status} onValueChange={(value) => setEditForm({...editForm, status: value})}>
                    <SelectTrigger className="w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">待办</SelectItem>
                      <SelectItem value="in-progress">进行中</SelectItem>
                      <SelectItem value="completed">已完成</SelectItem>
                      <SelectItem value="cancelled">已取消</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(task.status)}`}>
                    {task.status === 'pending' ? '待办' : 
                     task.status === 'in-progress' ? '进行中' : 
                     task.status === 'completed' ? '已完成' : '已取消'}
                  </span>
                )}
              </div>

              {/* 预计时长 */}
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium flex items-center">
                  <Clock className="w-4 h-4 mr-1" />
                  预计时长
                </span>
                {isEditing ? (
                  <div>
                    <Input
                      type="number"
                      value={editForm.estimatedTime}
                      onChange={(e) => validateAndUpdateField('estimatedTime', Number(e.target.value))}
                      className={`w-20 ${validationErrors.estimatedTime ? 'border-red-500 focus:border-red-500' : ''}`}
                      min="0.5"
                      step="0.5"
                    />
                    {validationErrors.estimatedTime && (
                      <p className="text-red-500 text-xs mt-1 absolute z-10 bg-white p-1 rounded border shadow-sm">
                        {validationErrors.estimatedTime}
                      </p>
                    )}
                  </div>
                ) : (
                  <span className="text-sm text-gray-600">{task.estimatedTime}小时</span>
                )}
              </div>

              {/* 截止日期 */}
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium flex items-center">
                  <Calendar className="w-4 h-4 mr-1" />
                  截止日期
                </span>
                {isEditing ? (
                  <div>
                    <Input
                      type="date"
                      value={editForm.dueDate}
                      onChange={(e) => validateAndUpdateField('dueDate', e.target.value)}
                      className={`w-32 ${validationErrors.dueDate ? 'border-red-500 focus:border-red-500' : ''}`}
                    />
                    {validationErrors.dueDate && (
                      <p className="text-red-500 text-xs mt-1 absolute z-10 bg-white p-1 rounded border shadow-sm">
                        {validationErrors.dueDate}
                      </p>
                    )}
                  </div>
                ) : (
                  <span className="text-sm text-gray-600">
                    {task.dueDate ? new Date(task.dueDate).toLocaleDateString('zh-CN') : '未设置'}
                  </span>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 标签 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center">
                <Tag className="w-4 h-4 mr-1" />
                标签
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isEditing ? (
                <div>
                  <Input
                    value={editForm.tags}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => validateAndUpdateField('tags', e.target.value)}
                    placeholder="输入标签，用逗号分隔"
                    className={validationErrors.tags ? 'border-red-500 focus:border-red-500' : ''}
                  />
                  {validationErrors.tags && (
                    <p className="text-red-500 text-xs mt-1 flex items-center">
                      <AlertCircle className="w-3 h-3 mr-1" />
                      {validationErrors.tags}
                    </p>
                  )}
                  <p className="text-xs text-gray-500 mt-1">
                    当前标签: {editForm.tags.split(',').map(tag => tag.trim()).filter(tag => tag).length}/10
                  </p>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {task.tags && task.tags.length > 0 ? (
                    task.tags.map((tag: string, index: number) => (
                      <span key={index} className="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs">
                        {tag}
                      </span>
                    ))
                  ) : (
                    <span className="text-gray-400 italic text-sm">暂无标签</span>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 时间信息 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">时间信息</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">创建时间:</span>
                <span>{new Date(task.createdAt).toLocaleString('zh-CN')}</span>
              </div>
              {task.updatedAt && (
                <div className="flex justify-between">
                  <span className="text-gray-600">更新时间:</span>
                  <span>{new Date(task.updatedAt).toLocaleString('zh-CN')}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}