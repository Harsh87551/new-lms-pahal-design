/**
 * Shared Question Bank Verification Utility
 *
 * Compares active questions in `lms_test_questions` (grouped by test_id & section_id)
 * against admin-configured `total_q` in `lms_test_sections`, checks Total Marks limit,
 * and requires manual admin confirmation (`is_manually_verified = 1`).
 */

export const computeTestVerification = (
  sections = [],
  qCountsBySectionId = {},
  totalActiveQuestions = 0,
  options = {}
) => {
  const safeSections = Array.isArray(sections) ? sections : [];
  const actualTotal = Number(totalActiveQuestions || 0);
  const actualTotalMarks = Number(Number(options.actualTotalMarks || 0).toFixed(2));
  const configuredTestTotalMarks = Number(options.configuredTestTotalMarks || 0);
  const isManuallyVerified = Boolean(Number(options.isManuallyVerified || 0) === 1 || options.isManuallyVerified === true);

  let expectedTotal = 0;
  let matchedSectionQuestionsSum = 0;
  let rawSectionsMarksSum = 0;
  const groupedSections = [];
  const groupMap = new Map();

  for (const sec of safeSections) {
    const secId = Number(sec.id);
    const rawName = (sec.section_name || `Section ${sec.section_order || ""}`).trim();
    const key = rawName.toLowerCase();
    const expectedQ = Math.max(0, Number(sec.total_q || 0));
    const actualQ = Math.max(0, Number(qCountsBySectionId[secId] || 0));
    const secMarksPerQ = Math.max(0, Number(sec.marks_per_q || 0));

    expectedTotal += expectedQ;
    matchedSectionQuestionsSum += actualQ;
    rawSectionsMarksSum += secMarksPerQ * expectedQ;

    if (!groupMap.has(key)) {
      const group = {
        section_id: secId,
        section_ids: [secId],
        section_name: rawName,
        section_order: Number(sec.section_order || 0),
        expected_q: expectedQ,
        actual_q: actualQ,
      };
      groupMap.set(key, group);
      groupedSections.push(group);
    } else {
      const existing = groupMap.get(key);
      existing.section_ids.push(secId);
      existing.expected_q += expectedQ;
      existing.actual_q += actualQ;
    }
  }

  const sectionDetails = [];
  const sectionMismatches = [];

  for (const group of groupedSections) {
    const isMatched = group.expected_q > 0 && group.actual_q === group.expected_q;
    const diff = group.actual_q - group.expected_q;
    const secStatus = isMatched
      ? "Validated"
      : group.actual_q === 0
        ? "Not Validated"
        : "Incomplete";

    const detail = {
      section_id: group.section_id,
      section_ids: group.section_ids,
      section_name: group.section_name,
      section_order: group.section_order,
      expected_q: group.expected_q,
      actual_q: group.actual_q,
      difference: diff,
      is_matched: isMatched,
      status: secStatus,
    };

    sectionDetails.push(detail);
    if (!isMatched) {
      sectionMismatches.push({
        ...detail,
        reason:
          group.expected_q <= 0
            ? "Expected question count is 0"
            : diff < 0
              ? `Missing ${Math.abs(diff)} question(s)`
              : `Exceeds by ${diff} question(s)`,
      });
    }
  }

  const unassignedQuestions = Math.max(0, actualTotal - matchedSectionQuestionsSum);
  if (unassignedQuestions > 0) {
    sectionMismatches.push({
      section_id: null,
      section_name: "Unassigned / Invalid Section",
      section_order: 9999,
      expected_q: 0,
      actual_q: unassignedQuestions,
      difference: unassignedQuestions,
      is_matched: false,
      status: "Incomplete",
      reason: `${unassignedQuestions} active question(s) not linked to a valid section`,
    });
  }

  const roundedSectionsMarks = Number(rawSectionsMarksSum.toFixed(2));
  const maxAllowedMarks =
    roundedSectionsMarks > 0
      ? Math.abs(Math.round(roundedSectionsMarks) - roundedSectionsMarks) <= 0.05
        ? Math.round(roundedSectionsMarks)
        : roundedSectionsMarks
      : configuredTestTotalMarks;

  const marksWithinLimit =
    maxAllowedMarks <= 0 || actualTotalMarks <= maxAllowedMarks + 0.001;

  const conditionsMet =
    safeSections.length > 0 &&
    expectedTotal > 0 &&
    actualTotal === expectedTotal &&
    sectionMismatches.length === 0 &&
    marksWithinLimit;

  const isVerified = conditionsMet && isManuallyVerified;

  let verificationStatus = "Incomplete";
  if (isVerified) {
    verificationStatus = "Validated";
  } else if (conditionsMet && !isManuallyVerified) {
    verificationStatus = "Pending Validation";
  } else if (safeSections.length === 0 || expectedTotal === 0 || actualTotal === 0) {
    verificationStatus = "Not Validated";
  }

  // Structured checklist for manual verification modal (right/wrong indicators)
  const checklist = [
    {
      key: "sections_configured",
      label: "Test Sections Configured",
      passed: safeSections.length > 0 && expectedTotal > 0,
      detail:
        safeSections.length > 0 && expectedTotal > 0
          ? `${sectionDetails.length} section(s) configured (${expectedTotal} total questions expected)`
          : "No sections or expected questions configured",
    },
    ...sectionDetails.map((s) => ({
      key: `section_${s.section_id}`,
      label: `Section: ${s.section_name}`,
      passed: s.is_matched,
      detail: s.is_matched
        ? `${s.actual_q}/${s.expected_q} active questions matched`
        : s.expected_q <= 0
          ? "Configured Total Q is 0"
          : s.actual_q < s.expected_q
            ? `${s.actual_q}/${s.expected_q} questions (Missing ${s.expected_q - s.actual_q})`
            : `${s.actual_q}/${s.expected_q} questions (Extra ${s.actual_q - s.expected_q})`,
    })),
    {
      key: "no_unassigned_questions",
      label: "All Active Questions Linked to Sections",
      passed: unassignedQuestions === 0,
      detail:
        unassignedQuestions === 0
          ? "All active questions are properly assigned"
          : `${unassignedQuestions} active question(s) are not linked to a valid section`,
    },
    {
      key: "marks_within_limit",
      label: "Question Bank Marks Within Configured Total Marks",
      passed: marksWithinLimit,
      detail:
        maxAllowedMarks > 0
          ? `${actualTotalMarks} / ${maxAllowedMarks} marks`
          : `${actualTotalMarks} marks`,
    },
  ];

  const verificationSummary =
    safeSections.length === 0
      ? "No sections configured"
      : sectionDetails
          .map((s) => `${s.section_name}: ${s.actual_q}/${s.expected_q}`)
          .join(" • ");

  return {
    expected_questions: expectedTotal,
    actual_question_count: actualTotal,
    actual_total_marks: actualTotalMarks,
    max_allowed_marks: maxAllowedMarks,
    marks_within_limit: marksWithinLimit,
    conditions_met: conditionsMet,
    is_manually_verified: isManuallyVerified,
    is_verified: isVerified,
    verification_status: verificationStatus,
    section_details: sectionDetails,
    section_mismatches: sectionMismatches,
    unassigned_questions: unassignedQuestions,
    checklist,
    verification_summary: verificationSummary,
  };
};

/**
 * Batch-fetch sections, test manual verification flags, and active question counts/marks
 * grouped by (test_id, section_id) to avoid N+1 queries across list endpoints.
 */
export const fetchVerificationMapForTests = async (pool, testIds = []) => {
  const uniqueIds = [...new Set((testIds || []).map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0))];
  if (uniqueIds.length === 0) {
    return { sectionsByTestId: {}, verificationByTestId: {} };
  }

  let testMetaRows = [];
  try {
    const [rows] = await pool.query(
      `SELECT id, total_marks, is_manually_verified, verified_at, verified_by
       FROM lms_course_tests
       WHERE id IN (?)`,
      [uniqueIds]
    );
    testMetaRows = rows || [];
  } catch (_) {
    // Fallback if is_manually_verified column hasn't been added yet
    const [rows] = await pool.query(
      `SELECT id, total_marks FROM lms_course_tests WHERE id IN (?)`,
      [uniqueIds]
    );
    testMetaRows = (rows || []).map((r) => ({
      ...r,
      is_manually_verified: 0,
      verified_at: null,
      verified_by: null,
    }));
  }

  const testMetaById = new Map(testMetaRows.map((r) => [Number(r.id), r]));

  const [allSections] = await pool.query(
    `SELECT * FROM lms_test_sections WHERE test_id IN (?) ORDER BY section_order ASC, id ASC`,
    [uniqueIds]
  );

  const [qCounts] = await pool.query(
    `SELECT q.test_id, q.section_id, COUNT(*) AS cnt,
            COALESCE(SUM(COALESCE(NULLIF(q.marks, 0), s.marks_per_q, 1)), 0) AS total_marks_sum
     FROM lms_test_questions q
     LEFT JOIN lms_test_sections s ON q.section_id = s.id
     WHERE q.test_id IN (?) AND (q.status = 1 OR q.status = 'Active')
     GROUP BY q.test_id, q.section_id`,
    [uniqueIds]
  );

  const sectionsByTestId = {};
  for (const sec of allSections) {
    if (!sectionsByTestId[sec.test_id]) sectionsByTestId[sec.test_id] = [];
    sectionsByTestId[sec.test_id].push(sec);
  }

  const qCountsByTestAndSection = {};
  const totalQByTestId = {};
  const totalMarksByTestId = {};
  for (const row of qCounts) {
    const tid = Number(row.test_id);
    const sid = row.section_id !== null && row.section_id !== undefined ? Number(row.section_id) : 0;
    const cnt = Number(row.cnt || 0);
    const marksSum = Number(row.total_marks_sum || 0);
    if (!qCountsByTestAndSection[tid]) qCountsByTestAndSection[tid] = {};
    qCountsByTestAndSection[tid][sid] = (qCountsByTestAndSection[tid][sid] || 0) + cnt;
    totalQByTestId[tid] = (totalQByTestId[tid] || 0) + cnt;
    totalMarksByTestId[tid] = (totalMarksByTestId[tid] || 0) + marksSum;
  }

  const verificationByTestId = {};
  for (const tid of uniqueIds) {
    const testMeta = testMetaById.get(tid) || {};
    const testSections = sectionsByTestId[tid] || [];
    const secMap = qCountsByTestAndSection[tid] || {};
    const totalActive = totalQByTestId[tid] || 0;
    const actualMarks = Number((totalMarksByTestId[tid] || 0).toFixed(2));
    const result = {
      ...computeTestVerification(testSections, secMap, totalActive, {
        actualTotalMarks: actualMarks,
        configuredTestTotalMarks: Number(testMeta.total_marks || 0),
        isManuallyVerified: Number(testMeta.is_manually_verified || 0) === 1,
      }),
      verified_at: testMeta.verified_at || null,
      verified_by: testMeta.verified_by || null,
    };

    const detailBySectionId = new Map();
    for (const d of result.section_details) {
      for (const id of d.section_ids || [d.section_id]) {
        detailBySectionId.set(id, d);
      }
    }
    sectionsByTestId[tid] = testSections.map((sec) => {
      const d = detailBySectionId.get(Number(sec.id));
      return {
        ...sec,
        actual_q: d ? d.actual_q : 0,
        expected_q: d ? d.expected_q : Number(sec.total_q || 0),
        is_matched: d ? d.is_matched : false,
      };
    });

    verificationByTestId[tid] = result;
  }

  return { sectionsByTestId, verificationByTestId };
};

export const verifySingleTest = async (pool, testId) => {
  const tid = Number(testId);
  if (!Number.isFinite(tid) || tid <= 0) {
    return computeTestVerification([], {}, 0);
  }
  const { verificationByTestId } = await fetchVerificationMapForTests(pool, [tid]);
  return verificationByTestId[tid] || computeTestVerification([], {}, 0);
};
