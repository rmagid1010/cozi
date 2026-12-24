-- Cozi: every answer to the open-ended questions, as a readable text file.
--
-- Run from the repository's main folder (works in PowerShell too):
--   sqlite3 cozi.sqlite ".output open-answers.txt" ".read analysis/open-answers.sql"
--
-- Answers are grouped by question. The tag after each answer is the first
-- 8 characters of the tester's session_id, so you can see which answers
-- came from the same person. Leaves out invite code TEST, keeps version 0.2.0.

WITH q(ord, field, question) AS (
  VALUES (1, 'learned',       'What did you learn about how they live?'),
         (2, 'nps_reason',    'Main reason for your recommend score'),
         (3, 'still_want',    'What did you still want to know?'),
         (4, 'uncomfortable', 'Anything uncomfortable or confusing?')
),
a AS (
  SELECT q.ord, q.question, s.session_id, s.created_at,
         trim(replace(replace(s.value, char(13), ' '), char(10), ' ')) AS answer
  FROM answers s JOIN q ON q.field = s.field
  WHERE s.invite_code <> 'TEST'
    AND s.app_version = '0.2.0'
    AND trim(coalesce(s.value, '')) <> ''
),
lines(ord, k, sortkey, line) AS (
  SELECT 0, 0, '', 'COZI TEST: ANSWERS TO THE OPEN QUESTIONS'
  UNION ALL
  SELECT 0, 1, '', (SELECT COUNT(DISTINCT session_id) FROM a) || ' testers wrote at least one answer, '
                   || (SELECT COUNT(*) FROM a) || ' answers in all.'
  UNION ALL
  SELECT q.ord, 0, '', char(10) || '=== ' || q.question || ' ('
                       || (SELECT COUNT(*) FROM a WHERE a.ord = q.ord) || ' answers) ==='
  FROM q
  UNION ALL
  SELECT ord, 1, created_at, '- ' || answer || '   [tester ' || substr(session_id, 1, 8) || ']'
  FROM a
)
SELECT line FROM lines ORDER BY ord, k, sortkey;
