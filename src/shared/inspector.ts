/** Redacted network decisions only. No raw URL, headers, body or list text. */
export interface InspectorEntry {
  sequence: number; tabId: number; time: number; target: string; type: string;
  action: 'allow' | 'block' | 'redirect' | 'exception' | 'error-blocked' | 'error-allowed';
  rule: string | null;
  ruleStatus: 'available' | 'withheld' | 'unavailable' | 'not-applicable';
}
export interface InspectorState {
  open: boolean; paused: boolean; private: boolean; revision: number;
  capacity: number; dropped: number; entries: InspectorEntry[];
}
