-- ============================================================================
-- Synthetic Test Seed: 20 Student Test Attempts for Competition Ranking (1224)
-- Target table: lms_test_attempts (does NOT modify `students` or production data)
-- Covers:
--   - Equal scores (4-way tie at 95.00, 2-way tie at 85.00, 3-way tie at 72.00)
--   - Rank skipping (1 -> 2,2,2,2 -> 6 -> 7,7 -> 9 -> 10,10,10 -> 13 -> 14 -> 15 -> 16)
--   - Zero scores (2 Completed with 0.00, 2 Incomplete with 0.00/NULL => rank_num = NULL)
-- ============================================================================

-- Set this to your test ID from `lms_course_tests` (defaults to the first test)
SET @target_test_id = COALESCE((SELECT id FROM `lms_course_tests` ORDER BY id ASC LIMIT 1), 1);

INSERT INTO `lms_test_attempts` (
  `test_id`,
  `student_id`,
  `student_name`,
  `student_phone`,
  `student_email`,
  `status`,
  `score`,
  `total_marks`,
  `percentage`,
  `rank_num`,
  `correct_count`,
  `incorrect_count`,
  `unattempted_count`,
  `time_taken_seconds`,
  `attempted_at`
) VALUES
  -- Rank 1 (100.00)
  (@target_test_id, NULL, 'Aarav Sharma',       '9811001001', 'aarav.synth@example.com',      'Completed',  100.00, 100.00, 100.00, 1,    50, 0,  0,  2150, '2026-11-28 10:15:00'),

  -- Rank 2 (4-way tie at 95.00)
  (@target_test_id, NULL, 'Ananya Verma',       '9811001002', 'ananya.synth@example.com',     'Completed',   95.00, 100.00,  95.00, 2,    48, 2,  0,  2280, '2026-11-28 10:30:00'),
  (@target_test_id, NULL, 'Rohan Malhotra',     '9811001003', 'rohan.synth@example.com',      'Completed',   95.00, 100.00,  95.00, 2,    48, 2,  0,  2340, '2026-11-28 11:05:00'),
  (@target_test_id, NULL, 'Priya Nair',         '9811001004', 'priya.synth@example.com',      'Completed',   95.00, 100.00,  95.00, 2,    48, 2,  0,  2410, '2026-11-28 11:20:00'),
  (@target_test_id, NULL, 'Kabir Mehta',        '9811001005', 'kabir.synth@example.com',      'Completed',   95.00, 100.00,  95.00, 2,    48, 2,  0,  2490, '2026-11-28 11:45:00'),

  -- Rank 6 (90.00 — skips 3, 4, 5)
  (@target_test_id, NULL, 'Ishita Kapoor',      '9811001006', 'ishita.synth@example.com',     'Completed',   90.00, 100.00,  90.00, 6,    46, 4,  0,  2530, '2026-11-28 12:10:00'),

  -- Rank 7 (2-way tie at 85.00)
  (@target_test_id, NULL, 'Devansh Joshi',      '9811001007', 'devansh.synth@example.com',    'Completed',   85.00, 100.00,  85.00, 7,    44, 5,  1,  2600, '2026-11-28 13:00:00'),
  (@target_test_id, NULL, 'Meera Iyer',         '9811001008', 'meera.synth@example.com',      'Completed',   85.00, 100.00,  85.00, 7,    44, 5,  1,  2690, '2026-11-28 13:25:00'),

  -- Rank 9 (78.50 — skips 8)
  (@target_test_id, NULL, 'Siddharth Rao',      '9811001009', 'siddharth.synth@example.com',  'Completed',   78.50, 100.00,  78.50, 9,    41, 6,  3,  2740, '2026-11-28 14:10:00'),

  -- Rank 10 (3-way tie at 72.00)
  (@target_test_id, NULL, 'Nandini Kulkarni',   '9811001010', 'nandini.synth@example.com',    'Completed',   72.00, 100.00,  72.00, 10,   38, 8,  4,  2810, '2026-11-28 14:40:00'),
  (@target_test_id, NULL, 'Arjun Deshmukh',     '9811001011', 'arjun.synth@example.com',      'Completed',   72.00, 100.00,  72.00, 10,   38, 8,  4,  2890, '2026-11-28 15:05:00'),
  (@target_test_id, NULL, 'Sneha Chatterjee',   '9811001012', 'sneha.synth@example.com',      'Completed',   72.00, 100.00,  72.00, 10,   38, 8,  4,  2950, '2026-11-28 15:30:00'),

  -- Rank 13 (64.00 — skips 11, 12)
  (@target_test_id, NULL, 'Vikramaditya Sen',   '9811001013', 'vikram.synth@example.com',     'Completed',   64.00, 100.00,  64.00, 13,   34, 10, 6,  3020, '2026-11-28 16:00:00'),

  -- Rank 14 (55.50)
  (@target_test_id, NULL, 'Tanya Bansal',       '9811001014', 'tanya.synth@example.com',      'Completed',   55.50, 100.00,  55.50, 14,   30, 12, 8,  3100, '2026-11-28 16:35:00'),

  -- Rank 15 (48.00)
  (@target_test_id, NULL, 'Yashwant Chauhan',   '9811001015', 'yashwant.synth@example.com',   'Completed',   48.00, 100.00,  48.00, 15,   26, 14, 10, 3190, '2026-11-28 17:10:00'),

  -- Rank 16 (36.00)
  (@target_test_id, NULL, 'Kriti Saxena',       '9811001016', 'kriti.synth@example.com',      'Completed',   36.00, 100.00,  36.00, 16,   20, 16, 14, 3260, '2026-11-28 17:45:00'),

  -- No Rank (0.00 Completed)
  (@target_test_id, NULL, 'Manish Tiwari',      '9811001017', 'manish.synth@example.com',     'Completed',    0.00, 100.00,   0.00, NULL,  0, 12, 38, 1850, '2026-11-28 18:05:00'),
  (@target_test_id, NULL, 'Pooja Agarwal',      '9811001018', 'pooja.synth@example.com',      'Completed',    0.00, 100.00,   0.00, NULL,  0,  8, 42, 1620, '2026-11-28 18:20:00'),

  -- No Rank (0.00 / NULL Incomplete)
  (@target_test_id, NULL, 'Harshvardhan Gill',  '9811001019', 'harsh.synth@example.com',      'Incomplete',   0.00, 100.00,   0.00, NULL,  0,  0, 50,  420, '2026-11-28 18:40:00'),
  (@target_test_id, NULL, 'Ritu Deshpande',     '9811001020', 'ritu.synth@example.com',       'Incomplete',   NULL, 100.00,   0.00, NULL,  0,  0, 50,  195, '2026-11-28 18:55:00');
