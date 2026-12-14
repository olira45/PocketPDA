import {useCallback, useEffect, useRef, useState} from 'react';
import type {AssistantReply} from '../lib/assistantEngine';
import {
  extractWakeCommand,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  startVoiceListening,
  stopSpeaking,
  type VoiceListenerHandle,
} from '../lib/voiceEngine';
import {playNavSound, playTapSound} from '../lib/haptics';

interface UseStewardVoiceOptions {
  voiceRepliesEnabled: boolean;
  soundEnabled: boolean;
  onCommand: (command: string) => AssistantReply | null;
}

export interface StewardVoiceController {
  canListen: boolean;
  canSpeak: boolean;
  isListening: boolean;
  isWakeMode: boolean;
  isSpeaking: boolean;
  interimTranscript: string;
  voiceError: string | null;
  lastSpokenBanner: {title: string; body: string} | null;
  startPushToTalk: () => void;
  stopListening: () => void;
  togglePushToTalk: () => void;
  toggleWakeMode: () => void;
  speakReply: (reply: AssistantReply, force?: boolean) => void;
  stopSpeakingNow: () => void;
  clearError: () => void;
  dismissBanner: () => void;
}

export function useStewardVoice({
  voiceRepliesEnabled,
  soundEnabled,
  onCommand,
}: UseStewardVoiceOptions): StewardVoiceController {
  const [isListening, setIsListening] = useState(false);
  const [isWakeMode, setIsWakeMode] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [lastSpokenBanner, setLastSpokenBanner] = useState<{title: string; body: string} | null>(
    null,
  );

  const listenerRef = useRef<VoiceListenerHandle | null>(null);
  const wakeActiveRef = useRef(false);
  const onCommandRef = useRef(onCommand);
  const voiceRepliesRef = useRef(voiceRepliesEnabled);
  const soundEnabledRef = useRef(soundEnabled);
  const bannerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onCommandRef.current = onCommand;
  }, [onCommand]);

  useEffect(() => {
    voiceRepliesRef.current = voiceRepliesEnabled;
  }, [voiceRepliesEnabled]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const showTransientBanner = useCallback((title: string, body: string) => {
    setLastSpokenBanner({title, body});
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => {
      setLastSpokenBanner(null);
    }, 6000);
  }, []);

  const stopSpeakingNow = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
  }, []);

  const speakReply = useCallback((reply: AssistantReply, force = false) => {
    if (reply.suppressSpeech && !force) return;
    if (!force && !voiceRepliesRef.current) return;
    const text = reply.spokenText || `${reply.title}. ${reply.body}`;
    speakText(text, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  }, []);

  const stopListening = useCallback(() => {
    wakeActiveRef.current = false;
    setIsWakeMode(false);
    setIsListening(false);
    setInterimTranscript('');
    if (listenerRef.current) {
      listenerRef.current.stop();
      listenerRef.current = null;
    }
  }, []);

  const startPushToTalk = useCallback(() => {
    setVoiceError(null);
    stopSpeakingNow();

    if (listenerRef.current) {
      listenerRef.current.abort();
      listenerRef.current = null;
    }
    wakeActiveRef.current = false;
    setIsWakeMode(false);
    playNavSound(soundEnabledRef.current);

    const handle = startVoiceListening({
      continuous: false,
      onStart: () => {
        setIsListening(true);
        setInterimTranscript('');
      },
      onInterim: (text) => {
        setInterimTranscript(text);
      },
      onFinal: (transcript) => {
        setInterimTranscript('');
        setIsListening(false);
        listenerRef.current = null;
        const reply = onCommandRef.current(transcript);
        if (reply) {
          showTransientBanner(reply.title, reply.body);
          speakReply(reply);
        }
      },
      onEnd: () => {
        setIsListening(false);
        setInterimTranscript('');
        listenerRef.current = null;
      },
      onError: (msg) => {
        setVoiceError(msg);
        setIsListening(false);
        setInterimTranscript('');
        listenerRef.current = null;
      },
    });

    if (handle) {
      listenerRef.current = handle;
    }
  }, [showTransientBanner, speakReply, stopSpeakingNow]);

  const togglePushToTalk = useCallback(() => {
    if (isListening && !isWakeMode) {
      stopListening();
    } else {
      startPushToTalk();
    }
  }, [isListening, isWakeMode, startPushToTalk, stopListening]);

  const startWakeLoop = useCallback(() => {
    if (!wakeActiveRef.current) return;
    const handle = startVoiceListening({
      continuous: true,
      onStart: () => {
        setIsListening(true);
      },
      onInterim: (text) => {
        setInterimTranscript(text);
      },
      onFinal: (transcript) => {
        setInterimTranscript('');
        const extracted = extractWakeCommand(transcript);
        if (extracted === null) return;
        const cmd = extracted.length > 0 ? extracted : 'hello';
        playTapSound(soundEnabledRef.current);
        const reply = onCommandRef.current(cmd);
        if (reply) {
          if (reply.suppressSpeech) {
            // Stop wake listening when launching voice memo recorder so mic is free
            wakeActiveRef.current = false;
            setIsWakeMode(false);
            setIsListening(false);
            listenerRef.current?.stop();
            listenerRef.current = null;
          }
          showTransientBanner(reply.title, reply.body);
          speakReply(reply);
        }
      },
      onEnd: () => {
        listenerRef.current = null;
        if (wakeActiveRef.current) {
          window.setTimeout(() => {
            if (wakeActiveRef.current) startWakeLoop();
          }, 350);
        } else {
          setIsListening(false);
          setInterimTranscript('');
        }
      },
      onError: (msg) => {
        setVoiceError(msg);
        wakeActiveRef.current = false;
        setIsWakeMode(false);
        setIsListening(false);
        setInterimTranscript('');
        listenerRef.current = null;
      },
    });
    if (handle) {
      listenerRef.current = handle;
    }
  }, [showTransientBanner, speakReply]);

  const toggleWakeMode = useCallback(() => {
    setVoiceError(null);
    if (wakeActiveRef.current) {
      stopListening();
      return;
    }
    stopSpeakingNow();
    if (listenerRef.current) {
      listenerRef.current.abort();
      listenerRef.current = null;
    }
    wakeActiveRef.current = true;
    setIsWakeMode(true);
    playNavSound(soundEnabledRef.current);
    startWakeLoop();
  }, [startWakeLoop, stopListening, stopSpeakingNow]);

  useEffect(() => {
    return () => {
      wakeActiveRef.current = false;
      listenerRef.current?.abort();
      stopSpeaking();
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  return {
    canListen: isSpeechRecognitionSupported(),
    canSpeak: isSpeechSynthesisSupported(),
    isListening,
    isWakeMode,
    isSpeaking,
    interimTranscript,
    voiceError,
    lastSpokenBanner,
    startPushToTalk,
    stopListening,
    togglePushToTalk,
    toggleWakeMode,
    speakReply,
    stopSpeakingNow,
    clearError: () => setVoiceError(null),
    dismissBanner: () => setLastSpokenBanner(null),
  };
}
