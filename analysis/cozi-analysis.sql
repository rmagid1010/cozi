-- Cozi prototype: analysis queries for the D1 database "cozi" (table: answers)
--
-- HOW TO USE
--   Each query below is self-contained and returns one table. Run them one at
--   a time:
--     * Cloudflare dashboard: Storage & Databases > D1 > cozi > Console.
--       Paste ONE query (from "SELECT"/"WITH" to its ";") and run it.
--     * Or from a computer with the repo, to save a query's result as JSON:
--         npx wrangler d1 execute cozi --remote --json --command "<query>"
--
--   Query 4 (one row per tester) is the main dataset for analysis software
--   (Excel, Google Sheets, SPSS, R, Python). The others are ready-made summaries.
--   The R script cozi-charts.R runs queries 2, 4, 6 and 12 to draw the charts.
--
-- FILTERS USED IN EVERY QUERY
--   invite_code <> 'TEST'    leaves out your own test runs
--   app_version = '0.2.0'    keeps one round of testing together
--   To include everything, delete those two lines from the query you run.
--
-- See the guide "Cozi test results: a guide to the database" for what each
-- field means.


-- ============================================================================
-- 1. HEADLINE: how many people started and finished
-- ============================================================================
WITH s AS (
  SELECT session_id,
         MAX(step = 'start') AS started,
         MAX(step = 'open')  AS finished
  FROM answers
  WHERE invite_code <> 'TEST'
    AND app_version = '0.2.0'
  GROUP BY session_id
)
SELECT COUNT(*)                                        AS testers_started,
       SUM(finished)                                   AS testers_finished,
       ROUND(100.0 * SUM(finished) / COUNT(*), 1)      AS completion_rate_pct
FROM s
WHERE started = 1;


-- ============================================================================
-- 2. FUNNEL: how many testers reached each step, and where they dropped off
-- ============================================================================
WITH steps(step_no, step, screen) AS (
  VALUES (1,  'start',         'Welcome and consent'),
         (2,  'basics',        'Budget, areas, move-in'),
         (3,  'intro',         'How the swipe test works'),
         (4,  'swipe',         'Swipe test'),
         (5,  'seq',           'Ease question (SEQ)'),
         (6,  'matches',       'Matches + picture before'),
         (7,  'compare',       'Compare with the match'),
         (8,  'picture_after', 'Picture after + learned'),
         (9,  'chat',          'Pretend chat'),
         (10, 'meet',          'Meet? + CSAT'),
         (11, 'end',           'UMUX-Lite + NPS'),
         (12, 'open',          'Open questions (finished)')
),
reached AS (
  SELECT step, COUNT(DISTINCT session_id) AS testers
  FROM answers
  WHERE invite_code <> 'TEST'
    AND app_version = '0.2.0'
  GROUP BY step
),
f AS (
  SELECT st.step_no, st.step, st.screen, COALESCE(r.testers, 0) AS testers
  FROM steps st LEFT JOIN reached r ON r.step = st.step
)
SELECT step_no,
       step,
       screen,
       testers                                                         AS testers_reached,
       ROUND(100.0 * testers / NULLIF(FIRST_VALUE(testers) OVER (ORDER BY step_no), 0), 1)
                                                                       AS pct_of_starters,
       COALESCE(LAG(testers) OVER (ORDER BY step_no) - testers, 0)     AS dropped_since_previous
FROM f
ORDER BY step_no;


-- ============================================================================
-- 3. WHERE PEOPLE STOPPED: the last step each tester reached
-- ============================================================================
WITH steps(step_no, step) AS (
  VALUES (1,'start'),(2,'basics'),(3,'intro'),(4,'swipe'),(5,'seq'),(6,'matches'),
         (7,'compare'),(8,'picture_after'),(9,'chat'),(10,'meet'),(11,'end'),(12,'open')
),
last AS (
  SELECT a.session_id, MAX(st.step_no) AS last_no
  FROM answers a JOIN steps st ON st.step = a.step
  WHERE a.invite_code <> 'TEST'
    AND a.app_version = '0.2.0'
  GROUP BY a.session_id
)
SELECT st.step_no,
       st.step                        AS last_step_reached,
       COUNT(l.session_id)            AS testers,
       CASE WHEN st.step = 'open' THEN 'finished' ELSE 'stopped after this step' END AS meaning
FROM steps st LEFT JOIN last l ON l.last_no = st.step_no
GROUP BY st.step_no, st.step
ORDER BY st.step_no;


-- ============================================================================
-- 4. MAIN DATASET: one row per tester, one column per answer
--    Export this to your analysis software. Numbers are real numbers;
--    empty cells mean the tester did not reach that question.
-- ============================================================================
WITH a AS (
  SELECT * FROM answers
  WHERE invite_code <> 'TEST'
    AND app_version = '0.2.0'
),
steps(step_no, step) AS (
  VALUES (1,'start'),(2,'basics'),(3,'intro'),(4,'swipe'),(5,'seq'),(6,'matches'),
         (7,'compare'),(8,'picture_after'),(9,'chat'),(10,'meet'),(11,'end'),(12,'open')
),
w AS (
  SELECT
    a.session_id,
    MAX(a.invite_code)                                                         AS invite_code,
    MAX(a.app_version)                                                         AS app_version,
    MIN(a.created_at)                                                          AS started_at,
    MAX(st.step_no)                                                            AS last_step_no,
    MAX(CASE WHEN a.step = 'open' THEN 1 ELSE 0 END)                           AS finished,
    -- device
    MAX(CASE WHEN a.step = 'start' AND a.field = 'device'       THEN a.value END) AS device,
    MAX(CASE WHEN a.step = 'start' AND a.field = 'screen_width' THEN CAST(a.value AS INTEGER) END) AS screen_width,
    -- basics
    MAX(CASE WHEN a.step = 'basics' AND a.field = 'budget'   THEN a.value END)  AS budget,
    MAX(CASE WHEN a.step = 'basics' AND a.field = 'max_rent' THEN CAST(a.value AS INTEGER) END) AS max_rent,
    MAX(CASE WHEN a.step = 'basics' AND a.field = 'areas'    THEN a.value END)  AS areas,
    MAX(CASE WHEN a.step = 'basics' AND a.field = 'move_in'  THEN a.value END)  AS move_in,
    MAX(CASE WHEN a.step = 'loosen' THEN 1 ELSE 0 END)                         AS widened_search,
    MAX(CASE WHEN a.step = 'basics_edit' THEN 1 ELSE 0 END)                    AS changed_basics,
    -- swipe test: limits per topic (1-8; 9 = nothing bothered them)
    MAX(CASE WHEN a.step = 'swipe' AND a.field = 'answers_count' THEN CAST(a.value AS INTEGER) END) AS swipes_answered,
    MAX(CASE WHEN a.step = 'swipe' AND a.field = 'threshold_cleanliness' THEN CASE a.value WHEN 'never' THEN 9 ELSE CAST(a.value AS INTEGER) END END) AS limit_cleanliness,
    MAX(CASE WHEN a.step = 'swipe' AND a.field = 'threshold_guests'      THEN CASE a.value WHEN 'never' THEN 9 ELSE CAST(a.value AS INTEGER) END END) AS limit_guests,
    MAX(CASE WHEN a.step = 'swipe' AND a.field = 'threshold_noise'       THEN CASE a.value WHEN 'never' THEN 9 ELSE CAST(a.value AS INTEGER) END END) AS limit_noise,
    MAX(CASE WHEN a.step = 'swipe' AND a.field = 'threshold_space'       THEN CASE a.value WHEN 'never' THEN 9 ELSE CAST(a.value AS INTEGER) END END) AS limit_space,
    MAX(CASE WHEN a.step = 'swipe' AND a.field = 'consistency_scene' THEN a.value END) AS repeated_scene,
    MAX(CASE WHEN a.step = 'swipe' AND a.field = 'consistency_same'  THEN a.value END) AS repeat_answer_same,
    -- surveys and choices
    MAX(CASE WHEN a.step = 'seq' AND a.field = 'seq' THEN CAST(a.value AS INTEGER) END)                  AS seq_ease_1_7,
    MAX(CASE WHEN a.step = 'matches' AND a.field = 'match_count' THEN CAST(a.value AS INTEGER) END)      AS matches_found,
    MAX(CASE WHEN a.step = 'matches' AND a.field = 'picked_id'   THEN a.value END)                       AS picked_person,
    MAX(CASE WHEN a.step = 'matches' AND a.field = 'picked_rank' THEN CAST(a.value AS INTEGER) END)      AS picked_rank,
    MAX(CASE WHEN a.step = 'matches' AND a.field = 'picked_pct'  THEN CAST(a.value AS INTEGER) END)      AS picked_match_pct,
    MAX(CASE WHEN a.step = 'matches' AND a.field = 'picture_before' THEN CAST(a.value AS INTEGER) END)   AS picture_before_1_5,
    MAX(CASE WHEN a.step = 'picture_after' AND a.field = 'picture_after' THEN CAST(a.value AS INTEGER) END) AS picture_after_1_5,
    MAX(CASE WHEN a.step = 'chat' AND a.field = 'tip_topic' THEN a.value END)                            AS biggest_difference,
    MAX(CASE WHEN a.step = 'meet' AND a.field = 'meet'       THEN a.value END)                           AS would_meet,
    MAX(CASE WHEN a.step = 'meet' AND a.field = 'csat_match' THEN CAST(a.value AS INTEGER) END)          AS csat_1_5,
    MAX(CASE WHEN a.step = 'end' AND a.field = 'umux_capabilities' THEN CAST(a.value AS INTEGER) END)    AS umux_capabilities_1_7,
    MAX(CASE WHEN a.step = 'end' AND a.field = 'umux_ease'         THEN CAST(a.value AS INTEGER) END)    AS umux_ease_1_7,
    MAX(CASE WHEN a.step = 'end' AND a.field = 'nps'               THEN CAST(a.value AS INTEGER) END)    AS nps_0_10,
    -- free text
    MAX(CASE WHEN a.step = 'picture_after' AND a.field = 'learned' THEN NULLIF(a.value, '') END)        AS learned,
    MAX(CASE WHEN a.step = 'end'  AND a.field = 'nps_reason'    THEN NULLIF(a.value, '') END)           AS nps_reason,
    MAX(CASE WHEN a.step = 'open' AND a.field = 'still_want'    THEN NULLIF(a.value, '') END)           AS still_wanted_to_know,
    MAX(CASE WHEN a.step = 'open' AND a.field = 'uncomfortable' THEN NULLIF(a.value, '') END)           AS uncomfortable_or_confusing,
    -- time, in minutes
    ROUND(MAX(CASE WHEN a.step = 'swipe' AND a.field = 'time_ms' THEN CAST(a.value AS REAL) END) / 60000.0, 2)   AS minutes_swiping,
    ROUND(MAX(CASE WHEN a.step = 'compare' AND a.field = 'time_ms' THEN CAST(a.value AS REAL) END) / 60000.0, 2) AS minutes_comparing,
    ROUND(MAX(CASE WHEN a.step = 'open' AND a.field = 'total_ms' THEN CAST(a.value AS REAL) END) / 60000.0, 2)   AS minutes_total
  FROM a LEFT JOIN steps st ON st.step = a.step
  GROUP BY a.session_id
)
SELECT
  w.*,
  (SELECT step FROM steps WHERE step_no = w.last_step_no)                       AS last_step_reached,
  w.picture_after_1_5 - w.picture_before_1_5                                     AS picture_change,
  CASE WHEN w.umux_capabilities_1_7 IS NOT NULL AND w.umux_ease_1_7 IS NOT NULL
       THEN ROUND(((w.umux_capabilities_1_7 - 1) + (w.umux_ease_1_7 - 1)) / 12.0 * 100, 1) END AS umux_lite_0_100,
  CASE WHEN w.nps_0_10 >= 9 THEN 'promoter'
       WHEN w.nps_0_10 >= 7 THEN 'passive'
       WHEN w.nps_0_10 >= 0 THEN 'detractor' END                                 AS nps_group,
  CASE WHEN w.csat_1_5 >= 4 THEN 1 WHEN w.csat_1_5 IS NOT NULL THEN 0 END        AS csat_satisfied
FROM w
ORDER BY w.started_at;


-- ============================================================================
-- 5. SCORECARD: the survey results in one row
--    (testers who answered each question; n_ columns show how many)
-- ============================================================================
WITH a AS (
  SELECT * FROM answers
  WHERE invite_code <> 'TEST'
    AND app_version = '0.2.0'
),
t AS (
  SELECT session_id,
    MAX(CASE WHEN field = 'seq'               THEN CAST(value AS REAL) END) AS seq,
    MAX(CASE WHEN field = 'picture_before'    THEN CAST(value AS REAL) END) AS pb,
    MAX(CASE WHEN field = 'picture_after'     THEN CAST(value AS REAL) END) AS pa,
    MAX(CASE WHEN step = 'meet' AND field = 'meet' THEN value END)          AS meet,
    MAX(CASE WHEN field = 'csat_match'        THEN CAST(value AS REAL) END) AS csat,
    MAX(CASE WHEN field = 'umux_capabilities' THEN CAST(value AS REAL) END) AS uc,
    MAX(CASE WHEN field = 'umux_ease'         THEN CAST(value AS REAL) END) AS ue,
    MAX(CASE WHEN field = 'nps'               THEN CAST(value AS REAL) END) AS nps,
    MAX(CASE WHEN field = 'consistency_same'  THEN value END)               AS same
  FROM a GROUP BY session_id
)
SELECT
  COUNT(seq)                                                         AS n_seq,
  ROUND(AVG(seq), 2)                                                 AS seq_mean_1_7,
  SUM(pb IS NOT NULL AND pa IS NOT NULL)                             AS n_picture_pairs,
  ROUND(AVG(CASE WHEN pa IS NOT NULL THEN pb END), 2)                AS picture_before_mean_1_5,
  ROUND(AVG(CASE WHEN pb IS NOT NULL THEN pa END), 2)                AS picture_after_mean_1_5,
  ROUND(AVG(pa - pb), 2)                                             AS picture_change_mean,
  ROUND(100.0 * SUM(pa > pb) / NULLIF(SUM(pa IS NOT NULL AND pb IS NOT NULL), 0), 1) AS picture_improved_pct,
  ROUND(100.0 * SUM(pa < pb) / NULLIF(SUM(pa IS NOT NULL AND pb IS NOT NULL), 0), 1) AS picture_worse_pct,
  COUNT(meet)                                                        AS n_meet,
  ROUND(100.0 * SUM(meet = 'yes')   / NULLIF(COUNT(meet), 0), 1)     AS meet_yes_pct,
  ROUND(100.0 * SUM(meet = 'maybe') / NULLIF(COUNT(meet), 0), 1)     AS meet_maybe_pct,
  ROUND(100.0 * SUM(meet = 'no')    / NULLIF(COUNT(meet), 0), 1)     AS meet_no_pct,
  COUNT(csat)                                                        AS n_csat,
  ROUND(AVG(csat), 2)                                                AS csat_mean_1_5,
  ROUND(100.0 * SUM(csat >= 4) / NULLIF(COUNT(csat), 0), 1)          AS csat_satisfied_pct,
  SUM(uc IS NOT NULL AND ue IS NOT NULL)                             AS n_umux,
  ROUND(AVG(((uc - 1) + (ue - 1)) / 12.0 * 100), 1)                  AS umux_lite_mean_0_100,
  ROUND(AVG(0.65 * (((uc - 1) + (ue - 1)) / 12.0 * 100) + 22.9), 1)  AS sus_equivalent,
  COUNT(nps)                                                         AS n_nps,
  ROUND(100.0 * (SUM(nps >= 9) - SUM(nps <= 6)) / NULLIF(COUNT(nps), 0), 0) AS nps_score,
  SUM(nps >= 9)                                                      AS promoters,
  SUM(nps >= 7 AND nps <= 8)                                         AS passives,
  SUM(nps <= 6)                                                      AS detractors,
  COUNT(same)                                                        AS n_repeat_checks,
  ROUND(100.0 * SUM(same = 'yes') / NULLIF(COUNT(same), 0), 1)       AS repeat_answer_same_pct
FROM t;


-- ============================================================================
-- 6. SWIPE ANSWERS: one row per scene shown (long format)
--    Each swipe_NN value looks like "noise:5:bothers" or "guests:3:ok:repeat".
-- ============================================================================
WITH a AS (
  SELECT session_id, invite_code, field, value FROM answers
  WHERE invite_code <> 'TEST'
    AND app_version = '0.2.0'
    AND step = 'swipe'
    AND field LIKE 'swipe\_%' ESCAPE '\'
),
p1 AS (
  SELECT session_id, invite_code,
         CAST(substr(field, 7) AS INTEGER)                  AS scene_no,
         substr(value, 1, instr(value, ':') - 1)            AS topic,
         substr(value, instr(value, ':') + 1)               AS rest
  FROM a
),
p2 AS (
  SELECT session_id, invite_code, scene_no, topic,
         CAST(substr(rest, 1, instr(rest, ':') - 1) AS INTEGER) AS level,
         substr(rest, instr(rest, ':') + 1)                     AS rest2
  FROM p1
)
SELECT session_id,
       invite_code,
       scene_no,
       topic,
       level,
       CASE WHEN instr(rest2, ':') > 0 THEN substr(rest2, 1, instr(rest2, ':') - 1) ELSE rest2 END AS answer,
       CASE WHEN rest2 LIKE '%:repeat' THEN 1 ELSE 0 END                                         AS is_repeat
FROM p2
ORDER BY session_id, scene_no;


-- ============================================================================
-- 7. LIMITS PER TOPIC: how many testers are first bothered at each level
--    Level 1 = bothered by the mildest picture; 'never' = nothing bothered them.
-- ============================================================================
SELECT replace(field, 'threshold_', '')                    AS topic,
       value                                                AS first_level_that_bothers,
       COUNT(DISTINCT session_id)                           AS testers
FROM answers
WHERE invite_code <> 'TEST'
  AND app_version = '0.2.0'
  AND step = 'swipe'
  AND field LIKE 'threshold\_%' ESCAPE '\'
GROUP BY topic, value
ORDER BY topic, CASE value WHEN 'never' THEN 9 ELSE CAST(value AS INTEGER) END;


-- ============================================================================
-- 8. WHAT TESTERS WROTE: every free-text answer, one per row
-- ============================================================================
SELECT session_id,
       invite_code,
       CASE field
         WHEN 'learned'       THEN 'What did you learn about how they live?'
         WHEN 'nps_reason'    THEN 'Main reason for your recommend score'
         WHEN 'still_want'    THEN 'What did you still want to know?'
         WHEN 'uncomfortable' THEN 'Anything uncomfortable or confusing?'
       END                                                  AS question,
       value                                                AS answer,
       created_at
FROM answers
WHERE invite_code <> 'TEST'
  AND app_version = '0.2.0'
  AND field IN ('learned', 'nps_reason', 'still_want', 'uncomfortable')
  AND TRIM(value) <> ''
ORDER BY question, created_at;


-- ============================================================================
-- 9. TIME PER STEP: how long testers spent on each screen, in minutes
-- ============================================================================
WITH steps(step_no, step) AS (
  VALUES (1,'start'),(2,'basics'),(3,'intro'),(4,'swipe'),(5,'seq'),(6,'matches'),
         (7,'compare'),(8,'picture_after'),(9,'chat'),(10,'meet'),(11,'end'),(12,'open')
)
SELECT st.step_no,
       st.step,
       COUNT(a.value)                                         AS testers,
       ROUND(AVG(CAST(a.value AS REAL)) / 60000.0, 2)         AS avg_minutes,
       ROUND(MIN(CAST(a.value AS REAL)) / 60000.0, 2)         AS min_minutes,
       ROUND(MAX(CAST(a.value AS REAL)) / 60000.0, 2)         AS max_minutes
FROM steps st
LEFT JOIN answers a
  ON a.step = st.step
 AND a.field = 'time_ms'
 AND a.invite_code <> 'TEST'
 AND a.app_version = '0.2.0'
GROUP BY st.step_no, st.step
ORDER BY st.step_no;


-- ============================================================================
-- 10. MATCH CHOICE: did testers pick the top match, and how did it go?
-- ============================================================================
WITH t AS (
  SELECT session_id,
    MAX(CASE WHEN field = 'picked_rank'    THEN CAST(value AS INTEGER) END) AS picked_rank,
    MAX(CASE WHEN field = 'picture_before' THEN CAST(value AS REAL) END)    AS pb,
    MAX(CASE WHEN field = 'picture_after'  THEN CAST(value AS REAL) END)    AS pa,
    MAX(CASE WHEN step = 'meet' AND field = 'meet' THEN value END)          AS meet
  FROM answers
  WHERE invite_code <> 'TEST'
    AND app_version = '0.2.0'
  GROUP BY session_id
)
SELECT picked_rank                                                   AS rank_of_person_picked,
       COUNT(*)                                                      AS testers,
       ROUND(AVG(pa - pb), 2)                                        AS picture_change_mean,
       ROUND(100.0 * SUM(meet = 'yes') / NULLIF(COUNT(meet), 0), 1)  AS meet_yes_pct
FROM t
WHERE picked_rank IS NOT NULL
GROUP BY picked_rank
ORDER BY picked_rank;


-- ============================================================================
-- 11. BY INVITE CODE: compare groups of testers
-- ============================================================================
WITH t AS (
  SELECT session_id,
    MAX(invite_code)                                                         AS invite_code,
    MAX(step = 'open')                                                       AS finished,
    MAX(CASE WHEN field = 'picture_before' THEN CAST(value AS REAL) END)     AS pb,
    MAX(CASE WHEN field = 'picture_after'  THEN CAST(value AS REAL) END)     AS pa,
    MAX(CASE WHEN field = 'nps'            THEN CAST(value AS REAL) END)     AS nps
  FROM answers
  WHERE invite_code <> 'TEST'
    AND app_version = '0.2.0'
  GROUP BY session_id
)
SELECT invite_code,
       COUNT(*)                                                               AS testers_started,
       SUM(finished)                                                          AS testers_finished,
       ROUND(AVG(pa - pb), 2)                                                 AS picture_change_mean,
       ROUND(100.0 * (SUM(nps >= 9) - SUM(nps <= 6)) / NULLIF(COUNT(nps), 0), 0) AS nps_score,
       COUNT(nps)                                                             AS n_nps
FROM t
GROUP BY invite_code
ORDER BY testers_started DESC;


-- ============================================================================
-- 12. TIME PER TESTER: minutes each tester spent on each screen
--     One row per tester and step. Used by the R charts for typical (median)
--     times, which one interrupted tester cannot skew.
-- ============================================================================
WITH steps(step_no, step, screen) AS (
  VALUES (1,  'start',         'Welcome and consent'),
         (2,  'basics',        'Budget, areas, move-in'),
         (3,  'intro',         'How the swipe test works'),
         (4,  'swipe',         'Swipe test'),
         (5,  'seq',           'Ease question (SEQ)'),
         (6,  'matches',       'Matches + picture before'),
         (7,  'compare',       'Compare with the match'),
         (8,  'picture_after', 'Picture after + learned'),
         (9,  'chat',          'Pretend chat'),
         (10, 'meet',          'Meet? + CSAT'),
         (11, 'end',           'UMUX-Lite + NPS'),
         (12, 'open',          'Open questions (finished)')
)
SELECT a.session_id,
       st.step_no,
       st.step,
       st.screen,
       ROUND(CAST(a.value AS REAL) / 60000.0, 3)               AS minutes
FROM answers a
JOIN steps st ON st.step = a.step
WHERE a.field = 'time_ms'
  AND a.invite_code <> 'TEST'
  AND a.app_version = '0.2.0'
ORDER BY st.step_no, a.session_id;
