// Build the FYP-I report (Word) on the FAST FYP-I Final Report template layout (step 10).
//
// Run from the repo root (needs the npm package `docx`, e.g. NODE_PATH=<folder>/node_modules):
//     python -m src.report.figures && python -m src.report.diagrams
//     node src/report/build_report.js
// Reads figures from docs/figures and outputs/figures, the logo from outputs/report/logo.png.
// Writes outputs/report/FYP-I_Report.docx (local only: it contains subject-level scatter plots).
// Open it in Word and update fields (Ctrl+A, F9) to fill the table of contents and the lists.
// All numbers come from docs/experiment_log.md, docs/decisions.md and docs/cohort_definition.md.

const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, AlignmentType,
  HeadingLevel, BorderStyle, WidthType, ShadingType, PageBreak, Header, Footer, PageNumber,
  NumberFormat, LevelFormat, TableOfContents, SequentialIdentifier, TabStopType, VerticalAlign,
  FootnoteReferenceRun,
} = require("docx");

const ROOT = process.cwd();
const OUT = path.join(ROOT, "outputs", "report", "FYP-I_Report.docx");

// ------------------------------------------------------------------ style constants
const FONT = "Arial";
const NAVY = "1F3864";
const GREY = "595959";
const HEAD_FILL = "D9E2F3";
const LABEL_FILL = "F2F2F2";
const BODY_PT = 24;            // half-points: 12 pt
const LINE = 360;              // 1.5 line spacing
const PAGE_W = 11906, PAGE_H = 16838, MARGIN = 1440;   // A4, 1 inch margins
const TEXT_W = PAGE_W - 2 * MARGIN;                     // 9026 DXA

const TITLE = "Brain Age Gap for Predicting Progression from Mild Cognitive Impairment to Alzheimer's Disease";
const SHORT_TITLE = "Brain Age Gap for MCI-to-AD Progression";
const SUPERVISOR = "Dr. Nasir Uddin";
const TEAM = [["Syed Anfas", "23K-0574"], ["Asher Ahmed", "23K-0511"], ["Farrukh Imran", "23K-0776"]];

// ------------------------------------------------------------------ text helpers
// A "rich" item is a string, or an array of strings / {b: "..."} / {i: "..."} / {sup: "..."}.
function runs(rich, base = {}) {
  const parts = Array.isArray(rich) ? rich : [rich];
  return parts.map((p) => {
    if (typeof p === "string") return new TextRun({ ...base, text: p });
    if (p.b !== undefined) return new TextRun({ ...base, text: p.b, bold: true });
    if (p.i !== undefined) return new TextRun({ ...base, text: p.i, italics: true });
    if (p.sup !== undefined) return new TextRun({ ...base, text: p.sup, superScript: true });
    if (p.hl !== undefined) return new TextRun({ ...base, text: p.hl, highlight: "yellow" });
    return p;
  });
}

const P = (rich, opts = {}) => new Paragraph({
  children: runs(rich), alignment: AlignmentType.JUSTIFIED,
  spacing: { line: LINE, after: 120 }, ...opts,
});
const PC = (rich, opts = {}) => P(rich, { alignment: AlignmentType.CENTER, ...opts });
const H1 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(text)], pageBreakBefore: true });
const H1nb = (text) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(text)] });
const H2 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(text)] });
const H3 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(text)] });
const bullet = (rich) => new Paragraph({
  children: runs(rich), numbering: { reference: "bullets", level: 0 },
  alignment: AlignmentType.JUSTIFIED, spacing: { line: LINE, after: 60 },
});
const numbered = (rich, instance = 1) => new Paragraph({
  children: runs(rich), numbering: { reference: "numbers", level: 0, instance },
  alignment: AlignmentType.JUSTIFIED, spacing: { line: LINE, after: 60 },
});
const pageBreak = () => new Paragraph({ children: [new PageBreak()] });
const blank = (after = 0) => new Paragraph({ children: [], spacing: { after } });

// ------------------------------------------------------------------ captions, figures, tables
function caption(label, text) {
  return new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200 }, keepLines: true,
    style: "Caption",
    children: [
      new TextRun({ text: `${label} `, italics: true }),
      new SequentialIdentifier(label),
      new TextRun({ text: `: ${text}`, italics: true }),
    ],
  });
}

function tableCaption(text) {
  return new Paragraph({
    alignment: AlignmentType.LEFT, keepNext: true, keepLines: true, spacing: { before: 160, after: 80 },
    style: "Caption",
    children: [
      new TextRun({ text: "Table ", italics: true }),
      new SequentialIdentifier("Table"),
      new TextRun({ text: `: ${text}`, italics: true }),
    ],
  });
}

function figure(file, widthIn, text) {
  const buf = fs.readFileSync(path.join(ROOT, file));
  // PNG size from the IHDR chunk
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  const wpx = Math.round(widthIn * 96);
  const hpx = Math.round(wpx * h / w);
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 0 },
      children: [new ImageRun({ type: "png", data: buf, transformation: { width: wpx, height: hpx },
        altText: { title: text, description: text, name: path.basename(file) } })],
    }),
    caption("Figure", text),
  ];
}

const border = { style: BorderStyle.SINGLE, size: 4, color: "A6A6A6" };
const borders = { top: border, bottom: border, left: border, right: border };

function cell(rich, width, { fill, bold = false, align = AlignmentType.LEFT, size = 20, keepNext = false } = {}) {
  const paras = (Array.isArray(rich) && rich.length && Array.isArray(rich[0]) ? rich : [rich]).map((r) =>
    new Paragraph({ children: runs(r, bold ? { bold, size } : { size }), alignment: align, keepNext,
      spacing: { line: 276, after: 0 } }));
  return new TableCell({
    children: paras, borders, width: { size: width, type: WidthType.DXA },
    shading: fill ? { fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 }, verticalAlign: VerticalAlign.TOP,
  });
}

// headers: array of strings; rows: array of arrays of rich; widths: DXA, sum = TEXT_W
function table(headers, rows, widths, { firstColFill = false, size = 20 } = {}) {
  // keepNext on every row but the last keeps a table on one page (all our tables fit on one)
  const head = headers ? [new TableRow({ tableHeader: true, cantSplit: true,
    children: headers.map((h, i) => cell(h, widths[i], { fill: HEAD_FILL, bold: true, size, keepNext: true })) })] : [];
  const body = rows.map((r, k) => new TableRow({ cantSplit: true,
    children: r.map((c, i) => cell(c, widths[i], { size, keepNext: k < rows.length - 1,
      fill: firstColFill && i === 0 ? LABEL_FILL : undefined, bold: firstColFill && i === 0 })) }));
  return new Table({ width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
    columnWidths: widths, rows: [...head, ...body] });
}
const W = (...fr) => { const s = fr.reduce((a, b) => a + b, 0); const w = fr.map((f) => Math.floor(TEXT_W * f / s)); w[w.length - 1] += TEXT_W - w.reduce((a, b) => a + b, 0); return w; };

// ------------------------------------------------------------------ headers and footers
const header = new Header({ children: [new Paragraph({
  alignment: AlignmentType.RIGHT, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "A6A6A6", space: 4 } },
  children: [new TextRun({ text: `${SHORT_TITLE} – FYP-I Final Report`, italics: true, size: 18, color: GREY })],
})] });
const footer = new Footer({ children: [new Paragraph({
  alignment: AlignmentType.CENTER,
  children: [new TextRun({ text: "FAST School of Computing, NUCES Karachi  |  Page ", size: 18, color: GREY }),
    new TextRun({ children: [PageNumber.CURRENT], size: 18, color: GREY })],
})] });

// ------------------------------------------------------------------ cover page
const logo = fs.readFileSync(path.join(ROOT, "outputs", "report", "logo.png"));
const coverLine = (text, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: o.after ?? 60 },
  children: [new TextRun({ text, font: FONT, size: o.size ?? 24, bold: o.bold, italics: o.italics, color: o.color })] });
const cover = [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 200, after: 240 },
    children: [new ImageRun({ type: "png", data: logo, transformation: { width: 120, height: 117 },
      altText: { title: "FAST-NUCES logo", description: "National University of Computer and Emerging Sciences logo", name: "logo" } })] }),
  coverLine(TITLE, { size: 34, bold: true, color: NAVY, after: 360 }),
  coverLine("FYP-I FINAL REPORT", { size: 28, bold: true, after: 300 }),
  coverLine("PROJECT SUPERVISOR", { bold: true }),
  coverLine(SUPERVISOR, { after: 200 }),
  coverLine("PROJECT CO-SUPERVISOR", { bold: true }),
  coverLine("N/A", { after: 200 }),
  coverLine("PROJECT TEAM", { bold: true }),
  ...TEAM.map(([n, id]) => coverLine(`${n}    ${id}`)),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 300 },
    children: [new TextRun({ text: "for the Alzheimer's Disease Neuroimaging Initiative", italics: true, size: 20, color: GREY }),
      new FootnoteReferenceRun(1)] }),
  coverLine("Submitted in partial fulfillment of the requirements for the degree of Bachelor of Science in Computer Science.", { size: 22, after: 300 }),
  coverLine("FAST SCHOOL OF COMPUTING", { size: 26, bold: true }),
  coverLine("NATIONAL UNIVERSITY OF COMPUTER AND EMERGING SCIENCES", { size: 22, bold: true }),
  coverLine("KARACHI CAMPUS", { size: 22, bold: true, after: 240 }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "[Month Year]", highlight: "yellow", size: 24 })] }),
];

const ADNI_BYLINE = "Data used in preparation of this article were obtained from the Alzheimer's Disease Neuroimaging Initiative (ADNI) database (adni.loni.usc.edu). As such, the investigators within the ADNI contributed to the design and implementation of ADNI and/or provided data but did not participate in analysis or writing of this report. A complete listing of ADNI investigators can be found at: http://adni.loni.usc.edu/wp-content/uploads/how_to_apply/ADNI_Acknowledgement_List.pdf";

// ------------------------------------------------------------------ front matter
const frontHeading = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)], pageBreakBefore: true, outlineLevel: 0 });

const approval = [
  frontHeading("Approval Page"),
  P(`The undersigned certify that the Final Year Project (FYP-I) titled "${TITLE}", carried out by the students listed below, has been examined and found satisfactory for FYP-I.`),
  blank(120),
  table(null, [
    ["Project Title", TITLE],
    ["Project Supervisor", SUPERVISOR],
    ["Project Co-Supervisor", "N/A"],
    ["Project Team", TEAM.map(([n, id]) => [`${n} – ${id}`])],
    ["Submission Date", [{ hl: "[DD Month YYYY]" }]],
  ], W(1, 2.3), { firstColFill: true, size: 22 }),
  blank(360),
  table(["Supervisor", "Co-Supervisor (if any)"], [
    [`Name: ${SUPERVISOR}`, "Name: N/A"],
    ["Signature: ______________________", "Signature: ______________________"],
    ["Date: __________________________", "Date: __________________________"],
  ], W(1, 1), { size: 22 }),
];

const declaration = [
  frontHeading("Declaration"),
  P("We declare that this report is our own original work, prepared under the guidance of our supervisor. All sources, ideas, figures and code taken from other works have been properly cited and acknowledged. This work has not been submitted previously, in whole or in part, for any other degree, course or publication."),
  blank(240),
  table(["Student Name", "Signature", "Date"], TEAM.map(([n, id]) => [`${n} – ${id}`, "", ""]), W(1.6, 1.3, 0.9), { size: 22 }),
];

const acknowledgements = [
  frontHeading("Acknowledgements"),
  P(`We thank our supervisor, ${SUPERVISOR}, for his guidance throughout FYP-I, for helping us sharpen the research question, and for approving the data arrangements that let us train on a GPU. We also thank the FAST School of Computing for its support.`),
  P("Data collection and sharing for the Alzheimer's Disease Neuroimaging Initiative (ADNI) is funded by the National Institute on Aging (National Institutes of Health Grant U19 AG024904). The grantee organization is the Northern California Institute for Research and Education. In the past, ADNI has also received funding from the National Institute of Biomedical Imaging and Bioengineering, the Canadian Institutes of Health Research, and private sector contributions through the Foundation for the National Institutes of Health (FNIH) including generous contributions from the following: AbbVie, Alzheimer's Association; Alzheimer's Drug Discovery Foundation; Araclon Biotech; BioClinica, Inc.; Biogen; Bristol-Myers Squibb Company; CereSpir, Inc.; Cogstate; Eisai Inc.; Elan Pharmaceuticals, Inc.; Eli Lilly and Company; EuroImmun; F. Hoffmann-La Roche Ltd and its affiliated company Genentech, Inc.; Fujirebio; GE Healthcare; IXICO Ltd.; Janssen Alzheimer Immunotherapy Research & Development, LLC.; Johnson & Johnson Pharmaceutical Research & Development LLC.; Lumosity; Lundbeck; Merck & Co., Inc.; Meso Scale Diagnostics, LLC.; NeuroRx Research; Neurotrack Technologies; Novartis Pharmaceuticals Corporation; Pfizer Inc.; Piramal Imaging; Servier; Takeda Pharmaceutical Company; and Transition Therapeutics."),
];

const abstract = [
  frontHeading("Abstract"),
  P("Many people with mild cognitive impairment (MCI) go on to develop dementia, but many do not, and it is hard to tell early which group a person belongs to. One candidate marker is the brain age gap (BAG): a model learns from MRI scans of healthy people how a brain normally looks at each age, and the gap is the difference between the age it predicts for a person and their real age. Because BAG is built from age, it is not clear whether it tells us anything that age alone does not. In FYP-I we built the full pipeline on data from the Alzheimer's Disease Neuroimaging Initiative: 935 healthy people for the brain-age model and 453 people with MCI, each labelled by whether they developed dementia within 36 months. Every scan was preprocessed and checked by eye. A 3D convolutional neural network predicted the age of unseen healthy people with a mean absolute error of 3.57 years. After bias correction, people who later progressed had a BAG 2.4 years larger than those who stayed stable. We then trained baseline models on MRI features alone (E1) and on MRI plus age (E2). On a held-out test set, used once, adding age changed the area under the curve by only 0.002. Nested cross-validation on the other subjects gave the same answer and an AUC of about 0.64. In FYP-II we will add BAG to these models and test whether it helps beyond age."),
  new Paragraph({ spacing: { before: 120 }, children: [new TextRun({ text: "Keywords: ", bold: true }),
    new TextRun("brain age gap, Alzheimer's disease, mild cognitive impairment, structural MRI, deep learning, ADNI")] }),
];

const toc = [
  frontHeading("Table of Contents"),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-2" }),
];
const lof = [
  frontHeading("List of Figures"),
  new TableOfContents("List of Figures", { hyperlink: true, captionLabelIncludingNumbers: "Figure" }),
];
const lot = [
  H1nb("List of Tables"),
  new TableOfContents("List of Tables", { hyperlink: true, captionLabelIncludingNumbers: "Table" }),
];

const ABBR = [
  ["AD", "Alzheimer's disease"], ["ADNI", "Alzheimer's Disease Neuroimaging Initiative"],
  ["AUC", "Area under the ROC curve"], ["BAG", "Brain age gap"],
  ["CI", "Confidence interval"], ["CN", "Cognitively normal"], ["CNN", "Convolutional neural network"],
  ["CV", "Cross-validation"], ["E1–E5", "Experiments 1 to 5"], ["GPU", "Graphics processing unit"],
  ["MAE", "Mean absolute error"], ["MCI", "Mild cognitive impairment"], ["MNI", "Standard brain template space"],
  ["MRI", "Magnetic resonance imaging"], ["PCA", "Principal component analysis"],
  ["PR-AUC", "Area under the precision-recall curve"], ["QC", "Quality control"],
  ["RMSE", "Root mean squared error"], ["ROC", "Receiver operating characteristic"], ["SD", "Standard deviation"],
  ["T1", "T1-weighted MRI"], ["XAI", "Explainable artificial intelligence"],
];
const half = Math.ceil(ABBR.length / 2);
const abbreviations = [
  frontHeading("List of Abbreviations"),
  table(["Abbr.", "Full form", "Abbr.", "Full form"],
    ABBR.slice(0, half).map((r, i) => [...r, ...(ABBR[half + i] || ["", ""])]), W(0.8, 2.4, 0.8, 2.4)),
];

// ------------------------------------------------------------------ chapter 1
const ch1 = [
  H1nb("1. Introduction"),
  H2("1.1 Background and Motivation"),
  P("Dementia affected about 57 million people worldwide in 2021, and Alzheimer's disease (AD) is its most common cause [1]. Many people first pass through mild cognitive impairment (MCI): their memory or thinking is worse than expected for their age, but they still manage daily life. MCI does not always lead to dementia. In one practice guideline, about 15% of people with MCI over 65 developed dementia within two years [2]; others stay stable for years, and some improve. Knowing early who is likely to progress would help with care planning and with choosing people for drug trials."),
  P(["Structural MRI is a natural place to look, since it is widely available and shows the brain shrinkage that comes with AD. A popular way to sum up a whole scan in one number is ", { i: "brain age" }, " [3], [4]. A model trained on healthy people predicts age from a scan, and the brain age gap (BAG) is predicted age minus real age. A positive gap means the brain looks older than expected. BAG has been linked to many brain disorders [5], and an earlier ADNI study found that it helped predict which people with MCI developed AD [6]."]),
  P("There is a catch. BAG is calculated from age, and people who progress also tend to be older. A model that seems to gain from BAG may just be using age in another form [7]. So BAG has to be tested against age directly before it can be called useful."),
  H2("1.2 Problem Statement"),
  P("We do not know whether the brain age gap from a structural MRI scan tells us anything about a person's chance of progressing from MCI to AD that their age does not already tell us. Answering this is harder than it looks. BAG and age are closely related, so a study without an age-only model cannot separate them. Brain-age models are biased with age, and the way this bias is corrected can change later results [7]. And many published results in this area have been inflated by data leakage, for example the same person appearing in both training and test data (Chapter 2). Our project is a research study, not a clinical tool."),
  H2("1.3 Objectives"),
  numbered([{ b: "Cohorts. " }, "Build a healthy (CN) cohort for brain age and an MCI cohort with a 36-month outcome from ADNI, with subject-level train, validation and test splits."]),
  numbered([{ b: "Brain-age model. " }, "Train a brain-age model on healthy people only that beats a ridge-regression baseline on a held-out test set, with an age-bias correction fitted on training data only."]),
  numbered([{ b: "BAG. " }, "Compute the corrected BAG for every MCI person and test whether it differs between people who progress and people who stay stable."]),
  numbered([{ b: "Nested experiments. " }, "Run five progression experiments (E1–E5) that differ only in their inputs, and test with the DeLong test whether BAG improves prediction beyond age (E4 against E2)."]),
  numbered([{ b: "Trust. " }, "Explain the models' predictions and check their calibration (FYP-II)."]),
  P("Objectives 1 to 3 are met, and objective 4 is met up to E2 (Chapter 6)."),
  H2("1.4 Scope"),
  P([{ b: "In scope: " }, "T1-weighted MRI from ADNI, brain-age regression, BAG, prediction of progression from baseline data, experiments E1–E5 (E5 optionally with a few clinical variables), explainability and calibration. ", { b: "Out of scope: " }, "clinical use, new data collection, PET, genetics, changes in BAG over time, external datasets and a user-facing application."]),
  H2("1.5 Report Organization"),
  P("Chapter 2 reviews related work. Chapter 3 describes our method and tools, Chapters 4 and 5 the requirements and design of the pipeline, and Chapter 6 what we built in FYP-I and what it found. Chapter 7 gives the plan, roles and risks, and Chapter 8 concludes."),
];

// ------------------------------------------------------------------ chapter 2
const ch2 = [
  H1("2. Related Work"),
  P("We searched Google Scholar and PubMed for terms such as \"brain age gap\", \"BrainAGE\", \"MCI conversion\", \"MRI\" and \"ADNI\", mostly for work from 2010 onwards, and followed the references of the most useful papers."),
  H2("2.1 Review of Literature"),
  H3("2.1.1 Predicting brain age from MRI"),
  P("Franke et al. introduced BrainAGE, which predicts age from T1 scans of healthy people with kernel regression [3]; brain age has since become a widely used summary of brain health [4], [5]. Cole et al. showed that a CNN can predict age from minimally processed scans (MAE 4.65 years) with reliable results between repeat scans [8]. Peng et al. reached an MAE of 2.14 years with a small CNN on about 13,000 linearly registered UK Biobank scans [9]. Bashyam et al. found that the most accurate age model is not always the most useful one for spotting disease [10]. Most of these models were trained on thousands of people. We have 654 healthy training subjects, so an MAE of 3 to 4 years is a realistic target for us."),
  H3("2.1.2 Age bias and its correction"),
  P("Brain-age predictions are pulled towards the average age of the training set, so the gap is positive for young people and negative for old people even in healthy brains. Smith et al. studied this in 19,000 people and proposed corrections [11]. Le et al. showed with simulations that BAG stays linked to age and that later analyses should include age [7], and de Lange and Cole compared the common corrections [12]. For us this means two things: fit the correction on training data only, and keep age in the comparison models."),
  H3("2.1.3 BAG and MCI-to-AD conversion"),
  P("Gaser et al. found on ADNI that BrainAGE predicted conversion from MCI to AD within three years better than cognitive scores and fluid markers [6], and each extra year of BrainAGE was linked to about 10% higher risk [5]. These studies mixed scanners of different field strength and rarely tested whether BAG still helps once age is in the model. More broadly, Cuingnet et al. found that most MRI methods separated converters from non-converters only modestly better than chance [13]. Moradi et al. reported an MRI-only AUC of 0.77, rising to 0.90 with age and cognitive tests [14]. Samper-González et al. found voxel and region features performed similarly in an open framework [15], and Wen et al. showed that many CNN studies were inflated by data leakage [16]. An honest MRI-only AUC for progression therefore lies somewhere around 0.65 to 0.77, and careful separation of training and test data matters more than the choice of model."),
  H2("2.2 Comparison of Existing Systems"),
  tableCaption("Comparison of existing approaches"),
  table(["Paper", "Approach", "Strengths", "Limitations", "Relevance to us"], [
    ["Franke et al. [3]", "Kernel regression on T1 scans", "First BrainAGE method; simple", "Small training set", "The brain age idea we build on"],
    ["Peng et al. [9]", "Lightweight CNN on linearly registered T1", "MAE 2.14 years", "About 13,000 training scans", "Model and input close to ours"],
    ["Gaser et al. [6]", "BrainAGE to predict MCI conversion (ADNI)", "Beat cognitive scores and fluid markers", "Mixed field strengths; no direct test against age", "The question our E4 vs E2 test asks"],
    ["Moradi et al. [14]", "Voxel MRI features + age + cognition", "AUC 0.77 (MRI), 0.90 (combined)", "Cross-validation only, no separate test set", "Benchmark for our MRI-only model"],
    ["Wen et al. [16]", "Reproducible CNN evaluation", "Exposes data leakage", "Classifies diagnosis, not BAG", "Basis for our leakage controls"],
    [{ b: "Our project" }, "CNN brain age on CN; nested models E1–E5 on MCI", "Same people and folds in every experiment; test set used once", "Small test set (69 MCI); 3 T only", "Tests BAG against age directly"],
  ], W(1.15, 1.5, 1.45, 1.45, 1.35), { size: 18 }),
  H2("2.3 Research Gap"),
  P("Brain-age studies show that BAG is higher in people with MCI who progress, but they seldom check whether it adds anything once age is in the model. Conversion studies build strong classifiers but rarely isolate BAG, and some are inflated by leakage. We address this with nested experiments (E1–E5) that keep everything fixed except the inputs: same subjects, splits, seeds and models, a bias correction fitted on training data only, and a test set used once. If BAG turns out to add nothing beyond age, we will report that just as clearly."),
];

// ------------------------------------------------------------------ chapter 3
const ch3 = [
  H1("3. Proposed Solution and Methodology"),
  H2("3.1 Solution Overview"),
  P("Our solution is a research pipeline with six stages (Figure 1). ADNI scans and tables become two cohorts, every scan is preprocessed and checked, a brain-age model trained on healthy people gives each MCI person a BAG, and nested models predict who progresses within 36 months. FYP-I covers everything up to E2."),
  ...figure("docs/figures/pipeline_overview.png", 6.0, "Overview of the pipeline"),
  H2("3.2 Methodology and Development Process"),
  P("We worked step by step through a ten-step roadmap, finishing and checking each step before starting the next. Any choice that could affect the results was written in a decision log before we used it (38 decisions by the end of FYP-I), and every model run went into an experiment log. In research, the main danger is a result that is quietly biased, and fixing the rules before seeing the results is the simplest protection."),
  H3("3.2.1 Data and cohorts"),
  P("Data used in the preparation of this article were obtained from the Alzheimer's Disease Neuroimaging Initiative (ADNI) database (adni.loni.usc.edu). The ADNI was launched in 2003 as a public-private partnership, led by Principal Investigator Michael W. Weiner, MD. The primary goal of ADNI has been to test whether serial magnetic resonance imaging (MRI), positron emission tomography (PET), other biological markers, and clinical and neuropsychological assessment can be combined to measure the progression of mild cognitive impairment (MCI) and early Alzheimer's disease (AD) [17]. The clinical and imaging protocols are described in [18] and [19]."),
  P("The cohort rules were fixed before any model was trained (Figure 2). The brain-age cohort has CN people who stayed normal at every later visit. The progression cohort has people with MCI at baseline: progressors were diagnosed with dementia within 36 months, and stable people had no dementia and at least 36 months of follow-up. People who reverted to normal were left out. We used 3 T scans only, because 43% of MCI progressors but only 10% of healthy people had 1.5 T scans, and BAG could otherwise reflect the scanner. Each cohort was split once by person into 70% training, 15% validation and 15% test (seed 42). The final data have 935 CN people (654, 140, 141) and 453 MCI people (316, 68, 69), of whom 34% progressed."),
  ...figure("outputs/figures/cohort_flow.png", 6.0, "How subjects were selected for the two cohorts"),
  H3("3.2.2 MRI preprocessing and quality control"),
  P("Each T1 scan was corrected for uneven intensity with N4 [20], registered with an affine transform to the MNI ICBM152 template [21] using SimpleITK [22], cropped to 160 × 192 × 160 voxels of 1 mm and normalised. We did not strip the skull or warp brains non-linearly, so atrophy stays visible. We looked at every one of the 2,511 scans by eye. Misaligned scans were redone, scans with artefacts were replaced or dropped, and an automatic tilt check caught about 20 more. That check also found four people enrolled twice under different IDs, who would have leaked between splits. In the end, 1,388 people and 2,489 scans remained."),
  H3("3.2.3 Brain-age model"),
  P("Our baseline was ridge regression on 4 mm voxels with PCA. The main model was a 3D CNN with five convolution blocks (about 1.2 million weights) on 2 mm images, trained on a Google Colab GPU with the supervisor's approval for the data storage. To correct the age bias using training data only, we trained five CNNs, each on four fifths of the training people, and let each predict the fifth it had not seen. We fitted a straight line to these predictions; the corrected BAG is the raw gap minus that line. The final model averages the five CNNs. We chose it on the validation set and froze it by committing SHA-256 hashes of its files before using the test set once."),
  H3("3.2.4 Progression experiments E1 and E2"),
  P("All experiments use the same MRI features: the 4 mm voxels of each MCI person's baseline scan. The pipeline scales the voxels, reduces them with PCA and passes them to an L2 logistic regression (main model) or a random forest (secondary), both weighted for the unequal classes. E2 is E1 plus age as one extra input. Settings were tuned with 5-fold cross-validation on the 316 training people only, and E1 and E2 used exactly the same folds. Validation (68 people) was used to check the models, and the test set (69) was used once after both were frozen."),
  H3("3.2.5 Evaluation"),
  P("Brain age is measured with MAE, RMSE and correlation on uncorrected predictions. Progression is measured with ROC-AUC, PR-AUC, sensitivity, specificity and F1, with DeLong intervals for AUC and bootstrap intervals for the rest. Two models scored on the same people are compared with the paired DeLong test [25], [26]. The BAG difference between groups is tested with Welch's t-test and Hedges' g. Every test was written down before it was run."),
  H2("3.3 Tools and Technologies"),
  tableCaption("Technology stack"),
  table(["Purpose", "Tool", "Why"], [
    ["Language", "Python 3.11, conda, pinned versions", "Standard for ML; repeatable results"],
    ["Imaging", "SimpleITK [22], NiBabel", "N4 correction, registration, reading MRI"],
    ["Machine learning", "scikit-learn [23], PyTorch [24]", "Classical models, PCA, CV; 3D CNN on GPU"],
    ["Analysis", "NumPy, pandas, SciPy, Matplotlib", "Tables, statistics, figures"],
    ["Quality", "pytest, Git and GitHub (code only)", "Automatic checks; full history; no data committed"],
    ["Compute", "Laptop CPU; Google Colab GPU", "Everything on the laptop except CNN training"],
  ], W(1.2, 2, 2.4)),
  H2("3.4 Feasibility Study"),
  tableCaption("Feasibility of the project"),
  table(null, [
    ["Technical", "Shown in practice: the whole FYP-I pipeline ran on a laptop and a free Colab GPU. FYP-II uses the same tools and data."],
    ["Operational", "Users are researchers. The pipeline runs from documented commands, and automated tests catch the worst mistakes, such as a person in two splits."],
    ["Economic", "No cost: open-source software, free ADNI access, free Colab tier. ADNI data never leave approved storage and are never committed to GitHub."],
  ], W(1, 4), { firstColFill: true }),
];

// ------------------------------------------------------------------ chapter 4
const ch4 = [
  H1("4. Requirements"),
  P("This is a research project, so the requirements describe what the analysis pipeline must do and the standards its results must meet."),
  H2("4.1 Functional Requirements (Summary)"),
  tableCaption("Functional requirements"),
  table(["ID", "Requirement", "Priority"], [
    ["FR-001", "Build the CN and MCI cohorts from raw ADNI tables with the fixed rules and report every exclusion.", "Must"],
    ["FR-002", "Create subject-level 70/15/15 splits once (seed 42) and refuse to overwrite them.", "Must"],
    ["FR-003", "Preprocess every T1 scan and produce quality-control pictures.", "Must"],
    ["FR-004", "Train brain-age models on CN training subjects only, with the bias correction fitted on training data only.", "Must"],
    ["FR-005", "Compute the corrected BAG for every MCI subject.", "Must"],
    ["FR-006", "Train E1–E5 with identical subjects, folds, seeds and models, changing only the inputs, and compare them with the paired DeLong test.", "Must"],
    ["FR-007", "Explain predictions and assess calibration.", "Should"],
    ["FR-008", "Optionally add a few clinical variables (E5).", "Could"],
  ], W(0.7, 4.3, 0.8)),
  H2("4.2 Non-Functional Requirements (Summary)"),
  tableCaption("Non-functional requirements"),
  table(["ID", "Requirement (measurable)", "Category"], [
    ["NFR-001", "No ADNI scan, table, subject ID or model file is ever committed; checked by .gitignore and a scan of the git history.", "Privacy"],
    ["NFR-002", "No subject appears in two splits or both cohorts; checked by automated tests.", "Validity"],
    ["NFR-003", "Each test set is used once, after freezing; the scripts refuse a second run.", "Validity"],
    ["NFR-004", "Rerunning with the same settings gives identical results (seed 42, pinned versions, file hashes).", "Reproducibility"],
    ["NFR-005", "All paths and settings live in configuration files.", "Portability"],
  ], W(0.8, 4.1, 1.1)),
  H2("4.3 Use Case Diagram"),
  P("Not applicable: there is no interactive application. The team runs the pipeline from the command line (Appendix B), and Figure 1 shows its flow."),
];

// ------------------------------------------------------------------ chapter 5
const ch5 = [
  H1("5. Design"),
  H2("5.1 System Architecture"),
  P("The code has one Python package per stage (Figure 3). Each script reads its settings from a configuration file, reads local data and writes local results. Only code, configuration and documents go to GitHub; ADNI-derived files stay on approved storage."),
  ...figure("docs/figures/architecture.png", 5.8, "System architecture"),
  H2("5.2 Database Design"),
  P("We use no database server; CSV and NumPy files are enough at this size. Tables are linked by the ADNI subject number and the scan's image ID (Figure 4). Which scan to use always comes from a quality-checked table, never from a folder listing."),
  ...figure("docs/figures/data_design.png", 5.8, "Main data tables and how they are linked"),
  H2("5.3 Key Design Diagrams"),
  P("The key design rule is how a model moves from training to the test set (Figure 5). We train and tune on training data, check on validation, and then freeze the model by committing the hashes of its files. Only then is the test set used, once. The evaluation script checks the hashes, checks that the model still reproduces its validation results, and refuses a second test run. Both the brain-age model and E1/E2 went through this."),
  ...figure("docs/figures/freeze_workflow.png", 5.8, "From training to the one-time test"),
  H2("5.4 User Interface Design"),
  P("Not applicable: no user interface is planned."),
];

// ------------------------------------------------------------------ chapter 6
const ch6 = [
  H1("6. Preliminary Implementation and Test Plan"),
  H2("6.1 Work Completed in FYP-I"),
  bullet([{ b: "Cohorts and splits: " }, "935 CN and 453 MCI people, with written rules and subject-level splits."]),
  bullet([{ b: "Preprocessing: " }, "2,489 scans preprocessed and checked by eye, plus tilt and duplicate-person checks."]),
  bullet([{ b: "Brain age: " }, "ridge baseline and 3D CNN, training-only bias correction, final model frozen and tested once."]),
  bullet([{ b: "BAG: " }, "corrected BAG for all 453 MCI people and a pre-planned comparison of the two outcome groups."]),
  bullet([{ b: "E1 and E2: " }, "MRI-only and MRI-plus-age models, frozen and tested once, plus a nested cross-validation check."]),
  bullet([{ b: "Quality: " }, "16 automated tests, pinned versions and a guide to reproduce every result (Appendix B)."]),
  H2("6.2 Proof of Concept / Preliminary Results"),
  H3("6.2.1 Brain age"),
  P("The final model (average of five CNNs) had the lowest validation error, and it was the only one tested as the final model; the others in Table 6 are for comparison. On 141 healthy people it had never seen, its MAE was 3.57 years (95% CI 3.10 to 4.07), in line with models trained on similar amounts of data. Before correction the gap fell by 0.40 years per year of age; after it, the slope was -0.025 (Figure 6)."),
  tableCaption("Brain-age results (uncorrected predictions)"),
  table(["Model", "Set", "MAE (years)", "RMSE", "Pearson r"], [
    ["Ridge baseline", "Validation (140)", "3.79", "4.88", "0.71"],
    ["Single CNN", "Validation (140)", "3.45", "4.33", "0.79"],
    [{ b: "Final: 5-CNN average" }, "Validation (140)", "3.42", "4.30", "0.79"],
    [{ b: "Final: 5-CNN average" }, { b: "Test, once (141)" }, { b: "3.57" }, { b: "4.57" }, { b: "0.74" }],
    ["Ridge baseline (comparison)", "Test (141)", "3.83", "4.90", "0.70"],
    ["Single CNN (comparison)", "Test (141)", "3.60", "4.77", "0.74"],
  ], W(2.2, 1.6, 1, 0.8, 0.9)),
  ...figure("outputs/figures/brain_age_test.png", 6.0, "Brain-age model on the CN test set: (a) predicted against actual age; (b) the age bias before and after correction"),
  H3("6.2.2 Brain age gap"),
  P("The corrected BAG averaged +2.52 years in MCI and +0.15 years in healthy test subjects. As planned, we compared outcome groups in the training and validation sets only (384 people) and kept the MCI test set aside. Progressors had a mean BAG of +4.15 years (n = 130) and stable people +1.75 years (n = 254): a difference of 2.40 years (95% CI 1.65 to 3.17), Hedges' g = 0.68, p < 0.001 (Figure 7). The groups differed in age by only 1.3 years. This is an association, not yet a prediction; E3 and E4 will test prediction."),
  ...figure("outputs/figures/bag_groups.png", 3.8, "Corrected brain age gap by 36-month outcome (MCI training and validation sets)"),
  H3("6.2.3 Experiments E1 and E2"),
  P("Table 7 gives the results. The MRI-only logistic regression reached a validation AUC of 0.684 but 0.576 on the test set, where the interval includes 0.5. Section 6.2.4 looks at this drop. Adding age changed the test AUC by +0.002 (DeLong 95% CI -0.011 to +0.014, p = 0.77), and the ROC curves almost overlap (Figure 8). So we found no evidence that age adds anything beyond the MRI features, probably because the voxels already show how old a brain looks. The real question for FYP-II is whether BAG adds something that age does not."),
  tableCaption("E1 and E2 results (logistic regression is the main model; test set used once)"),
  table(["Model", "Set", "ROC-AUC (95% CI)", "PR-AUC", "Sens.", "Spec."], [
    ["E1 logistic regression", "Validation", "0.684 (0.547–0.813)", "0.556", "0.48", "0.76"],
    ["E2 logistic regression", "Validation", "0.685 (0.548–0.813)", "0.557", "0.48", "0.76"],
    [{ b: "E1 logistic regression" }, { b: "Test" }, { b: "0.576 (0.426–0.726)" }, "0.521", "0.33", "0.76"],
    [{ b: "E2 logistic regression" }, { b: "Test" }, { b: "0.578 (0.429–0.727)" }, "0.518", "0.38", "0.78"],
    ["E1 random forest", "Test", "0.617 (0.474–0.759)", "0.468", "0.33", "0.71"],
    ["E2 random forest", "Test", "0.615 (0.481–0.749)", "0.448", "0.58", "0.56"],
  ], W(2, 1, 1.8, 0.8, 0.7, 0.7), { size: 18 }),
  ...figure("docs/figures/roc_curves.png", 6.0, "ROC curves of E1 and E2 (logistic regression) on (a) validation and (b) the test set"),
  H3("6.2.4 How reliable is the test result?"),
  P("A drop from 0.684 to 0.576 could mean the model is broken, or just that 69 people is a small test set. To find out without touching the test set again, we ran an analysis we had fixed in advance: nested cross-validation on the 384 training and validation people. We split them into five folds, trained on four and scored the fifth, with all tuning done inside the training part, and repeated this ten times with different splits. That gives 50 scores for the same method instead of one (Table 8). The frozen test result stays our main result; this analysis only shows how much to trust it."),
  tableCaption("Held-out test result and nested cross-validation (logistic regression)"),
  table(["Evaluation", "Subjects", "E1 AUC", "E2 AUC", "E2 − E1"], [
    [{ b: "Held-out test (frozen models, main result)" }, "69", { b: "0.576" }, { b: "0.578" }, "+0.002 (p = 0.77)"],
    ["Nested CV, 10 × 5 folds (supporting)", "384", "0.639 (SD 0.052)", "0.635 (SD 0.050)", "-0.004 (E2 higher in 32% of folds)"],
  ], W(2.3, 0.8, 1.2, 1.2, 1.6), { size: 18 }),
  blank(120),
  bullet([{ b: "The test score is within normal variation. " }, "Fold scores ranged from 0.55 to 0.73. When we drew 10,000 groups the size of our test set from the cross-validated predictions, 28% scored 0.576 or lower. The drop is most likely bad luck with a small test set, not a fault in the model."]),
  bullet([{ b: "Age still adds nothing. " }, "E2 beat E1 in only a third of the folds, and on average it was slightly worse."]),
  bullet([{ b: "More data should help. " }, "AUC rose from 0.561 with 77 training people to 0.639 with 307, and had not levelled off (Figure 9)."]),
  bullet([{ b: "Other checks. " }, "Removing class weights changed nothing (0.639), and PR-AUC was 0.51 against a chance level of 0.34."]),
  ...figure("docs/figures/nested_cv.png", 6.0, "Nested cross-validation of E1: (a) the 50 fold scores with the one-time test result marked; (b) AUC by number of training subjects"),
  P("Put together, the MRI-only baseline is weak but clearly better than chance, with a typical AUC of about 0.64, and adding age does not help. These limits matter for FYP-II: the test set has only 69 people, so only large differences can be detected, and our features are simple image intensities rather than the grey-matter maps many studies use."),
  H2("6.3 Test Plan"),
  P("Here, testing means making sure the pipeline cannot produce a leaked or biased result. Sixteen automated tests already run in about 20 seconds; some use simulated data, and others check the real data and skip themselves when it is absent. Every FYP-II experiment must pass them, plus new ones, before any test-set run."),
  tableCaption("Test plan"),
  table(["ID", "What is checked", "How", "Phase"], [
    ["TC-001", "No subject in two splits or both cohorts (NFR-002)", "Unit test on split tables", "FYP-I (passing)"],
    ["TC-002", "E1–E5 differ only in inputs (FR-006)", "Compare config files key by key", "FYP-I (passing); extend"],
    ["TC-003", "Identical folds across experiments (FR-006)", "Fold fingerprint compared", "FYP-I (passing)"],
    ["TC-004", "DeLong test correct (FR-006)", "Compare with scikit-learn and bootstrap on simulated data", "FYP-I (passing)"],
    ["TC-005", "Test set used once (NFR-003)", "Script must refuse a second run", "FYP-I (passing)"],
    ["TC-006", "Reproducibility (NFR-004)", "Rerun gives identical files; hashes match", "Every run"],
    ["TC-007", "E3 and E4 use the frozen BAG (FR-005)", "BAG values match the frozen table", "FYP-II"],
    ["TC-008", "Calibration and explanations (FR-007)", "Brier score, calibration curve; stability across folds", "FYP-II"],
  ], W(0.8, 2.4, 2.3, 1.3), { size: 18 }),
];

// ------------------------------------------------------------------ chapter 7
const ch7 = [
  H1("7. Project Plan"),
  H2("7.1 Work Breakdown and Timeline"),
  P("FYP-I followed ten roadmap steps: ADNI access, repository, environment, cohorts, preprocessing, brain age, BAG, E1, E2 and the deliverables. FYP-II covers E3–E5, statistics, explanations, calibration and the thesis. Figure 10 shows the timeline; FYP-II dates are not fixed yet."),
  ...figure("docs/figures/gantt.png", 5.0, "Project timeline (Gantt chart)"),
  H2("7.2 Team Roles and Responsibilities"),
  P("Each FYP-I task had one member leading it. Checking every scan by eye, the weekly supervisor meetings and the report were shared by all three of us."),
  tableCaption("Division of FYP-I tasks"),
  table(["Member", "FYP-I tasks led", "FYP-II focus"], [
    ["Farrukh Imran (23K-0776)", "MRI download and preprocessing pipeline; tilt and duplicate checks; ridge baseline and 3D CNN training on Colab; age-bias correction; BAG computation", "Brain-age explanations"],
    ["Syed Anfas (23K-0574)", "Cohort rules and outcome labels from the ADNI tables; subject-level splits; MCI feature table; E1 and E2 training; DeLong comparison; nested cross-validation check", "E3–E5 and statistics"],
    ["Asher Ahmed (23K-0511)", "Literature review; automated tests; decision and experiment logs; report figures and diagrams; report and presentation drafts", "Calibration, explanations of progression models, integration"],
  ], W(1.5, 3.4, 1.4)),
  H2("7.3 Risk Management"),
  tableCaption("Risks and how we manage them"),
  table(["Risk", "Likelihood", "Impact", "Mitigation"], [
    ["Small test set hides a real BAG effect", "H", "H", "Planned tests with intervals; nested CV alongside; report \"no evidence\" rather than \"no effect\""],
    ["Data leakage inflates results", "L", "H", "Subject-level splits, automated tests, test set used once with hash checks"],
    ["Breach of the ADNI data agreement", "L", "H", "Data never in git; storage limited to approved accounts"],
    ["BAG carries age information", "M", "M", "E4 vs E2 is the main comparison"],
    ["Weak MRI baseline", "M", "M", "Same features in every experiment keep it fair; discuss grey-matter features with the supervisor"],
    ["Free GPU unavailable", "M", "M", "University lab GPU as backup; FYP-II models mostly run on CPU"],
  ], W(2.2, 0.8, 0.6, 3.0), { size: 18 }),
  H2("7.4 Plan for FYP-II"),
  numbered([{ b: "E3 and E4: " }, "add the frozen BAG to E1 and E2; compare E4 with E2 (main) and E3 with E1."], 2),
  numbered([{ b: "E5 (optional): " }, "add a few clinical variables chosen in advance."], 2),
  numbered([{ b: "Statistics: " }, "planned tests for every comparison, nested cross-validation alongside the test set, and the BAG group comparison repeated on all 453 MCI people."], 2),
  numbered([{ b: "Explainability and calibration: " }, "explanations judged on anatomy and stability; calibration curves and Brier score."], 2),
  numbered([{ b: "Integration and thesis: " }, "a clean, reproducible package, the thesis, slides and defence."], 2),
];

// ------------------------------------------------------------------ chapter 8
const ch8 = [
  H1("8. Conclusion and Future Work"),
  H2("8.1 Conclusion"),
  P("FYP-I built everything needed to answer our research question. We built two carefully checked cohorts from ADNI and looked at every scan. Our brain-age model predicts the age of unseen healthy people within 3.57 years, better than the ridge baseline, and its age bias was removed using training data only. People with MCI who later developed dementia had brains that looked 2.4 years older on average. Adding age to MRI features did not improve prediction, on the test set or in nested cross-validation."),
  P("Some results are modest, especially the MRI-only baseline, and we have reported them as they are. Because every rule was fixed in advance and each test set was used once, we can trust the FYP-II answer on BAG whether it turns out positive or negative."),
  H2("8.2 Future Work"),
  P("FYP-II will complete E3 to E5, the planned statistics, explanations and calibration (Section 7.4). Because the learning curve was still rising, a larger training set may help; with the supervisor we will decide in advance whether the final FYP-II models train on training plus validation data. Beyond this project, the design could be tried on grey-matter features, on an external dataset, and on changes in brain age over time."),
];

// ------------------------------------------------------------------ references (IEEE, order of first citation)
const REFS = [
  "World Health Organization, \"Dementia,\" Fact sheet. Accessed: Nov. 28, 2026. [Online]. Available: https://www.who.int/news-room/fact-sheets/detail/dementia",
  "R. C. Petersen et al., \"Practice guideline update summary: Mild cognitive impairment,\" Neurology, vol. 90, no. 3, pp. 126–135, 2018.",
  "K. Franke, G. Ziegler, S. Klöppel, and C. Gaser, \"Estimating the age of healthy subjects from T1-weighted MRI scans using kernel methods: Exploring the influence of various parameters,\" NeuroImage, vol. 50, no. 3, pp. 883–892, 2010.",
  "J. H. Cole and K. Franke, \"Predicting age using neuroimaging: Innovative brain ageing biomarkers,\" Trends in Neurosciences, vol. 40, no. 12, pp. 681–690, 2017.",
  "K. Franke and C. Gaser, \"Ten years of BrainAGE as a neuroimaging biomarker of brain aging: What insights have we gained?,\" Frontiers in Neurology, vol. 10, Art. no. 789, 2019.",
  "C. Gaser, K. Franke, S. Klöppel, N. Koutsouleris, and H. Sauer, \"BrainAGE in mild cognitive impaired patients: Predicting the conversion to Alzheimer's disease,\" PLoS ONE, vol. 8, no. 6, Art. no. e67346, 2013.",
  "T. T. Le et al., \"A nonlinear simulation framework supports adjusting for age when analyzing BrainAGE,\" Frontiers in Aging Neuroscience, vol. 10, Art. no. 317, 2018.",
  "J. H. Cole et al., \"Predicting brain age with deep learning from raw imaging data results in a reliable and heritable biomarker,\" NeuroImage, vol. 163, pp. 115–124, 2017.",
  "H. Peng, W. Gong, C. F. Beckmann, A. Vedaldi, and S. M. Smith, \"Accurate brain age prediction with lightweight deep neural networks,\" Medical Image Analysis, vol. 68, Art. no. 101871, 2021.",
  "V. M. Bashyam et al., \"MRI signatures of brain age and disease over the lifespan based on a deep brain network and 14 468 individuals worldwide,\" Brain, vol. 143, no. 7, pp. 2312–2324, 2020.",
  "S. M. Smith, D. Vidaurre, F. Alfaro-Almagro, T. E. Nichols, and K. L. Miller, \"Estimation of brain age delta from brain imaging,\" NeuroImage, vol. 200, pp. 528–539, 2019.",
  "A.-M. G. de Lange and J. H. Cole, \"Commentary: Correction procedures in brain-age prediction,\" NeuroImage: Clinical, vol. 26, Art. no. 102229, 2020.",
  "R. Cuingnet et al., \"Automatic classification of patients with Alzheimer's disease from structural MRI: A comparison of ten methods using the ADNI database,\" NeuroImage, vol. 56, no. 2, pp. 766–781, 2011.",
  "E. Moradi, A. Pepe, C. Gaser, H. Huttunen, and J. Tohka, \"Machine learning framework for early MRI-based Alzheimer's conversion prediction in MCI subjects,\" NeuroImage, vol. 104, pp. 398–412, 2015.",
  "J. Samper-González et al., \"Reproducible evaluation of classification methods in Alzheimer's disease: Framework and application to MRI and PET data,\" NeuroImage, vol. 183, pp. 504–521, 2018.",
  "J. Wen et al., \"Convolutional neural networks for classification of Alzheimer's disease: Overview and reproducible evaluation,\" Medical Image Analysis, vol. 63, Art. no. 101694, 2020.",
  "Alzheimer's Disease Neuroimaging Initiative, \"ADNI manuscript citations,\" rev. Apr. 3, 2024. Accessed: Nov. 28, 2026. [Online]. Available: https://adni.loni.usc.edu",
  "R. C. Petersen et al., \"Alzheimer's Disease Neuroimaging Initiative (ADNI): Clinical characterization,\" Neurology, vol. 74, no. 3, pp. 201–209, 2010.",
  "C. R. Jack Jr. et al., \"The Alzheimer's Disease Neuroimaging Initiative (ADNI): MRI methods,\" Journal of Magnetic Resonance Imaging, vol. 27, no. 4, pp. 685–691, 2008.",
  "N. J. Tustison et al., \"N4ITK: Improved N3 bias correction,\" IEEE Transactions on Medical Imaging, vol. 29, no. 6, pp. 1310–1320, 2010.",
  "V. Fonov et al., \"Unbiased average age-appropriate atlases for pediatric studies,\" NeuroImage, vol. 54, no. 1, pp. 313–327, 2011.",
  "B. C. Lowekamp, D. T. Chen, L. Ibáñez, and D. Blezek, \"The design of SimpleITK,\" Frontiers in Neuroinformatics, vol. 7, Art. no. 45, 2013.",
  "F. Pedregosa et al., \"Scikit-learn: Machine learning in Python,\" Journal of Machine Learning Research, vol. 12, pp. 2825–2830, 2011.",
  "A. Paszke et al., \"PyTorch: An imperative style, high-performance deep learning library,\" in Advances in Neural Information Processing Systems 32, 2019, pp. 8024–8035.",
  "E. R. DeLong, D. M. DeLong, and D. L. Clarke-Pearson, \"Comparing the areas under two or more correlated receiver operating characteristic curves: A nonparametric approach,\" Biometrics, vol. 44, no. 3, pp. 837–845, 1988.",
  "X. Sun and W. Xu, \"Fast implementation of DeLong's algorithm for comparing the areas under correlated receiver operating characteristic curves,\" IEEE Signal Processing Letters, vol. 21, no. 11, pp. 1389–1393, 2014.",
];
const references = [
  H1("References"),
  ...REFS.map((r, i) => new Paragraph({
    children: [new TextRun(`[${i + 1}]`), new TextRun({ text: "\t" + r })],
    tabStops: [{ type: TabStopType.LEFT, position: 600 }], indent: { left: 600, hanging: 600 },
    alignment: AlignmentType.LEFT, spacing: { line: 276, after: 100 },
  })),
];

// ------------------------------------------------------------------ appendices
const appendices = [
  H1("Appendices"),
  H2("Appendix A: Key decisions"),
  P("The decision log has 38 dated decisions, each with its reason. Table 12 lists the ones that affect the results most."),
  tableCaption("Key decisions from the decision log"),
  table(["No.", "Decision", "Reason"], [
    ["7", "3 T scans only", "Field strength differed between groups"],
    ["9", "Progression = dementia within 36 months; reverters excluded", "Common window; uncertain labels removed"],
    ["13", "N4 and affine registration; no skull stripping or warping", "Keeps atrophy visible; fast on a laptop"],
    ["20, 21", "Duplicate enrolments removed; tilt check", "Stops a person leaking between splits"],
    ["30, 31", "Bias correction on out-of-fold training predictions; final model frozen with hashes", "Training-only correction; test cannot influence the choice"],
    ["32, 36", "BAG test and E2 vs E1 test fixed in advance", "Planned tests and interpretation"],
    ["33", "Same 4 mm voxel features in E1–E5; logistic regression main model", "Fair comparison"],
    ["38", "Nested cross-validation to check the E1/E2 test result", "Fixed before it was run; test set not reused"],
  ], W(0.7, 2.9, 2.6), { size: 18 }),
  H2("Appendix B: Reproducing the results"),
  P("Run from the repository root with the project environment active. Steps that use a test set run once and refuse a second run. The repository README lists every command."),
  ...[
    "python -m src.cohort.build_cohorts  and  python -m src.cohort.make_splits",
    "python -m src.preprocessing.preprocess --scans <list>, then the QC scripts",
    "python -m src.brain_age.extract_features, train_cnn (GPU), bias_correction, predict",
    "python -m src.brain_age.bag_table  and  python -m src.brain_age.bag_stats",
    "python -m src.progression.train --config configs/e1.yaml (and e2.yaml)",
    "python -m src.progression.evaluate --set test --confirm-test (done once)",
    "python -m src.progression.nested_cv  and  python -m pytest",
  ].map((c) => new Paragraph({ numbering: { reference: "numbers2", level: 0 }, spacing: { line: 276, after: 60 },
    children: [new TextRun({ text: c, font: "Consolas", size: 18 })] })),
  H2("Appendix C: Supervisor approvals"),
  P("On 23 November 2026 the supervisor approved storing the preprocessed data in the university Google Drive (decision 27) and training the CNN on Google Colab with the university account (decision 28) and with one personal account, on condition that all ADNI data be deleted from it afterwards (decision 29). That deletion is done. Review of the cohort definition is still pending."),
];

// ------------------------------------------------------------------ document
const doc = new Document({
  creator: "FYP team", title: TITLE, description: "FYP-I Final Report",

  footnotes: { 1: { children: [new Paragraph({ children: [new TextRun({ text: ADNI_BYLINE, size: 16 })] })] } },
  styles: {
    default: { document: { run: { font: FONT, size: BODY_PT } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 28, bold: true, color: NAVY },
        paragraph: { spacing: { before: 240, after: 160 }, keepNext: true, keepLines: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 24, bold: true, color: NAVY },
        paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, keepLines: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 24, bold: true, italics: true, color: NAVY },
        paragraph: { spacing: { before: 180, after: 80 }, keepNext: true, keepLines: true, outlineLevel: 2 } },
      { id: "Caption", name: "caption", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 20, italics: true, color: "262626" },
        paragraph: { spacing: { before: 60, after: 200 } } },
    ],
  },
  numbering: { config: [
    { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    { reference: "numbers", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    { reference: "numbers2", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
  ] },
  sections: [
    { properties: { page: { size: { width: PAGE_W, height: PAGE_H }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
        pageNumbers: { start: 1, formatType: NumberFormat.LOWER_ROMAN } } },
      children: cover },
    { properties: { page: { size: { width: PAGE_W, height: PAGE_H }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
        pageNumbers: { formatType: NumberFormat.LOWER_ROMAN } } },
      headers: { default: header }, footers: { default: footer },
      children: [...approval, ...declaration, ...acknowledgements, ...abstract, ...toc, ...lof, ...lot, ...abbreviations] },
    { properties: { page: { size: { width: PAGE_W, height: PAGE_H }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
        pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } } },
      headers: { default: header }, footers: { default: footer },
      children: [...ch1, ...ch2, ...ch3, ...ch4, ...ch5, ...ch6, ...ch7, ...ch8, ...references, ...appendices] },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, buf);
  console.log(`Saved ${path.relative(ROOT, OUT)}`);
});
