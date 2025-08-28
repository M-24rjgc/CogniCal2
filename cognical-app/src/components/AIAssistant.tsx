import React, { useState, useEffect, useRef } from 'react';
import { Send, Bot, User, AlertCircle, Settings, Mic, MicOff, Volume2, Lightbulb, Clock, X } from 'lucide-react';
import { loadAISettings, getGlobalAIClient, isAIConfigured } from '../lib/ai/AIClient';
import { conversationMemory } from '../lib/ai/ConversationMemory';
import { voiceInteraction } from '../lib/ai/VoiceInteraction';
import { personalizationEngine } from '../lib/ai/PersonalizationEngine';
import { smartTaskCreator } from '../lib/ai/SmartTaskCreator';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  sessionId?: string;
}

interface PersonalizedSuggestion {
  id: string;
  type: string;
  title: string;
  description: string;
  confidence: number;
  estimatedImpact: string;
}

export default function AIAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [isConfigured, setIsConfigured] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [personalizedSuggestions, setPersonalizedSuggestions] = useState<PersonalizedSuggestion[]>([]);
  const [sessionId] = useState(() => `session_${Date.now()}`);
  const [contextMemoryEnabled, setContextMemoryEnabled] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 检查AI配置状态
  useEffect(() => {
    const checkConfig = () => {
      const settings = loadAISettings();
      setIsConfigured(isAIConfigured(settings));
    };
    
    checkConfig();
    // 监听配置变化
    const interval = setInterval(checkConfig, 1000);
    return () => clearInterval(interval);
  }, []);

  // 加载历史对话和个性化建议
  useEffect(() => {
    if (isConfigured) {
      loadConversationHistory();
      loadPersonalizedSuggestions();
    }
  }, [isConfigured, sessionId]);

  // 语音交互状态监听
  useEffect(() => {
    const handleVoiceResult = (text: string) => {
      setInputMessage(text);
      setIsListening(false);
    };

    const handleVoiceError = (error: string) => {
      setError(`语音识别错误: ${error}`);
      setIsListening(false);
    };

    const handleSpeakingStart = () => setIsSpeaking(true);
    const handleSpeakingEnd = () => setIsSpeaking(false);

    // 这里应该添加事件监听器，但由于VoiceInteraction类的实现，我们暂时跳过
    // 在实际应用中，可以通过EventEmitter或其他方式实现

    return () => {
      // 清理事件监听器
    };
  }, []);

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 初始欢迎消息
  useEffect(() => {
    if (isConfigured && messages.length === 0) {
      const welcomeMessage = {
        id: '1',
        role: 'assistant' as const,
        content: '您好！我是CogniCal智能助手。我现在具备了上下文记忆、智能任务创建和个性化建议功能。我可以帮助您管理任务、安排日程、回答问题。请告诉我您需要什么帮助？',
        timestamp: new Date(),
        sessionId
      };
      setMessages([welcomeMessage]);
    }
  }, [isConfigured, messages.length, sessionId]);

  // 加载对话历史
  const loadConversationHistory = async () => {
    try {
      const history = await conversationMemory.getRecentMessages(sessionId, 10);
      if (history.length > 0) {
        const historyMessages = history.map((msg: any) => ({
          id: `history_${msg.timestamp.getTime()}`,
          role: msg.role,
          content: msg.content,
          timestamp: msg.timestamp,
          sessionId: msg.sessionId
        }));
        setMessages(historyMessages);
      }
    } catch (error) {
      console.error('加载对话历史失败:', error);
    }
  };

  // 加载个性化建议
  const loadPersonalizedSuggestions = async () => {
    try {
      const suggestions = await personalizationEngine.generatePersonalizedSuggestions();
      setPersonalizedSuggestions(suggestions.slice(0, 3)); // 只显示前3个建议
    } catch (error) {
      console.error('加载个性化建议失败:', error);
    }
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading || !isConfigured) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: inputMessage.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);
    setError(null);
    
    // 创建新的 AbortController 用于取消请求
    const controller = new AbortController();
    setAbortController(controller);

    try {
      const aiClient = getGlobalAIClient();
      if (!aiClient) {
        throw new Error('AI客户端未初始化');
      }

      // 构建对话上下文
      const conversationContext = messages.slice(-5).map(msg => ({
        role: msg.role,
        content: msg.content
      }));
      
      // 专业的系统提示词
      const systemPrompt = `你是CogniCal智能日程助手，一个专业的时间管理和任务规划AI助手。

## 你的核心能力：
1. **任务管理**：创建、编辑、删除、优先级排序任务
2. **时间规划**：智能安排日程，避免冲突，优化时间分配
3. **自然语言理解**：从用户描述中提取任务信息（标题、时间、优先级等）
4. **个性化建议**：基于用户习惯提供定制化的时间管理建议
5. **上下文记忆**：记住对话历史，提供连贯的交互体验

## 工作流程：
1. **理解用户意图**：分析用户是否想要创建任务、查询信息、或寻求建议
2. **任务识别**：如果用户描述包含任务信息，自动提取并询问是否创建
3. **智能建议**：基于当前任务负载和用户偏好提供优化建议
4. **清晰回复**：用友好、专业的语调提供有用的回答

## 响应格式要求：
- 使用中文回复
- 保持友好和专业的语调
- 如果识别到任务创建意图，明确询问用户确认
- 提供具体、可操作的建议
- 在适当时候主动提供相关功能介绍

## 当前对话上下文：
${conversationContext.map(msg => `${msg.role}: ${msg.content}`).join('\n')}

现在请回答用户的问题：`;

      // 先进行基础的任务意图检测（不调用AI）
      const hasBasicTaskIntent = ['需要', '要做', '计划', '安排', '提醒我', '别忘了',
        '明天', '下周', '今天', '稍后', '记得', '准备',
        '完成', '处理', '联系', '发送', '写', '买',
        '预约', '会议', '电话', '邮件', '报告', '文档'].some(keyword => 
        userMessage.content.includes(keyword)
      );

      // 根据基础检测结果调整系统提示词
      let enhancedSystemPrompt = systemPrompt;
      if (hasBasicTaskIntent) {
        enhancedSystemPrompt += `\n\n用户消息可能包含任务创建意图。请分析用户是否需要创建任务，如果需要，请：
1. 确认任务创建意图
2. 提取任务信息（标题、描述、优先级、截止日期等）
3. 在回复末尾以JSON格式提供任务信息，格式如下：
\`\`\`json
{
  "createTask": true,
  "taskInfo": {
    "title": "任务标题",
    "description": "任务描述",
    "priority": "high|medium|low",
    "dueDate": "YYYY-MM-DD",
    "category": "分类"
  }
}
\`\`\``;
      }

      const response = await aiClient.generateResponse(
        `${enhancedSystemPrompt}\n\n用户问题：${userMessage.content}`,
        {
          useContext: contextMemoryEnabled,
          sessionId,
          enableTaskCreation: false, // 禁用内置任务创建，我们手动处理
          recordInteraction: true,
          abortSignal: controller.signal
        }
      );

      // 解析AI响应中的任务创建信息
       let finalResponse = response;
       const jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/);
       if (jsonMatch) {
         try {
           // 清理JSON字符串，移除注释
           let jsonString = jsonMatch[1]
             .replace(/\/\/.*$/gm, '') // 移除单行注释
             .replace(/\/\*[\s\S]*?\*\//g, '') // 移除多行注释
             .trim();
           
           const taskData = JSON.parse(jsonString);
           if (taskData.createTask && taskData.taskInfo) {
             // 创建任务
             const creationResult = await smartTaskCreator.createTask(taskData.taskInfo, userMessage.content);
             if (creationResult.success) {
               finalResponse = response.replace(/```json[\s\S]*?```/, '');
               finalResponse += `\n\n✅ 已为您创建任务：**${taskData.taskInfo.title}**`;
               if (taskData.taskInfo.dueDate) {
                 finalResponse += `\n📅 截止时间：${taskData.taskInfo.dueDate}`;
               }
               finalResponse += `\n⭐ 优先级：${taskData.taskInfo.priority || '中'}`;
               if (creationResult.taskId) {
                 finalResponse += `\n🆔 任务ID：${creationResult.taskId}`;
               }
             }
           }
         } catch (error) {
           console.error('解析任务创建信息失败:', error);
         }
       }

      const assistantMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: finalResponse,
        timestamp: new Date(),
        sessionId
      };

      // 语音播放响应（如果启用）
      if (isSpeaking) {
        try {
          await voiceInteraction.speak(response);
        } catch (error) {
          console.warn('语音播放失败:', error);
        }
      }

      setMessages(prev => [...prev, assistantMessage]);
    } catch (err: any) {
      console.error('AI聊天失败:', err);
      
      let errorContent = '抱歉，我现在无法回复。';
      let userFriendlyError = err.message || '发送消息失败';
      
      // 根据错误类型提供更具体的提示
      if (err.message?.includes('超时')) {
        errorContent = '抱歉，AI模型响应时间过长。这可能是因为：\n\n1. 模型正在处理复杂请求\n2. LM Studio服务负载较高\n3. 网络连接不稳定\n\n建议：\n• 尝试发送更简短的消息\n• 检查LM Studio是否正常运行\n• 稍后再试';
        userFriendlyError = 'AI响应超时，请稍后重试';
      } else if (err.message?.includes('网络') || err.message?.includes('连接')) {
        errorContent = '网络连接出现问题。请检查：\n\n1. LM Studio是否正在运行\n2. API地址是否正确\n3. 网络连接是否正常\n\n当前配置的API地址可以在设置中查看和修改。';
        userFriendlyError = '网络连接失败';
      } else if (err.message?.includes('API') || err.message?.includes('密钥')) {
        errorContent = 'API配置有问题。请前往设置页面检查：\n\n1. API地址是否正确\n2. 模型名称是否匹配\n3. API密钥是否有效（如果需要）';
        userFriendlyError = 'API配置错误';
      } else if (err.message?.includes('模型')) {
        errorContent = '模型不可用。请检查：\n\n1. LM Studio中是否已加载指定模型\n2. 模型名称是否正确\n3. 模型是否支持聊天功能';
        userFriendlyError = 'AI模型不可用';
      }
      
      setError(userFriendlyError);
      
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: errorContent,
        timestamp: new Date(),
        sessionId
      };
      
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      setAbortController(null);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // 语音输入控制
  const toggleVoiceInput = async () => {
    try {
      if (isListening) {
        voiceInteraction.stopListening();
        setIsListening(false);
      } else {
        await voiceInteraction.startListening();
        setIsListening(true);
      }
    } catch (error: any) {
      setError(`语音功能错误: ${error.message}`);
      setIsListening(false);
    }
  };

  // 语音播放控制
  const toggleSpeech = () => {
    setIsSpeaking(!isSpeaking);
  };

  // 应用个性化建议
  const applySuggestion = (suggestion: PersonalizedSuggestion) => {
    setInputMessage(suggestion.description);
    setShowSuggestions(false);
  };

  // 取消当前请求
  const cancelRequest = () => {
    if (abortController) {
      abortController.abort();
      setAbortController(null);
      setIsLoading(false);
      setError('请求已取消');
      
      const cancelMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: '请求已被用户取消。您可以重新发送消息或尝试更简短的问题。',
        timestamp: new Date(),
        sessionId
      };
      
      setMessages(prev => [...prev, cancelMessage]);
    }
  };

  const clearChat = async () => {
    try {
      await conversationMemory.clearSession();
      setMessages([{
        id: '1',
        role: 'assistant',
        content: '您好！我是CogniCal智能助手。我现在具备了上下文记忆、智能任务创建和个性化建议功能。我可以帮助您管理任务、安排日程、回答问题。请告诉我您需要什么帮助？',
        timestamp: new Date(),
        sessionId
      }]);
      setError(null);
    } catch (error) {
      console.error('清空对话失败:', error);
    }
  };

  if (!isConfigured) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <AlertCircle className="w-16 h-16 text-yellow-500 mb-4" />
        <h2 className="text-2xl font-bold text-gray-800 mb-2">AI功能未配置</h2>
        <p className="text-gray-600 mb-6">
          请先在设置中配置AI服务提供商，然后返回开始聊天。
        </p>
        <button
          onClick={() => window.location.hash = '#/settings'}
          className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Settings className="w-5 h-5" />
          前往设置
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* 头部 */}
      <div className="bg-white border-b border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
              <Bot className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-800">AI智能助手</h1>
              <p className="text-sm text-gray-600">
                {contextMemoryEnabled ? '🧠 记忆模式' : '💭 无记忆模式'} | 
                {isListening ? '🎤 正在听...' : isSpeaking ? '🔊 语音播放' : '随时为您提供帮助'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSuggestions(!showSuggestions)}
              className={`p-2 rounded-lg transition-colors ${
                showSuggestions ? 'bg-yellow-100 text-yellow-600' : 'text-gray-600 hover:bg-gray-100'
              }`}
              title="个性化建议"
            >
              <Lightbulb className="w-5 h-5" />
            </button>
            <button
              onClick={() => setContextMemoryEnabled(!contextMemoryEnabled)}
              className={`p-2 rounded-lg transition-colors ${
                contextMemoryEnabled ? 'bg-blue-100 text-blue-600' : 'text-gray-600 hover:bg-gray-100'
              }`}
              title={contextMemoryEnabled ? '禁用上下文记忆' : '启用上下文记忆'}
            >
              <Clock className="w-5 h-5" />
            </button>
            <button
              onClick={clearChat}
              className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
            >
              清空对话
            </button>
          </div>
        </div>
        
        {/* 个性化建议面板 */}
        {showSuggestions && personalizedSuggestions.length > 0 && (
          <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <h3 className="text-sm font-semibold text-yellow-800 mb-2">💡 个性化建议</h3>
            <div className="space-y-2">
              {personalizedSuggestions.map((suggestion) => (
                <div
                  key={suggestion.id}
                  className="flex items-center justify-between p-2 bg-white rounded border cursor-pointer hover:bg-yellow-50"
                  onClick={() => applySuggestion(suggestion)}
                >
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">{suggestion.title}</p>
                    <p className="text-xs text-gray-600">{suggestion.description}</p>
                  </div>
                  <div className="text-xs text-gray-500">
                    {suggestion.confidence > 0.8 ? '🔥' : suggestion.confidence > 0.6 ? '👍' : '💡'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 消息区域 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {message.role === 'assistant' && (
              <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                <Bot className="w-5 h-5 text-white" />
              </div>
            )}
            
            <div
              className={`max-w-[70%] p-3 rounded-lg ${
                message.role === 'user'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-800 border border-gray-200'
              }`}
            >
              <p className="whitespace-pre-wrap">{message.content}</p>
              <p className={`text-xs mt-2 ${
                message.role === 'user' ? 'text-blue-100' : 'text-gray-500'
              }`}>
                {message.timestamp.toLocaleTimeString()}
              </p>
            </div>

            {message.role === 'user' && (
              <div className="w-8 h-8 bg-gray-600 rounded-full flex items-center justify-center flex-shrink-0">
                <User className="w-5 h-5 text-white" />
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex gap-3 justify-start">
            <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div className="bg-white text-gray-800 border border-gray-200 p-3 rounded-lg">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                  <span className="text-sm text-gray-600">AI正在思考...</span>
                </div>
                <button
                  onClick={cancelRequest}
                  className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                  title="取消请求"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="mx-4 mb-2 p-3 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center gap-2 text-red-700">
            <AlertCircle className="w-4 h-4" />
            <span className="text-sm">{error}</span>
          </div>
        </div>
      )}

      {/* 输入区域 */}
      <div className="bg-white border-t border-gray-200 p-4">
        <div className="flex gap-3">
          <div className="flex flex-col gap-2">
            <button
              onClick={toggleVoiceInput}
              disabled={isLoading}
              className={`p-3 rounded-lg transition-colors flex items-center justify-center ${
                isListening
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
              title={isListening ? '停止语音输入' : '开始语音输入'}
            >
              {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            <button
              onClick={toggleSpeech}
              disabled={isLoading}
              className={`p-3 rounded-lg transition-colors flex items-center justify-center ${
                isSpeaking
                  ? 'bg-green-600 text-white hover:bg-green-700'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
              title={isSpeaking ? '禁用语音播放' : '启用语音播放'}
            >
              <Volume2 className="w-5 h-5" />
            </button>
          </div>
          <textarea
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={isListening ? '正在监听语音输入...' : '输入您的问题或需求...'}
            className="flex-1 resize-none border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            rows={1}
            style={{ minHeight: '44px', maxHeight: '120px' }}
            disabled={isLoading || isListening}
          />
          <button
            onClick={sendMessage}
            disabled={!inputMessage.trim() || isLoading || isListening}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            <Send className="w-5 h-5" />
            发送
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          按 Enter 发送，Shift + Enter 换行 | 🎤 语音输入 | 🔊 语音播放 | 💡 个性化建议
        </p>
      </div>
    </div>
  );
}