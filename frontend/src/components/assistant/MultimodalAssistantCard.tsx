'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import type {
  AssistantChatResponse,
  AssistantContextInput,
  AssistantStatusResponse,
  PredictionResponse,
} from '@/types';
import {
  sendAssistantMessageV3,
  resetAssistantConversationV3,
  fetchAssistantStatusV3,
} from '@/services/api';

interface MultimodalAssistantCardProps {
  imageFile?: File | null;
  previewUrl?: string | null;
  prediction?: PredictionResponse | null;
  className?: string;
}

interface MessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  references?: AssistantChatResponse['grounded_references'];
  uncertainties?: string[];
  disclaimers?: string[];
  providerMeta?: AssistantChatResponse['provider_metadata'];
}

const formatInline = (text: string) => {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-inherit">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
};

const renderFormattedContent = (content: string, isUser: boolean) => {
  if (isUser) {
    return <div className="whitespace-pre-wrap font-sans text-xs sm:text-sm">{content}</div>;
  }

  const lines = content.split('\n');
  return (
    <div className="font-sans text-xs sm:text-sm space-y-1">
      {lines.map((line, idx) => {
        if (line.startsWith('### ')) {
          return (
            <h4 key={idx} className="font-bold text-xs sm:text-sm text-[var(--color-text-1)] mt-2 mb-0.5">
              {formatInline(line.slice(4))}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={idx} className="font-bold text-sm sm:text-base text-[var(--color-text-1)] mt-2.5 mb-1">
              {formatInline(line.slice(3))}
            </h3>
          );
        }
        if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-1.5 ml-2">
              <span className="text-[var(--color-brand)] font-bold shrink-0">•</span>
              <span className="leading-relaxed">{formatInline(line.trim().slice(2))}</span>
            </div>
          );
        }
        if (!line.trim()) {
          return <div key={idx} className="h-1" />;
        }
        return (
          <p key={idx} className="leading-relaxed">
            {formatInline(line)}
          </p>
        );
      })}
    </div>
  );
};

const QUICK_PROMPTS = [
  { label: 'Calorie Breakdown', text: 'Which food contributes the most calories and what is the macro breakdown?' },
  { label: 'Why Approximate?', text: 'Why is this nutrition estimate approximate?' },
  { label: 'Ingredients', text: 'What ingredients are visually detected versus canonical recipe assumptions?' },
  { label: 'Allergens & Diet', text: 'Are there any potential allergens or dietary flags for this dish?' },
  { label: 'Portion Info', text: 'How is the portion weight and volume estimated?' },
];

export const MultimodalAssistantCard: React.FC<MultimodalAssistantCardProps> = ({
  imageFile,
  previewUrl,
  prediction,
  className = '',
}) => {
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [statusInfo, setStatusInfo] = useState<AssistantStatusResponse | null>(null);
  const [includeUserContext, setIncludeUserContext] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to latest message
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Fetch provider status on mount
  useEffect(() => {
    fetchAssistantStatusV3()
      .then((data) => setStatusInfo(data))
      .catch(() => {});
  }, []);

  // Set initial welcome message when loaded
  useEffect(() => {
    if (messages.length === 0) {
      const initialReply = prediction?.predicted_class
        ? `Hello! I have analyzed this dish as **${prediction.predicted_class}** (${prediction.confidence_percentage} confidence). How can I assist you with its nutrition, ingredients, or portion estimation?`
        : 'Hello! I am your FoodVision Assistant. You can ask me questions about your food photos, nutrition estimates, ingredients, or culinary dietary attributes.';

      setMessages([
        {
          id: 'msg_welcome',
          role: 'assistant',
          content: initialReply,
          timestamp: Date.now(),
        },
      ]);
    }
  }, [prediction, messages.length]);

  // Build context payload from current props
  const buildCurrentContext = useCallback((): AssistantContextInput => {
    const ctx: AssistantContextInput = {};
    if (prediction) {
      ctx.dish_name = prediction.predicted_class;
      ctx.raw_class = prediction.raw_class;
      ctx.dish_confidence = prediction.confidence;
      ctx.is_low_confidence = prediction.is_low_confidence;
      if (prediction.calorie_info) {
        ctx.calories_kcal = prediction.calorie_info.calories;
      }
      if (prediction.top_predictions) {
        ctx.top_predictions = prediction.top_predictions.map((p) => ({
          class_name: p.class_name,
          confidence: p.confidence,
        }));
      }
    }
    return ctx;
  }, [prediction]);

  // Handle sending a message
  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputText).trim();
    if (!query || isLoading) return;

    setErrorMsg(null);
    setInputText('');

    const userMsgId = `usr_${Date.now()}`;
    const userMsg: MessageItem = {
      id: userMsgId,
      role: 'user',
      content: query,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const context = buildCurrentContext();
      const res = await sendAssistantMessageV3({
        message: query,
        file: imageFile,
        conversationId,
        context,
        includeUserContext,
      });

      setConversationId(res.conversation_id);

      const botMsg: MessageItem = {
        id: `asst_${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        timestamp: Date.now(),
        references: res.grounded_references,
        uncertainties: res.uncertainty_notes,
        disclaimers: res.disclaimers,
        providerMeta: res.provider_metadata,
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Assistant request failed.';
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  // Handle conversation reset
  const handleResetConversation = async () => {
    if (conversationId) {
      try {
        await resetAssistantConversationV3(conversationId);
      } catch {
        // graceful ignore
      }
    }
    setConversationId(null);
    setMessages([
      {
        id: `msg_${Date.now()}`,
        role: 'assistant',
        content: 'Conversation history has been cleared. What would you like to explore next?',
        timestamp: Date.now(),
      },
    ]);
  };

  return (
    <div
      className={`rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] shadow-md overflow-hidden flex flex-col ${className}`}
      id="multimodal-assistant-card"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[var(--color-border)] bg-[var(--color-surface-2)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[var(--color-brand)]/15 text-[var(--color-brand)] flex items-center justify-center font-bold text-xs border border-[var(--color-brand)]/25">
            AI
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[var(--color-text-1)]">
                Food Intelligence Assistant
              </h3>
              <span
                className={`text-[10px] uppercase font-mono px-2.5 py-0.5 rounded-full font-medium border ${
                  statusInfo?.is_external || statusInfo?.provider_type === 'external'
                    ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30'
                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                }`}
              >
                {statusInfo?.is_external || statusInfo?.provider_type === 'external'
                  ? '✨ GEMINI POWERED'
                  : 'LOCAL GROUNDED'}
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-3)]">
              Phase 6E • Context-aware multimodal explanations & nutrition insights
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* User Context Privacy Toggle */}
          <label className="flex items-center gap-1.5 cursor-pointer text-xs text-[var(--color-text-2)] hover:text-[var(--color-text-1)] transition-colors select-none">
            <input
              type="checkbox"
              checked={includeUserContext}
              onChange={(e) => setIncludeUserContext(e.target.checked)}
              className="rounded border-[var(--color-border)] text-[var(--color-brand)] focus:ring-0 w-3.5 h-3.5 cursor-pointer"
            />
            <span>Include Targets</span>
          </label>

          {/* Reset Conversation Button */}
          <button
            onClick={handleResetConversation}
            className="text-xs text-[var(--color-text-3)] hover:text-[var(--color-text-1)] px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-3)] transition-all font-mono"
            title="Clear conversation history"
          >
            Clear History
          </button>
        </div>
      </div>

      {/* Active Image / Context Pill Bar */}
      {(previewUrl || prediction) && (
        <div className="px-5 py-2.5 bg-[var(--color-surface-2)] border-b border-[var(--color-border)] flex items-center gap-3 text-xs text-[var(--color-text-2)] overflow-x-auto">
          {previewUrl && (
            <div className="flex items-center gap-2 pr-3 border-r border-[var(--color-border)] shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Active food context"
                className="w-6 h-6 rounded object-cover border border-[var(--color-border)]"
              />
              <span className="font-medium text-[var(--color-text-1)]">Photo Attached</span>
            </div>
          )}
          {prediction && (
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[var(--color-text-3)]">Identified:</span>
              <span className="font-semibold text-[var(--color-text-1)]">
                {prediction.predicted_class}
              </span>
              <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                ({prediction.confidence_percentage})
              </span>
              {prediction.calorie_info && (
                <span className="text-[var(--color-text-3)] font-mono text-[11px] ml-1">
                  • ~{prediction.calorie_info.calories} kcal
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Message History Feed */}
      <div className="p-5 flex-1 overflow-y-auto space-y-4 max-h-[460px] min-h-[280px] bg-[var(--color-surface-1)]">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${
              m.role === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-[var(--color-brand)] text-white shadow-sm border border-[var(--color-brand)]'
                  : 'bg-[var(--color-surface-2)] text-[var(--color-text-1)] border border-[var(--color-border)] shadow-xs'
              }`}
            >
              {/* Message Content with rich structured formatting */}
              {renderFormattedContent(m.content, m.role === 'user')}

              {/* Grounded Reference Badges */}
              {m.references && m.references.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-[var(--color-border)] flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-mono uppercase text-[var(--color-text-3)]">
                    Evidence:
                  </span>
                  {m.references.map((ref, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-md bg-[var(--color-surface-1)] text-[var(--color-text-2)] border border-[var(--color-border)]"
                      title={ref.provenance || undefined}
                    >
                      <span className="font-medium text-[var(--color-text-1)]">
                        {ref.entity_name}
                      </span>
                      {ref.value && <span className="text-[var(--color-brand)]">{ref.value}</span>}
                    </span>
                  ))}
                </div>
              )}

              {/* Uncertainty Disclosures */}
              {m.uncertainties && m.uncertainties.length > 0 && (
                <div className="mt-2.5 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300 space-y-1">
                  {m.uncertainties.map((u, i) => (
                    <div key={i} className="flex items-start gap-1.5">
                      <span className="shrink-0">⚠️</span>
                      <span>{u}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Provider Metadata Footer */}
              {m.providerMeta && (
                <div className="mt-2 text-[10px] text-[var(--color-text-3)] font-mono flex items-center justify-between">
                  <span>
                    {m.providerMeta.is_external
                      ? `✨ Gemini (${m.providerMeta.model})`
                      : m.providerMeta.provider_name}
                  </span>
                  <span>{m.providerMeta.latency_ms.toFixed(1)} ms</span>
                </div>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-start gap-2">
            <div className="rounded-2xl px-4 py-3 bg-[var(--color-surface-2)] text-[var(--color-text-2)] border border-[var(--color-border)] text-xs flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-[var(--color-brand)] animate-ping" />
              <span>Analyzing food context...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts Chips */}
      <div className="px-5 py-2.5 border-t border-[var(--color-border)] bg-[var(--color-surface-2)] flex items-center gap-2 overflow-x-auto">
        <span className="text-[11px] text-[var(--color-text-3)] shrink-0 font-medium">
          Quick Ask:
        </span>
        {QUICK_PROMPTS.map((qp, i) => (
          <button
            key={i}
            onClick={() => handleSendMessage(qp.text)}
            disabled={isLoading}
            className="shrink-0 text-xs px-3 py-1 rounded-full bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-3)] text-[var(--color-text-2)] hover:text-[var(--color-text-1)] border border-[var(--color-border)] transition-colors select-none font-medium shadow-xs disabled:opacity-50"
          >
            {qp.label}
          </button>
        ))}
      </div>

      {/* Error Notice */}
      {errorMsg && (
        <div className="px-5 py-2.5 bg-rose-500/10 border-t border-rose-500/20 text-xs text-rose-600 dark:text-rose-400 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button
            onClick={() => setErrorMsg(null)}
            className="text-[11px] font-mono underline hover:no-underline ml-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="p-3.5 border-t border-[var(--color-border)] bg-[var(--color-surface-2)] flex items-center gap-2"
      >
        <input
          ref={inputRef}
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Ask about calories, ingredients, portion, or uncertainty..."
          disabled={isLoading}
          className="flex-1 bg-[var(--color-surface-1)] text-[var(--color-text-1)] placeholder-[var(--color-text-3)] text-xs sm:text-sm px-4 py-2.5 rounded-xl border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-brand)] transition-colors disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isLoading || !inputText.trim()}
          className="px-5 py-2.5 rounded-xl bg-[var(--color-brand)] hover:opacity-95 disabled:opacity-40 text-white font-medium text-xs sm:text-sm transition-all shadow-sm shrink-0 cursor-pointer"
        >
          {isLoading ? '...' : 'Send'}
        </button>
      </form>
    </div>
  );
};

