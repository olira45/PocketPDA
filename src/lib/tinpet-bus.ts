/**
 * ============================================================================
 * TINPET UNIFIED VFS BUS + RISK GATE + SLOT 0 AUDIT RING BUFFER
 * Target: src/lib/tinpet-bus.ts
 * ============================================================================
 */

import type {
  BusAddress,
  BusAuditRecord,
  BusExecutionContext,
  BusExecutionResult,
  CapabilityMetadata,
  JsonSchemaObject,
  MedalStateLayer,
  ModalityPolicy,
  OSModality,
  PermissionRiskTier,
  UnifiedBusCapability,
} from './tinpet-os';

const AUDIT_RING_SIZE = 200;
const DEFAULT_TIMEOUT_MS = 8000;
const SENSITIVE_ARG_KEYS = new Set(['token', 'apiKey', 'password', 'secret', 'iv', 'ciphertext']);

export const DEFAULT_MODALITY_POLICIES: Readonly<Record<OSModality, ModalityPolicy>> = {
  POCKET_PDA: {
    modality: 'POCKET_PDA',
    allowCloudFallback: true,
    maxDisclosedTools: 6,
    requireConfirmationFor: ['ACTUATE_PHYSICAL', 'EXTERNAL_EGRESS'],
    maxA2UICardDensity: 'rich',
  },
  CAR_DESK: {
    modality: 'CAR_DESK',
    allowCloudFallback: true,
    maxDisclosedTools: 4,
    requireConfirmationFor: ['ACTUATE_PHYSICAL', 'EXTERNAL_EGRESS'],
    maxA2UICardDensity: 'glanceable',
  },
  HEADLESS_VOICE: {
    modality: 'HEADLESS_VOICE',
    allowCloudFallback: false,
    maxDisclosedTools: 4,
    requireConfirmationFor: ['ACTUATE_PHYSICAL', 'EXTERNAL_EGRESS'],
    maxA2UICardDensity: 'spoken',
  },
  POCKET_STATION_DOCK: {
    modality: 'POCKET_STATION_DOCK',
    allowCloudFallback: false,
    maxDisclosedTools: 8,
    requireConfirmationFor: ['ACTUATE_PHYSICAL', 'EXTERNAL_EGRESS'],
    maxA2UICardDensity: 'rich',
  },
  SHIELD_TV_10FT: {
    modality: 'SHIELD_TV_10FT',
    allowCloudFallback: true,
    maxDisclosedTools: 6,
    requireConfirmationFor: ['ACTUATE_PHYSICAL', 'EXTERNAL_EGRESS'],
    maxA2UICardDensity: 'glanceable',
  },
};

export interface TinpetBusOptions {
  readonly state: MedalStateLayer;
  readonly initialModality?: OSModality;
  readonly isOnline?: () => boolean;
  readonly onAuditRecord?: (record: BusAuditRecord) => void;
}

export class TinpetBus {
  private readonly capabilities = new Map<BusAddress, UnifiedBusCapability>();
  private readonly state: MedalStateLayer;
  private readonly isOnline: () => boolean;
  private readonly onAuditRecord?: (record: BusAuditRecord) => void;
  private modality: OSModality;
  private activeRoomId: string | null = null;
  private auditCursor = 0;

  constructor(options: TinpetBusOptions) {
    this.state = options.state;
    this.modality = options.initialModality ?? 'POCKET_PDA';
    this.isOnline =
      options.isOnline ?? (() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
    this.onAuditRecord = options.onAuditRecord;
  }

  public setModality(modality: OSModality): void {
    this.modality = modality;
  }

  public getPolicy(): ModalityPolicy {
    return DEFAULT_MODALITY_POLICIES[this.modality];
  }

  public setActiveRoom(roomId: string | null): void {
    this.activeRoomId = roomId;
  }

  public registerCapability(capability: UnifiedBusCapability): void {
    this.capabilities.set(capability.address, capability);
  }

  public unregisterByPrefix(prefix: `${string}.`): void {
    for (const addr of this.capabilities.keys()) {
      if (addr.startsWith(prefix)) {
        this.capabilities.delete(addr);
      }
    }
  }

  public getCapability(address: BusAddress): UnifiedBusCapability | undefined {
    return this.capabilities.get(address);
  }

  public listMetadata(): readonly CapabilityMetadata[] {
    return Array.from(this.capabilities.values()).map((cap) => ({
      address: cap.address,
      sourceKind: cap.sourceKind,
      roomOrDeviceId: cap.roomOrDeviceId,
      summary: cap.summary,
      keywords: cap.keywords,
      uriPatterns: cap.uriPatterns,
      riskTier: cap.riskTier,
      offlineCapable: cap.offlineCapable,
      allowedModalities: cap.allowedModalities,
    }));
  }

  public async dispatch<TData = unknown>(
    address: BusAddress,
    args: Record<string, unknown>,
    caller: BusExecutionContext['caller'],
    options?: { confirmedByUser?: boolean; timeoutMs?: number },
  ): Promise<BusExecutionResult<TData>> {
    const startedAt = performance.now();
    const traceId = this.createTraceId();
    const policy = this.getPolicy();
    const confirmedByUser = options?.confirmedByUser ?? false;
    const cap = this.capabilities.get(address);

    if (!cap) {
      return this.fail(traceId, address, caller, 'READ_ONLY', args, startedAt, {
        code: 'INVALID_ARGS',
        message: `No capability registered at bus address "${address}".`,
        retryable: false,
      });
    }

    if (!cap.allowedModalities.includes(this.modality)) {
      return this.fail(traceId, address, caller, cap.riskTier, args, startedAt, {
        code: 'PERMISSION_DENIED',
        message: `Capability "${address}" is disabled in ${this.modality} modality.`,
        retryable: false,
      });
    }

    if (!cap.offlineCapable && !this.isOnline()) {
      return this.fail(traceId, address, caller, cap.riskTier, args, startedAt, {
        code: 'OFFLINE_UNAVAILABLE',
        message: `Capability "${address}" requires network connectivity.`,
        retryable: true,
      });
    }

    if (policy.requireConfirmationFor.includes(cap.riskTier) && !confirmedByUser) {
      return this.fail(traceId, address, caller, cap.riskTier, args, startedAt, {
        code: 'CONFIRMATION_REQUIRED',
        message: `Action "${address}" (${cap.riskTier}) requires explicit user confirmation.`,
        retryable: true,
      });
    }

    const validationError = this.validateArgs(cap.inputSchema, args);
    if (validationError) {
      return this.fail(traceId, address, caller, cap.riskTier, args, startedAt, {
        code: 'INVALID_ARGS',
        message: validationError,
        retryable: false,
      });
    }

    const controller = new AbortController();
    const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const ctx: BusExecutionContext = {
      traceId,
      modality: this.modality,
      activeRoomId: this.activeRoomId,
      caller,
      confirmedByUser,
      abortSignal: controller.signal,
    };

    try {
      const result = (await Promise.race([
        cap.execute(args, ctx),
        new Promise<never>((_, reject) => {
          controller.signal.addEventListener(
            'abort',
            () => reject(new Error(`Timeout after ${timeoutMs}ms`)),
            { once: true },
          );
        }),
      ])) as BusExecutionResult<TData>;

      const latencyMs = Math.round(performance.now() - startedAt);
      await this.recordAudit({
        traceId,
        timestamp: Date.now(),
        caller,
        modality: this.modality,
        address,
        riskTier: cap.riskTier,
        argsRedacted: this.redactArgs(args),
        ok: result.ok,
        errorCode: result.error?.code,
        latencyMs,
      });
      return { ...result, latencyMs };
    } catch (err) {
      const isTimeout = controller.signal.aborted;
      return this.fail(traceId, address, caller, cap.riskTier, args, startedAt, {
        code: isTimeout ? 'TIMEOUT' : 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Unknown bus execution error',
        retryable: isTimeout,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async fail<TData>(
    traceId: string,
    address: BusAddress,
    caller: BusExecutionContext['caller'],
    riskTier: PermissionRiskTier,
    args: Record<string, unknown>,
    startedAt: number,
    error: NonNullable<BusExecutionResult['error']>,
  ): Promise<BusExecutionResult<TData>> {
    const latencyMs = Math.round(performance.now() - startedAt);
    await this.recordAudit({
      traceId,
      timestamp: Date.now(),
      caller,
      modality: this.modality,
      address,
      riskTier,
      argsRedacted: this.redactArgs(args),
      ok: false,
      errorCode: error.code,
      latencyMs,
    });
    return { ok: false, address, error, latencyMs };
  }

  private async recordAudit(record: BusAuditRecord): Promise<void> {
    this.onAuditRecord?.(record);
    const ringIndex = this.auditCursor % AUDIT_RING_SIZE;
    this.auditCursor += 1;
    try {
      await this.state.write(0, 'bus_audit_log', `audit_${ringIndex}`, record);
    } catch {
      // Never allow audit logging failure to crash bus execution.
    }
  }

  private validateArgs(schema: JsonSchemaObject, args: Record<string, unknown>): string | null {
    if (schema.required) {
      for (const key of schema.required) {
        if (args[key] === undefined || args[key] === null || args[key] === '') {
          return `Missing required argument "${key}".`;
        }
      }
    }

    for (const [key, prop] of Object.entries(schema.properties)) {
      const val = args[key];
      if (val === undefined) continue;
      if (prop.enum && !prop.enum.includes(val as string | number)) {
        return `Argument "${key}" must be one of: ${prop.enum.join(', ')}.`;
      }
      if (prop.type === 'integer' && (typeof val !== 'number' || !Number.isInteger(val))) {
        return `Argument "${key}" must be an integer.`;
      }
      if (prop.type === 'number' && (typeof val !== 'number' || Number.isNaN(val))) {
        return `Argument "${key}" must be a number.`;
      }
      if (prop.type === 'string' && typeof val !== 'string') {
        return `Argument "${key}" must be a string.`;
      }
      if (prop.type === 'boolean' && typeof val !== 'boolean') {
        return `Argument "${key}" must be a boolean.`;
      }
    }
    return null;
  }

  private redactArgs(args: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(args)) {
      out[k] = SENSITIVE_ARG_KEYS.has(k) ? '[REDACTED]' : v;
    }
    return out;
  }

  private createTraceId(): string {
    return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `tp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
}
