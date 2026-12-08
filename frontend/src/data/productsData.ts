import type { TrueScoreData } from "../lib/scoring";

// Empty on purpose. Products, categories and reviews come from the backend (see lib/api.ts).
export const INITIAL_TS_DATA: TrueScoreData = {
  isExample: false,
  sentimentClasses: ["negative", "neutral", "positive"],
  categories: [],
  products: [],
  reviews: [],
};
