/**
 * React Hook for input validation
 * 简化组件中的输入验证使用
 */

import { useState, useCallback } from 'react';
import { 
  validateInput, 
  ValidationSchema, 
  ValidationResult,
  taskValidationSchema,
  searchValidationSchema,
  settingsValidationSchema
} from '../lib/validation/InputValidator';

export interface UseInputValidationOptions {
  schema: ValidationSchema;
  validateOnChange?: boolean;
  validateOnBlur?: boolean;
}

export interface UseInputValidationReturn {
  errors: { [key: string]: string };
  isValid: boolean;
  isValidating: boolean;
  validate: (data: Record<string, unknown>) => ValidationResult;
  validateField: (field: string, value: unknown) => string | null;
  clearErrors: () => void;
  clearFieldError: (field: string) => void;
  setFieldError: (field: string, error: string) => void;
}

/**
 * 输入验证Hook
 */
export function useInputValidation(options: UseInputValidationOptions): UseInputValidationReturn {
  const { schema, validateOnChange = false, validateOnBlur = true } = options;
  
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isValidating, setIsValidating] = useState(false);
  
  const validate = useCallback((data: Record<string, unknown>): ValidationResult => {
    setIsValidating(true);
    
    try {
      const result = validateInput(data, schema);
      setErrors(result.errors);
      return result;
    } finally {
      setIsValidating(false);
    }
  }, [schema]);
  
  const validateField = useCallback((field: string, value: unknown): string | null => {
    const fieldSchema = { [field]: schema[field] };
    const fieldData = { [field]: value };
    
    const result = validateInput(fieldData, fieldSchema);
    const error = result.errors[field] || null;
    
    setErrors(prev => ({
      ...prev,
      [field]: error || ''
    }));
    
    return error;
  }, [schema]);
  
  const clearErrors = useCallback(() => {
    setErrors({});
  }, []);
  
  const clearFieldError = useCallback((field: string) => {
    setErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[field];
      return newErrors;
    });
  }, []);
  
  const setFieldError = useCallback((field: string, error: string) => {
    setErrors(prev => ({
      ...prev,
      [field]: error
    }));
  }, []);
  
  const isValid = Object.keys(errors).length === 0 || Object.values(errors).every(error => !error);
  
  return {
    errors,
    isValid,
    isValidating,
    validate,
    validateField,
    clearErrors,
    clearFieldError,
    setFieldError
  };
}

/**
 * 任务验证Hook
 */
export function useTaskValidation() {
  return useInputValidation({
    schema: taskValidationSchema,
    validateOnChange: false,
    validateOnBlur: true
  });
}

/**
 * 搜索验证Hook
 */
export function useSearchValidation() {
  return useInputValidation({
    schema: searchValidationSchema,
    validateOnChange: true,
    validateOnBlur: false
  });
}

/**
 * 设置验证Hook
 */
export function useSettingsValidation() {
  return useInputValidation({
    schema: settingsValidationSchema,
    validateOnChange: false,
    validateOnBlur: true
  });
}

/**
 * 表单字段Props生成器
 */
export function createValidatedFieldProps(
  validation: UseInputValidationReturn,
  field: string,
  options: {
    validateOnChange?: boolean;
    validateOnBlur?: boolean;
  } = {}
) {
  const { validateOnChange = false, validateOnBlur = true } = options;
  
  return {
    error: validation.errors[field],
    onBlur: validateOnBlur ? (e: React.FocusEvent<HTMLInputElement> | unknown) => {
      const value = (e as React.FocusEvent<HTMLInputElement>)?.target?.value ?? e;
      validation.validateField(field, value);
    } : undefined,
    onChange: validateOnChange ? (e: React.ChangeEvent<HTMLInputElement> | unknown) => {
      const value = (e as React.ChangeEvent<HTMLInputElement>)?.target?.value ?? e;
      validation.validateField(field, value);
    } : undefined
  };
}