/**
 * ============================================================================
 * BIDIRECTIONAL PCM AUDIO MULTIPLEXER + CAR-DESK HAL SIDEBAND
 * Target: src/lib/audio-sideband.ts
 * ============================================================================
 */

import {
  PCM_FRAME_MAGIC,
  PCM_SAMPLE_RATE_CODE,
  type AudioControlFrame,
  type AudioHalConfig,
  type AudioPipeSlot,
  type OSModality,
  type PcmSampleRate,
  type VoiceEngineProfile,
} from './tinpet-os';

export const PCM_CHANNEL_MIC_IN = 0x01 as const;
export const PCM_CHANNEL_TTS_OUT = 0x02 as const;
export type PcmChannel = typeof PCM_CHANNEL_MIC_IN | typeof PCM_CHANNEL_TTS_OUT;

const HEADER_BYTES = 8;

const CODE_TO_SAMPLE_RATE: Readonly<Record<number, PcmSampleRate>> = {
  1: 16000,
  2: 22050,
  3: 24000,
  4: 48000,
};

export interface DecodedPcmFrame {
  readonly channel: PcmChannel;
  readonly sampleRate: PcmSampleRate;
  readonly seq: number;
  readonly pcm16: Int16Array;
}

export function encodePcmFrame(
  channel: PcmChannel,
  sampleRate: PcmSampleRate,
  seq: number,
  pcm16: Int16Array,
): ArrayBuffer {
  const byteLength = HEADER_BYTES + pcm16.byteLength;
  const buffer = new ArrayBuffer(byteLength);
  const view = new DataView(buffer);
  view.setUint16(0, PCM_FRAME_MAGIC, false);
  view.setUint8(2, channel);
  view.setUint8(3, PCM_SAMPLE_RATE_CODE[sampleRate]);
  view.setUint32(4, seq >>> 0, false);

  const payloadView = new Int16Array(buffer, HEADER_BYTES, pcm16.length);
  payloadView.set(pcm16);
  return buffer;
}

export function decodePcmFrame(buffer: ArrayBuffer): DecodedPcmFrame | null {
  if (buffer.byteLength < HEADER_BYTES) return null;
  const view = new DataView(buffer);
  if (view.getUint16(0, false) !== PCM_FRAME_MAGIC) return null;

  const rawChannel = view.getUint8(2);
  if (rawChannel !== PCM_CHANNEL_MIC_IN && rawChannel !== PCM_CHANNEL_TTS_OUT) return null;

  const sampleRate = CODE_TO_SAMPLE_RATE[view.getUint8(3)];
  if (!sampleRate) return null;

  const seq = view.getUint32(4, false);
  const sampleCount = Math.floor((buffer.byteLength - HEADER_BYTES) / 2);
  const pcm16 = new Int16Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    pcm16[i] = view.getInt16(HEADER_BYTES + i * 2, true);
  }
  return { channel: rawChannel, sampleRate, seq, pcm16 };
}

export function resamplePcm16(
  input: Int16Array,
  fromRate: PcmSampleRate,
  toRate: PcmSampleRate,
): Int16Array {
  if (fromRate === toRate || input.length === 0) return input;
  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.round(input.length / ratio));
  const out = new Int16Array(outLength);

  for (let i = 0; i < outLength; i += 1) {
    const srcPos = i * ratio;
    const idx = Math.floor(srcPos);
    const frac = srcPos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
    out[i] = Math.round(s0 + (s1 - s0) * frac);
  }
  return out;
}

export function createDefaultHalConfig(modality: OSModality): AudioHalConfig {
  if (modality === 'CAR_DESK') {
    return {
      modality,
      aecEnabled: true,
      noiseSuppression: true,
      autoGainControl: true,
      bargeInPolicy: 'PTT_LATCH_ONLY',
      hardwareMuteLatched: false,
    };
  }
  return {
    modality,
    aecEnabled: modality === 'HEADLESS_VOICE',
    noiseSuppression: true,
    autoGainControl: true,
    bargeInPolicy: 'FULL_DUPLEX_VAD',
    hardwareMuteLatched: false,
  };
}

export interface AudioSidebandOptions {
  readonly endpointUrl: string;
  readonly WebSocketImpl?: typeof WebSocket;
}

export class AudioSidebandPipe implements AudioPipeSlot {
  private readonly endpointUrl: string;
  private readonly WebSocketImpl: typeof WebSocket;
  private ws: WebSocket | null = null;
  private engine: VoiceEngineProfile | null = null;
  private hal: AudioHalConfig = createDefaultHalConfig('POCKET_PDA');
  private txSeq = 0;
  private lastRxSeq = 0;
  private flushFloorSeq = 0;
  private negotiatedInputRate: PcmSampleRate = 16000;
  private negotiatedOutputRate: PcmSampleRate = 24000;
  private readonly controlHandlers = new Set<(frame: AudioControlFrame) => void>();
  private readonly pcmHandlers = new Set<(pcm16: Int16Array, sampleRate: PcmSampleRate) => void>();

  constructor(options: AudioSidebandOptions) {
    this.endpointUrl = options.endpointUrl;
    this.WebSocketImpl = options.WebSocketImpl ?? WebSocket;
  }

  public async connect(engine: VoiceEngineProfile, hal: AudioHalConfig): Promise<void> {
    await this.disconnect();
    this.engine = engine;
    this.hal = this.enforceModalityGuardrails(hal);
    this.txSeq = 0;
    this.lastRxSeq = 0;
    this.flushFloorSeq = 0;

    return new Promise<void>((resolve, reject) => {
      const socket = new this.WebSocketImpl(this.endpointUrl);
      socket.binaryType = 'arraybuffer';
      this.ws = socket;

      socket.onopen = () => {
        const inputRate: PcmSampleRate = engine.direction === 'IN' ? engine.sampleRate : 16000;
        const outputRate: PcmSampleRate = engine.direction === 'IN' ? 24000 : engine.sampleRate;
        this.negotiatedInputRate = inputRate;
        this.negotiatedOutputRate = outputRate;
        this.sendControl({
          type: 'SESSION_NEGOTIATE',
          inputRate,
          outputRate,
          hal: this.hal,
        });
        resolve();
      };

      socket.onerror = () => {
        reject(new Error(`AudioSidebandPipe failed to connect to ${this.endpointUrl}`));
      };

      socket.onmessage = (evt: MessageEvent) => {
        this.handleIncomingMessage(evt.data);
      };

      socket.onclose = () => {
        if (this.ws === socket) {
          this.ws = null;
        }
      };
    });
  }

  public setModality(modality: OSModality, override?: Partial<AudioHalConfig>): void {
    const base = createDefaultHalConfig(modality);
    this.hal = this.enforceModalityGuardrails({ ...base, ...override, modality });
    if (this.ws?.readyState === this.WebSocketImpl.OPEN) {
      this.sendControl({
        type: 'HAL_MUTE_STATE',
        micMuted: this.hal.hardwareMuteLatched,
        source: modality === 'CAR_DESK' ? 'CAR_DESK_POLICY' : 'USER',
      });
      if (this.engine) {
        this.sendControl({
          type: 'SESSION_NEGOTIATE',
          inputRate: this.negotiatedInputRate,
          outputRate: this.negotiatedOutputRate,
          hal: this.hal,
        });
      }
    }
  }

  public sendPcmChunk(pcm16: Int16Array, sampleRate: PcmSampleRate): void {
    if (!this.ws || this.ws.readyState !== this.WebSocketImpl.OPEN) return;
    if (this.hal.hardwareMuteLatched) return;

    const normalized =
      sampleRate === this.negotiatedInputRate
        ? pcm16
        : resamplePcm16(pcm16, sampleRate, this.negotiatedInputRate);

    this.txSeq += 1;
    const frame = encodePcmFrame(
      PCM_CHANNEL_MIC_IN,
      this.negotiatedInputRate,
      this.txSeq,
      normalized,
    );
    this.ws.send(frame);
  }

  public sendControl(frame: AudioControlFrame): void {
    if (!this.ws || this.ws.readyState !== this.WebSocketImpl.OPEN) return;
    this.ws.send(JSON.stringify(frame));
  }

  public flushPlaybackBuffer(
    reason: Extract<AudioControlFrame, { type: 'INTERRUPT_FLUSH' }>['reason'],
  ): void {
    this.flushFloorSeq = this.lastRxSeq;
    this.sendControl({
      type: 'INTERRUPT_FLUSH',
      reason,
      flushUpToSeq: this.flushFloorSeq,
    });
  }

  public onControl(handler: (frame: AudioControlFrame) => void): () => void {
    this.controlHandlers.add(handler);
    return () => {
      this.controlHandlers.delete(handler);
    };
  }

  public onPcmOutput(handler: (pcm16: Int16Array, sampleRate: PcmSampleRate) => void): () => void {
    this.pcmHandlers.add(handler);
    return () => {
      this.pcmHandlers.delete(handler);
    };
  }

  public async disconnect(): Promise<void> {
    if (!this.ws) return;
    const socket = this.ws;
    this.ws = null;
    if (
      socket.readyState === this.WebSocketImpl.OPEN ||
      socket.readyState === this.WebSocketImpl.CONNECTING
    ) {
      socket.close(1000, 'AudioPipeSlot disconnected');
    }
  }

  private handleIncomingMessage(data: unknown): void {
    if (data instanceof ArrayBuffer) {
      const decoded = decodePcmFrame(data);
      if (!decoded || decoded.channel !== PCM_CHANNEL_TTS_OUT) return;
      if (decoded.seq <= this.flushFloorSeq) return;
      this.lastRxSeq = Math.max(this.lastRxSeq, decoded.seq);
      for (const handler of this.pcmHandlers) {
        handler(decoded.pcm16, decoded.sampleRate);
      }
      return;
    }

    if (typeof data === 'string') {
      try {
        const frame = JSON.parse(data) as AudioControlFrame;
        if (frame.type === 'SESSION_READY') {
          this.negotiatedInputRate = frame.negotiatedInputRate;
          this.negotiatedOutputRate = frame.negotiatedOutputRate;
        } else if (frame.type === 'INTERRUPT_FLUSH') {
          this.flushFloorSeq = Math.max(this.flushFloorSeq, frame.flushUpToSeq);
        }
        for (const handler of this.controlHandlers) {
          handler(frame);
        }
      } catch {
        // Ignore malformed control JSON frames
      }
    }
  }

  private enforceModalityGuardrails(hal: AudioHalConfig): AudioHalConfig {
    if (hal.modality !== 'CAR_DESK') return hal;
    const safePolicy =
      !hal.aecEnabled && hal.bargeInPolicy === 'FULL_DUPLEX_VAD'
        ? 'PTT_LATCH_ONLY'
        : hal.bargeInPolicy;
    return {
      ...hal,
      aecEnabled: true,
      bargeInPolicy: safePolicy,
    };
  }
}
