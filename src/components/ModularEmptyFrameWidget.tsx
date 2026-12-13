import React from 'react';
export type FrameModuleId = string;
export interface FrameState { module: string; countdownLabel: string; countdownDate: string; scratchText: string; }
export const ModularEmptyFrameWidget: React.FC<Record<string, unknown>> = () => null;
