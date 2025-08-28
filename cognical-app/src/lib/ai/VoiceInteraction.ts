// 语音交互功能模块
import { conversationMemory } from './ConversationMemory';
import { aiDatabase } from '../database/AIDatabase';

export interface VoiceConfig {
  language: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
}

export interface TTSConfig {
  voice?: SpeechSynthesisVoice;
  rate: number;
  pitch: number;
  volume: number;
  language: string;
}

export interface VoiceRecognitionResult {
  transcript: string;
  confidence: number;
  isFinal: boolean;
  alternatives?: string[];
}

class VoiceInteraction {
  private recognition: any | null = null;
  private synthesis: SpeechSynthesis;
  private isListening: boolean = false;
  private isSupported: boolean = false;
  private voiceConfig: VoiceConfig;
  private ttsConfig: TTSConfig;
  private onResultCallback?: (result: VoiceRecognitionResult) => void;
  private onErrorCallback?: (error: string) => void;
  private onStartCallback?: () => void;
  private onEndCallback?: () => void;

  constructor() {
    this.synthesis = window.speechSynthesis;
    this.isSupported = this.checkSupport();
    
    this.voiceConfig = {
      language: 'zh-CN',
      continuous: false,
      interimResults: true,
      maxAlternatives: 3
    };

    this.ttsConfig = {
      rate: 1.0,
      pitch: 1.0,
      volume: 0.8,
      language: 'zh-CN'
    };

    if (this.isSupported) {
      this.initializeRecognition();
    }
  }

  // 检查浏览器支持
  private checkSupport(): boolean {
    const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition;
    return !!(SpeechRecognition && window.speechSynthesis);
  }

  // 初始化语音识别
  private initializeRecognition(): void {
    const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      console.warn('浏览器不支持语音识别');
      return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.lang = this.voiceConfig.language;
    this.recognition.continuous = this.voiceConfig.continuous;
    this.recognition.interimResults = this.voiceConfig.interimResults;
    this.recognition.maxAlternatives = this.voiceConfig.maxAlternatives;

    // 设置事件监听器
    this.recognition.onstart = () => {
      this.isListening = true;
      this.onStartCallback?.();
    };

    this.recognition.onend = () => {
      this.isListening = false;
      this.onEndCallback?.();
    };

    this.recognition.onresult = async (event: any) => {
      const result = event.results[event.results.length - 1];
      const transcript = result[0].transcript;
      const confidence = result[0].confidence;
      const isFinal = result.isFinal;
      
      const alternatives = Array.from(result)
        .slice(1)
        .map((alt: any) => alt.transcript);

      this.onResultCallback?.({
        transcript,
        confidence,
        isFinal,
        alternatives
      });

      // 如果是最终结果，记录到对话记忆和数据库
      if (isFinal) {
        // 记录语音识别结果
        await aiDatabase.recordUserBehavior({
          userId: 'default_user',
          behaviorType: 'voice_interaction',
          behaviorData: {
            action: 'speech_recognized',
            transcriptLength: transcript.length,
            confidence: confidence,
            success: true
          },
          contextData: {
            transcript: transcript.slice(0, 100), // 只记录前100个字符
            language: this.voiceConfig.language
          }
        });
        
        conversationMemory.addMessage({
          role: 'user',
          content: transcript,
          timestamp: new Date(),
          metadata: {
            topics: ['语音输入'],
            sentiment: 'neutral'
          }
        });
      }
    };

    this.recognition.onerror = async (event: any) => {
      let errorMessage = '语音识别错误';
      
      switch (event.error) {
        case 'no-speech':
          errorMessage = '未检测到语音输入';
          break;
        case 'audio-capture':
          errorMessage = '无法访问麦克风';
          break;
        case 'not-allowed':
          errorMessage = '麦克风权限被拒绝';
          break;
        case 'network':
          errorMessage = '网络连接错误';
          break;
        case 'service-not-allowed':
          errorMessage = '语音服务不可用';
          break;
        default:
          errorMessage = `语音识别错误: ${event.error}`;
      }
      
      // 记录语音识别错误
      await aiDatabase.recordUserBehavior({
        userId: 'default_user',
        behaviorType: 'voice_interaction',
        behaviorData: {
          action: 'speech_recognition_error',
          error: event.error,
          success: false
        }
      });
      
      this.onErrorCallback?.(errorMessage);
    };
  }

  // 开始语音识别
  async startListening(): Promise<void> {
    return new Promise(async (resolve, reject) => {
      if (!this.isSupported) {
        reject(new Error('浏览器不支持语音识别'));
        return;
      }

      if (!this.recognition) {
        reject(new Error('语音识别未初始化'));
        return;
      }

      if (this.isListening) {
        reject(new Error('语音识别已在进行中'));
        return;
      }

      try {
        // 记录语音交互开始
        await aiDatabase.recordUserBehavior({
          userId: 'default_user',
          behaviorType: 'voice_interaction',
          behaviorData: {
            action: 'start_listening',
            language: this.voiceConfig.language,
            continuous: this.voiceConfig.continuous
          },
          contextData: {
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent
          }
        });
        
        this.recognition.start();
        resolve();
      } catch (error) {
        // 记录错误
        await aiDatabase.recordUserBehavior({
          userId: 'default_user',
          behaviorType: 'voice_interaction',
          behaviorData: {
            action: 'start_listening_failed',
            error: (error as Error).message || String(error)
          }
        });
        
        reject(error);
      }
    });
  }

  // 停止语音识别
  async stopListening(): Promise<void> {
    if (this.recognition && this.isListening) {
      // 记录语音识别停止
      await aiDatabase.recordUserBehavior({
        userId: 'default_user',
        behaviorType: 'voice_interaction',
        behaviorData: {
          action: 'stop_listening'
        }
      });
      
      this.recognition.stop();
    }
  }

  // 语音合成
  speak(text: string): Promise<void> {
    const startTime = Date.now();
    
    return new Promise(async (resolve, reject) => {
      if (!this.synthesis) {
        reject(new Error('浏览器不支持语音合成'));
        return;
      }

      // 停止当前播放
      this.synthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = this.ttsConfig.language;
      utterance.rate = this.ttsConfig.rate;
      utterance.pitch = this.ttsConfig.pitch;
      utterance.volume = this.ttsConfig.volume;

      if (this.ttsConfig.voice) {
        utterance.voice = this.ttsConfig.voice;
      }

      utterance.onstart = async () => {
        // 记录语音播放开始
        await aiDatabase.recordUserBehavior({
          userId: 'default_user',
          behaviorType: 'voice_interaction',
          behaviorData: {
            action: 'start_speaking',
            textLength: text.length,
            language: this.ttsConfig.language,
            rate: this.ttsConfig.rate,
            pitch: this.ttsConfig.pitch
          },
          contextData: {
            text: text.slice(0, 100) // 只记录前100个字符
          }
        });
      };

      utterance.onend = async () => {
        const duration = Date.now() - startTime;
        
        // 记录语音播放结束
        await aiDatabase.recordUserBehavior({
          userId: 'default_user',
          behaviorType: 'voice_interaction',
          behaviorData: {
            action: 'speaking_completed',
            duration: duration,
            textLength: text.length,
            success: true
          }
        });
        
        // 记录语音回复到对话记忆
        conversationMemory.addMessage({
          role: 'assistant',
          content: text,
          timestamp: new Date(),
          metadata: {
            topics: ['语音回复'],
            sentiment: 'neutral'
          }
        });
        resolve();
      };

      utterance.onerror = async (event) => {
        const duration = Date.now() - startTime;
        
        // 记录语音播放错误
        await aiDatabase.recordUserBehavior({
          userId: 'default_user',
          behaviorType: 'voice_interaction',
          behaviorData: {
            action: 'speaking_failed',
            duration: duration,
            error: event.error,
            success: false
          }
        });
        
        reject(new Error(`语音合成错误: ${event.error}`));
      };

      this.synthesis.speak(utterance);
    });
  }

  // 停止语音播放
  stopSpeaking(): void {
    if (this.synthesis) {
      this.synthesis.cancel();
    }
  }

  // 获取可用的语音列表
  getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.synthesis ? this.synthesis.getVoices() : [];
  }

  // 设置语音识别配置
  setVoiceConfig(config: Partial<VoiceConfig>): void {
    this.voiceConfig = { ...this.voiceConfig, ...config };
    
    if (this.recognition) {
      this.recognition.lang = this.voiceConfig.language;
      this.recognition.continuous = this.voiceConfig.continuous;
      this.recognition.interimResults = this.voiceConfig.interimResults;
      this.recognition.maxAlternatives = this.voiceConfig.maxAlternatives;
    }
  }

  // 设置语音合成配置
  setTTSConfig(config: Partial<TTSConfig>): void {
    this.ttsConfig = { ...this.ttsConfig, ...config };
  }

  // 设置事件回调
  setCallbacks(callbacks: {
    onResult?: (result: VoiceRecognitionResult) => void;
    onError?: (error: string) => void;
    onStart?: () => void;
    onEnd?: () => void;
  }): void {
    this.onResultCallback = callbacks.onResult;
    this.onErrorCallback = callbacks.onError;
    this.onStartCallback = callbacks.onStart;
    this.onEndCallback = callbacks.onEnd;
  }

  // 检查是否正在监听
  getIsListening(): boolean {
    return this.isListening;
  }

  // 检查是否支持语音功能
  getIsSupported(): boolean {
    return this.isSupported;
  }

  // 检查是否正在播放语音
  getIsSpeaking(): boolean {
    return this.synthesis ? this.synthesis.speaking : false;
  }

  // 语音命令处理
  async processVoiceCommand(command: string): Promise<string> {
    const lowerCommand = command.toLowerCase();
    
    // 记录语音命令处理
    await aiDatabase.recordUserBehavior({
      userId: 'default_user',
      behaviorType: 'voice_interaction',
      behaviorData: {
        action: 'voice_command_processed',
        commandLength: command.length
      },
      contextData: {
        command: command.slice(0, 100)
      }
    });
    
    // 基本语音命令
    if (lowerCommand.includes('清空') || lowerCommand.includes('清除')) {
      return '好的，我已清空对话历史。';
    }
    
    if (lowerCommand.includes('帮助') || lowerCommand.includes('功能')) {
      return '我可以帮您管理任务、安排日程、回答问题。您可以说"创建任务"、"查看日程"或直接告诉我您需要做什么。';
    }
    
    if (lowerCommand.includes('时间') || lowerCommand.includes('几点')) {
      const now = new Date();
      return `现在是${now.toLocaleTimeString('zh-CN')}。`;
    }
    
    if (lowerCommand.includes('日期') || lowerCommand.includes('今天')) {
      const today = new Date();
      return `今天是${today.toLocaleDateString('zh-CN')}。`;
    }
    
    // 返回原始命令，让AI助手处理
    return command;
  }

  // 智能语音交互
  async startSmartConversation(): Promise<void> {
    if (!this.isSupported) {
      throw new Error('浏览器不支持语音功能');
    }

    // 设置连续对话模式
    this.setVoiceConfig({ continuous: true, interimResults: true });
    
    // 开始监听
    await this.startListening();
  }

  // 结束智能对话
  endSmartConversation(): void {
    this.stopListening();
    this.stopSpeaking();
  }
}

// 导出单例实例
export const voiceInteraction = new VoiceInteraction();
export default VoiceInteraction;

// 扩展Window接口以支持语音API
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}