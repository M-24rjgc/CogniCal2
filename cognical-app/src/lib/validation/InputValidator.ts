/**
 * 统一输入验证和sanitization中间件
 * 防止XSS攻击和数据注入
 */

export interface ValidationRule {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  customValidator?: (value: any) => boolean | string;
}

export interface ValidationSchema {
  [key: string]: ValidationRule;
}

export interface ValidationResult {
  isValid: boolean;
  errors: { [key: string]: string };
  sanitizedData: { [key: string]: any };
}

/**
 * HTML标签和危险字符的清理
 */
export function sanitizeHtml(input: string): string {
  if (typeof input !== 'string') return '';
  
  return input
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;')
    .replace(/&/g, '&amp;')
    .trim();
}

/**
 * SQL注入防护
 */
export function sanitizeSql(input: string): string {
  if (typeof input !== 'string') return '';
  
  return input
    .replace(/[';"\\]/g, '')
    .replace(/--/g, '')
    .replace(/\/\*/g, '')
    .replace(/\*\//g, '')
    .replace(/xp_/gi, '')
    .replace(/sp_/gi, '')
    .trim();
}

/**
 * 通用字符串清理
 */
export function sanitizeString(input: string, options: {
  allowHtml?: boolean;
  maxLength?: number;
  removeSpecialChars?: boolean;
} = {}): string {
  if (typeof input !== 'string') return '';
  
  let sanitized = input.trim();
  
  // 移除HTML标签（除非明确允许）
  if (!options.allowHtml) {
    sanitized = sanitizeHtml(sanitized);
  }
  
  // 移除特殊字符
  if (options.removeSpecialChars) {
    sanitized = sanitized.replace(/[<>"'&\\]/g, '');
  }
  
  // 长度限制
  if (options.maxLength && sanitized.length > options.maxLength) {
    sanitized = sanitized.substring(0, options.maxLength);
  }
  
  return sanitized;
}

/**
 * 验证邮箱格式
 */
export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * 验证URL格式
 */
export function validateUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * 验证日期格式
 */
export function validateDate(date: string): boolean {
  const parsedDate = new Date(date);
  return !isNaN(parsedDate.getTime());
}

/**
 * 主要验证函数
 */
export function validateInput(data: any, schema: ValidationSchema): ValidationResult {
  const errors: { [key: string]: string } = {};
  const sanitizedData: { [key: string]: any } = {};
  
  for (const [field, rule] of Object.entries(schema)) {
    const value = data[field];
    
    // 必填验证
    if (rule.required && (value === undefined || value === null || value === '')) {
      errors[field] = `${field} 是必填字段`;
      continue;
    }
    
    // 如果字段为空且非必填，跳过其他验证
    if (!rule.required && (value === undefined || value === null || value === '')) {
      sanitizedData[field] = value;
      continue;
    }
    
    let sanitizedValue = value;
    
    // 字符串类型的处理
    if (typeof value === 'string') {
      sanitizedValue = sanitizeString(value, { maxLength: rule.maxLength });
      
      // 长度验证
      if (rule.minLength && sanitizedValue.length < rule.minLength) {
        errors[field] = `${field} 长度不能少于 ${rule.minLength} 个字符`;
        continue;
      }
      
      if (rule.maxLength && sanitizedValue.length > rule.maxLength) {
        errors[field] = `${field} 长度不能超过 ${rule.maxLength} 个字符`;
        continue;
      }
      
      // 正则验证
      if (rule.pattern && !rule.pattern.test(sanitizedValue)) {
        errors[field] = `${field} 格式不正确`;
        continue;
      }
    }
    
    // 自定义验证
    if (rule.customValidator) {
      const customResult = rule.customValidator(sanitizedValue);
      if (customResult !== true) {
        errors[field] = typeof customResult === 'string' ? customResult : `${field} 验证失败`;
        continue;
      }
    }
    
    sanitizedData[field] = sanitizedValue;
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitizedData
  };
}

/**
 * 任务数据验证模式
 */
export const taskValidationSchema: ValidationSchema = {
  title: {
    required: true,
    minLength: 1,
    maxLength: 200,
    customValidator: (value: string) => {
      if (value.trim().length === 0) {
        return '任务标题不能为空';
      }
      return true;
    }
  },
  description: {
    required: false,
    maxLength: 1000
  },
  priority: {
    required: true,
    customValidator: (value: string) => {
      const validPriorities = ['low', 'medium', 'high', 'urgent'];
      return validPriorities.includes(value) || '优先级必须是 low, medium, high, urgent 之一';
    }
  },
  status: {
    required: true,
    customValidator: (value: string) => {
      const validStatuses = ['pending', 'in-progress', 'completed', 'cancelled'];
      return validStatuses.includes(value) || '状态必须是 pending, in-progress, completed, cancelled 之一';
    }
  },
  dueDate: {
    required: false,
    customValidator: (value: string) => {
      if (!value) return true;
      return validateDate(value) || '日期格式不正确';
    }
  },
  estimatedTime: {
    required: false,
    customValidator: (value: number) => {
      if (value === undefined || value === null) return true;
      return (typeof value === 'number' && value >= 0) || '预估时间必须是非负数';
    }
  },
  tags: {
    required: false,
    customValidator: (value: string[]) => {
      if (!value) return true;
      if (!Array.isArray(value)) return '标签必须是数组格式';
      return value.every(tag => typeof tag === 'string' && tag.length <= 50) || '每个标签长度不能超过50个字符';
    }
  }
};

/**
 * 搜索查询验证模式
 */
export const searchValidationSchema: ValidationSchema = {
  query: {
    required: false,
    maxLength: 500,
    customValidator: (value: string) => {
      if (!value) return true;
      // 防止SQL注入和脚本注入
      const dangerousPatterns = /<script|javascript:|on\w+=/i;
      return !dangerousPatterns.test(value) || '搜索查询包含不安全的内容';
    }
  },
  filters: {
    required: false,
    customValidator: (value: any) => {
      if (!value) return true;
      return typeof value === 'object' || '过滤器必须是对象格式';
    }
  }
};

/**
 * 用户设置验证模式
 */
export const settingsValidationSchema: ValidationSchema = {
  theme: {
    required: false,
    customValidator: (value: string) => {
      if (!value) return true;
      const validThemes = ['light', 'dark', 'system'];
      return validThemes.includes(value) || '主题必须是 light, dark, system 之一';
    }
  },
  language: {
    required: false,
    customValidator: (value: string) => {
      if (!value) return true;
      const validLanguages = ['zh-CN', 'en-US'];
      return validLanguages.includes(value) || '语言必须是 zh-CN, en-US 之一';
    }
  },
  notifications: {
    required: false,
    customValidator: (value: boolean) => {
      if (value === undefined || value === null) return true;
      return typeof value === 'boolean' || '通知设置必须是布尔值';
    }
  }
};