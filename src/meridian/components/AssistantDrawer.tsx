import React, {useEffect, useRef, useState} from 'react';
import {
  ArrowRight,
  Maximize2,
  Mic,
  MicOff,
  Radio,
  Send,
  Square,
  Terminal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {AssistantMutations, AssistantReply} from '../lib/assistantEngine';
import type {StewardVoiceController} from '../hooks/useStewardVoice';

interface AssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  onExpandFull: () => void;
  history: Array<{command: string; reply: AssistantReply}>;
  onExecute: (command: string, speakResponse?: boolean) => void;
  mutations: AssistantMutations;
  voiceRepliesEnabled: boolean;
  onToggleVoiceReplies: () => void;
  voice: StewardVoiceController;
}

export const AssistantDrawer: React.FC<AssistantDrawerProps> = ({
  open,
  onClose,
  onExpandFull,
  history,
  onExecute,
  mutations,
  voiceRepliesEnabled,
  onToggleVoiceReplies,
  voice,
}) => {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({behavior: 'smooth'});
    }
  }, [history.length, open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    onExecute(trimmed, voiceRepliesEnabled);
    setInput('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1522] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 dark:bg-blue-600 text-white">
              <Terminal className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Steward Voice Assistant
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Offline · Non-AI · Speaks &amp; Hears
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {voice.canListen && (
              <button
                type="button"
                onClick={voice.toggleWakeMode}
                aria-label="Toggle hands-free Hey Steward mode"
                title={voice.isWakeMode ? 'Hands-Free Hey Steward: ON' : 'Enable Hands-Free Hey Steward'}
                className={`flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer ${
                  voice.isWakeMode
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Radio className="h-4 w-4" />
              </button>
            )}
            {voice.canSpeak && (
              <button
                type="button"
                onClick={onToggleVoiceReplies}
                aria-label={voiceRepliesEnabled ? 'Mute voice replies' : 'Enable voice replies'}
                title={voiceRepliesEnabled ? 'Voice replies ON' : 'Voice replies OFF'}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {voiceRepliesEnabled ? (
                  <Volume2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
            )}
            {voice.isSpeaking && (
              <button
                type="button"
                onClick={voice.stopSpeakingNow}
                aria-label="Stop speaking"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-600 text-white cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-white" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onExpandFull();
              }}
              aria-label="Open full assistant workspace"
              title="Open full workspace"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close assistant drawer"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {(voice.isListening || voice.voiceError) && (
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-4 py-2 flex items-center justify-between gap-2">
            <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
              {voice.isListening
                ? voice.interimTranscript
                  ? `“${voice.interimTranscript}”`
                  : voice.isWakeMode
                    ? 'Listening for "Hey Steward..."'
                    : 'Listening — speak your command...'
                : voice.voiceError}
            </span>
            <button
              type="button"
              onClick={voice.isListening ? voice.stopListening : voice.clearError}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 shrink-0 cursor-pointer"
            >
              {voice.isListening ? 'Stop' : 'OK'}
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {history.slice(-10).map((entry) => (
            <div key={entry.reply.id} className="space-y-2">
              {entry.command && (
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-medium text-white">
                    {entry.command}
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-display text-xs font-semibold text-slate-900 dark:text-white">
                    {entry.reply.title}
                  </div>
                  {voice.canSpeak && (
                    <button
                      type="button"
                      onClick={() => voice.speakReply(entry.reply, true)}
                      aria-label="Read reply aloud"
                      className="text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {entry.reply.body}
                </p>

                {entry.reply.lines && entry.reply.lines.length > 0 && (
                  <ul className="space-y-1 border-t border-slate-200/70 dark:border-slate-800 pt-2 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {entry.reply.lines.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                )}

                {entry.reply.links && entry.reply.links.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {entry.reply.links.slice(0, 6).map((link, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          mutations.onNavigate(link.module, {
                            itemId: link.itemId,
                            folderId: link.folderId,
                          });
                          onClose();
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-2.5 py-2 text-left hover:border-blue-500 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {link.label}
                          </div>
                          {link.subtitle && (
                            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {link.subtitle}
                            </div>
                          )}
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                )}

                {entry.reply.suggestions && entry.reply.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {entry.reply.suggestions.map((cmd) => (
                      <button
                        key={cmd}
                        type="button"
                        onClick={() => onExecute(cmd, voiceRepliesEnabled)}
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500 cursor-pointer"
                      >
                        {cmd}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-200 dark:border-slate-800 p-3 flex items-center gap-2 pb-safe"
        >
          <button
            type="button"
            onClick={voice.togglePushToTalk}
            aria-label={voice.isListening && !voice.isWakeMode ? 'Stop listening' : 'Speak command'}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer ${
              voice.isListening && !voice.isWakeMode
                ? 'bg-red-600 text-white'
                : 'border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500'
            }`}
          >
            {voice.isListening && !voice.isWakeMode ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>

          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Speak or type "make a voice memo", "add task"...'
            className="h-10 flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Run command"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
