-- ============================================================================
-- Migration: My Reports & My Rankings (Student Panel + Admin Panel Sync)
-- Reuses existing tables:
--   - lms_test_attempts
--   - lms_course_tests
--   - lms_results
--   - students
-- New tables created: NONE
-- ============================================================================

-- 1. Add `rank_num` column to existing `lms_test_attempts` table (if missing)
ALTER TABLE `lms_test_attempts`
ADD COLUMN `rank_num` INT NULL DEFAULT NULL AFTER `percentage`;

-- 2. Recalculate Competition Ranks (1224) per test across all eligible attempts
--    - Equal scores share the same rank
--    - Subsequent ranks skip occupied positions
--    - Zero or NULL/missing scores receive NULL (no rank)
--    - Calculated per `test_id` separately (never mixed across tests)
UPDATE `lms_test_attempts` t
LEFT JOIN (
  SELECT
    id,
    CASE
      WHEN score IS NULL OR score <= 0 THEN NULL
      ELSE RANK() OVER (
        PARTITION BY test_id
        ORDER BY COALESCE(score, -1) DESC, time_taken_seconds ASC, id ASC
      )
    END AS computed_rank
  FROM `lms_test_attempts`
  WHERE (is_hidden = 0 OR is_hidden IS NULL)
    AND score IS NOT NULL
    AND score > 0
) r ON t.id = r.id
SET t.rank_num = r.computed_rank
WHERE (t.is_hidden = 0 OR t.is_hidden IS NULL);

-- 3. Sync `lms_results.rank` from `lms_test_attempts.rank_num`
UPDATE `lms_results` res
JOIN `lms_test_attempts` att
  ON res.test_id = att.test_id
 AND res.student_id = att.student_id
SET res.rank = att.rank_num
WHERE (att.is_hidden = 0 OR att.is_hidden IS NULL);
