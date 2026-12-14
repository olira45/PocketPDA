import React, {useEffect, useRef, useState} from 'react';
import {
  ArrowRight,
  Folder,
  Mic,
  MicOff,
  Radio,
  Send,
  Square,
  Terminal,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {PDADataSnapshot} from '../types/pda';
import {
  type AssistantMutations,
  type AssistantReply,
  runOfflineAssistantCommand,
} from '../lib/assistantEngine';
import {estimateSnapshotBytes, formatBytes} from '../lib/db';
import type {StewardVoiceController} from '../hooks/useStewardVoice';

interface AssistantModuleProps {
  data: PDADataSnapshot;
  mutations: AssistantMutations;
  history: Array<{command: string; reply: AssistantReply}>;
  onExecute: (command: string, speakResponse?: boolean) => void;
  onClearHistory: () => void;
  voiceRepliesEnabled: boolean;
  onToggleVoiceReplies: () => void;
  voice: StewardVoiceController;
}

const QUICK_COMMANDS = [
  'Brief me',
  'Make a voice memo',
  'Set a 5 minute timer',
  'Read daily reflection',
  'List folders',
  'List files',
  'Budget summary',
  'Add task Review offline backup tomorrow',
  'Help',
];

export const AssistantModule: React.FC<AssistantModuleProps> = ({
  data,
  mutations,
  history,
  onExecute,
  onClearHistory,
  voiceRepliesEnabled,
  onToggleVoiceReplies,
  voice,
}) => {
  const [input, setInput] = useState('');
  const feedEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [history.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    onExecute(trimmed, voiceRepliesEnabled);
    setInput('');
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Main Command Feed & Voice Prompt */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col lg:col-span-8 lg:h-[calc(100vh-11rem)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 dark:bg-blue-600 text-white shrink-0">
              <Terminal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Steward · Voice &amp; Local Command Assistant
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                100% offline · Non-AI · Speaks, hears &amp; controls every app &amp; file
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {voice.canListen && (
              <button
                type="button"
                onClick={voice.toggleWakeMode}
                title='Hands-free "Hey Steward" listening mode'
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  voice.isWakeMode
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Radio className="h-3.5 w-3.5" />
                {voice.isWakeMode ? 'Hey Steward: On' : 'Hands-Free'}
              </button>
            )}

            {voice.canSpeak && (
              <button
                type="button"
                onClick={onToggleVoiceReplies}
                title={voiceRepliesEnabled ? 'Mute spoken replies' : 'Speak replies aloud'}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  voiceRepliesEnabled
                    ? 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                {voiceRepliesEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {voiceRepliesEnabled ? 'Voice On' : 'Voice Off'}
                </span>
              </button>
            )}

            {voice.isSpeaking && (
              <button
                type="button"
                onClick={voice.stopSpeakingNow}
                aria-label="Stop speaking"
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-600 px-2.5 text-xs font-medium text-white hover:bg-amber-700 cursor-pointer"
              >
                <Square className="h-3 w-3 fill-white" />
                Stop
              </button>
            )}

            {history.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                aria-label="Clear assistant log"
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Live Listening / Error Strip */}
        {(voice.isListening || voice.voiceError) && (
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 px-5 py-2.5 flex items-center justify-between gap-3">
            {voice.isListening ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <Mic className="h-4 w-4 text-red-500 shrink-0" />
                <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                  {voice.interimTranscript
                    ? `“${voice.interimTranscript}”`
                    : voice.isWakeMode
                      ? 'Listening hands-free — say "Hey Steward..." followed by any command'
                      : 'Listening now — speak any command (e.g., "make a voice memo", "add task...")'}
                </span>
              </div>
            ) : (
              <div className="text-xs font-medium text-amber-700 dark:text-amber-400">
                {voice.voiceError}
              </div>
            )}

            <button
              type="button"
              onClick={voice.isListening ? voice.stopListening : voice.clearError}
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white shrink-0 cursor-pointer"
            >
              {voice.isListening ? 'Stop' : 'Dismiss'}
            </button>
          </div>
        )}

        {/* Scrollable Transcript */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 min-h-[340px]">
          {history.map((entry) => (
            <div key={entry.reply.id} className="space-y-3">
              {entry.command && (
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-xl bg-blue-600 px-3.5 py-2 text-sm font-medium text-white">
                    {entry.command}
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {entry.reply.title}
                  </h3>
                  <div className="flex items-center gap-2 shrink-0">
                    {voice.canSpeak && (
                      <button
                        type="button"
                        onClick={() => voice.speakReply(entry.reply, true)}
                        aria-label={`Read "${entry.reply.title}" aloud`}
                        title="Read aloud"
                        className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {new Date(entry.reply.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {entry.reply.body}
                </p>

                {entry.reply.lines && entry.reply.lines.length > 0 && (
                  <ul className="space-y-1.5 border-t border-slate-200/70 dark:border-slate-800 pt-2.5 text-xs text-slate-700 dark:text-slate-300 font-mono">
                    {entry.reply.lines.map((line, i) => (
                      <li key={i} className="leading-relaxed">
                        {line}
                      </li>
                    ))}
                  </ul>
                )}

                {entry.reply.links && entry.reply.links.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                    {entry.reply.links.map((link, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          mutations.onNavigate(link.module, {
                            itemId: link.itemId,
                            folderId: link.folderId,
                          })
                        }
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-2 text-left hover:border-blue-500 transition-colors cursor-pointer"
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
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {entry.reply.suggestions.map((cmd) => (
                      <button
                        key={cmd}
                        type="button"
                        onClick={() => onExecute(cmd, voiceRepliesEnabled)}
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                      >
                        {cmd}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={feedEndRef} />
        </div>

        {/* Command + Speak Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-200 dark:border-slate-800 p-3.5 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={voice.togglePushToTalk}
            aria-label={voice.isListening && !voice.isWakeMode ? 'Stop listening' : 'Speak command to Steward'}
            title={voice.isListening && !voice.isWakeMode ? 'Stop listening' : 'Tap to speak command'}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors cursor-pointer ${
              voice.isListening && !voice.isWakeMode
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400'
            }`}
          >
            {voice.isListening && !voice.isWakeMode ? (
              <MicOff className="h-5 w-5" />
            ) : (
              <Mic className="h-5 w-5" />
            )}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Tap mic to speak or type (e.g., "hey make a voice memo", "add task...")'
            className="h-11 flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            Run
          </button>
        </form>
      </section>

      {/* Right Column: Live Local Scope & Quick Actions */}
      <aside className="space-y-5 lg:col-span-4">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3.5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Indexed Local Access
            </h3>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {formatBytes(estimateSnapshotBytes(data))}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {[
              {label: 'Folders', count: data.folders.length, mod: 'files' as const},
              {label: 'Files', count: data.files.length, mod: 'files' as const},
              {label: 'Notes', count: data.notes.length, mod: 'notes' as const},
              {label: 'Events', count: data.events.length, mod: 'calendar' as const},
              {label: 'Tasks', count: data.tasks.length, mod: 'tasks' as const},
              {label: 'Contacts', count: data.contacts.length, mod: 'contacts' as const},
              {label: 'Ledger', count: data.expenses.length, mod: 'ledger' as const},
              {label: 'Sketches & Voice', count: data.sketches.length + data.voiceMemos.length, mod: 'voice' as const},
            ].map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={() => mutations.onNavigate(row.mod)}
                className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-left hover:border-blue-500/60 transition-colors cursor-pointer"
              >
                <span className="text-slate-600 dark:text-slate-300 truncate">{row.label}</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                  {row.count}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2.5">
            Direct Folder Jump
          </h3>
          <div className="space-y-1.5">
            {data.folders.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => mutations.onNavigate('files', {folderId: f.id})}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 truncate">
                  <Folder className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="truncate font-medium">{f.name}</span>
                </span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {data.files.filter((fl) => fl.folderId === f.id).length}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2.5">
            One-Tap Voice &amp; Commands
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => onExecute(cmd, voiceRepliesEnabled)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
              >
                {cmd}
              </button>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
};

export function createInitialAssistantHistory(
  data: PDADataSnapshot,
  mutations: AssistantMutations,
): Array<{command: string; reply: AssistantReply}> {
  return [
    {
      command: '',
      reply: runOfflineAssistantCommand('brief me', data, mutations),
    },
  ];
}
