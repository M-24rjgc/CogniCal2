import OpenAI from "openai";
import { environmentService } from "../environment/EnvironmentService";
import { serviceLocator } from "../services/ServiceLocator";
import { invoke } from "@tauri-apps/api/core";
import { conversationMemory, ConversationMessage } from './ConversationMemory';

import { personalizationEngine } from './PersonalizationEngine';

// AI配置接口 - 按照.kiro规格文档
export interface AISettings {
  provider: "none" | "openai" | "lmstudio";
  config: {
    apiUrl: string;
    apiKey?: string;
    model: string;
  } | null;
}

export function isAIConfigured(settings: AISettings): boolean {
  return (
    settings.provider !== "none" &&
    settings.config !== null &&
    settings.config.apiUrl.length > 0 &&
    settings.config.model.length > 0 &&
    (settings.provider !== "openai" ||
      (settings.config.apiKey ? settings.config.apiKey.length > 0 : false))
  );
}

// 默认配置 - 不使用AI功能
export const defaultAISettings: AISettings = {
  provider: "none",
  config: null,
};

// 真正的AI客户端类
export class RealAIClient {
  private openai: OpenAI | null = null;
  private settings: AISettings;
  private provider: AISettings["provider"];

  constructor(settings: AISettings) {
    if (!isAIConfigured(settings)) {
      throw new Error("AI功能未配置");
    }

    this.settings = settings;
    this.provider = settings.provider;

    // 仅在使用 OpenAI 时实例化官方 SDK，LM Studio 使用直接的 fetch 请求以保证兼容性
    if (this.provider === "openai") {
      this.openai = new OpenAI({
        baseURL: settings.config!.apiUrl,
        apiKey: settings.config!.apiKey || "not-needed-for-local",
        dangerouslyAllowBrowser: true,
      });
    }
    
    this.initializeFallbackStrategies();
  }

  /**
   * 初始化降级策略
   */
  private initializeFallbackStrategies(): void {
    // 注册LM Studio的降级策略
    serviceLocator.getErrorHandler().registerFallbackStrategy('lmStudioRequest', {
      name: 'openai-fallback',
      description: '使用OpenAI API作为LM Studio的降级方案',
      execute: async () => {
        console.log('LM Studio不可用，尝试使用OpenAI API');
        throw new Error('LM Studio服务不可用，请考虑配置OpenAI API作为替代方案');
      }
    });
  }



  // LM Studio helper - 使用 fetch 直接请求，确保始终发送 messages 字段
  private async lmStudioRequest(path: string, body: any, abortSignal?: AbortSignal) {
    const apiUrl = this.settings.config!.apiUrl.replace(/\/+$/, "");
    const fullUrl = `${apiUrl}${path.startsWith("/") ? "" : "/"}${path}`;
    
    // 设置请求超时时间（30秒）
    const timeoutMs = 30000;
    
    return await serviceLocator.getErrorHandler().executeWithErrorHandling(
      async () => {
        // 在 Tauri 环境中通过后端代理调用以避免 CORS/渲染器网络限制
        if (environmentService.isTauriEnvironment()) {
          const timeoutPromise = new Promise((_, reject) => {
            setTimeout(() => reject(new Error('请求超时')), timeoutMs);
          });
          
          // 确保传递完整的URL给proxy_lmstudio
          const requestPromise = serviceLocator.getErrorHandler().handleTauriCommand(
            () => invoke("proxy_lmstudio", {
              method: "POST",
              path: fullUrl, // 这里已经是完整的URL
              body,
            }),
            {
              fallback: () => null,
              retryCount: 2,
              retryDelay: 1000
            }
          );
          
          // 如果有 abortSignal，监听取消事件
          if (abortSignal) {
            const abortPromise = new Promise((_, reject) => {
              abortSignal.addEventListener('abort', () => {
                reject(new Error('请求已被用户取消'));
              });
            });
            
            const res = await Promise.race([requestPromise, timeoutPromise, abortPromise]);
            return res as any;
          }
          
          const res = await Promise.race([requestPromise, timeoutPromise]);
          return res as any;
        }

        // 浏览器环境下通过Vite代理访问LM Studio
        const browserApiUrl = this.settings.config!.apiUrl.replace(/\/+$/, "");
        // 将localhost:1234替换为代理路径/api/lmstudio
        const proxyUrl = browserApiUrl.replace('http://localhost:1234', '/api/lmstudio');
        const url = `${proxyUrl}${path}`;
        
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: abortSignal
        });

        if (!response.ok) {
          throw new Error(`LM Studio请求失败: ${response.status} ${response.statusText}`);
        }

        return await response.json();
      },
      'lmStudioRequest',
      {
        retryOptions: {
          maxAttempts: 3,
          baseDelay: 1000,
          maxDelay: 5000,
          backoffFactor: 2
        }
      }
    );
  }

  // 测试连接
  async testConnection(): Promise<void> {
    if (this.provider === "lmstudio") {
      // 对 LM Studio 使用 GET /models 以确保服务可达
      const apiUrl = this.settings.config!.apiUrl.replace(/\/+$/, "");
      const url = `${apiUrl}/models`;
      if (environmentService.isTauriEnvironment()) {
        try {
          await invoke("proxy_lmstudio", { method: "GET", path: url });
          return;
        } catch (err: any) {
          console.error('LM Studio连接测试失败:', { url, error: err });
          throw new Error(`LM Studio连接测试失败: ${err?.message || '未知错误'}\n\n请检查：\n1. LM Studio是否正在运行\n2. 模型是否已加载\n3. API地址是否正确: ${apiUrl}`);
        }
      }

      // 浏览器环境下通过代理测试LM Studio连接
      try {
        const proxyUrl = url.replace('http://localhost:1234', '/api/lmstudio');
        const response = await fetch(proxyUrl);
        
        if (!response.ok) {
          throw new Error(`LM Studio连接测试失败: ${response.status} ${response.statusText}`);
        }
        
        return;
      } catch (error: any) {
        if (error.message.includes('fetch')) {
          throw new Error(
            `无法连接到 LM Studio 服务。请确保：\n\n` +
            `1. LM Studio 正在运行并监听端口 1234\n` +
            `2. 已加载模型并启动服务器\n` +
            `3. 防火墙允许本地连接\n\n` +
            `如果问题持续，可以尝试：\n` +
            `- 使用 Tauri 桌面应用版本\n` +
            `- 配置使用 OpenAI API 服务`
          );
        }
        throw error;
      }
    }

    if (this.provider === "openai") {
      try {
        if (!this.openai) throw new Error("OpenAI SDK 未初始化");
        // 测试OpenAI连接
        await this.openai.models.list();
        return;
      } catch (err: any) {
        const hint = `OpenAI API 连接失败：${
          err?.message || err
        }. 请检查 API 密钥、网络连接和 API 地址是否正确。`;
        throw new Error(hint);
      }
    }

    throw new Error("未知的 AI 提供商");
  }

  // 生成AI响应（增强版，支持上下文记忆）
  async generateResponse(prompt: string, options?: {
    useContext?: boolean;
    sessionId?: string;
    recordInteraction?: boolean;
    abortSignal?: AbortSignal;
  }): Promise<string> {
    const {
      useContext = true,
      sessionId,
      recordInteraction = true,
      abortSignal
    } = options || {};

    let enhancedPrompt = prompt;
    
    // 添加上下文记忆
    if (useContext) {
      const context = await conversationMemory.getRelevantContext(prompt, parseInt(sessionId || '0') || 5);
      if (context.length > 0) {
        const contextStr = context.map((msg: ConversationMessage) => `${msg.role}: ${msg.content}`).join('\n');
        enhancedPrompt = `上下文:\n${contextStr}\n\n当前问题: ${prompt}`;
      }
    }

    // 记录用户消息
    if (recordInteraction) {
      await conversationMemory.addMessage({
        role: 'user',
        content: prompt,
        timestamp: new Date()
      });
    }
    let response: string;

    if (this.provider === "lmstudio") {
      const body = {
        model: this.settings.config!.model,
        messages: [{ role: "user", content: enhancedPrompt }],
        max_tokens: 1000,
        temperature: 0.7,
      };

      const data = await this.lmStudioRequest("/chat/completions", body, abortSignal);
      // LM Studio 兼容 OpenAI 回应风格：优先尝试 choices[0].message.content，再尝试 choices[0].text
      response = data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text || "No response generated";
      
      // 检查响应是否为无效值
      if (!response || response.trim() === '' || response.trim().toLowerCase() === 'none' || response.trim().toLowerCase() === 'null') {
        console.warn('LM Studio返回了无效响应:', response, '原始数据:', data);
        response = "抱歉，AI模型暂时无法生成有效响应。请检查模型是否正确加载，或尝试重新发送消息。";
      }
    } else {
      if (!this.openai) throw new Error("OpenAI SDK 未初始化");
      const completion = await this.openai.chat.completions.create({
        model: this.settings.config!.model,
        messages: [{ role: "user", content: enhancedPrompt }],
        max_tokens: 1000,
        temperature: 0.7,
      });

      response = completion.choices[0].message.content || "No response generated";
    }

    // 记录AI响应
    if (recordInteraction) {
      await conversationMemory.addMessage({
        role: 'assistant',
        content: response,
        timestamp: new Date()
      });
    }



    // 记录用户行为用于个性化学习
    if (recordInteraction) {
      try {
        await personalizationEngine.recordUserBehavior({
          type: 'ai_interaction',
          timestamp: new Date(),
          duration: undefined,
          success: true,
          context: [prompt.substring(0, 50)]
        });
      } catch (error) {
        console.warn('记录用户行为失败:', error);
      }
    }

    return response;
  }

  // 解析自然语言输入
  async parseNaturalLanguage(input: string): Promise<any> {
    const systemPrompt = `解析用户输入，提取日历事件信息。返回JSON格式：
    {
      "action": "create_event|update_event|query",
      "title": "事件标题", 
      "datetime": "2024-01-01T10:00:00",
      "duration": 60,
      "attendees": ["参与者"],
      "location": "地点"
    }`;

    if (this.provider === "lmstudio") {
      const body = {
        model: this.settings.config!.model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: input },
        ],
        max_tokens: 500,
        temperature: 0.3,
      };

      const data = await this.lmStudioRequest("/chat/completions", body);
      const response =
        data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text;
      
      // 处理AI响应的健壮性检查
      if (!response || response.trim() === '' || response === 'None' || response === 'null') {
        return {};
      }
      
      try {
        // 尝试提取markdown格式的JSON
        let cleanResponse = response.trim();
        if (cleanResponse.includes('```json')) {
          const jsonMatch = cleanResponse.match(/```json\s*([\s\S]*?)\s*```/);
          if (jsonMatch) {
            cleanResponse = jsonMatch[1].trim();
          }
        } else if (cleanResponse.includes('```')) {
          const codeMatch = cleanResponse.match(/```[\s\S]*?\s*([\s\S]*?)\s*```/);
          if (codeMatch) {
            cleanResponse = codeMatch[1].trim();
          }
        }
        
        return JSON.parse(cleanResponse);
      } catch (error) {
        console.error('解析自然语言分析结果失败:', error, '原始响应:', response);
        return {};
      }
    }

    if (!this.openai) throw new Error("OpenAI SDK 未初始化");
    const completion = await this.openai.chat.completions.create({
      model: this.settings.config!.model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: input },
      ],
      max_tokens: 500,
      temperature: 0.3,
    });

    const response = completion.choices[0].message.content;
    
    // 处理AI响应的健壮性检查
    if (!response || response.trim() === '' || response === 'None' || response === 'null') {
      return {};
    }
    
    try {
      // 尝试提取markdown格式的JSON
      let cleanResponse = response.trim();
      if (cleanResponse.includes('```json')) {
        const jsonMatch = cleanResponse.match(/```json\s*([\s\S]*?)\s*```/);
        if (jsonMatch) {
          cleanResponse = jsonMatch[1].trim();
        }
      } else if (cleanResponse.includes('```')) {
        const codeMatch = cleanResponse.match(/```[\s\S]*?\s*([\s\S]*?)\s*```/);
        if (codeMatch) {
          cleanResponse = codeMatch[1].trim();
        }
      }
      
      return JSON.parse(cleanResponse);
    } catch (error) {
      console.error('解析自然语言分析结果失败:', error, '原始响应:', response);
      return {};
    }
  }

  // 分析任务（增强版，集成个性化建议）
  async analyzeTasks(tasks: any[]): Promise<any> {
    // 获取个性化建议
    const personalizedSuggestions = await personalizationEngine.generatePersonalizedSuggestions();
    const behaviorStats = personalizationEngine.getBehaviorStatistics();
    
    const prompt = `基于以下信息分析任务并提供建议：

任务列表：${JSON.stringify(tasks)}

个性化建议：${JSON.stringify(personalizedSuggestions)}

用户行为统计：${JSON.stringify(behaviorStats)}

请提供：
1. 任务优先级排序
2. 时间安排建议
3. 个性化的执行策略
4. 潜在的效率提升点

返回JSON格式的分析结果。`;

    let response: string;

    if (this.provider === "lmstudio") {
      const body = {
        model: this.settings.config!.model,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 1200,
        temperature: 0.5,
      };

      const data = await this.lmStudioRequest("/chat/completions", body);
      response = data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text || "{}";
    } else {
      if (!this.openai) throw new Error("OpenAI SDK 未初始化");
      const completion = await this.openai.chat.completions.create({
        model: this.settings.config!.model,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 1200,
        temperature: 0.5,
      });

      response = completion.choices[0].message.content || "{}";
    }

    try {
      // 处理AI响应的健壮性检查
      if (!response || response.trim() === '' || response === 'None' || response === 'null') {
        return {
          error: 'AI返回空响应',
          rawResponse: response
        };
      }
      
      // 尝试提取markdown格式的JSON
      let cleanResponse = response.trim();
      if (cleanResponse.includes('```json')) {
        const jsonMatch = cleanResponse.match(/```json\s*([\s\S]*?)\s*```/);
        if (jsonMatch) {
          cleanResponse = jsonMatch[1].trim();
        }
      } else if (cleanResponse.includes('```')) {
        const codeMatch = cleanResponse.match(/```[\s\S]*?\s*([\s\S]*?)\s*```/);
        if (codeMatch) {
          cleanResponse = codeMatch[1].trim();
        }
      }
      
      return JSON.parse(cleanResponse);
    } catch (error) {
      console.error('解析AI分析结果失败:', error, '原始响应:', response);
      return {
        error: '分析结果解析失败',
        rawResponse: response
      };
    }
  }
}

// AI调用工具函数 - 不提供降级方案（增强版）
export async function callAI(
  prompt: string,
  settings: AISettings,
  options?: {
    useContext?: boolean;
    sessionId?: string;
    recordInteraction?: boolean;
  }
): Promise<string> {
  if (!isAIConfigured(settings)) {
    throw new Error("AI功能未配置");
  }

  try {
    const client = new RealAIClient(settings);
    return await client.generateResponse(prompt, options);
  } catch (error: any) {
    // 直接抛出错误，不提供备用方案
    if (error.message.includes("API key")) {
      throw new Error("API密钥无效，请检查设置");
    } else if (error.message.includes("model")) {
      throw new Error("模型不可用，请检查模型名称");
    } else if (error.message.includes("network")) {
      throw new Error("网络连接失败，请检查网络和API地址");
    } else {
      throw new Error(`AI服务调用失败: ${error.message}`);
    }
  }
}

// 连接测试函数
export async function testAIConnection(settings: AISettings): Promise<void> {
  const client = new RealAIClient(settings);
  await client.testConnection();
}

// 设置存储函数
export function saveAISettings(settings: AISettings): void {
  localStorage.setItem("ai_settings", JSON.stringify(settings));
}

export function loadAISettings(): AISettings {
  const stored = localStorage.getItem("ai_settings");
  return stored ? JSON.parse(stored) : defaultAISettings;
}

// 全局AI客户端实例
let globalAIClient: RealAIClient | null = null;
let lastSettings: string | null = null;

export function getGlobalAIClient(): RealAIClient | null {
  const settings = loadAISettings();
  if (!isAIConfigured(settings)) {
    return null;
  }

  // 检查设置是否发生变化
  const currentSettingsStr = JSON.stringify(settings);
  if (!globalAIClient || lastSettings !== currentSettingsStr) {
    globalAIClient = new RealAIClient(settings);
    lastSettings = currentSettingsStr;
  }

  return globalAIClient;
}

export function resetGlobalAIClient(): void {
  globalAIClient = null;
}
