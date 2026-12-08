# TrueScore

A university demo that shows how giving suspicious reviews less weight changes a product score.
**All products, reviews and model results are made up. No AI model is used.**

## Run it
Double-click `index.html`. You need an internet connection for the charts (Chart.js 4.4.1) and fonts.
Demo admin: `admin@truescore.demo` / `admin123`.

## Folders
| Path | What it holds |
|---|---|
| `index.html` | The single page that loads everything |
| `css/style.css` | All styles; colours, spacing and radius are variables at the top |
| `js/scoring.js` | All score formulas, tester rules, recommendations |
| `js/charts.js` | The chart card (table view, PNG, CSV) |
| `js/store.js` | Data, accounts, saved products, history (localStorage) |
| `js/ui.js` | Shared helpers: escaping, tables, product cards, CSV |
| `js/app.js` | Router and header |
| `js/pages/` | One file per page (`auth.js` holds sign up and log in) |
| `data/` | `products.js` and `results.js` |
| `assets/img/` | Product photos (supplied by the author) |

## Add your real results
Keep the field names; the comments at the top of each data file describe them.

1. Run your sentiment and fake-review models on your reviews.
2. For each review store `sentiment`, `positivity` (0-100) and `fakeProbability` (0-1).
   One common choice for positivity is 100 × (P(positive) + 0.5 × P(neutral)). State your choice in your report.
3. On your **test set**, calculate the metrics, confusion matrix (rows = actual) and curve points.
4. Write the two files and set `isExample: false` in both. Site-wide example labels disappear only when both are false; the Models page follows `results.js`.

A sketch in Python (your own variable names will differ):

```python
import json
data = {"isExample": False, "sentimentClasses": ["negative", "neutral", "positive"],
        "categories": categories, "products": products, "reviews": reviews}
with open("data/products.js", "w", encoding="utf-8") as f:
    f.write("window.TS_DATA = " + json.dumps(data) + ";")
# Do the same for data/results.js with window.TS_RESULTS = {...}
```

If your model has no neutral class, set `sentimentClasses` to `["negative", "positive"]`.
The live tester still uses the demo rules and can still answer "neutral".
After replacing the files, use **Admin → Reset** so old browser edits do not hide them.
Products can also be imported as CSV on the Admin page; images go in `assets/img/` (svg, png, jpg or webp;
letters, numbers, `_` and `-` in the file name).

## How scores are calculated
| Score | Formula |
|---|---|
| Fake Risk | fake probability × 100, rounded. Low 0-34, Medium 35-64, High 65-100 |
| Review Trust | 100 − Fake Risk |
| Unweighted score | average of positivity |
| TrueScore | Σ(positivity × (1 − p)) / Σ(1 − p), where p = fake probability |
| Fewer than 5 reviews | "Not enough reviews" (counted after filters) |

## How charts are calculated (all follow the Analysis filters)
| Chart | Calculation |
|---|---|
| Key numbers | Review count; % high risk; % positive; mean of the product TrueScores |
| Large tab chart | The chosen measure per month (per category if there are fewer than two months). The score tab weights all reviews of that month together, so it differs from the mean of product scores |
| Raw vs TrueScore | Both scores per product with at least 5 reviews |
| Sentiment / histogram | Review counts per class and per 5-point risk bin |
| Sentiment by risk | Percentage of each sentiment inside each risk level |
| Trend | Both scores per month; months under 5 reviews are blank |
| Categories | Mean product TrueScore; % high-risk reviews |
| Length and words | Mean word count; % of reviews containing each word (common words removed) |
| Ranking trend lines | TrueScore per 3-month step with at least 2 reviews (rough guide only) |
| Compare | The same measures for 2 or 3 products |
| Key findings | Sentences filled with the numbers above; no causes claimed |
| Models page | Values read directly from `data/results.js`, not recalculated |

## Tester rules (demo, not a model)
Sentiment counts positive and negative words, and "not" or "never" flips the next ones.
Positivity = 50 + 50 × (pos − neg) / (pos + neg + 1).
Fake Risk starts at 15. Exclamation marks, capital words, extreme wording, promotion or links,
repeated words and very short text add points; concrete details remove 10. Sentiment is not used.

## Recommendations
Same category and a higher TrueScore only, ordered by TF-IDF cosine similarity of name and description.

## Limitations
- Scores are estimates. They do not prove a review is fake.
- Example data and example metrics say nothing about real accuracy.
- The tester is easy to fool, works only in English, and its non-English check is rough.
- The login is not secure: data stays in this browser and the admin password is visible in the code.
- Admin edits are saved in this browser only. Use "Download products.js" to keep them.
- Browser storage is limited (a few MB), and very large datasets will make pages slow.
- TrueScore depends completely on the quality of the two models.
