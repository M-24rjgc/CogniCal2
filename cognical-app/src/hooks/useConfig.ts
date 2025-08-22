import { useState, useEffect, useCallback } from 'react';
import { configService, AppConfig, defaultConfig } from '../lib/config/ConfigService';
import { toast } from '../components/ui/use-toast';

/**
 * 配置管理Hook
 * 提供配置的加载、更新和重置功能
 */
export function useConfig() {
  const [config, setConfig] = useState<AppConfig>(defaultConfig);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // 加载配置
  useEffect(() => {
    const loadConfig = async () => {
      setIsLoading(true);
      setError(null);
      
      try {
        const loadedConfig = await configService.getConfig();
        setConfig(loadedConfig);
      } catch (err) {
        console.error('加载配置失败:', err);
        setError('加载配置失败');
        
        // 显示错误提示
        toast({
          title: "配置加载失败",
          description: err instanceof Error ? err.message : "未知错误",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };
    
    loadConfig();
  }, []);
  
  /**
   * 更新配置
   * @param newConfig 要更新的配置项
   * @param showToast 是否显示Toast提示
   * @returns 是否更新成功
   */
  const updateConfig = useCallback(async (
    newConfig: Partial<AppConfig>, 
    showToast: boolean = false
  ): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    
    try {
      const updatedConfig = await configService.updateConfig(newConfig);
      setConfig(updatedConfig);
      
      // 显示成功提示
      if (showToast) {
        toast({
          title: "设置已更新",
          description: "配置已成功保存",
        });
      }
      
      return true;
    } catch (err) {
      console.error('更新配置失败:', err);
      setError(err instanceof Error ? err.message : '更新配置失败');
      
      // 显示错误提示
      toast({
        title: "更新配置失败",
        description: err instanceof Error ? err.message : "未知错误",
        variant: "destructive",
      });
      
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  /**
   * 重置配置为默认值
   * @param showToast 是否显示Toast提示
   * @returns 是否重置成功
   */
  const resetConfig = useCallback(async (showToast: boolean = false): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    
    try {
      const defaultConfig = await configService.resetConfig();
      setConfig(defaultConfig);
      
      // 显示成功提示
      if (showToast) {
        toast({
          title: "设置已重置",
          description: "所有配置已恢复为默认值",
        });
      }
      
      return true;
    } catch (err) {
      console.error('重置配置失败:', err);
      setError(err instanceof Error ? err.message : '重置配置失败');
      
      // 显示错误提示
      toast({
        title: "重置配置失败",
        description: err instanceof Error ? err.message : "未知错误",
        variant: "destructive",
      });
      
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  /**
   * 获取特定配置项的值
   * @param key 配置项的键
   * @returns 配置项的值
   */
  const getConfigValue = useCallback(<K extends keyof AppConfig>(key: K): AppConfig[K] => {
    return config[key];
  }, [config]);
  
  return {
    config,
    isLoading,
    error,
    updateConfig,
    resetConfig,
    getConfigValue
  };
}