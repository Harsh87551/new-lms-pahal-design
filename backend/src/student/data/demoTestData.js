/**
 * DEMO TEST SERIES DATASET (Isolated with DEMO- Prefix)
 * Provides comprehensive demonstrations for all question formats:
 * - Single Choice MCQ with diagrams
 * - Multiple-Select (MSQ)
 * - True / False
 * - Short Descriptive Answer
 * - Long Descriptive Answer
 * - Creative Design & Sketching with image/file upload
 * - Mathematical formulas and geometric calculations
 * - High quality SVG diagrams
 */

export const demoTestPapers = [
  {
    id: "DEMO-NIFT-01",
    is_demo: true,
    exam_id: "DEMO-EXAM-NIFT",
    exam_name: "NIFT Entrance Simulator 2026",
    subject_id: "DEMO-SUB-GAT-CAT",
    subject_name: "GAT + CAT Comprehensive Hybrid Paper",
    title: "[DEMO] NIFT Master Entrance Simulator - GAT & Creative Aptitude (Interactive)",
    paper_format: "Hybrid (MCQ + Creative Sketching)",
    paper_scope: "National Mock",
    year: "2026",
    total_questions: 8,
    duration_minutes: 30,
    total_marks: 50,
    passing_marks: 20,
    negative_marking: 0.5,
    difficulty: "Moderate",
    coordinator: null,
    start_date: "2026-01-01T00:00:00.000Z",
    end_date: "2026-12-31T23:59:59.000Z",
    description:
      "A complete, interactive simulation covering design perception, subtractive color synthesis, two-point perspective math, Golden Ratio grids, Human-Centered Design critique, and an ergonomic water filtration product sketching challenge.",
    syllabus: [
      "Subtractive and Additive Color Theory",
      "Two-Point Perspective Geometry & Foreshortening",
      "Textile Pattern Rhythm & Design Principles",
      "Ergonomics & Anthropometric Percentiles",
      "Bauhaus vs. Human-Centered Design Ethics",
      "Rapid Product Sketching & Prototyping",
    ],
    learning_objectives: [
      "Test speed and precision across diverse question typologies.",
      "Demonstrate digital hand-sketching upload and descriptive design articulation.",
      "Master negative marking trade-offs under timed pressure.",
    ],
    attempt_limit: "Unlimited Practice",
    status: "Published",
  },
  {
    id: "DEMO-UCEED-02",
    is_demo: true,
    exam_id: "DEMO-EXAM-UCEED",
    exam_name: "UCEED / CEED Design Aptitude",
    subject_id: "DEMO-SUB-SPATIAL",
    subject_name: "Spatial Visualization & Quantitative Analysis",
    title: "[DEMO] UCEED Advanced Spatial & Mathematical Reasoning Mock",
    paper_format: "Numerical & Spatial Aptitude",
    paper_scope: "All India Ranker",
    year: "2026",
    total_questions: 6,
    duration_minutes: 25,
    total_marks: 35,
    passing_marks: 16,
    negative_marking: 1.0,
    difficulty: "Hard",
    coordinator: null,
    start_date: "2026-01-01T00:00:00.000Z",
    end_date: "2026-12-31T23:59:59.000Z",
    description:
      "High-difficulty test paper focusing on 3D isometric unfolding, orthographic projections, planar surface area ratios, and multi-select spatial geometry.",
    syllabus: [
      "3D Spatial Unfolding & Net Projections",
      "Orthographic & Axonometric Perspectives",
      "Surface Area & Volume Ratios in Product Shells",
      "Combinatorial Visual Logic",
    ],
    learning_objectives: [
      "Evaluate mental rotation and 3D visualization capabilities.",
      "Solve advanced geometric aptitude problems without calculator.",
    ],
    attempt_limit: "Unlimited Practice",
    status: "Published",
  },
  {
    id: "DEMO-NID-DAT-03",
    is_demo: true,
    exam_id: "DEMO-EXAM-NID",
    exam_name: "NID DAT (Prelims & Studio)",
    subject_id: "DEMO-SUB-VISUAL",
    subject_name: "Visual Sensitivity & Conceptual Observation",
    title: "[DEMO] NID DAT Studio & Visual Observation Rapid Quiz",
    paper_format: "Visual Aptitude",
    paper_scope: "Foundation Drill",
    year: "2026",
    total_questions: 5,
    duration_minutes: 15,
    total_marks: 20,
    passing_marks: 10,
    negative_marking: 0.0,
    difficulty: "Easy",
    coordinator: null,
    start_date: "2026-01-01T00:00:00.000Z",
    end_date: "2026-12-31T23:59:59.000Z",
    description:
      "A rapid-fire drill to assess visual acuity, optical illusions, semantic color psychology, and sensory perception with zero negative penalty.",
    syllabus: [
      "Gestalt Psychology in Logo Design",
      "Optical Illusions & Figure-Ground Reversal",
      "Color Psychology and Mood Induction",
    ],
    learning_objectives: [
      "Refine rapid visual observation under high-speed constraints.",
      "Build confidence in conceptual visual analysis.",
    ],
    attempt_limit: "Unlimited Practice",
    status: "Published",
  },
];

export const demoQuestions = {
  "DEMO-NIFT-01": [
    {
      id: "DEMO-Q-01",
      number: 1,
      type: "single",
      question_type: "single",
      difficulty: "Easy",
      marks: 3,
      negative_marks: 0.75,
      text: "According to the Subtractive Color Synthesis (CMYK pigment model) utilized in modern four-color offset printing, mixing pure Cyan and pure Magenta ink in equal densities results in which secondary hue?",
      diagram_type: "svg_color_wheel",
      diagram_title: "Subtractive Color Mixing Diagram (Cyan + Magenta)",
      svg_markup: `<svg viewBox="0 0 260 160" width="100%" height="160" xmlns="http://www.w3.org/2000/svg" style="background:#0f172a; border-radius:10px; margin:12px 0;">
        <circle cx="100" cy="80" r="50" fill="#00ffff" opacity="0.75" />
        <circle cx="160" cy="80" r="50" fill="#ff00ff" opacity="0.75" />
        <text x="75" y="85" fill="#ffffff" font-size="12" font-weight="bold">Cyan</text>
        <text x="155" y="85" fill="#ffffff" font-size="12" font-weight="bold">Magenta</text>
        <text x="117" y="85" fill="#ffffff" font-size="11" font-weight="bold">Overlap (?)</text>
      </svg>`,
      options: {
        A: "Pure Emerald Green",
        B: "Deep Violet / Intense Blue",
        C: "Cadmium Orange / Vermilion",
        D: "Neutral Charcoal Gray",
      },
      correct_answer: "B",
      explanation:
        "Cyan absorbs Red light, and Magenta absorbs Green light. When Cyan and Magenta are combined, both Red and Green wavelengths are absorbed, allowing only Blue/Violet light (around 400-470 nm) to reflect back to the human eye.",
    },
    {
      id: "DEMO-Q-02",
      number: 2,
      type: "multiple",
      question_type: "multiple",
      difficulty: "Moderate",
      marks: 4,
      negative_marks: 1.0,
      text: "Which of the following principles of design directly contribute to establishing visual rhythm and movement within a repeated textile print? (Select all that apply)",
      options: {
        A: "Regular or alternating repetition of motif intervals",
        B: "Progression and gradation of motif scale across the fabric width",
        C: "Chromatic lens aberration in printing plates",
        D: "Dynamic directional radiation emanating from a focal cluster",
      },
      correct_answer: "A,B,D",
      explanation:
        "Visual rhythm is created by organizing recurring elements (A - Repetition), modulating proportion or spacing (B - Progression), or radiating motifs outwards (D - Radiation). Chromatic aberration is an optical distortion defect, not an intentional design principle.",
    },
    {
      id: "DEMO-Q-03",
      number: 3,
      type: "single",
      question_type: "single",
      difficulty: "Hard",
      marks: 4,
      negative_marks: 1.0,
      has_math: true,
      math_formula: "R = \\frac{A_{\\text{top}}}{A_{\\text{front}} \\cdot \\sin(\\theta)} = \\frac{0.707 \\cdot L^2}{L^2 \\cdot \\sin(45^\\circ)} = 1.00",
      text: "In a 2-point perspective construction, a cubical landmark of edge length L = 2.0 m is viewed at an eye-level horizon with vanishing angle θ = 45°. If the projected foreshortened top plane area is At = 0.707 · L² and the front face area is Af = L², calculate the foreshortening correction factor R defined by the formula:",
      diagram_title: "Geometric Perspective Projection Diagram",
      svg_markup: `<svg viewBox="0 0 320 140" width="100%" height="140" xmlns="http://www.w3.org/2000/svg" style="background:#1e293b; border-radius:10px; margin:12px 0;">
        <line x1="20" y1="70" x2="300" y2="70" stroke="#64748b" stroke-width="2" stroke-dasharray="4" />
        <text x="25" y="62" fill="#94a3b8" font-size="11">Horizon Line (Eye Level)</text>
        <polygon points="160,30 220,50 160,70 100,50" fill="#3b82f6" opacity="0.6" stroke="#93c5fd" />
        <polygon points="100,50 160,70 160,120 100,100" fill="#2563eb" opacity="0.8" stroke="#93c5fd" />
        <polygon points="160,70 220,50 220,100 160,120" fill="#1d4ed8" opacity="0.9" stroke="#93c5fd" />
        <text x="145" y="48" fill="#ffffff" font-size="11" font-weight="bold">A_top</text>
        <text x="120" y="90" fill="#ffffff" font-size="11" font-weight="bold">A_front</text>
      </svg>`,
      options: {
        A: "R = 0.500",
        B: "R = 0.707",
        C: "R = 1.000",
        D: "R = 1.414",
      },
      correct_answer: "C",
      explanation:
        "Since sin(45°) = 1 / √2 ≈ 0.7071, substituting gives R = (0.707 · L²) / (L² · 0.707) = 1.000. This demonstrates exact planar conservation under standard symmetrical angular view.",
    },
    {
      id: "DEMO-Q-04",
      number: 4,
      type: "true_false",
      question_type: "true_false",
      difficulty: "Easy",
      marks: 2,
      negative_marks: 0.5,
      text: "True or False: In responsive digital grid systems and responsive web layouts, the Golden Ratio (φ ≈ 1.61803) can be dynamically integrated using CSS calc() expressions to maintain visually harmonious typographic scale and column proportions across varied viewport widths.",
      options: {
        True: "True",
        False: "False",
      },
      correct_answer: "True",
      explanation:
        "True. Modern fluid typography and modular grid layouts frequently employ golden ratio multipliers (1.618) to calculate body-to-heading font size hierarchies and content-to-sidebar width splits.",
    },
    {
      id: "DEMO-Q-05",
      number: 5,
      type: "short_answer",
      question_type: "short_answer",
      difficulty: "Moderate",
      marks: 5,
      negative_marks: 0,
      text: "Explain the ergonomic concept of 'Anthropometry'. Describe why industrial seating designers refer to the 5th percentile female to 95th percentile male popliteal height measurements when establishing chair height adjustability.",
      model_answer:
        "Anthropometry is the scientific measurement of human physical dimensions, proportions, and capabilities. Seating designers use the 5th percentile female popliteal height (crease behind knee to floor) as the lowest seat height so petite users don't experience blood flow constriction beneath thighs, and the 95th percentile male as the upper limit with gas-lift adjustment so 90% of the entire population can sit comfortably with feet flat on the floor.",
      explanation:
        "Full marks are awarded for identifying the definition, the definition of popliteal height, and explaining the inclusive 90% population comfort rationale.",
    },
    {
      id: "DEMO-Q-06",
      number: 6,
      type: "long_descriptive",
      question_type: "long_descriptive",
      difficulty: "Hard",
      marks: 8,
      negative_marks: 0,
      text: "Contrast the early 20th-century Bauhaus design philosophy ('Form follows function') with 21st-century Human-Centered Design (HCD). Specifically discuss differences in: (1) manufacturing methodology, (2) user emotional engagement, and (3) circular sustainable lifecycle stewardship.",
      model_answer:
        "1. Manufacturing: Bauhaus prioritized mass-industrial standardization, tubular steel, geometric reductionism, and machine-operable geometries. HCD utilizes agile additive manufacturing, customized ergonomics, and localized digital fabrication.\n2. User Psychology: Bauhaus viewed humans as rational actors in an efficient machine age. HCD focuses on emotional design (Don Norman's visceral/behavioral/reflective levels), neurodiversity, accessibility, and intuitive affordances.\n3. Sustainability: Bauhaus was extraction-centric for durable industrial commodities. HCD embeds circular economy principles (Cradle-to-Cradle, disassembly, biomimetic compostable polymers, and carbon-neutral supply chains).",
      explanation:
        "Answers evaluated based on depth of historical context, clear 3-point structure, and contemporary design references.",
    },
    {
      id: "DEMO-Q-07",
      number: 7,
      type: "creative_sketch",
      question_type: "creative_sketch",
      difficulty: "Hard",
      marks: 14,
      negative_marks: 0,
      text: "Creative Design & Sketching Challenge: Design an ultra-portable, personal gravity-fed water filtration bottle engineered for emergency flood relief workers. Your concept must incorporate: (1) a dual-stage nanofilter tube, (2) a heavy-duty carabiner clip for backpack attachment, (3) a high-visibility luminescent color scheme for night operations, and (4) an optical filter-life indicator. Write brief design notes and upload your clear hand-drawn sketch or digital concept below.",
      has_upload: true,
      upload_guidance: "Upload a JPG, PNG, or photo of your hand-sketched design concept with labeled callouts.",
      explanation:
        "Evaluated on: Ergonomic viability (4 marks), Functional mechanism callouts (4 marks), Sketch clarity & 3D perspective linework (4 marks), and Innovation in emergency deployment (2 marks).",
    },
    {
      id: "DEMO-Q-08",
      number: 8,
      type: "single",
      question_type: "single",
      difficulty: "Moderate",
      marks: 10,
      negative_marks: 2.0,
      text: "A 3D cube with patterned faces is unfolded into the planar cross-shaped net displayed below. When folded back into a 3D cube, which of the four lettered arrangements (A, B, C, or D) shows a physically possible view of adjacent faces?",
      diagram_title: "Unfolded Planar Cube Net",
      svg_markup: `<svg viewBox="0 0 280 160" width="100%" height="160" xmlns="http://www.w3.org/2000/svg" style="background:#0f172a; border-radius:10px; margin:12px 0;">
        <rect x="110" y="10" width="36" height="36" fill="#334155" stroke="#94a3b8" />
        <circle cx="128" cy="28" r="8" fill="#38bdf8" />
        <rect x="74" y="46" width="36" height="36" fill="#334155" stroke="#94a3b8" />
        <line x1="82" y1="54" x2="102" y2="74" stroke="#f43f5e" stroke-width="3" />
        <rect x="110" y="46" width="36" height="36" fill="#1e293b" stroke="#38bdf8" stroke-width="2" />
        <text x="122" y="70" fill="#ffffff" font-size="14" font-weight="bold">★</text>
        <rect x="146" y="46" width="36" height="36" fill="#334155" stroke="#94a3b8" />
        <rect x="154" y="54" width="20" height="20" fill="#10b981" />
        <rect x="110" y="82" width="36" height="36" fill="#334155" stroke="#94a3b8" />
        <polygon points="128,88 138,108 118,108" fill="#fbbf24" />
        <rect x="110" y="118" width="36" height="36" fill="#334155" stroke="#94a3b8" />
        <text x="123" y="142" fill="#a855f7" font-size="16" font-weight="bold">▲</text>
      </svg>`,
      options: {
        A: "Front: ★ (Star), Top: ● (Blue Circle), Right: ■ (Green Square)",
        B: "Front: ★ (Star), Top: ▲ (Purple Triangle), Right: ● (Blue Circle)",
        C: "Front: / (Red Diagonal), Top: ■ (Green Square), Right: ★ (Star)",
        D: "Front: ▲ (Triangle), Top: / (Red Diagonal), Right: ▲ (Purple)",
      },
      correct_answer: "A",
      explanation:
        "In the unfolded cross-pattern, the Top square (● Circle) folds 90° down onto the Center (★ Star), while the Right square (■ Green Square) folds 90° forward onto the right flank. This makes A the exact adjacent 3D spatial alignment.",
    },
  ],

  "DEMO-UCEED-02": [
    {
      id: "DEMO-U-01",
      number: 1,
      type: "single",
      question_type: "single",
      difficulty: "Hard",
      marks: 5,
      negative_marks: 1.25,
      text: "A hollow regular tetrahedron with edge length a = 12 cm has its four triangular faces numbered 1, 2, 3, and 4. What is the total surface area S of the tetrahedron?",
      has_math: true,
      math_formula: "S = 4 \\cdot \\left( \\frac{\\sqrt{3}}{4} a^2 \\right) = \\sqrt{3} \\cdot 12^2 = 144\\sqrt{3} \\approx 249.41 \\text{ cm}^2",
      options: {
        A: "72√3 cm² (≈ 124.7 cm²)",
        B: "144√3 cm² (≈ 249.4 cm²)",
        C: "288 cm²",
        D: "144 cm²",
      },
      correct_answer: "B",
      explanation:
        "A regular tetrahedron consists of 4 congruent equilateral triangles. Each triangle has area (√3/4)a². Multiplying by 4 yields S = √3 · a² = √3 · 144 ≈ 249.41 cm².",
    },
    {
      id: "DEMO-U-02",
      number: 2,
      type: "multiple",
      question_type: "multiple",
      difficulty: "Hard",
      marks: 6,
      negative_marks: 1.5,
      text: "Which of the following geometric statements are TRUE regarding orthographic third-angle projections used in engineering and industrial design drawings? (Select all that apply)",
      options: {
        A: "The Top View is placed directly above the Front Elevation View",
        B: "The Right Side View is positioned to the right of the Front View",
        C: "The object is assumed to be situated inside a transparent glass box in the third quadrant",
        D: "Hidden interior edges are represented using continuous thick solid lines",
      },
      correct_answer: "A,B,C",
      explanation:
        "In 3rd-angle projection, the observer looks through projection planes (glass box in 3rd quadrant): Top view is above Front view, and Right view is on the right side. Hidden edges must be drawn with dashed lines, not continuous thick lines (D is false).",
    },
    {
      id: "DEMO-U-03",
      number: 3,
      type: "true_false",
      question_type: "true_false",
      difficulty: "Moderate",
      marks: 4,
      negative_marks: 1.0,
      text: "True or False: In axonometric projection, isometric drawings scale all three coordinate axes (X, Y, Z) equally at 120° intervals, whereas dimetric projections foreshorten two axes equally while applying a distinct ratio to the third.",
      options: {
        True: "True",
        False: "False",
      },
      correct_answer: "True",
      explanation:
        "True. 'Iso' means equal (all 3 axes at 120° with 1:1:1 scale ratio), whereas 'Di' metric means two angles and scales are equal while the third varies.",
    },
    {
      id: "DEMO-U-04",
      number: 4,
      type: "short_answer",
      question_type: "short_answer",
      difficulty: "Moderate",
      marks: 6,
      negative_marks: 0,
      text: "State the mathematical formula relating Euler's characteristic (V - E + F = 2) for any convex polyhedron. If an industrial polymer component enclosure has 12 faces and 30 edges, calculate its exact vertex count V.",
      has_math: true,
      math_formula: "V - E + F = 2 \\implies V - 30 + 12 = 2 \\implies V = 20",
      model_answer:
        "Euler's Polyhedral Formula states: Vertices (V) - Edges (E) + Faces (F) = 2. Given F = 12 and E = 30: V - 30 + 12 = 2 → V - 18 = 2 → V = 20 vertices (corresponding to a regular dodecahedron).",
      explanation: "V = 20 vertices.",
    },
    {
      id: "DEMO-U-05",
      number: 5,
      type: "long_descriptive",
      question_type: "long_descriptive",
      difficulty: "Hard",
      marks: 8,
      negative_marks: 0,
      text: "Analyze how additive manufacturing (3D SLS printing) allows lattice structures and topological optimization in aerospace brackets. How does this structural paradigm achieve higher strength-to-weight ratios compared to traditional CNC subtractive milling?",
      model_answer:
        "Topological optimization removes non-load-bearing mass using finite element analysis (FEA), placing material only along stress distribution lines. Traditional CNC milling is limited by tool clearance and cutter geometries, requiring solid fillets and blocks. SLS 3D printing can fabricate complex internal Voronoi lattices and gyroid infills, reducing weight by 40-60% while maintaining equivalent tensile and torsional rigidity.",
      explanation: "Evaluated on structural mechanics understanding, FEA references, and manufacturing contrast.",
    },
    {
      id: "DEMO-U-06",
      number: 6,
      type: "creative_sketch",
      question_type: "creative_sketch",
      difficulty: "Hard",
      marks: 6,
      negative_marks: 0,
      text: "Spatial Visualization Sketch: Sketch a high-density apartment mail delivery sorting drone that folds its four propeller arms flush against its fuselage when descending into a narrow vertical mailbox chute. Provide top and isometric perspectives.",
      has_upload: true,
      upload_guidance: "Attach hand sketch demonstrating kinematics of folding arms.",
      explanation: "Evaluated on mechanical articulation clarity and spatial volume optimization.",
    },
  ],

  "DEMO-NID-DAT-03": [
    {
      id: "DEMO-NID-01",
      number: 1,
      type: "single",
      question_type: "single",
      difficulty: "Easy",
      marks: 4,
      negative_marks: 0,
      text: "The famous optical illusion where a silhouette can be interpreted interchangeably as two human profiles facing each other or as a white pedestal chalice is an example of which Gestalt principle?",
      diagram_title: "Rubin's Vase Illusion",
      options: {
        A: "Figure-Ground Reversal / Segregation",
        B: "Law of Common Fate",
        C: "Closure of Incomplete Geometries",
        D: "Law of Proximity",
      },
      correct_answer: "A",
      explanation:
        "Rubin's Vase is the classic demonstration of Figure-Ground Reversal, where the human visual cortex oscillates between identifying the black shapes as the 'figure' (profiles) or the white area as the 'figure' (chalice).",
    },
    {
      id: "DEMO-NID-02",
      number: 2,
      type: "true_false",
      question_type: "true_false",
      difficulty: "Easy",
      marks: 3,
      negative_marks: 0,
      text: "True or False: In visual identity and signage design, warm hues (Red and Yellow) are perceived to advance toward the viewer, while cool hues (Blue and Green) appear to recede, due to chromatic aberration in the human crystalline eye lens.",
      options: {
        True: "True",
        False: "False",
      },
      correct_answer: "True",
      explanation:
        "True. Shorter blue wavelengths refract more sharply than longer red wavelengths, focusing slightly in front of the retina and producing chromostereopsis, which causes warm colors to appear closer.",
    },
    {
      id: "DEMO-NID-03",
      number: 3,
      type: "multiple",
      question_type: "multiple",
      difficulty: "Easy",
      marks: 5,
      negative_marks: 0,
      text: "Which of the following brand logos are widely cited textbook examples of the Gestalt Principle of Closure (where the eye instinctively fills in missing contours)? (Select all that apply)",
      options: {
        A: "World Wildlife Fund (WWF) Panda",
        B: "IBM Horizontal Stripes Logo",
        C: "USA Network (missing 'S')",
        D: "FedEx hidden arrow",
      },
      correct_answer: "A,B,C",
      explanation:
        "WWF Panda (A), IBM (B), and USA Network (C) omit boundaries that the viewer's brain automatically closes. FedEx's arrow is an example of positive/negative figure-ground interplay rather than closure.",
    },
    {
      id: "DEMO-NID-04",
      number: 4,
      type: "short_answer",
      question_type: "short_answer",
      difficulty: "Easy",
      marks: 4,
      negative_marks: 0,
      text: "Define 'Visual Semiotics' in design and distinguish between a 'Signifier' and a 'Signified' using a traffic stop sign as an illustrative example.",
      model_answer:
        "Visual Semiotics is the study of signs, symbols, and meaning interpretation. In a traffic stop sign:\n1. Signifier: The physical red octagonal metal sheet with white letters 'S-T-O-P'.\n2. Signified: The mental concept and legal obligation to halt the vehicle to prevent intersection collision.",
      explanation: "Evaluated on semiotic terminology accuracy and application to the example.",
    },
    {
      id: "DEMO-NID-05",
      number: 5,
      type: "creative_sketch",
      question_type: "creative_sketch",
      difficulty: "Easy",
      marks: 4,
      negative_marks: 0,
      text: "Expressive Wordplay: Combine the words 'MELT' or 'GRAVITY' with pictorial typography so that the letters visually express the physical meaning of the word itself. Upload your hand lettering sketch.",
      has_upload: true,
      upload_guidance: "Upload a clean photo of your expressive typographic lettering sketch.",
      explanation: "Evaluated on metaphor integration, letterform legibility, and artistic execution.",
    },
  ],
};

// In-memory store for demo test attempts
export const demoAttemptsStore = [];
