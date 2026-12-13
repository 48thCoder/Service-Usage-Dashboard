# Service Usage & Health

A morning review for an operations lead managing eight services. The top row shows the latest day in the supplied data. Start with the largest increase in weekly error rate, then choose a service to see its daily history.

## Run locally

Use Node.js 22 or newer. There are no external packages to install. From the folder containing `server.js`, run

```sh
node server.js
```

Open the URL printed in the terminal. The server tries [localhost:3000](http://localhost:3000) first, then [localhost:3001](http://localhost:3001) if port 3000 is busy. Set `PORT` to use a specific port. Stop with Ctrl+C. You can also start the server with `npm start`. Run `npm test` or `node --test` to run the automated checks. The HTTP test starts its own temporary server.

## What to check

1. On **All services**, check the latest day, 30 October 2026. The cards should show 1,693,167 requests, 12,884 errors and a 0.76% error rate. The warning should identify **search** and show its **76.92%** share of daily errors.
2. Click **View daily data**. The cards should now show 276,439 requests, 9,911 errors and a 3.59% error rate. The warning should still show **76.92%** because the total includes all eight services.
3. Choose **web-gateway**. Look for a gap on 19 October and a message about incomplete weeks. Return to **All services** to see all eight rows.
4. Narrow the browser window. The banner should wrap, with the button below the text. Scroll the table sideways to see the remaining columns.

## How to check the calculations

- Requests give the traffic volume. Errors measure the number of failures. Error rate lets the lead compare services of different sizes.
- The calculation is 100 × total errors / total requests. A zero denominator produces an unavailable rate. The table shows the reported daily p95 latency in milliseconds for each service. Daily percentiles are kept separate.
- **Daily error share** answers a different question. Of all errors on 30 October, how many came from search? The answer is 9,911 ÷ 12,884 × 100 = **76.92%**. The API calculates `dailyErrorShare` for each service using the full day's error count before filtering. If the service has no record that day or the total is zero, the API returns `null` and the warning omits the share.
- The banner flags the largest rise of at least 0.10 percentage points between the most recent seven calendar days and the preceding seven. This is an illustrative threshold. Both windows must be complete. For search, divide 13,495 errors by 1,605,568 requests for 17–23 October (0.84051%) and 42,156 by 1,564,182 for 24–30 October (2.69508%). Subtract the unrounded rates to get **+1.85 percentage points** after rounding.
- The table orders services by errors on the latest day. The banner considers the weekly change, so a sharp deterioration can stand out even if the service has less traffic.

### Expected results from the bundled file

Requests, errors, rate and p95 are for 30 October. The last three columns show weekly error rates and the change in percentage points (pp).

| Service | Requests | Errors | Rate | p95 (ms) | 17–23 Oct | 24–30 Oct | Change (pp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| search | 276,439 | 9,911 | 3.59% | 1,389 | 0.84% | 2.70% | +1.85 |
| notifications | 374,486 | 828 | 0.22% | 66 | 0.33% | 0.31% | −0.02 |
| web-gateway | 645,155 | 604 | 0.09% | 49 | Incomplete | 0.10% | — |
| payments-api | 87,903 | 440 | 0.50% | 186 | 0.42% | 0.41% | −0.01 |
| auth-api | 177,806 | 439 | 0.25% | 86 | 0.22% | 0.22% | +0.00 |
| media-resize | 56,335 | 435 | 0.77% | 431 | 0.83% | 0.76% | −0.06 |
| ledger | 64,199 | 116 | 0.18% | 170 | 0.20% | 0.21% | +0.01 |
| reports | 10,844 | 111 | 1.02% | 1,022 | 1.01% | 0.91% | −0.10 |

## Data choices

The [assessment dataset](https://hiring.safeai.global/datasets/service-usage.json) is bundled in `data/service-usage.json`. It covers 1–30 October 2026. Cleaning happens in memory. The example assumes one daily record per service in its listed region. It keeps 239 of 241 rows.

| Observation | Decision |
| --- | --- |
| 12 Oct, identical payments-api row | Count it once. |
| 19 Oct, Payments-API and payments-api disagree | Retain the consistently named lowercase record. Set the other aside for review. Its true identity is uncertain. |
| 19 Oct, no web-gateway record | Leave a gap. Suppress the incomplete weekly comparison. |
| 5 Oct, media-resize and 15 Oct, auth-api | Both lack p95. Keep their traffic and show a dash for latency. |
| 9 Oct, search cost of −$130.28 | Show cost as unavailable until a possible credit can be verified. Keep the request and error counts. |

## Code and checks

- At startup, `server.js` reads the JSON once. `prepare()` in `metrics.js` cleans a copy in memory. Restart the server if you replace the file.
- For each API request, `dashboard()` uses `totals()` and `compareWeeks()` to build the report. The response includes the latest totals in `today`, service summaries in `items` and cleaned history in `rows`.
- `server.js` serves the page and [GET /api/usage](http://localhost:3000/api/usage). Add [a service filter](http://localhost:3000/api/usage?service=search) to request one service. Unknown service names return HTTP 400. The list of choices and audit notes always describe the full file.
- `public/index.html` defines the page. `public/style.css` adapts the layout at 670 pixels. `public/app.js` calls the API on load and on selection changes, picks the largest qualifying increase and displays either the overview or a daily history.
- `dashboard.test.js` checks cleaning, weighted rates, missing days, daily error shares and the HTTP endpoint using Node's built-in test runner.

## Next improvement

Add a date selector so an operator can replay a previous morning and compare the preceding two weeks as of that date.

## Assistance

Codex generated this example from the assessment brief and the supplied data, including its data checks and tests.
