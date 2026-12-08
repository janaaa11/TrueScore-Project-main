export interface ModelMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  rocAuc: number;
  trainSeconds: number;
}

export interface ModelEntry {
  id: string;
  name: string;
  task: 'fake' | 'sentiment';
  metrics: ModelMetrics;
  confusion?: {
    labels: string[];
    matrix: number[][];
  };
  roc?: [number, number][];
  pr?: [number, number][];
  topWords: Record<string, [string, number][]> | null;
  errors?: { text: string; actual: string; predicted: string }[];
}

export interface DatasetInfo {
  name: string;
  size: number;
  trainSize: number;
  testSize: number;
  classBalance: Record<string, number>;
  preprocessing: string[];
}

export interface TrueScoreResults {
  isExample: boolean;
  datasets: Record<'fake' | 'sentiment', DatasetInfo>;
  models: ModelEntry[];
  chosen: Record<'fake' | 'sentiment', { modelId: string; metric: keyof ModelMetrics; tradeOff: string }>;
}

const emptyDataset = (name: string): DatasetInfo => ({
  name,
  size: 0,
  trainSize: 0,
  testSize: 0,
  classBalance: {},
  preprocessing: [],
});

// Empty on purpose. The real values are loaded from the backend (see lib/api.ts)
// and copied into this object by setResults() in lib/store.ts.
export const TS_RESULTS: TrueScoreResults = {
  isExample: false,
  datasets: {
    fake: emptyDataset('Fake-review set'),
    sentiment: emptyDataset('Sentiment set'),
  },
  models: [],
  chosen: {} as TrueScoreResults['chosen'],
};
