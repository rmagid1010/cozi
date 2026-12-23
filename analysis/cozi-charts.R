# =============================================================================
# Cozi prototype: charts for the presentation deck
#
# Draws slide-ready charts from the Cozi test results in the Cloudflare D1
# database "cozi". It runs queries from cozi-analysis.sql, which must sit in
# the same folder as this script.
#
# HOW TO RUN (Positron or RStudio)
#   1. Install the packages once (see "Packages" below).
#   2. Put your Cloudflare API token in ~/.Renviron (see "Where the data comes
#      from"), then restart R.
#   3. Open this folder in Positron, open this file and click "Source"
#      (or run: source("cozi-charts.R")).
#   Charts are saved to the folder charts/ as PNG (for PowerPoint) and SVG
#   (sharp at any size, recolourable in PowerPoint 365).
#
# Every chart is 16:9 and sized for a full slide (13.33 x 7.5 in). Paste it on
# a blank slide and stretch it to the slide edges; text stays readable.
# =============================================================================


# ---- Settings you may want to change ----------------------------------------

# Where the data comes from:
#   "sqlite" : from cozi.sqlite, a copy of the database you downloaded
#              (see analysis/README.md). The script looks for it in this
#              folder first, then in the repository's main folder.
#   "api"    : straight from Cloudflare D1 over the internet (always current).
#              Needs CLOUDFLARE_API_TOKEN in ~/.Renviron.
#   "csv"    : from CSV files you exported yourself (e.g. from DBCode) into
#              the folder data/: q02.csv, q04.csv, q06.csv and q12.csv,
#              the results of queries 2, 4, 6 and 12 in cozi-analysis.sql.
SOURCE <- Sys.getenv("COZI_SOURCE", "sqlite")

ACCOUNT_ID  <- "1b441f13af5f980ba55a48a642de379d"   # Cloudflare account (not a secret)
DATABASE_ID <- "242c4172-cef8-44fe-b8a2-cbe0051caa53" # D1 database "cozi" (not a secret)
SQLITE_FILE <- Sys.getenv("COZI_SQLITE", "")   # leave empty to find cozi.sqlite automatically

OUT_DIR <- "charts"
SAVE_SVG <- TRUE

# Labels each chart "SAMPLE DATA" in the corner. Leave FALSE for real results.
SAMPLE_LABEL <- Sys.getenv("COZI_SAMPLE") == "1"

# The SQL file filters out invite code TEST and keeps app version 0.2.0.
# Change those lines in cozi-analysis.sql if you need something else.


# ---- Packages ---------------------------------------------------------------
# Install once with:
#   install.packages(c("ggplot2", "dplyr", "tidyr", "readr", "stringr",
#                      "scales", "httr2", "jsonlite", "ragg", "svglite",
#                      "systemfonts", "RSQLite", "DBI"))

suppressPackageStartupMessages({
  library(ggplot2)
  library(dplyr)
  library(tidyr)
  library(stringr)
  library(scales)
})


# ---- Find this script's folder, so relative paths work ---------------------

script_dir <- tryCatch(dirname(normalizePath(sys.frame(1)$ofile)), error = function(e) NULL)
if (is.null(script_dir) && requireNamespace("rstudioapi", quietly = TRUE) &&
    rstudioapi::isAvailable()) {
  script_dir <- dirname(rstudioapi::getSourceEditorContext()$path)
}
if (!is.null(script_dir) && nzchar(script_dir)) setwd(script_dir)
if (!file.exists("cozi-analysis.sql")) {
  stop("cozi-analysis.sql was not found in ", getwd(),
       ". Put it in the same folder as this script, or setwd() to that folder.")
}
dir.create(OUT_DIR, showWarnings = FALSE)


# ---- Read one numbered query from cozi-analysis.sql -------------------------

sql_query <- function(n) {
  lines  <- readLines("cozi-analysis.sql", warn = FALSE)
  heads  <- grep("^-- [0-9]+\\. ", lines)
  nums   <- as.integer(str_match(lines[heads], "^-- ([0-9]+)\\. ")[, 2])
  i <- which(nums == n)
  if (!length(i)) stop("Query ", n, " is not in cozi-analysis.sql")
  end  <- if (i < length(heads)) heads[i + 1] - 1 else length(lines)
  body <- lines[(heads[i] + 1):end]
  body <- body[!grepl("^\\s*--", body)]          # drop comment lines
  sql  <- str_trim(paste(body, collapse = "\n"))
  sub(";\\s*$", "", sql)
}


# ---- Run a query against the chosen source ----------------------------------

run_api <- function(sql) {
  token <- Sys.getenv("CLOUDFLARE_API_TOKEN")
  if (!nzchar(token)) {
    stop("CLOUDFLARE_API_TOKEN is not set. Add it to ~/.Renviron ",
         "(usethis::edit_r_environ() opens the file), then restart R.")
  }
  url <- sprintf("https://api.cloudflare.com/client/v4/accounts/%s/d1/database/%s/query",
                 ACCOUNT_ID, DATABASE_ID)
  resp <- httr2::request(url) |>
    httr2::req_auth_bearer_token(token) |>
    httr2::req_body_json(list(sql = sql)) |>
    httr2::req_error(is_error = function(r) FALSE) |>
    httr2::req_perform()
  body <- httr2::resp_body_json(resp, simplifyVector = FALSE)
  if (!isTRUE(body$success)) {
    msg <- vapply(body$errors, function(e) paste0(e$code, ": ", e$message), "")
    stop("Cloudflare said: ", paste(msg, collapse = "; "),
         " (HTTP ", httr2::resp_status(resp), ")")
  }
  rows <- body$result[[1]]$results
  if (!length(rows)) return(tibble())
  cols <- unique(unlist(lapply(rows, names)))
  as_tibble(setNames(lapply(cols, function(cl) {
    v <- lapply(rows, function(r) if (is.null(r[[cl]])) NA else r[[cl]])
    unlist(v)
  }), cols))
}

run_sqlite <- function(sql) {
  if (!nzchar(SQLITE_FILE)) {
    found <- Filter(file.exists, c("cozi.sqlite", file.path("..", "cozi.sqlite")))
    if (!length(found)) stop("cozi.sqlite was not found here or in the folder above. ",
                             "Download it first (see analysis/README.md).")
    SQLITE_FILE <<- found[1]
  }
  con <- DBI::dbConnect(RSQLite::SQLite(), SQLITE_FILE, flags = RSQLite::SQLITE_RO)
  on.exit(DBI::dbDisconnect(con))
  as_tibble(DBI::dbGetQuery(con, sql))
}

get_data <- function(n) {
  out <- switch(SOURCE,
    api    = run_api(sql_query(n)),
    sqlite = run_sqlite(sql_query(n)),
    csv    = {
      f <- file.path("data", sprintf("q%02d.csv", n))
      if (!file.exists(f)) stop("Missing ", f, ": export query ", n, " to that file.")
      readr::read_csv(f, show_col_types = FALSE, na = c("", "NA", "NULL"))
    },
    stop("SOURCE must be \"api\", \"csv\" or \"sqlite\"")
  )
  message(sprintf("  query %2d: %d rows", n, nrow(out)))
  out
}


# ---- Look and feel ----------------------------------------------------------
# Colours come from the Cozi app (warm terracotta on white). The pair blue /
# terracotta was checked for colour-blind separation; grey is used only for
# context (the neutral middle, or the "before" value).

COL <- list(
  accent  = "#b5452b",  # Cozi terracotta: the main data colour
  blue    = "#2a6db0",  # the opposite pole: yes, promoters, better
  neutral = "#c9c3bb",  # maybe, passives, context
  context = "#9b948b",  # "before" values, secondary marks
  ink     = "#1f2433",  # titles and values
  ink2    = "#5f6470",  # subtitles, axis text
  grid    = "#ebe6e0",
  base    = "#cfc4b6"
)

pick_font <- function() {
  have <- unique(systemfonts::system_fonts()$family)
  for (f in c("Inter", "Helvetica Neue", "Segoe UI", "Arial")) if (f %in% have) return(f)
  "sans"
}
FONT <- pick_font()

theme_cozi <- function(base = 17) {
  theme_minimal(base_size = base, base_family = FONT) +
    theme(
      plot.title.position   = "plot",
      plot.caption.position = "plot",
      plot.title    = element_text(face = "bold", size = rel(1.45), colour = COL$ink,
                                   margin = margin(b = 6)),
      plot.subtitle = element_text(size = rel(0.95), colour = COL$ink2, lineheight = 1.15,
                                   margin = margin(b = 18)),
      plot.caption  = element_text(size = rel(0.7), colour = COL$ink2, hjust = 0,
                                   margin = margin(t = 16)),
      axis.title    = element_text(size = rel(0.8), colour = COL$ink2),
      axis.text     = element_text(size = rel(0.85), colour = COL$ink2),
      axis.title.x  = element_text(margin = margin(t = 10)),
      axis.title.y  = element_text(margin = margin(r = 10)),
      panel.grid.major = element_line(colour = COL$grid, linewidth = 0.4),
      panel.grid.minor = element_blank(),
      strip.text    = element_text(face = "bold", size = rel(0.9), colour = COL$ink, hjust = 0),
      legend.position = "top",
      legend.justification = "left",
      legend.title  = element_blank(),
      legend.text   = element_text(size = rel(0.85), colour = COL$ink2),
      plot.margin   = margin(28, 36, 22, 30),
      plot.background  = element_rect(fill = "white", colour = NA),
      panel.background = element_rect(fill = "white", colour = NA)
    )
}

n_label <- function(n) paste0("n = ", n, if (n == 1) " tester" else " testers")

save_chart <- function(p, name, w = 13.333, h = 7.5) {
  if (SAMPLE_LABEL) {
    p <- p + labs(caption = paste(c("SAMPLE DATA, NOT REAL RESULTS.", p$labels$caption), collapse = "  "))
  }
  png <- file.path(OUT_DIR, paste0(name, ".png"))
  ggsave(png, p, width = w, height = h, dpi = 200, device = ragg::agg_png, bg = "white")
  if (SAVE_SVG) ggsave(file.path(OUT_DIR, paste0(name, ".svg")), p, width = w, height = h,
                       device = svglite::svglite, bg = "white")
  message("  saved ", png)
  invisible(p)
}

# Runs one chart; if it fails (e.g. nobody has reached that step yet) it says
# why and moves on, so one empty chart never stops the rest.
chart <- function(name, f) {
  tryCatch(f(), error = function(e) message("  skipped ", name, ": ", conditionMessage(e)))
}

need <- function(x, what) if (!nrow(x)) stop("no ", what, " yet") else x
`%||%` <- function(a, b) if (length(a) && !is.na(a)) a else b


# ---- Get the data -----------------------------------------------------------

message("Reading data (source: ", SOURCE, ")")
funnel  <- get_data(2)    # testers reaching each step
testers <- get_data(4)    # one row per tester
swipes  <- get_data(6)    # one row per swipe card
times   <- get_data(12)   # minutes per tester per step

STEP_LABELS <- c(
  start = "Welcome and consent", basics = "Budget and areas", intro = "Swipe intro",
  swipe = "Swipe test", seq = "Ease question", matches = "Matches",
  compare = "Compare", picture_after = "Picture after", chat = "Chat",
  meet = "Meet?", end = "Scores (UMUX, NPS)", open = "Open questions"
)
TOPIC_LABELS <- c(cleanliness = "Cleanliness", guests = "Guests",
                  noise = "Noise", space = "Shared space")

N_START  <- nrow(testers)
N_FINISH <- sum(testers$finished == 1, na.rm = TRUE)
message(sprintf("%d testers started, %d finished", N_START, N_FINISH))
if (!N_START) stop("No testers found (after leaving out invite code TEST).")

message("Drawing charts")


# =============================================================================
# 1. USAGE
# =============================================================================

# 01 Headline numbers: a slide of big figures
chart("01-headline", function() {
  med_total <- median(testers$minutes_total, na.rm = TRUE)
  tiles <- tibble(
    x = 1:4,
    value = c(N_START, N_FINISH,
              percent(N_FINISH / N_START, accuracy = 1),
              if (is.na(med_total)) "\u2013" else paste0(number(med_total, accuracy = 0.1), " min")),
    label = c("testers started", "finished the whole test", "completion rate",
              "typical time to finish (median)")
  )
  p <- ggplot(tiles) +
    geom_text(aes(x, 0.62, label = value), family = FONT, fontface = "bold",
              size = 21, colour = COL$accent) +
    geom_text(aes(x, 0.25, label = str_wrap(label, 16)), family = FONT,
              size = 6.2, colour = COL$ink2, lineheight = 0.95, vjust = 1) +
    scale_x_continuous(limits = c(0.5, 4.5)) +
    scale_y_continuous(limits = c(-0.15, 1)) +
    labs(title = "Who took the Cozi test",
         subtitle = "Everyone who agreed to take part, from the welcome screen to the last question",
         caption = "Own test runs (invite code TEST) are left out.") +
    theme_void(base_size = 17, base_family = FONT) +
    theme(plot.title = theme_cozi()$plot.title, plot.subtitle = theme_cozi()$plot.subtitle,
          plot.caption = theme_cozi()$plot.caption, plot.title.position = "plot",
          plot.caption.position = "plot", plot.margin = margin(28, 36, 22, 30))
  save_chart(p, "01-headline")
})

# 02 Testers per day
chart("02-testers-per-day", function() {
  d <- testers |>
    mutate(day = as.Date(substr(started_at, 1, 10)),
           status = if_else(finished == 1, "Finished", "Stopped early")) |>
    count(day, status) |>
    complete(day = seq(min(day), max(day), by = "day"), status, fill = list(n = 0)) |>
    mutate(status = factor(status, c("Stopped early", "Finished")))
  totals <- d |> group_by(day) |> summarise(n = sum(n))
  p <- ggplot(d, aes(day, n, fill = status)) +
    geom_col(width = 0.7, colour = "white", linewidth = 0.6) +
    geom_text(data = totals |> filter(n > 0), aes(day, n, label = n), inherit.aes = FALSE,
              vjust = -0.5, family = FONT, size = 5.2, colour = COL$ink) +
    scale_fill_manual(values = c("Finished" = COL$accent, "Stopped early" = COL$neutral)) +
    scale_x_date(date_labels = "%a %d %b", breaks = breaks_pretty(8)) +
    scale_y_continuous(expand = expansion(mult = c(0, 0.12)), breaks = breaks_pretty()) +
    labs(title = "Testers per day",
         subtitle = "Each bar is the testers who started that day (UTC dates)",
         x = NULL, y = "Testers", caption = n_label(N_START)) +
    theme_cozi() + theme(panel.grid.major.x = element_blank())
  save_chart(p, "02-testers-per-day")
})

# 03 Devices
chart("03-devices", function() {
  d <- testers |>
    mutate(device = str_to_sentence(coalesce(device, "unknown"))) |>
    count(device) |> mutate(share = n / sum(n), device = reorder(device, n))
  p <- ggplot(d, aes(n, device)) +
    geom_col(width = 0.6, fill = COL$accent) +
    geom_text(aes(label = paste0(n, "  (", percent(share, 1), ")")), hjust = -0.15,
              family = FONT, size = 5.6, colour = COL$ink) +
    scale_x_continuous(expand = expansion(mult = c(0, 0.25)), breaks = breaks_pretty()) +
    labs(title = "What testers used",
         subtitle = "Phone under 600 px wide, tablet under 1024 px, desktop above",
         x = "Testers", y = NULL, caption = n_label(N_START)) +
    theme_cozi() + theme(panel.grid.major.y = element_blank())
  save_chart(p, "03-devices")
})

# 04 Funnel: how far people got
chart("04-funnel", function() {
  d <- funnel |>
    mutate(label = factor(STEP_LABELS[step], rev(STEP_LABELS)),
           pct = testers_reached / max(testers_reached))
  p <- ggplot(d, aes(testers_reached, label)) +
    geom_col(width = 0.68, fill = COL$accent) +
    geom_text(aes(label = paste0(testers_reached, "  \u00b7  ", percent(pct, 1))),
              hjust = -0.12, family = FONT, size = 5.2, colour = COL$ink) +
    scale_x_continuous(expand = expansion(mult = c(0, 0.2)), breaks = breaks_pretty()) +
    labs(title = "How far testers got",
         subtitle = "Testers who reached each screen, and the share of everyone who started",
         x = "Testers", y = NULL, caption = n_label(max(d$testers_reached))) +
    theme_cozi() + theme(panel.grid.major.y = element_blank())
  save_chart(p, "04-funnel")
})


# =============================================================================
# 2. TIME
# =============================================================================

# 05 Time on each screen: every tester as a dot, the median as a bar
chart("05-time-per-step", function() {
  d <- need(times, "timings") |>
    mutate(label = factor(STEP_LABELS[step], rev(STEP_LABELS)))
  med <- d |> group_by(label) |> summarise(m = median(minutes), n = n())
  cap <- quantile(d$minutes, 0.97, na.rm = TRUE) * 1.1   # keep a forgotten tab from squashing the chart
  p <- ggplot(d, aes(pmin(minutes, cap), label)) +
    geom_col(data = med, aes(m, label), inherit.aes = FALSE, width = 0.62,
             fill = COL$accent, alpha = 0.22) +
    geom_point(position = position_jitter(height = 0.16, width = 0, seed = 1),
               size = 2.6, colour = COL$accent, alpha = 0.75) +
    geom_point(data = med, aes(m, label), inherit.aes = FALSE, shape = 124, size = 11,
               colour = COL$ink) +
    geom_text(data = med, aes(cap, label, label = paste0(number(m, accuracy = 0.1), " min")),
              inherit.aes = FALSE, hjust = 0, nudge_x = cap * 0.02, family = FONT,
              size = 5, colour = COL$ink) +
    scale_x_continuous(limits = c(0, cap * 1.14), expand = expansion(mult = c(0, 0)),
                       breaks = breaks_pretty()) +
    labs(title = "Time spent on each screen",
         subtitle = "Each dot is one tester; the dark tick and the number are the median",
         x = "Minutes", y = NULL,
         caption = paste0("Times above ", number(cap, accuracy = 0.1),
                          " min are drawn at the edge (probably a tab left open).")) +
    theme_cozi() + theme(panel.grid.major.y = element_blank())
  save_chart(p, "05-time-per-step")
})

# 06 Total time for those who finished
chart("06-total-time", function() {
  d <- testers |> filter(finished == 1, !is.na(minutes_total))
  need(d, "finished testers")
  med <- median(d$minutes_total)
  p <- ggplot(d, aes(minutes_total)) +
    geom_histogram(binwidth = 1, boundary = 0, fill = COL$accent, colour = "white",
                   linewidth = 0.8) +
    geom_vline(xintercept = med, colour = COL$ink, linewidth = 0.8, linetype = "22") +
    annotate("text", x = med, y = Inf, label = paste0("  median ", number(med, accuracy = 0.1), " min"),
             hjust = 0, vjust = 1.6, family = FONT, size = 5.4, colour = COL$ink) +
    scale_x_continuous(breaks = breaks_pretty(10)) +
    scale_y_continuous(expand = expansion(mult = c(0, 0.15)), breaks = breaks_pretty()) +
    labs(title = "How long the whole test took",
         subtitle = "Testers who finished, by minutes from the welcome screen to the last answer",
         x = "Minutes", y = "Testers", caption = n_label(nrow(d))) +
    theme_cozi() + theme(panel.grid.major.x = element_blank())
  save_chart(p, "06-total-time")
})


# =============================================================================
# 3. THE SWIPE TEST
# =============================================================================

# 07 Does a messier picture bother more people? (the swipe test working)
chart("07-swipe-levels", function() {
  d <- need(swipes, "swipe answers") |>
    filter(is_repeat == 0) |>
    group_by(topic, level) |>
    summarise(n = n(), bothered = mean(answer == "bothers"), .groups = "drop") |>
    mutate(topic = TOPIC_LABELS[topic])
  p <- ggplot(d, aes(level, bothered)) +
    geom_line(colour = COL$accent, linewidth = 1.1) +
    geom_point(aes(size = n), colour = COL$accent, fill = "white", shape = 21, stroke = 1.4) +
    facet_wrap(~topic, nrow = 1) +
    scale_size_area(max_size = 6, guide = "none") +
    scale_x_continuous(breaks = 1:8) +
    scale_y_continuous(labels = percent, limits = c(0, 1), breaks = c(0, .5, 1)) +
    labs(title = "How often each scene level bothered testers",
         subtitle = "Share of answers saying \u201cthis would bother me\u201d, by how intense the scene was (1 = mild, 8 = extreme)",
         x = "Scene level", y = "Bothered",
         caption = "Bigger dots = more answers at that level. The test adapts to each answer, so levels shown depend on earlier answers. Repeat cards left out.") +
    theme_cozi() + theme(panel.spacing.x = unit(1.6, "lines"), panel.grid.major.x = element_blank())
  save_chart(p, "07-swipe-levels")
})

# 08 Where each tester's limit sits, per topic
chart("08-limits", function() {
  d <- testers |>
    select(session_id, starts_with("limit_")) |>
    pivot_longer(-session_id, names_to = "topic", values_to = "limit", names_prefix = "limit_") |>
    filter(!is.na(limit)) |>
    mutate(topic = factor(TOPIC_LABELS[topic], TOPIC_LABELS),
           limit = factor(if_else(limit == 9, "Never", as.character(limit)), c(1:8, "Never")))
  need(d, "limits")
  p <- ggplot(d, aes(limit)) +
    geom_bar(aes(fill = limit == "Never"), width = 0.75) +
    facet_wrap(~topic, nrow = 1) +
    scale_fill_manual(values = c(`FALSE` = COL$accent, `TRUE` = COL$context), guide = "none") +
    scale_x_discrete(drop = FALSE, labels = c(1:8, "None")) +
    scale_y_continuous(expand = expansion(mult = c(0, 0.1)), breaks = breaks_pretty()) +
    labs(title = "Everyone draws the line somewhere different",
         subtitle = "The first scene level that bothered each tester, per topic (grey \u201cNone\u201d = nothing bothered them)",
         x = "First level that bothers", y = "Testers",
         caption = n_label(n_distinct(d$session_id))) +
    theme_cozi(16) + theme(panel.spacing.x = unit(2.2, "lines"), panel.grid.major.x = element_blank(),
                           axis.text.x = element_text(size = rel(0.68)))
  save_chart(p, "08-limits")
})

# 09 Consistency: same answer when a scene came back?
chart("09-consistency", function() {
  d <- testers |> filter(!is.na(repeat_answer_same)) |> count(repeat_answer_same)
  need(d, "repeat checks")
  same <- sum(d$n[d$repeat_answer_same == "yes"]); tot <- sum(d$n)
  bar <- tibble(what = factor(c("Same answer", "Changed answer"), c("Changed answer", "Same answer")),
                n = c(same, tot - same)) |> filter(n > 0)
  p <- ggplot(bar, aes(n / tot, "", fill = what)) +
    geom_col(width = 0.5, colour = "white", linewidth = 1.2) +
    geom_text(aes(label = paste0(what, "\n", percent(n / tot, 1), "  (", n, ")")),
              position = position_stack(vjust = 0.5), family = FONT, size = 6,
              colour = "white", fontface = "bold", lineheight = 0.95) +
    scale_fill_manual(values = c("Same answer" = COL$blue, "Changed answer" = COL$accent), guide = "none") +
    scale_x_continuous(labels = percent, expand = c(0, 0)) +
    labs(title = paste0(percent(same / tot, 1), " gave the same answer when a scene came back"),
         subtitle = "Each tester saw one scene twice without being told; this checks the answers are stable",
         x = NULL, y = NULL, caption = n_label(tot)) +
    theme_cozi() + theme(panel.grid = element_blank(), axis.text = element_blank(),
                         plot.margin = margin(28, 36, 60, 30))
  save_chart(p, "09-consistency", h = 5)
})


# =============================================================================
# 4. SURVEYS
# =============================================================================

# Bars of a 1..k rating scale, with the mean marked
rating_chart <- function(x, k, title, subtitle, low, high, name) {
  x <- x[!is.na(x)]
  if (!length(x)) stop("no answers yet")
  d <- tibble(v = factor(x, 1:k)) |> count(v, .drop = FALSE)
  m <- mean(x)
  p <- ggplot(d, aes(v, n)) +
    geom_col(width = 0.7, fill = COL$accent) +
    geom_text(data = d |> filter(n > 0), aes(label = n), vjust = -0.5, family = FONT,
              size = 5.4, colour = COL$ink) +
    scale_x_discrete(labels = function(l) {
      l[1] <- paste0(l[1], "\n", low); l[k] <- paste0(l[k], "\n", high); l }) +
    scale_y_continuous(expand = expansion(mult = c(0, 0.15)), breaks = breaks_pretty()) +
    labs(title = title,
         subtitle = paste0(subtitle, "  \u00b7  average ", number(m, accuracy = 0.1), " out of ", k),
         x = NULL, y = "Testers", caption = n_label(length(x))) +
    theme_cozi() + theme(panel.grid.major.x = element_blank())
  save_chart(p, name)
}

# 10 SEQ: how easy was the swipe test?
chart("10-seq", function() rating_chart(
  testers$seq_ease_1_7, 7, "How easy was the swipe test?",
  "Single Ease Question, asked right after swiping", "Very hard", "Very easy", "10-seq"))

# 11 Picture before vs after: the core value question
chart("11-picture-before-after", function() {
  d <- testers |> filter(!is.na(picture_before_1_5), !is.na(picture_after_1_5))
  need(d, "before/after pairs")
  long <- d |>
    select(session_id, Before = picture_before_1_5, After = picture_after_1_5) |>
    pivot_longer(-session_id, names_to = "when", values_to = "score") |>
    mutate(when = factor(when, c("Before", "After")))
  counts <- long |> count(when, score)
  means <- long |> group_by(when) |> summarise(m = mean(score))
  better <- mean(d$picture_after_1_5 > d$picture_before_1_5)
  pairs <- d |> count(picture_before_1_5, picture_after_1_5) |>
    mutate(dir = case_when(picture_after_1_5 > picture_before_1_5 ~ "Clearer",
                           picture_after_1_5 < picture_before_1_5 ~ "Less clear",
                           TRUE ~ "No change"))
  p <- ggplot() +
    geom_segment(data = pairs, aes(x = 1, xend = 2, y = picture_before_1_5,
                                   yend = picture_after_1_5, colour = dir, linewidth = n),
                 alpha = 0.55, lineend = "round") +
    geom_point(data = counts, aes(as.integer(when), score, size = n),
               colour = COL$ink, fill = "white", shape = 21, stroke = 1.3) +
    geom_text(data = counts, aes(as.integer(when), score, label = n), family = FONT,
              size = 4.2, colour = COL$ink) +
    geom_text(data = means, aes(as.integer(when), 5.75,
                                label = paste0("average ", number(m, accuracy = 0.1))),
              family = FONT, size = 5.4, fontface = "bold", colour = COL$ink) +
    scale_colour_manual(values = c("Clearer" = COL$blue, "No change" = COL$neutral,
                                   "Less clear" = COL$accent)) +
    scale_linewidth(range = c(1, 6), guide = "none") +
    scale_size_area(max_size = 13, guide = "none") +
    scale_x_continuous(breaks = 1:2, labels = c("Before comparing", "After comparing"),
                       limits = c(0.7, 2.3)) +
    scale_y_continuous(breaks = 1:5, limits = c(0.7, 5.9),
                       labels = c("1  No idea", "2", "3", "4", "5  Very clear")) +
    labs(title = paste0(percent(better, 1), " had a clearer picture of their match after comparing"),
         subtitle = "\u201cHow clear is your picture of how this person lives day to day?\u201d Each line joins one tester\u2019s two answers",
         x = NULL, y = NULL,
         caption = paste0(n_label(nrow(d)), ". Circle numbers = testers giving that answer.")) +
    theme_cozi() + theme(panel.grid.major.x = element_blank(),
                         axis.text.x = element_text(size = rel(1), face = "bold", colour = COL$ink))
  save_chart(p, "11-picture-before-after")
})

# Stacked 100% bar for three ordered groups (good / middle / bad)
three_way <- function(values, levels, cols, title, subtitle, caption, name) {
  d <- tibble(v = factor(values, levels)) |> filter(!is.na(v)) |> count(v, .drop = FALSE) |>
    mutate(share = n / sum(n))
  if (!sum(d$n)) stop("no answers yet")
  lab <- d |> filter(n > 0) |> mutate(txt = if_else(v == levels[2], COL$ink, "white"))
  p <- ggplot(d, aes(share, "", fill = fct_rev_(v))) +
    geom_col(width = 0.5, colour = "white", linewidth = 1.2) +
    geom_text(data = lab, aes(share, "", label = paste0(v, "\n", percent(share, 1)),
                              group = fct_rev_(v), colour = txt),
              position = position_stack(vjust = 0.5), family = FONT, size = 6,
              fontface = "bold", lineheight = 0.95) +
    scale_colour_identity() +
    scale_fill_manual(values = setNames(cols, levels), guide = "none") +
    scale_x_continuous(labels = percent, expand = c(0, 0)) +
    labs(title = title, subtitle = subtitle, x = NULL, y = NULL,
         caption = paste0(n_label(sum(d$n)), caption)) +
    theme_cozi() + theme(panel.grid = element_blank(), axis.text = element_blank(),
                         plot.margin = margin(28, 36, 60, 30))
  save_chart(p, name, h = 5)
}
fct_rev_ <- function(f) factor(f, rev(levels(f)))

# 12 Would you meet this person?
chart("12-meet", function() {
  v <- str_to_sentence(testers$would_meet)
  yes <- mean(v == "Yes", na.rm = TRUE)
  three_way(v, c("Yes", "Maybe", "No"), c(COL$blue, COL$neutral, COL$accent),
            paste0(percent(yes, 1), " would meet their match in real life"),
            "\u201cBased on what you saw, would you meet this person to talk about living together?\u201d",
            "", "12-meet")
})

# 13 CSAT: happy with the match?
chart("13-csat", function() rating_chart(
  testers$csat_1_5, 5, "How happy were testers with their match?",
  "Satisfaction with the suggested match (CSAT)", "Very unhappy", "Very happy", "13-csat"))

# 14 UMUX-Lite: overall usability, with the industry average
chart("14-umux", function() {
  d <- testers |> filter(!is.na(umux_lite_0_100))
  need(d, "UMUX-Lite answers")
  m <- mean(d$umux_lite_0_100)
  sus <- 0.65 * m + 22.9
  p <- ggplot(d, aes(umux_lite_0_100, 0)) +
    annotate("rect", xmin = 0, xmax = 100, ymin = -0.5, ymax = 0.5, fill = "#f7f3ee") +
    geom_vline(xintercept = 68, colour = COL$context, linewidth = 0.8, linetype = "22") +
    annotate("text", x = 67, y = 0.62, label = "Industry average 68", family = FONT,
             size = 5, colour = COL$ink2, hjust = 1) +
    geom_point(position = position_jitter(height = 0.28, width = 0, seed = 2),
               size = 4.5, colour = COL$accent, alpha = 0.7) +
    annotate("segment", x = m, xend = m, y = -0.5, yend = 0.5, colour = COL$ink, linewidth = 1.4) +
    annotate("text", x = m, y = -0.65, label = paste0("Cozi average ", number(m, accuracy = 1)),
             family = FONT, size = 5.6, fontface = "bold", colour = COL$ink) +
    scale_x_continuous(limits = c(0, 100), breaks = seq(0, 100, 20), expand = c(0.01, 0)) +
    scale_y_continuous(limits = c(-0.8, 0.75)) +
    labs(title = "Usability score (UMUX-Lite)",
         subtitle = paste0("Two questions on usefulness and ease, scored 0 to 100. Each dot is one tester.",
                           "  SUS-equivalent: ", number(sus, accuracy = 1)),
         x = "UMUX-Lite score (0 to 100)", y = NULL,
         caption = paste0(n_label(nrow(d)), ". Average 68 is the usual benchmark for SUS-equivalent scores.")) +
    theme_cozi() + theme(panel.grid = element_blank(), axis.text.y = element_blank())
  save_chart(p, "14-umux", h = 5.5)
})

# 15 NPS: score distribution coloured by group, with the NPS
chart("15-nps", function() {
  x <- testers$nps_0_10[!is.na(testers$nps_0_10)]
  if (!length(x)) stop("no NPS answers yet")
  nps <- round(100 * (mean(x >= 9) - mean(x <= 6)))
  d <- tibble(v = factor(x, 0:10)) |> count(v, .drop = FALSE) |>
    mutate(score = as.integer(as.character(v)),
           group = case_when(score >= 9 ~ "Promoters (9-10)", score >= 7 ~ "Passives (7-8)",
                             TRUE ~ "Detractors (0-6)"),
           group = factor(group, c("Detractors (0-6)", "Passives (7-8)", "Promoters (9-10)")))
  shares <- d |> group_by(group) |> summarise(n = sum(n)) |> mutate(s = percent(n / sum(n), 1))
  p <- ggplot(d, aes(v, n, fill = group)) +
    geom_col(width = 0.75) +
    geom_text(data = d |> filter(n > 0), aes(label = n), vjust = -0.5, family = FONT,
              size = 5, colour = COL$ink) +
    scale_fill_manual(values = c("Detractors (0-6)" = COL$accent, "Passives (7-8)" = COL$neutral,
                                 "Promoters (9-10)" = COL$blue),
                      labels = function(l) paste0(l, "  ", shares$s[match(l, shares$group)]),
                      drop = FALSE) +
    scale_y_continuous(expand = expansion(mult = c(0, 0.15)), breaks = breaks_pretty()) +
    labs(title = paste0("Net Promoter Score: ", sprintf("%+d", nps)),
         subtitle = "\u201cHow likely are you to recommend Cozi to a friend looking for a roommate?\u201d (0 to 10)",
         x = "Score", y = "Testers",
         caption = paste0(n_label(length(x)), ". NPS = % promoters minus % detractors, from -100 to +100.")) +
    theme_cozi() + theme(panel.grid.major.x = element_blank())
  save_chart(p, "15-nps")
})

# 16 Which match did they pick?
chart("16-match-pick", function() {
  d <- testers |> filter(!is.na(picked_rank)) |> count(picked_rank) |>
    mutate(label = if_else(picked_rank == 1, "Top match", paste0("Match #", picked_rank)),
           label = factor(label, rev(unique(label[order(picked_rank)]))),
           share = n / sum(n))
  need(d, "match picks")
  p <- ggplot(d, aes(n, label)) +
    geom_col(width = 0.6, aes(fill = picked_rank == 1)) +
    geom_text(aes(label = paste0(n, "  (", percent(share, 1), ")")), hjust = -0.15,
              family = FONT, size = 5.6, colour = COL$ink) +
    scale_fill_manual(values = c(`TRUE` = COL$accent, `FALSE` = COL$context), guide = "none") +
    scale_x_continuous(expand = expansion(mult = c(0, 0.25)), breaks = breaks_pretty()) +
    labs(title = paste0(percent(d$share[d$picked_rank == 1][1] %||% 0, 1),
                        " chose the match Cozi ranked first"),
         subtitle = "Which of the suggested matches testers picked to look at",
         x = "Testers", y = NULL, caption = n_label(sum(d$n))) +
    theme_cozi() + theme(panel.grid.major.y = element_blank())
  save_chart(p, "16-match-pick")
})

# 17 Scorecard: all survey results on one slide
chart("17-scorecard", function() {
  t <- testers
  pairs <- t |> filter(!is.na(picture_before_1_5), !is.na(picture_after_1_5))
  nps_x <- t$nps_0_10[!is.na(t$nps_0_10)]
  fmt <- function(x, acc = 0.1) if (length(x) == 0 || is.na(x)) "\u2013" else number(x, accuracy = acc)
  rows <- tribble(
    ~measure,                                ~value,                                                   ~n,
    "Ease of the swipe test (SEQ, 1-7)",     fmt(mean(t$seq_ease_1_7, na.rm = TRUE)),                   sum(!is.na(t$seq_ease_1_7)),
    "Picture of match: before (1-5)",        fmt(mean(pairs$picture_before_1_5)),                       nrow(pairs),
    "Picture of match: after (1-5)",         fmt(mean(pairs$picture_after_1_5)),                        nrow(pairs),
    "Clearer picture after comparing",       percent(mean(pairs$picture_after_1_5 > pairs$picture_before_1_5), 1), nrow(pairs),
    "Would meet the match (yes)",            percent(mean(t$would_meet == "yes", na.rm = TRUE), 1),     sum(!is.na(t$would_meet)),
    "Happy with the match (CSAT 4-5)",       percent(mean(t$csat_satisfied, na.rm = TRUE), 1),          sum(!is.na(t$csat_satisfied)),
    "Usability (UMUX-Lite, 0-100)",          fmt(mean(t$umux_lite_0_100, na.rm = TRUE), 1),             sum(!is.na(t$umux_lite_0_100)),
    "Net Promoter Score (-100 to +100)",     if (length(nps_x)) sprintf("%+d", round(100 * (mean(nps_x >= 9) - mean(nps_x <= 6)))) else "\u2013", length(nps_x),
    "Same answer on repeated scene",         percent(mean(t$repeat_answer_same == "yes", na.rm = TRUE), 1), sum(!is.na(t$repeat_answer_same))
  ) |> mutate(y = rev(seq_along(measure)), value = str_replace(value, "NaN%|NA%", "\u2013"))
  p <- ggplot(rows) +
    geom_hline(aes(yintercept = y - 0.5), colour = COL$grid, linewidth = 0.5) +
    geom_text(aes(0, y, label = measure), hjust = 0, family = FONT, size = 6.4, colour = COL$ink) +
    geom_text(aes(0.78, y, label = value), hjust = 1, family = FONT, size = 7.6,
              fontface = "bold", colour = COL$accent) +
    geom_text(aes(1, y, label = paste0("n = ", n)), hjust = 1, family = FONT, size = 5,
              colour = COL$ink2) +
    scale_x_continuous(limits = c(0, 1)) +
    scale_y_continuous(limits = c(0.4, nrow(rows) + 0.6)) +
    labs(title = "Test results at a glance",
         subtitle = "Every survey in the Cozi test; n = testers who answered that question") +
    theme_void(base_size = 17, base_family = FONT) +
    theme(plot.title = theme_cozi()$plot.title, plot.subtitle = theme_cozi()$plot.subtitle,
          plot.caption = theme_cozi()$plot.caption, plot.caption.position = "plot",
          plot.title.position = "plot", plot.margin = margin(28, 48, 22, 36),
          plot.background = element_rect(fill = "white", colour = NA))
  save_chart(p, "17-scorecard")
})

message("Done. Charts are in ", normalizePath(OUT_DIR))
