import { Fragment, useState } from 'react';
import { CHART_COLORS, ChartCard } from '../components/ChartCard';
import { analyseText, type AnalyseResult, type TextMark } from '../lib/scoring';
import { analyseReview } from '../lib/api';
import { addHistory, type SessionUser } from '../lib/store';

interface TesterViewProps {
  user: SessionUser | null;
  onNavigate: (hash: string) => void;
}

const NOTE = 'Powered by TrueScore ML Models (TF-IDF + Logistic Regression & LightGBM)';

function HighlightedQuote({
  text,
  marks,
}: {
  text: string;
  marks: TextMark[];
}) {
  const types = new Map<string, TextMark['type']>(
    marks.map((m) => [m.term.toLowerCase(), m.type])
  );
  marks
    .filter((m) => m.type === 'fake')
    .forEach((m) => types.set(m.term.toLowerCase(), 'fake'));

  if (!types.size) return <>{text}</>;

  const safe = [...types.keys()]
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(
    '(?<![a-z0-9])(' + safe.join('|') + ')(?![a-z0-9])',
    'gi'
  );

  const titles: Record<TextMark['type'], string> = {
    fake: 'raises fake risk',
    pos: 'positive word',
    neg: 'negative word',
  };
  const styles: Record<TextMark['type'], string> = {
    fake: 'bg-highlight/20 border-b-2 border-highlight',
    pos: 'bg-sky-300/20 border-b-2 border-dotted border-sky-300',
    neg: 'bg-fuchsia-300/20 border-b-2 border-dashed border-fuchsia-300',
  };

  const parts = text.split(pattern);
  return (
    <>
      {parts.map((part, i) => {
        const type = i % 2 ? types.get(part.toLowerCase()) : undefined;
        if (!type) return <Fragment key={i}>{part}</Fragment>;
        return (
          <mark
            key={i}
            title={titles[type]}
            className={`${styles[type]} px-0.5 rounded-[3px]`}
          >
            {part}
          </mark>
        );
      })}
    </>
  );
}

export function TesterView({ user, onNavigate }: TesterViewProps) {
  const [text, setText] = useState('');
  const [result, setResult] = useState<AnalyseResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [fallback, setFallback] = useState(false);
  const risk = result?.risk ?? 0;

  const runCheck = async (sample?: string) => {
    const target = sample !== undefined ? sample : text;
    if (sample !== undefined) setText(sample);

    const localRes = analyseText(target);
    if (localRes.problem) {
      setResult(localRes);
      return;
    }

    setLoading(true);
    setFallback(false);
    try {
      const ml = await analyseReview(target);
      const riskScore = Math.round(ml.fakeProbability * 100);
      const trustScore = 100 - riskScore;
      const level = riskScore >= 65 ? 'High' : riskScore >= 35 ? 'Medium' : 'Low';

      const merged: AnalyseResult = {
        ...localRes,
        sentiment: ml.sentiment as AnalyseResult['sentiment'],
        positivity: Math.round(ml.positivity),
        risk: riskScore,
        trust: trustScore,
        level,
        note: 'Predictions generated live by trained ML models.',
      };
      setResult(merged);

    if (user) {
        addHistory({
          text: target.slice(0, 500),
          risk: riskScore,
          sentiment: ml.sentiment,
          when: new Date().toISOString().slice(0, 10),
        });
      }
    } catch {
      setFallback(true);
      setResult({
        ...localRes,
        note: 'Could not reach the model server, so these numbers come from simple demo rules instead.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="pt-[108px] pb-24 min-h-screen space-y-8"
      style={{ paddingInline: 'clamp(20px, 9.5vw, 170px)' }}
    >
      <div>
        <h1
          className="font-serif-display m-0 text-ink"
          style={{ fontSize: 'clamp(30px, 3vw, 44px)' }}
        >
          Test a review
        </h1>
        <p className="text-[12px] font-medium text-success mt-1 mb-2">
          {NOTE}
        </p>
        <p className="text-[14.5px] text-muted m-0">
          Enter an English product review to run live sentiment classification and fake-review detection.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runCheck();
        }}
        className="editorial-card p-6 space-y-4"
      >
        <label className="block text-[13.5px] font-semibold text-ink">
          Review text
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste or type a review"
            rows={5}
            className="mt-2 w-full rounded-[12px] border border-line bg-field p-3.5 text-[14.5px] text-ink font-normal"
          />
        </label>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-full bg-accent text-on-accent text-[13.5px] font-semibold border-0 cursor-pointer hover:bg-accent-strong transition-colors disabled:opacity-60"
          >
            {loading ? 'Analysing...' : 'Check review'}
          </button>
          <button
            type="button"
            onClick={() =>
              runCheck('BEST blender EVER!!! Amazing amazing, buy now!!!')
            }
            className="px-4 py-2 rounded-full border border-line-strong bg-transparent text-[13px] font-medium text-ink cursor-pointer hover:bg-accent hover:text-on-accent transition-colors"
          >
            Try a hype example
          </button>
          <button
            type="button"
            onClick={() =>
              runCheck(
                'The lid cracked after two weeks and it was disappointing. Support was slow.'
              )
            }
            className="px-4 py-2 rounded-full border border-line-strong bg-transparent text-[13px] font-medium text-ink cursor-pointer hover:bg-accent hover:text-on-accent transition-colors"
          >
            Try a complaint
          </button>
        </div>
      </form>

      {result && result.problem && (
        <div
          role="alert"
          className="editorial-card p-5 text-danger font-medium"
        >
          {result.problem}
        </div>
      )}

      {result && !result.problem && (
        <div className="space-y-6" aria-live="polite">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="editorial-card p-6">
              <div className="text-[13px] text-muted">Sentiment</div>
              <div className="text-[34px] font-bold text-ink capitalize mt-1">
                {result.sentiment}
              </div>
              <div className="text-[13px] text-muted tabular-nums">
                positivity {result.positivity} / 100
              </div>
            </div>

            <div className="editorial-card p-6">
              <div className="text-[13px] text-muted">Fake Risk</div>
              <div className="text-[42px] font-bold text-ink tabular-nums leading-none mt-1 mb-2">
                {risk >= 50 ? 'Fake' : 'Real'}
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${
                  result.level === 'High'
                    ? 'bg-[#7f1d1d] text-danger'
                    : result.level === 'Medium'
                    ? 'bg-[#78350f] text-[#fcd34d]'
                    : 'bg-[#064e3b] text-success'
                }`}
              >
                {result.level} risk
              </span>
              <div className="text-[13px] text-muted tabular-nums mt-2">
                Risk score {risk} / 100
              </div>
            </div>

            <div className="editorial-card p-6">
              <div className="text-[13px] text-muted">Review Trust</div>
              <div className="text-[42px] font-bold text-ink tabular-nums leading-none mt-1 mb-2">
                {risk >= 50 ? 'Unreliable' : 'Genuine'}
              </div>
              <div className="text-[13px] text-muted tabular-nums">
                Trust {result.trust ?? 100 - risk} / 100 (100 - Fake Risk)
              </div>
            </div>
          </div>

          <div className="editorial-card p-6 space-y-3">
            <h2 className="font-serif-display text-[22px] text-ink m-0">
              Highlighted words
            </h2>
            <p className="text-[15px] leading-relaxed text-ink m-0">
              <HighlightedQuote
                text={text.slice(0, 5000)}
                marks={result.marks || []}
              />
            </p>
            <p className="text-[12.5px] text-muted m-0 flex flex-wrap gap-3">
              <span>
                <mark className="bg-highlight/20 border-b-2 border-highlight px-1">
                  raises fake risk (solid)
                </mark>
              </span>
              <span>
                <mark className="bg-sky-300/20 border-b-2 border-dotted border-sky-300 px-1">
                  positive (dotted)
                </mark>
              </span>
              <span>
                <mark className="bg-fuchsia-300/20 border-b-2 border-dashed border-fuchsia-300 px-1">
                  negative (dashed)
                </mark>
              </span>
            </p>
            {result.note && (
              <p className={`text-[13px] m-0 ${fallback ? 'text-highlight' : 'text-success'}`}>
                {result.note}
              </p>
            )}
          </div>

          {(() => {
            const effects = [
              { label: 'Starting value', points: result.base ?? 15 },
              ...(result.effects || []),
            ];
            return (
              <ChartCard
                defaultNote={NOTE}
                spec={{
                  file: 'tester_effects',
                  title: 'Feature signals detected',
                  yTitle: 'Rule',
                  height: effects.length * 38 + 80,
                  takeaway: result.effects?.length
                    ? `${result.effects.length} linguistic signal(s) detected in text.`
                    : 'No rule-based anomalies matched.',
                  labels: effects.map((e) => e.label),
                  datasets: [
                    {
                      label: 'Points',
                      data: effects.map((e) => e.points),
                      color: CHART_COLORS.neutralBar,
                    },
                  ],
                }}
              />
            );
          })()}

          {!user && (
            <p className="text-[14px] text-muted">
              <button
                type="button"
                onClick={() => onNavigate('#/login')}
                className="underline font-semibold text-highlight bg-transparent border-0 p-0 cursor-pointer"
              >
                Log in
              </button>{' '}
              to keep a history of your tests.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
