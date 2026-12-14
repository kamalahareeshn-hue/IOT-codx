'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  Edit3,
  History,
  ImagePlus,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  UploadCloud,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { IotCodxLogo } from '@/components/brand/IotCodxLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MarkdownMessage } from '@/features/ai-copilot/components/MarkdownMessage';
import { serializeToDiagramJson } from '@/features/circuit-editor/lib/diagram-serializer';
import {
  deleteAiConversation,
  fetchAiBackendStatus,
  getAiConversation,
  listAiConversations,
  renameAiConversation,
  sendAiChatRequest,
  sendAiImageAnalysisRequest,
  type AiBackendStatusResponse,
  type ChatConversationRecord,
} from '@/lib/ai-client';
import { useAuth } from '@/lib/auth-store';
import { useProjectWorkspace } from '@/lib/project-store';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES_PER_SEND = 4;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

const WELCOME_MESSAGE = `Hello! Welcome to IOT Codx AI Assistant.

I'm your AI electronics and programming assistant.

I can help you understand microcontrollers, design circuits, debug wiring problems, generate embedded code and analyze uploaded images.

How can I help you today?`;

const QUICK_PROMPTS = [
  'What is ESP32-C3 Super Mini?',
  'What is the difference between Arduino Uno and ESP32?',
  'Explain I2C communication.',
  'How do I connect a DHT22 sensor?',
  'Generate Arduino code for an LED.',
  'Why is my ESP32 not connecting?',
  'Explain this Python error.',
];

interface AttachedPreview {
  id: string;
  file: File;
  previewUrl: string;
  sizeLabel: string;
}

interface UiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  model?: string;
  attachedContext?: string[];
  localImagePreviews?: Array<{ name: string; url: string; sizeLabel: string }>;
  persistedImageMeta?: Array<{ name: string; mimeType: string; sizeBytes: number }>;
  isError?: boolean;
  retryPayload?: {
    text: string;
    files?: File[];
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function AiChatbotWorkspace() {
  const { user, token } = useAuth();
  const { projects, getProjectCircuit, getProjectFiles } = useProjectWorkspace();

  const [selectedProjectId, setSelectedProjectId] = useState<string>(projects[0]?.id ?? '');
  const [attachContext, setAttachContext] = useState<boolean>(true);
  const [backendStatus, setBackendStatus] = useState<AiBackendStatusResponse | null>(null);

  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [attachedImages, setAttachedImages] = useState<AttachedPreview[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [conversations, setConversations] = useState<ChatConversationRecord[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | undefined>(undefined);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const createdUrlsRef = useRef<Set<string>>(new Set());

  // Sync selected project once projects hydrate
  useEffect(() => {
    if (!selectedProjectId && projects[0]) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  // Verify real Gemini backend connectivity on mount
  useEffect(() => {
    let active = true;
    fetchAiBackendStatus().then((status) => {
      if (active) setBackendStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load MongoDB conversation history when signed in
  const refreshConversations = useCallback(async () => {
    if (!token) {
      setConversations([]);
      return;
    }
    setLoadingHistory(true);
    const list = await listAiConversations(token);
    setConversations(list);
    setLoadingHistory(false);
  }, [token]);

  useEffect(() => {
    void refreshConversations();
  }, [refreshConversations]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isGenerating]);

  // Clean up object URLs on unmount (never store uploaded image bytes in localStorage)
  useEffect(() => {
    const urls = createdUrlsRef.current;
    return () => {
      for (const u of urls) {
        URL.revokeObjectURL(u);
      }
      urls.clear();
    };
  }, []);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  const buildWorkspaceContextPayload = useCallback((): Record<string, unknown> | undefined => {
    if (!attachContext || !selectedProject) return undefined;
    const circuit = getProjectCircuit(selectedProject.id, selectedProject.boardType);
    const diagram = serializeToDiagramJson({
      projectId: selectedProject.id,
      projectName: selectedProject.name,
      description: selectedProject.description,
      boardType: selectedProject.boardType,
      components: circuit.components,
      wires: circuit.wires,
      createdAt: selectedProject.createdAt,
    });
    const files = getProjectFiles(selectedProject).map((f) => ({
      path: f.path,
      content: f.content,
    }));

    return {
      projectId: selectedProject.id,
      projectName: selectedProject.name,
      board: selectedProject.boardType,
      language: selectedProject.language,
      diagram,
      files,
    };
  }, [attachContext, selectedProject, getProjectCircuit, getProjectFiles]);

  const validateAndAttachFiles = useCallback(
    (fileList: FileList | File[]) => {
      setUploadError(null);
      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;

      const availableSlots = MAX_IMAGES_PER_SEND - attachedImages.length;
      if (availableSlots <= 0) {
        setUploadError(`You can attach up to ${MAX_IMAGES_PER_SEND} images per message.`);
        return;
      }

      const accepted: AttachedPreview[] = [];
      for (const file of incoming.slice(0, availableSlots)) {
        const mimeOk = ALLOWED_MIME_TYPES.has(file.type.toLowerCase());
        const extOk = ALLOWED_EXTENSIONS.test(file.name);
        if (!mimeOk && !extOk) {
          setUploadError(
            `Unsupported format for "${file.name}". Allowed formats: JPG, JPEG, PNG, WEBP.`
          );
          continue;
        }
        if (file.size === 0) {
          setUploadError(`"${file.name}" is empty.`);
          continue;
        }
        if (file.size > MAX_IMAGE_BYTES) {
          setUploadError(
            `"${file.name}" (${formatBytes(file.size)}) exceeds the 5 MB image size limit.`
          );
          continue;
        }
        const previewUrl = URL.createObjectURL(file);
        createdUrlsRef.current.add(previewUrl);
        accepted.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          previewUrl,
          sizeLabel: formatBytes(file.size),
        });
      }

      if (accepted.length > 0) {
        setAttachedImages((prev) => [...prev, ...accepted]);
      }
    },
    [attachedImages.length]
  );

  const removeAttachedImage = (id: string) => {
    setAttachedImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        createdUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleClearConversation = () => {
    abortControllerRef.current?.abort();
    setIsGenerating(false);
    setMessages([]);
    setUploadError(null);
  };

  const handleNewChat = () => {
    handleClearConversation();
    setActiveConversationId(undefined);
    setInputText('');
    for (const img of attachedImages) {
      URL.revokeObjectURL(img.previewUrl);
      createdUrlsRef.current.delete(img.previewUrl);
    }
    setAttachedImages([]);
  };

  const handleStopGeneration = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsGenerating(false);
  };

  const sendMessageCore = async (params: {
    text: string;
    imagesToSend: AttachedPreview[];
    priorMessages: UiMessage[];
  }) => {
    const trimmed = params.text.trim();
    const hasImages = params.imagesToSend.length > 0;
    if (!trimmed && !hasImages) return;

    setUploadError(null);
    const nowIso = new Date().toISOString();

    const userMessageId = `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const userDisplayText =
      trimmed ||
      'Analyze the attached image(s) carefully and explain visible components, details, and any errors.';

    const userMsg: UiMessage = {
      id: userMessageId,
      role: 'user',
      content: userDisplayText,
      timestamp: nowIso,
      localImagePreviews: params.imagesToSend.map((img) => ({
        name: img.file.name,
        url: img.previewUrl,
        sizeLabel: img.sizeLabel,
      })),
    };

    const nextMessages = [...params.priorMessages, userMsg];
    setMessages(nextMessages);
    setIsGenerating(true);

    const historyForApi = params.priorMessages
      .filter((m) => !m.isError)
      .slice(-16)
      .map((m) => ({ role: m.role, content: m.content }));

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const contextPayload = buildWorkspaceContextPayload();

    if (hasImages) {
      const files = params.imagesToSend.map((i) => i.file);
      const res = await sendAiImageAnalysisRequest({
        images: files,
        prompt: trimmed || undefined,
        conversationId: activeConversationId,
        attachContext,
        history: historyForApi,
        context: contextPayload,
        token,
        signal: controller.signal,
      });

      setIsGenerating(false);
      abortControllerRef.current = null;

      if (!res.success || !res.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: res.detail || 'Image analysis failed.',
            timestamp: new Date().toISOString(),
            isError: true,
            retryPayload: { text: trimmed, files },
          },
        ]);
        return;
      }

      if (res.conversation_id) {
        setActiveConversationId(res.conversation_id);
        void refreshConversations();
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply!,
          timestamp: res.timestamp ?? new Date().toISOString(),
          model: res.model,
          attachedContext: res.attached_context,
        },
      ]);
      return;
    }

    const res = await sendAiChatRequest({
      message: trimmed,
      conversationId: activeConversationId,
      attachContext,
      history: historyForApi,
      context: contextPayload,
      token,
      signal: controller.signal,
    });

    setIsGenerating(false);
    abortControllerRef.current = null;

    if (!res.success || !res.reply) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: res.detail || 'Unable to generate response.',
          timestamp: new Date().toISOString(),
          isError: true,
          retryPayload: { text: trimmed },
        },
      ]);
      return;
    }

    if (res.conversation_id) {
      setActiveConversationId(res.conversation_id);
      void refreshConversations();
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply!,
        timestamp: res.timestamp ?? new Date().toISOString(),
        model: res.model,
        attachedContext: res.attached_context,
      },
    ]);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isGenerating) return;
    if (!inputText.trim() && attachedImages.length === 0) return;

    const currentText = inputText;
    const currentImages = attachedImages;
    setInputText('');
    setAttachedImages([]);

    await sendMessageCore({
      text: currentText,
      imagesToSend: currentImages,
      priorMessages: messages,
    });
  };

  const handleQuickPrompt = async (preset: string) => {
    if (isGenerating) return;
    setInputText('');
    await sendMessageCore({
      text: preset,
      imagesToSend: [],
      priorMessages: messages,
    });
  };

  const handleRetryFailed = async (errorMsg: UiMessage) => {
    if (isGenerating || !errorMsg.retryPayload) return;
    const idx = messages.findIndex((m) => m.id === errorMsg.id);
    // Strip the failed error bubble and the preceding failed user turn before retrying
    const cleanHistory = idx > 0 ? messages.slice(0, Math.max(0, idx - 1)) : [];
    const previews: AttachedPreview[] = (errorMsg.retryPayload.files ?? []).map((file) => {
      const url = URL.createObjectURL(file);
      createdUrlsRef.current.add(url);
      return {
        id: `retry-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        file,
        previewUrl: url,
        sizeLabel: formatBytes(file.size),
      };
    });

    await sendMessageCore({
      text: errorMsg.retryPayload.text,
      imagesToSend: previews,
      priorMessages: cleanHistory,
    });
  };

  const handleRegenerateLast = async () => {
    if (isGenerating) return;
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx < 0) return;
    const actualUserIdx = messages.length - 1 - lastUserIdx;
    const lastUserMsg = messages[actualUserIdx];
    if (!lastUserMsg) return;

    const prior = messages.slice(0, actualUserIdx);
    await sendMessageCore({
      text: lastUserMsg.content,
      imagesToSend: [],
      priorMessages: prior,
    });
  };

  const handleCopyResponse = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMsgId(id);
      setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleLoadConversation = async (convId: string) => {
    if (!token) return;
    const loaded = await getAiConversation(token, convId);
    if (!loaded) return;

    setActiveConversationId(loaded.id);
    setMessages(
      loaded.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        model: m.model,
        attachedContext: m.attached_context,
        persistedImageMeta: m.image_metadata,
      }))
    );
    setHistoryOpen(false);
  };

  const handleSaveRename = async (convId: string) => {
    if (!token || !renameDraft.trim()) {
      setRenamingId(null);
      return;
    }
    const updated = await renameAiConversation(token, convId, renameDraft.trim());
    if (updated) {
      setConversations((prev) => prev.map((c) => (c.id === convId ? updated : c)));
    }
    setRenamingId(null);
  };

  const handleDeleteConversation = async (convId: string) => {
    if (!token) return;
    const ok = await deleteAiConversation(token, convId);
    if (!ok) return;
    setConversations((prev) => prev.filter((c) => c.id !== convId));
    if (activeConversationId === convId) {
      handleNewChat();
    }
  };

  const isConnected = Boolean(backendStatus?.configured);

  return (
    <div
      className="relative mx-auto flex h-[calc(100vh-6.5rem)] min-h-[540px] max-w-6xl overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-void)] shadow-2xl"
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDragActive(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          validateAndAttachFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Drag-and-drop overlay */}
      {dragActive && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-cyan-400 bg-[#050b16]/90 backdrop-blur-sm">
          <UploadCloud className="h-10 w-10 text-cyan-400" />
          <p className="text-sm font-semibold text-white">
            Drop JPG, PNG, or WEBP images to analyze with Gemini
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Up to 4 images, max 5 MB each
          </p>
        </div>
      )}

      {/* Main Chatbot Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* A. Chat Header */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <IotCodxLogo showWordmark={false} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm font-semibold text-white sm:text-base">
                  IOT Codx AI Assistant
                </h1>
                <Badge variant="violet" className="text-[10px]">
                  <Sparkles className="mr-1 h-2.5 w-2.5" />
                  Gemini Powered
                </Badge>
                {backendStatus?.model && isConnected && (
                  <span className="hidden rounded border border-[var(--border-subtle)] bg-[var(--bg-void)] px-1.5 py-0.5 font-mono-code text-[10px] text-cyan-300 md:inline">
                    {backendStatus.model}
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px]">
                {backendStatus === null ? (
                  <span className="text-[var(--text-muted)]">Checking Gemini backend...</span>
                ) : isConnected ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <Wifi className="h-3 w-3" />
                    Connected (Online)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-400">
                    <WifiOff className="h-3 w-3" />
                    Disconnected — Set GEMINI_API_KEY in apps/web/.env.local
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleNewChat}
              className="h-8 px-2.5 text-xs"
            >
              <MessageSquarePlus className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden sm:inline">New Chat</span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant={historyOpen ? 'default' : 'secondary'}
              onClick={() => setHistoryOpen((prev) => !prev)}
              className="h-8 px-2.5 text-xs"
            >
              <History className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Chat History</span>
            </Button>

            {messages.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleClearConversation}
                title="Clear current messages"
                className="h-8 px-2 text-xs text-[var(--text-secondary)] hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Clear</span>
              </Button>
            )}
          </div>
        </header>

        {/* B. Conversation Area */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {/* Welcome Card */}
          {messages.length === 0 && (
            <div className="mx-auto max-w-3xl space-y-5">
              <div className="rounded-xl border border-cyan-500/25 bg-[var(--bg-surface)] p-5 shadow-lg">
                <div className="mb-3 flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/35 bg-cyan-500/15 text-cyan-300">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                      IOT Codx Hardware &amp; Code Co-Pilot
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Multimodal text &amp; circuit photo diagnostics
                    </div>
                  </div>
                </div>
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-200">
                  {WELCOME_MESSAGE}
                </p>
              </div>

              {/* C. Quick Prompt Suggestions */}
              <div className="space-y-2">
                <div className="font-mono-code text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Quick Engineering Prompts
                </div>
                <div className="flex flex-wrap gap-2">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={isGenerating}
                      onClick={() => void handleQuickPrompt(q)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-left text-xs text-[var(--text-secondary)] transition-colors hover:border-cyan-500/50 hover:text-white cursor-pointer disabled:opacity-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Chat Thread */}
          {messages.map((msg, index) => {
            const isUser = msg.role === 'user';
            const isLastAssistant =
              !isUser && !msg.isError && index === messages.length - 1;

            return (
              <div
                key={msg.id}
                className={`mx-auto flex max-w-3xl flex-col ${
                  isUser ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`w-full rounded-xl border p-4 ${
                    isUser
                      ? 'max-w-[85%] border-blue-500/30 bg-[#0d192e] text-slate-100'
                      : msg.isError
                      ? 'border-red-500/40 bg-red-500/10 text-red-200'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-slate-200'
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                    <div className="flex items-center gap-2 font-mono-code uppercase tracking-wider">
                      <span className={isUser ? 'text-blue-300' : 'text-cyan-300'}>
                        {isUser ? user?.name || 'You' : 'IOT Codx Gemini'}
                      </span>
                      {msg.model && (
                        <Badge variant="neutral" className="text-[9px]">
                          {msg.model}
                        </Badge>
                      )}
                      {msg.attachedContext && msg.attachedContext.length > 0 && (
                        <span className="text-[var(--text-muted)]">
                          · Context: {msg.attachedContext.join(', ')}
                        </span>
                      )}
                    </div>
                    <span className="font-mono-code text-[var(--text-muted)]">
                      {formatTime(msg.timestamp)}
                    </span>
                  </div>

                  {/* Local uploaded image thumbnails (session-only object URLs) */}
                  {msg.localImagePreviews && msg.localImagePreviews.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-2">
                      {msg.localImagePreviews.map((img, i) => (
                        <div
                          key={i}
                          className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[#050811]"
                        >
                          <img
                            src={img.url}
                            alt={img.name}
                            className="max-h-48 max-w-xs object-contain"
                          />
                          <div className="border-t border-[var(--border-subtle)] px-2 py-1 font-mono-code text-[10px] text-[var(--text-muted)]">
                            {img.name} ({img.sizeLabel})
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Persisted conversation image metadata pills */}
                  {(!msg.localImagePreviews || msg.localImagePreviews.length === 0) &&
                    msg.persistedImageMeta &&
                    msg.persistedImageMeta.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {msg.persistedImageMeta.map((meta, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono-code text-[10px] text-cyan-200"
                          >
                            <ImagePlus className="h-3 w-3" />
                            {meta.name} ({formatBytes(meta.sizeBytes)})
                          </span>
                        ))}
                      </div>
                    )}

                  {isUser || msg.isError ? (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.content}</p>
                  ) : (
                    <MarkdownMessage content={msg.content} />
                  )}

                  {/* Message Action Controls */}
                  {!isUser && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-2">
                      {!msg.isError && (
                        <button
                          type="button"
                          onClick={() => void handleCopyResponse(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-white cursor-pointer"
                        >
                          {copiedMsgId === msg.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" />
                              <span className="text-emerald-300">Copied response</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy response</span>
                            </>
                          )}
                        </button>
                      )}

                      {isLastAssistant && (
                        <button
                          type="button"
                          disabled={isGenerating}
                          onClick={() => void handleRegenerateLast()}
                          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-white cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>Regenerate</span>
                        </button>
                      )}

                      {msg.isError && msg.retryPayload && (
                        <button
                          type="button"
                          disabled={isGenerating}
                          onClick={() => void handleRetryFailed(msg)}
                          className="inline-flex items-center gap-1 rounded border border-red-400/40 bg-red-500/15 px-2.5 py-0.5 text-[11px] text-red-100 hover:bg-red-500/25 cursor-pointer"
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>Retry</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isGenerating && (
            <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-xl border border-cyan-500/30 bg-[var(--bg-surface)] px-4 py-3 text-xs text-cyan-200">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
              <span>Gemini is thinking and analyzing your request...</span>
              <button
                type="button"
                onClick={handleStopGeneration}
                className="ml-auto inline-flex items-center gap-1 rounded border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[11px] text-red-200 hover:bg-red-500/20 cursor-pointer"
              >
                <Square className="h-2.5 w-2.5 fill-current" />
                Stop
              </button>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Bottom Composer Area */}
        <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-4">
          <div className="mx-auto max-w-3xl space-y-2.5">
            {/* Project Context Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <label className="flex items-center gap-2 text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={attachContext}
                  onChange={(e) => setAttachContext(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[var(--border-subtle)] accent-cyan-400"
                />
                <span>Attach Current Project Context</span>
              </label>

              {projects.length > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Context Project"
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    disabled={!attachContext}
                    className="h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-void)] px-2 text-[11px] text-white focus:border-cyan-400 focus:outline-none disabled:opacity-45"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.boardType})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {uploadError && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs text-red-200">
                <span className="flex items-center gap-2">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
                  {uploadError}
                </span>
                <button
                  type="button"
                  onClick={() => setUploadError(null)}
                  className="text-red-200 hover:text-white"
                  aria-label="Dismiss upload error"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* D. Image Attachment Preview Strip */}
            {attachedImages.length > 0 && (
              <div className="flex flex-wrap gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-2">
                {attachedImages.map((item) => (
                  <div
                    key={item.id}
                    className="group relative flex items-center gap-2 rounded-md border border-cyan-500/30 bg-[var(--bg-surface)] p-1.5 pr-7"
                  >
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="h-11 w-11 rounded object-cover"
                    />
                    <div className="max-w-[130px] truncate text-[11px]">
                      <div className="truncate font-medium text-white">{item.file.name}</div>
                      <div className="font-mono-code text-[10px] text-[var(--text-muted)]">
                        {item.sizeLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAttachedImage(item.id)}
                      aria-label={`Remove ${item.file.name}`}
                      className="absolute right-1.5 top-1.5 rounded bg-black/50 p-0.5 text-[var(--text-secondary)] hover:bg-red-500/30 hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* E. Message Composer */}
            <form onSubmit={handleSubmit} className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                className="hidden"
                aria-label="Upload electronics or code images"
                onChange={(e) => {
                  if (e.target.files) validateAndAttachFiles(e.target.files);
                  e.target.value = '';
                }}
              />

              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isGenerating}
                onClick={() => fileInputRef.current?.click()}
                title="Upload JPG, PNG, or WEBP image (max 5 MB)"
                aria-label="Attach image"
                className="h-10 shrink-0 px-3"
              >
                <Paperclip className="h-4 w-4 text-cyan-400" />
                <span className="hidden sm:inline text-xs">Image</span>
              </Button>

              <textarea
                rows={2}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onPaste={(e) => {
                  const files: File[] = [];
                  for (const item of Array.from(e.clipboardData?.items ?? [])) {
                    if (item.kind === 'file') {
                      const f = item.getAsFile();
                      if (f) files.push(f);
                    }
                  }
                  if (files.length > 0) {
                    validateAndAttachFiles(files);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSubmit();
                  }
                }}
                placeholder="Ask any electronics, circuit, Arduino C++, MicroPython question — or attach/drop a photo..."
                className="min-h-[44px] max-h-36 flex-1 resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] px-3 py-2 text-sm text-white placeholder:text-[var(--text-muted)] focus:border-cyan-400 focus:outline-none"
              />

              {isGenerating ? (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleStopGeneration}
                  className="h-10 shrink-0 px-4"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </Button>
              ) : (
                <Button
                  type="submit"
                  disabled={!inputText.trim() && attachedImages.length === 0}
                  className="h-10 shrink-0 px-4"
                >
                  <Send className="h-4 w-4" />
                  Send
                </Button>
              )}
            </form>
          </div>
        </div>
      </div>

      {/* F. Conversation History Sidebar / Drawer */}
      {historyOpen && (
        <aside
          aria-label="Chat Conversation History"
          className="flex h-full w-72 shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-cyan-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-white">
                Conversations
              </span>
            </div>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              aria-label="Close Chat History"
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
            {!user ? (
              <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3 text-xs text-[var(--text-secondary)]">
                <p>Sign in to save, rename, and resume conversations in MongoDB across sessions.</p>
                <Button asChild size="sm" className="w-full">
                  <Link href="/auth/login">Sign in</Link>
                </Button>
              </div>
            ) : loadingHistory ? (
              <div className="flex items-center gap-2 p-2 text-xs text-[var(--text-muted)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading MongoDB history...
              </div>
            ) : conversations.length === 0 ? (
              <p className="p-2 text-xs text-[var(--text-muted)]">
                No saved conversations yet. Send a message to start a thread.
              </p>
            ) : (
              conversations.map((conv) => {
                const active = conv.id === activeConversationId;
                return (
                  <div
                    key={conv.id}
                    className={`rounded-lg border p-2.5 text-xs transition-colors ${
                      active
                        ? 'border-cyan-500/45 bg-cyan-500/10'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-void)] hover:border-slate-600'
                    }`}
                  >
                    {renamingId === conv.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleSaveRename(conv.id);
                        }}
                        className="flex gap-1"
                      >
                        <input
                          autoFocus
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onBlur={() => void handleSaveRename(conv.id)}
                          className="min-w-0 flex-1 rounded border border-cyan-400 bg-[var(--bg-surface)] px-1.5 py-0.5 text-xs text-white focus:outline-none"
                        />
                      </form>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => void handleLoadConversation(conv.id)}
                          className="min-w-0 flex-1 text-left font-medium text-white hover:text-cyan-300 cursor-pointer"
                        >
                          <div className="truncate">{conv.title}</div>
                          <div className="mt-0.5 font-mono-code text-[10px] text-[var(--text-muted)]">
                            {conv.message_count} msg · {formatTime(conv.updated_at)}
                          </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(conv.id);
                              setRenameDraft(conv.title);
                            }}
                            aria-label="Rename conversation"
                            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-white cursor-pointer"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteConversation(conv.id)}
                            aria-label="Delete conversation"
                            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-red-300 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
