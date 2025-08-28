import OpenAI from "openai";
import { environmentService } from "../environment/EnvironmentService";
import { invoke } from "@tauri-apps/api/core";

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

// 默认配置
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
  }

  // LM Studio helper - 使用 fetch 直接请求，确保始终发送 messages 字段
  private async lmStudioRequest(path: string, body: any) {
    const apiUrl = this.settings.config!.apiUrl.replace(/\/+$/, "");
    const url = `${apiUrl}${path.startsWith("/") ? "" : "/"}${path}`;
    // 在 Tauri 环境中通过后端代理调用以避免 CORS/渲染器网络限制
    if (environmentService.isTauriEnvironment()) {
      try {
        const res = await invoke("proxy_lmstudio", {
          method: "POST",
          path: url,
          body,
        });
        return res as any;
      } catch (err: any) {
        throw new Error(
          err?.message || "LM Studio 请求（通过 Tauri 代理）失败"
        );
      }
    }

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`LM Studio 请求失败: ${res.status} ${txt}`);
      }

      return await res.json();
    } catch (err: any) {
      const hint = `请求到 ${url} 失败：${
        err?.message || err
      }. 在 Tauri 下请确认已启用后端代理或 tauri-plugin-http。`;
      throw new Error(hint);
    }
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
          throw new Error(err?.message || "LM Studio /models 请求（代理）失败");
        }
      }

      try {
        const res = await fetch(url);
        if (!res.ok) {
          const txt = await res.text();
          throw new Error(`LM Studio /models 请求失败: ${res.status} ${txt}`);
        }
        return;
      } catch (err: any) {
        const hint = `无法访问 ${url}：${
          err?.message || err
        }. 如果在Tauri桌面应用中遇到此错误，考虑启用 tauri-plugin-http 插件或检查防火墙/LM Studio 配置。`;
        throw new Error(hint);
      }
    }

    // OpenAI SDK 方式
    if (!this.openai) throw new Error("OpenAI SDK 未初始化");
    await this.openai.chat.completions.create({
      model: this.settings.config!.model,
      messages: [{ role: "user", content: "测试连接" }],
      max_tokens: 1,
    });
  }

  // 生成AI响应
  async generateResponse(prompt: string): Promise<string> {
    if (this.provider === "lmstudio") {
      const body = {
        model: this.settings.config!.model,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 1000,
        temperature: 0.7,
      };

      const data = await this.lmStudioRequest("/chat/completions", body);
      // LM Studio 兼容 OpenAI 回应风格：优先尝试 choices[0].message.content，再尝试 choices[0].text
      const text =
        data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text;
      return text || "No response generated";
    }

    if (!this.openai) throw new Error("OpenAI SDK 未初始化");
    const completion = await this.openai.chat.completions.create({
      model: this.settings.config!.model,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 1000,
      temperature: 0.7,
    });

    return completion.choices[0].message.content || "No response generated";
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
      return JSON.parse(response || "{}");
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
    return JSON.parse(response || "{}");
  }

  // 分析任务
  async analyzeTasks(tasks: any[]): Promise<any> {
    const prompt = `分析以下任务，提供优先级建议和时间安排：${JSON.stringify(
      tasks
    )}`;

    if (this.provider === "lmstudio") {
      const body = {
        model: this.settings.config!.model,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 800,
        temperature: 0.5,
      };

      const data = await this.lmStudioRequest("/chat/completions", body);
      const response =
        data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text;
      return JSON.parse(response || "{}");
    }

    if (!this.openai) throw new Error("OpenAI SDK 未初始化");
    const completion = await this.openai.chat.completions.create({
      model: this.settings.config!.model,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 800,
      temperature: 0.5,
    });

    const response = completion.choices[0].message.content;
    return JSON.parse(response || "{}");
  }
}

// AI调用工具函数 - 不提供降级方案
export async function callAI(
  prompt: string,
  settings: AISettings
): Promise<string> {
  if (!isAIConfigured(settings)) {
    throw new Error("AI功能未配置");
  }

  try {
    const client = new RealAIClient(settings);
    return await client.generateResponse(prompt);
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

export function getGlobalAIClient(): RealAIClient | null {
  const settings = loadAISettings();
  if (!isAIConfigured(settings)) {
    return null;
  }

  if (!globalAIClient) {
    globalAIClient = new RealAIClient(settings);
  }

  return globalAIClient;
}

export function resetGlobalAIClient(): void {
  globalAIClient = null;
}
