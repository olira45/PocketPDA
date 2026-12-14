import React from 'react';

declare global {
  // Minimal offline type stubs so Meridian MapsModule compiles with zero external Maps SDK
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace google {
    // eslint-disable-next-line @typescript-eslint/no-namespace
    namespace maps {
      type TravelModeString = string;
      class Polyline {
        getMap(): unknown;
        setMap(map: unknown): void;
        setOptions(opts: Record<string, unknown>): void;
      }
      // eslint-disable-next-line @typescript-eslint/no-namespace
      namespace places {
        interface PlacePredictionSelectEvent {
          placePrediction?: { toPlace(): any };
        }
      }
      // eslint-disable-next-line @typescript-eslint/no-namespace
      namespace routes {
        interface ComputeRoutesRequest {
          [key: string]: unknown;
        }
        interface RouteObject {
          createPolylines(): Polyline[];
          viewport?: unknown;
          path?: Array<{ lat: number | (() => number); lng: number | (() => number) }>;
          legs?: Array<{ steps?: Array<{ instructions?: string; distanceMeters?: number }> }>;
          distanceMeters?: number;
          durationMillis?: number;
        }
        const Route: {
          computeRoutes(req: ComputeRoutesRequest): Promise<{ routes?: RouteObject[] }>;
        };
      }
    }
  }
}

export const ControlPosition = {
  TOP_LEFT: 1,
  TOP_CENTER: 2,
  TOP_RIGHT: 3,
  BOTTOM_LEFT: 10,
  BOTTOM_CENTER: 11,
  BOTTOM_RIGHT: 12,
};

export function APIProvider({ children }: { apiKey?: string; language?: string; region?: string; children?: React.ReactNode }) {
  return <>{children}</>;
}

export function Map({ children }: { children?: React.ReactNode; [key: string]: unknown }) {
  return <>{children}</>;
}

export function AdvancedMarker({ children }: { children?: React.ReactNode; [key: string]: unknown }) {
  return <>{children}</>;
}

export function MapControl({ children }: { children?: React.ReactNode; position?: number }) {
  return <>{children}</>;
}

export function useMap(): any {
  return null;
}

export function useMapsLibrary(_name: string): any {
  return null;
}
