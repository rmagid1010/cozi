# Cozi analysis: charts for the deck

| File | What it is |
|---|---|
| `cozi-analysis.sql` | The analysis queries. Run them one at a time in DBCode or the Cloudflare D1 console. |
| `cozi-charts.R` | Draws 17 slide-ready charts into `analysis/charts/` as PNG and SVG. |

The test results themselves never go in the repository: `cozi.sql`,
`*.sqlite` (and DBCode's `-shm` / `-wal` files), `analysis/data/` and
`analysis/charts/` are in `.gitignore`.

## 1. Download a copy of the results

In a terminal in the repository's main folder (PowerShell on Windows):

```powershell
npx wrangler d1 export cozi --remote --output=./cozi.sql
sqlite3 cozi.sqlite ".read cozi.sql"
```

This is a snapshot. To refresh it, close DBCode's connection, delete
`cozi.sqlite` and run both lines again.

## 2. One-time setup in Positron

1. Install R from <https://cran.r-project.org> if Positron doesn't find one.
2. Open the repository folder in Positron.
3. Install the packages in the R console:

   ```r
   install.packages(c("ggplot2", "dplyr", "tidyr", "readr", "stringr", "scales",
                      "httr2", "jsonlite", "ragg", "svglite", "systemfonts",
                      "RSQLite", "DBI", "usethis"))
   ```

4. Optional: install the free font Inter (<https://rsms.me/inter>). Otherwise
   the charts use Helvetica Neue, Segoe UI or Arial.

## 3. Make the charts

Open `analysis/cozi-charts.R` and click **Source** (top right of the editor).
The console shows how many rows each query returned; the charts appear in
`analysis/charts/`. A chart with no data yet (e.g. nobody has finished) is
skipped with a message.

Each chart is 16:9 (13.33 × 7.5 in): put it on a blank PowerPoint slide and
stretch it to the edges. Use the PNG, or the SVG in PowerPoint 365 for sharp
text at any size.

| # | Chart | # | Chart |
|---|---|---|---|
| 01 | Headline numbers | 10 | Ease of the swipe test (SEQ) |
| 02 | Testers per day | 11 | Picture before vs after comparing |
| 03 | Devices | 12 | Would you meet them? |
| 04 | How far testers got | 13 | Happy with the match (CSAT) |
| 05 | Time on each screen | 14 | Usability (UMUX-Lite) vs average 68 |
| 06 | Total time | 15 | Net Promoter Score |
| 07 | How often each scene level bothered | 16 | Did they pick the top match? |
| 08 | Each tester's limit per topic | 17 | Scorecard of every survey |
| 09 | Same answer on the repeated scene | | |

## How R and the SQL file work together

The script reads `cozi-analysis.sql`, finds queries 2, 4, 6 and 12 by their
number headings and runs them. Edit a query (for example the
`app_version = '0.2.0'` filter for a new round of testing) and the charts
follow. After sourcing the script, `get_data(4)` gives you any query as a
table for your own analysis.

## Other data sources

Change `SOURCE` near the top of `cozi-charts.R`:

* `"api"`: live from Cloudflare D1, no download needed. Add
  `CLOUDFLARE_API_TOKEN=your-token` to `~/.Renviron` (open it with
  `usethis::edit_r_environ()`) and restart R. Use a token with Account > D1
  access; if D1 Read gives "Authentication error", switch it to D1 Edit.
* `"csv"`: export queries 2, 4, 6 and 12 from DBCode as `q02.csv`, `q04.csv`,
  `q06.csv` and `q12.csv` into `analysis/data/`.
