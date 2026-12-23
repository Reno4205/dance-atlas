export type Lang = 'zh' | 'en';

export interface AtlasEnOverlay {
  families?: Record<string, { name: string; description?: string }>;
  lanes?: Record<string, { cn?: string }>;
  music?: Record<
    string,
    { title?: string; rhythmSignature?: string; description?: string }
  >;
  styles?: Record<
    string,
    {
      title?: string;
      subtitle?: string;
      yearLabel?: string;
      displayYearShort?: string;
      summary?: string;
      deepDive?: string;
      controversy?: string;
      city?: string;
      country?: string;
      venue?: string;
      videoCaption?: string;
    }
  >;
  edges?: Record<string, { note: string }>;
  pioneers?: Record<
    string,
    {
      role?: string;
      era?: string;
      city?: string;
      bio?: string;
      signatureNote?: string;
      photoCredit?: string;
    }
  >;
  moves?: Record<
    string,
    {
      title?: string;
      evidenceNote?: string;
      tagline?: string;
      beginnerSummary?: string;
      veteranInsight?: string;
      comparisons?: Record<
        string,
        {
          styleLabel?: string;
          accentCue?: string;
          bodyMechanics?: string;
          musicality?: string;
        }
      >;
    }
  >;
  trails?: Record<
    string,
    {
      title?: string;
      stampTitle?: string;
      intro?: string;
      stops?: Array<{
        title?: string;
        narrative?: string;
        miniChallenge?: {
          question: string;
          options: string[];
          explanation: string;
        };
      }>;
    }
  >;
  sources?: Record<string, { note?: string }>;
}
