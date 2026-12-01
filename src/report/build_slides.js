// Build the FYP-I presentation (15 slides) as PowerPoint (step 10).
//
// Run from the repo root (needs the npm package `pptxgenjs`, e.g. NODE_PATH=<folder>/node_modules):
//     python -m src.report.figures && python -m src.report.preprocessing_figure
//     node src/report/build_slides.js
// Reads figures from docs/figures and outputs/figures. Writes
// outputs/presentation/FYP-I_Presentation.pptx (local only: it shows an ADNI scan and
// subject-level plots). All numbers come from docs/experiment_log.md and the report.

const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");

const ROOT = process.cwd();
const OUT = path.join(ROOT, "outputs", "presentation", "FYP-I_Presentation.pptx");

// ------------------------------------------------------------------ theme
const THEME = {
  name: "Brain Age Gap",
  headFontFace: "Cambria",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "1B1F2A", lt1: "FFFFFF", dk2: "14213D", lt2: "F3F5F9",
    accent1: "2A78D6", accent2: "EB6834", accent3: "1D7A4F", accent4: "8A8984",
    accent5: "5B6B8C", accent6: "F2B134", hlink: "2A78D6", folHlink: "5B6B8C",
  },
};
const K = THEME.colors;
const INK = K.dk1, NAVY = K.dk2, PAPER = K.lt2, BLUE = K.accent1, ORANGE = K.accent2,
  GREEN = K.accent3, MUTED = "5F6473", CARD = "FFFFFF", LINE = "DDE1EA";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5 in
pres.title = "Brain Age Gap for MCI-to-AD Progression: FYP-I";
pres.author = "Syed Anfas, Asher Ahmed, Farrukh Imran";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };

const W = 13.333, H = 7.5, MX = 0.6;

// ------------------------------------------------------------------ layouts
pres.defineSlideMaster({
  title: "DARK",
  background: { color: NAVY },
  objects: [],
});
pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: PAPER },
  objects: [
    { text: { text: "Brain Age Gap · FYP-I", options: { x: MX, y: H - 0.45, w: 5, h: 0.3, fontSize: 10, color: MUTED, margin: 0 } } },
  ],
  slideNumber: { x: W - MX - 0.6, y: H - 0.45, w: 0.6, h: 0.3, fontSize: 10, color: MUTED, align: "right" },
});

// ------------------------------------------------------------------ helpers
function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
// Fit an image inside a box, centred; returns the placed rectangle.
function image(slide, rel, box, alt) {
  const file = path.join(ROOT, rel);
  const { w, h } = pngSize(file);
  const s = Math.min(box.w / w, box.h / h);
  const pw = w * s, ph = h * s;
  const x = box.x + (box.w - pw) / 2, y = box.y + (box.h - ph) / 2;
  slide.addImage({ path: file, x, y, w: pw, h: ph, altText: alt });
  return { x, y, w: pw, h: ph };
}
function text(slide, t, o) {
  slide.addText(t, { isTextBox: true, fontFace: THEME.bodyFontFace, color: INK, margin: 0, valign: "top", ...o });
}
function card(slide, x, y, w, h, fill = CARD) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill },
    line: { color: LINE, width: 0.75 } });
}
// Numbered circle: the deck's repeated motif
function badge(slide, n, x, y, color = BLUE, d = 0.5) {
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color }, line: { color } });
  text(slide, String(n), { x, y, w: d, h: d, fontSize: 16, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
}
function stat(slide, value, label, x, y, w, color = NAVY) {
  text(slide, value, { x, y, w, h: 0.9, fontFace: THEME.headFontFace, fontSize: 44, bold: true, color, valign: "bottom" });
  text(slide, label, { x, y: y + 0.95, w, h: 0.7, fontSize: 14, color: MUTED });
}
function bullets(slide, items, o) {
  slide.addText(items.map((it, i) => ({ text: it, options: { bullet: { indent: 18 }, breakLine: i < items.length - 1 } })),
    { isTextBox: true, fontFace: THEME.bodyFontFace, fontSize: 16, color: INK, margin: 0, valign: "top", paraSpaceAfter: 8, ...o });
}
function content(title, notes) {
  const s = pres.addSlide({ masterName: "CONTENT" });
  s.addText(title, { isTextBox: true, objectName: "Title", x: MX, y: 0.35, w: W - 2 * MX, h: 0.8, margin: 0,
    fontFace: THEME.headFontFace, fontSize: 32, bold: true, color: NAVY, valign: "middle" });
  s.addNotes(notes);
  return s;
}
const TOP = 1.4; // content starts below the title

// ------------------------------------------------------------------ 1. title
{
  const s = pres.addSlide({ masterName: "DARK" });
  text(s, "FYP-I · FAST-NUCES Karachi", { x: MX + 0.2, y: 0.9, w: 8, h: 0.4, fontSize: 16, color: "AFC4E8" });
  text(s, "Brain Age Gap for Predicting Progression from Mild Cognitive Impairment to Alzheimer's Disease",
    { x: MX + 0.2, y: 1.5, w: 9.2, h: 2.2, fontFace: THEME.headFontFace, fontSize: 38, bold: true, color: "FFFFFF" });
  text(s, "Does an MRI-based brain age add anything beyond a person's real age?",
    { x: MX + 0.2, y: 3.8, w: 9, h: 0.5, fontSize: 18, italic: true, color: "F2C9B8" });
  text(s, [
    { text: "Syed Anfas  23K-0574", options: { breakLine: true } },
    { text: "Asher Ahmed  23K-0511", options: { breakLine: true } },
    { text: "Farrukh Imran  23K-0776" },
  ], { x: MX + 0.2, y: 4.9, w: 5, h: 1.2, fontSize: 16, color: "FFFFFF", paraSpaceAfter: 4 });
  text(s, [
    { text: "Supervisor", options: { bold: true, breakLine: true, color: "AFC4E8" } },
    { text: "Dr. Nasir Uddin" },
  ], { x: 6.2, y: 4.9, w: 4, h: 1.0, fontSize: 16, color: "FFFFFF" });
  // motif: a column of circles suggesting brain-age "ticks"
  [[11.0, 1.2, 1.5, BLUE], [11.9, 2.6, 1.0, ORANGE], [10.7, 3.7, 0.7, "5B6B8C"]].forEach(([x, y, d, c]) =>
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: c }, line: { color: c } }));
  text(s, "Data: Alzheimer's Disease Neuroimaging Initiative (ADNI). Research prototype, not a clinical tool.",
    { x: MX + 0.2, y: H - 0.7, w: 10, h: 0.3, fontSize: 11, color: "AFC4E8" });
  s.addNotes("Hello everyone. We are Anfas, Asher and Farrukh, supervised by Dr. Nasir Uddin. Our project asks one simple question: if an MRI scan makes your brain look older than you are, does that tell us anything about your future that your age alone doesn't? This is FYP-I, where we built everything needed to answer it.");
}

// ------------------------------------------------------------------ 2. problem
{
  const s = content("Who with memory problems will develop dementia?",
    "Dementia affects tens of millions of people, and Alzheimer's is the most common cause. Many people first go through mild cognitive impairment, or MCI: their memory is worse than it should be, but they still manage daily life. The tricky part is that MCI does not always get worse. Some people progress within a few years, others stay stable. If we could tell early who is likely to progress, care could be planned sooner and drug trials could pick the right people.");
  const cols = [
    ["57 M", "people lived with dementia in 2021; Alzheimer's is the most common cause [WHO]", NAVY],
    ["~15%", "of people with MCI over 65 developed dementia within two years [Petersen 2018]", ORANGE],
    ["?", "Others stay stable for years. We can't yet tell the two groups apart early", BLUE],
  ];
  cols.forEach(([v, l, c], i) => {
    const x = MX + i * 4.1;
    card(s, x, TOP + 0.3, 3.8, 3.0);
    stat(s, v, l, x + 0.35, TOP + 0.6, 3.1, c);
  });
  text(s, "Spotting likely progressors early would help families plan care and help trials choose the right people.",
    { x: MX, y: 5.3, w: W - 2 * MX, h: 0.8, fontSize: 18, color: INK });
}

// ------------------------------------------------------------------ 3. idea + question
{
  const s = content("Our idea: the brain age gap",
    "A model learns from scans of healthy people what a brain normally looks like at each age. Show it a new person's scan and it guesses their age. If it says 78 but the person is 72, their brain age gap is plus 6 years: the brain looks older than it should. Earlier studies found this gap is larger in people who later develop Alzheimer's. But the gap is calculated from age, and people who progress also tend to be older. So the real question is whether the gap adds anything once we already know the person's age. That is what our experiments test.");
  const steps = [["MRI scan", "of a person with MCI"], ["Brain-age model", "trained on healthy people only"],
    ["Predicted age", "brain looks 78"], ["Real age", "person is 72"]];
  steps.forEach(([t, sub], i) => {
    const x = MX + i * 2.95;
    card(s, x, TOP + 0.2, 2.6, 1.5);
    text(s, t, { x: x + 0.2, y: TOP + 0.4, w: 2.2, h: 0.5, fontSize: 18, bold: true, color: NAVY });
    text(s, sub, { x: x + 0.2, y: TOP + 0.95, w: 2.2, h: 0.6, fontSize: 14, color: MUTED });
    if (i < 3) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 2.63, y: TOP + 0.8, w: 0.29, h: 0.3, fill: { color: "B8C0D0" }, line: { color: "B8C0D0" } });
  });
  card(s, MX, TOP + 2.0, 5.6, 2.0, "FFFFFF");
  text(s, "Brain age gap = 78 − 72 = +6 years", { x: MX + 0.3, y: TOP + 2.25, w: 5.2, h: 0.6, fontFace: THEME.headFontFace, fontSize: 21, bold: true, color: ORANGE });
  text(s, "Positive means the brain looks older than expected.", { x: MX + 0.3, y: TOP + 2.95, w: 5.1, h: 0.8, fontSize: 16, color: INK });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.6, y: TOP + 2.0, w: W - MX - 6.6, h: 2.0, rectRadius: 0.12, fill: { color: NAVY }, line: { color: NAVY } });
  text(s, "Research question", { x: 6.9, y: TOP + 2.2, w: 5.4, h: 0.4, fontSize: 14, bold: true, color: "AFC4E8" });
  text(s, "Does the brain age gap help predict who progresses, beyond what the person's age already tells us?",
    { x: 6.9, y: TOP + 2.6, w: 5.5, h: 1.3, fontFace: THEME.headFontFace, fontSize: 20, bold: true, color: "FFFFFF" });
  text(s, "The catch: the gap is built from age, so it has to be tested against age directly.",
    { x: MX, y: TOP + 4.3, w: W - 2 * MX, h: 0.5, fontSize: 16, italic: true, color: MUTED });
}

// ------------------------------------------------------------------ 4. data
{
  const s = content("Data: two groups from ADNI",
    "All data comes from ADNI, a large public Alzheimer's study. We built two groups. Healthy people who stayed healthy at every later visit, to teach the model normal ageing. And people with MCI at their first visit, labelled by whether they developed dementia within three years. We used 3 Tesla scans only, because the people who progressed were far more often scanned on older 1.5 Tesla machines, and the model could have learned the scanner instead of the brain. Each group was split once, by person, so nobody appears in both training and testing.");
  image(s, "outputs/figures/cohort_flow.png", { x: MX, y: TOP, w: 6.6, h: 5.3 }, "Flow chart of how subjects were selected for the two cohorts");
  const facts = [["935", "healthy people for the brain-age model", NAVY], ["453", "people with MCI; 34% progressed within 36 months", ORANGE]];
  facts.forEach(([v, l, c], i) => { card(s, 7.6, TOP + i * 1.75, 5.1, 1.55); stat(s, v, l, 7.9, TOP + i * 1.75 - 0.05, 4.6, c); });
  card(s, 7.6, TOP + 3.5, 5.1, 1.75);
  bullets(s, ["3 T scans only, so BAG can't reflect the scanner", "Split by person: 70% train, 15% validation, 15% test", "Rules written down before any model was trained"],
    { x: 7.85, y: TOP + 3.7, w: 4.7, h: 1.5, fontSize: 14 });
}

// ------------------------------------------------------------------ 5. preprocessing stages
{
  const s = content("Preparing the scans: five stages",
    "Raw scans come from different scanners, positions and brightness levels, so we clean them up the same way. First, N4 removes slow brightness changes across the image. Second, every head is lined up with a standard brain template, called MNI, by rotating, moving and scaling it. Third, we cut out the same box around the brain for everyone. Fourth, we put the brightness on a common scale. Finally, we looked at every single scan by eye, and an automatic tilt check caught about twenty more. That check also found four people who were enrolled twice under different IDs. We kept the skull and did not warp the brains, so the shrinkage we care about stays visible.");
  const st = [
    ["N4 bias correction", "Evens out slow brightness changes across the scan"],
    ["Align to MNI template", "Rotate, move and scale each head to a standard brain (affine)"],
    ["Crop", "Same 160 × 192 × 160 box of 1 mm voxels for everyone"],
    ["Normalise", "Brightness on a common scale inside the brain"],
    ["Check by eye", "All 2,511 scans viewed; tilt and duplicate-person checks"],
  ];
  const cw = (W - 2 * MX - 4 * 0.25) / 5;
  st.forEach(([t, d], i) => {
    const x = MX + i * (cw + 0.25), y = TOP + 0.4;
    card(s, x, y, cw, 3.1);
    badge(s, i + 1, x + 0.25, y + 0.3, i === 4 ? ORANGE : BLUE);
    text(s, t, { x: x + 0.25, y: y + 1.0, w: cw - 0.5, h: 0.75, fontSize: 17, bold: true, color: NAVY });
    text(s, d, { x: x + 0.25, y: y + 1.8, w: cw - 0.5, h: 1.2, fontSize: 14, color: INK });
  });
  text(s, [
    { text: "Result: ", options: { bold: true, color: NAVY } },
    { text: "1,388 people and 2,489 clean scans. No skull stripping or warping, so brain shrinkage stays visible. About 24 seconds per scan on a laptop." },
  ], { x: MX, y: TOP + 3.9, w: W - 2 * MX, h: 0.9, fontSize: 16 });
}

// ------------------------------------------------------------------ 6. preprocessing example
{
  const s = content("One scan, before and after",
    "Here is one scan going through the pipeline, shown from the top, the front and the side. On the left is the raw scan as downloaded, with the neck and face still in it. In the middle, after N4, the brightness is more even. On the right is the final scan: lined up with the template, cropped to the brain and normalised. The red line is the outline of the template brain. It sits right on this person's brain, which tells us the alignment worked. Small mismatches at the edge are normal, because we only stretch and rotate the head, we don't reshape it.");
  const r = image(s, "outputs/figures/preprocessing_example.png", { x: MX, y: TOP - 0.1, w: 7.6, h: 5.6 }, "One scan in axial, coronal and sagittal views: raw, after N4, and registered, cropped and normalised");
  const x0 = r.x + r.w + 0.5;
  [["a", "Raw", "As downloaded: neck and face included, brightness uneven"],
   ["b", "After N4", "Brightness evened out"],
   ["c", "Final", "Aligned to MNI, cropped, normalised. Red line = template brain outline"]].forEach(([k, t, d], i) => {
    badge(s, k, x0, TOP + 0.4 + i * 1.6, i === 2 ? ORANGE : BLUE);
    text(s, t, { x: x0 + 0.7, y: TOP + 0.4 + i * 1.6, w: W - MX - x0 - 0.7, h: 0.45, fontSize: 18, bold: true, color: NAVY });
    text(s, d, { x: x0 + 0.7, y: TOP + 0.9 + i * 1.6, w: W - MX - x0 - 0.7, h: 0.9, fontSize: 14, color: INK });
  });
}

// ------------------------------------------------------------------ 7. CNN architecture
{
  const s = content("The 3D CNN that predicts brain age",
    "This is our brain-age network. It takes the whole 3D scan at 2 millimetre resolution. Each of the five blocks does the same thing: a 3 by 3 by 3 filter, normalisation, ReLU, then halves the size of the image. As the image gets smaller, the number of feature maps doubles, from 16 to 256. At the end, global average pooling squeezes everything into 256 numbers, dropout helps against overfitting, and one final layer gives a single number: the predicted age. It has about 1.2 million weights, which is small on purpose, because we only have about 1,750 training scans. We trained it on a free Google Colab GPU.");
  const blocks = [
    ["Input", "80×96×80", "1 channel", 2.6, "5B6B8C"],
    ["Block 1", "40×48×40", "16", 2.25, BLUE], ["Block 2", "20×24×20", "32", 1.9, BLUE],
    ["Block 3", "10×12×10", "64", 1.55, BLUE], ["Block 4", "5×6×5", "128", 1.2, BLUE],
    ["Block 5", "2×3×2", "256", 0.9, BLUE],
  ];
  const cy = TOP + 1.85, bw = 1.15, gap = 0.62;
  blocks.forEach(([t, size, ch, h, c], i) => {
    const x = MX + i * (bw + gap);
    // 3D look: a back face offset up-right, then the front face
    s.addShape(pres.shapes.RECTANGLE, { x: x + 0.18, y: cy - h / 2 - 0.18, w: bw, h, fill: { color: c, transparency: 55 }, line: { color: c, transparency: 40 } });
    s.addShape(pres.shapes.RECTANGLE, { x, y: cy - h / 2, w: bw, h, fill: { color: c }, line: { color: "FFFFFF", width: 1 } });
    text(s, t, { x: x - 0.1, y: cy + 1.45, w: bw + 0.3, h: 0.35, fontSize: 14, bold: true, color: NAVY, align: "center" });
    text(s, size, { x: x - 0.1, y: cy + 1.8, w: bw + 0.3, h: 0.3, fontSize: 12, color: MUTED, align: "center" });
    text(s, i === 0 ? ch : `${ch} maps`, { x: x - 0.1, y: cy + 2.08, w: bw + 0.3, h: 0.3, fontSize: 12, color: MUTED, align: "center" });
    if (i < blocks.length - 1) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + bw + 0.2, y: cy - 0.12, w: 0.3, h: 0.24, fill: { color: "B8C0D0" }, line: { color: "B8C0D0" } });
  });
  // head
  const hx = MX + 6 * (bw + gap) - 0.1;
  s.addShape(pres.shapes.RIGHT_ARROW, { x: hx - 0.42, y: cy - 0.12, w: 0.3, h: 0.24, fill: { color: "B8C0D0" }, line: { color: "B8C0D0" } });
  ["Global average pool", "Dropout 0.5", "Linear → age"].forEach((t, i) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: hx, y: cy - 1.0 + i * 0.72, w: 1.9, h: 0.56, rectRadius: 0.08,
      fill: { color: i === 2 ? ORANGE : "FFFFFF" }, line: { color: i === 2 ? ORANGE : LINE } });
    text(s, t, { x: hx, y: cy - 1.0 + i * 0.72, w: 1.9, h: 0.56, fontSize: 13, bold: i === 2, color: i === 2 ? "FFFFFF" : NAVY, align: "center", valign: "middle" });
  });
  text(s, "Each block: 3×3×3 convolution → batch norm → ReLU → 2×2×2 max pool (size halves, channels double)",
    { x: MX, y: TOP + 0.05, w: W - 2 * MX, h: 0.4, fontSize: 16, color: INK });
  const facts = [["1.2 M weights", "small on purpose for ~1,750 training scans"], ["L1 loss, AdamW", "early stopping on the validation set"], ["Google Colab GPU", "free GPU, approved data storage"]];
  facts.forEach(([v, l], i) => {
    const x = MX + i * 4.1;
    text(s, v, { x, y: TOP + 4.6, w: 3.8, h: 0.45, fontFace: THEME.headFontFace, fontSize: 20, bold: true, color: NAVY });
    text(s, l, { x, y: TOP + 5.05, w: 3.8, h: 0.35, fontSize: 13, color: MUTED });
  });
}

// ------------------------------------------------------------------ 8. training + bias correction
{
  const s = content("Training five models, and fixing the age bias",
    "Brain-age models have a known habit: they pull every prediction towards the average age. So young people look older than they are, and old people look younger, even when their brains are perfectly healthy. We correct this with a straight line, fitted only on training data. To fit that line honestly, we need predictions for training scans the model has never seen. So we trained five CNNs, each on four fifths of the healthy training people, and let each one predict the fifth it had not seen. The final model is the average of these five networks, plus the correction. We chose it on validation and locked its files before touching the test set.");
  // 5-fold grid
  const gx = MX + 0.2, gy = TOP + 0.75, cw = 0.85, ch = 0.5;
  text(s, "Healthy training people, split into 5 parts", { x: gx, y: TOP + 0.15, w: 5.5, h: 0.4, fontSize: 14, bold: true, color: NAVY });
  for (let r = 0; r < 5; r++) {
    text(s, `CNN ${r + 1}`, { x: gx, y: gy + r * (ch + 0.15), w: 0.9, h: ch, fontSize: 13, bold: true, color: NAVY, valign: "middle" });
    for (let c = 0; c < 5; c++) {
      const held = r === c;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: gx + 1.0 + c * (cw + 0.08), y: gy + r * (ch + 0.15), w: cw, h: ch, rectRadius: 0.06,
        fill: { color: held ? ORANGE : "C9D8F2" }, line: { color: held ? ORANGE : "C9D8F2" } });
    }
  }
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: gx + 1.0, y: gy + 3.35, w: 0.35, h: 0.25, rectRadius: 0.04, fill: { color: "C9D8F2" }, line: { color: "C9D8F2" } });
  text(s, "trains on", { x: gx + 1.45, y: gy + 3.33, w: 1.2, h: 0.3, fontSize: 12, color: MUTED, valign: "middle" });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: gx + 2.7, y: gy + 3.35, w: 0.35, h: 0.25, rectRadius: 0.04, fill: { color: ORANGE }, line: { color: ORANGE } });
  text(s, "predicts (never seen)", { x: gx + 3.15, y: gy + 3.33, w: 2.2, h: 0.3, fontSize: 12, color: MUTED, valign: "middle" });
  text(s, "Final model = average of the 5 CNNs + bias correction", { x: gx, y: gy + 3.85, w: 6, h: 0.4, fontSize: 16, bold: true, color: NAVY });

  const rx = 7.3;
  card(s, rx, TOP + 0.15, W - MX - rx, 4.6);
  text(s, "The age bias", { x: rx + 0.35, y: TOP + 0.4, w: 4.8, h: 0.45, fontSize: 20, bold: true, color: NAVY });
  text(s, "Predictions drift towards the average age: young people look older, old people look younger.",
    { x: rx + 0.35, y: TOP + 0.95, w: 4.9, h: 0.9, fontSize: 15, color: INK });
  [["Before", "−0.40", "years of gap per year of age", ORANGE], ["After", "−0.025", "bias gone on unseen people", GREEN]].forEach(([k, v, l, c], i) => {
    const y = TOP + 2.05 + i * 1.2;
    text(s, k, { x: rx + 0.35, y, w: 1.0, h: 0.6, fontSize: 15, bold: true, color: MUTED, valign: "middle" });
    text(s, v, { x: rx + 1.35, y, w: 1.6, h: 0.6, fontFace: THEME.headFontFace, fontSize: 30, bold: true, color: c, valign: "middle" });
    text(s, l, { x: rx + 3.0, y, w: 2.3, h: 0.6, fontSize: 13, color: MUTED, valign: "middle" });
  });
  text(s, "The correction line is fitted on training data only.", { x: rx + 0.35, y: TOP + 4.25, w: 4.9, h: 0.4, fontSize: 14, italic: true, color: INK });
}

// ------------------------------------------------------------------ 9. brain-age result
{
  const s = content("Brain age: within 3.6 years on unseen people",
    "We tested the final model once, on 141 healthy people it had never seen. On average its guess was 3.57 years off. That is in line with published models trained on similar amounts of data; the very best ones reach about 2 years, but they train on many thousands of people. It also beat our simple ridge-regression baseline. On the right panel of the figure you can see the age bias before the correction, the orange line sloping down, and after, the blue line, which is flat.");
  image(s, "outputs/figures/brain_age_test.png", { x: MX, y: TOP + 0.1, w: 8.0, h: 4.6 }, "Predicted against actual age on the CN test set, and the age bias before and after correction");
  const rx = 9.1;
  stat(s, "3.57 yrs", "average error on 141 unseen healthy people (tested once)", rx, TOP + 0.1, W - MX - rx, ORANGE);
  card(s, rx, TOP + 2.0, W - MX - rx, 2.6);
  text(s, "Test error (MAE)", { x: rx + 0.3, y: TOP + 2.15, w: 3.4, h: 0.4, fontSize: 14, bold: true, color: NAVY });
  [["Ridge baseline", "3.83"], ["Single CNN", "3.60"], ["5-CNN average (final)", "3.57"]].forEach(([m, v], i) => {
    const y = TOP + 2.65 + i * 0.6, last = i === 2;
    text(s, m, { x: rx + 0.3, y, w: 2.6, h: 0.45, fontSize: 15, bold: last, color: INK, valign: "middle" });
    text(s, v, { x: rx + 2.9, y, w: 0.8, h: 0.45, fontSize: 15, bold: last, color: last ? ORANGE : INK, align: "right", valign: "middle" });
  });
}

// ------------------------------------------------------------------ 10. BAG result
{
  const s = content("People who progressed had older-looking brains",
    "Next we computed the corrected brain age gap for everyone with MCI. As planned in advance, we compared the two groups using only the training and validation people, and kept the test people aside for later. People who went on to develop dementia had a brain age gap of about plus 4.2 years, against plus 1.8 for those who stayed stable. That is a difference of 2.4 years, a medium-to-large effect, and very unlikely to be chance. Their real ages differed by only about a year. But this is a difference between groups, not yet a prediction for one person. Whether it helps prediction beyond age is what FYP-II will test.");
  image(s, "outputs/figures/bag_groups.png", { x: MX, y: TOP, w: 5.6, h: 5.1 }, "Corrected brain age gap by 36-month outcome, MCI training and validation sets");
  const rx = 6.9;
  stat(s, "+2.4 yrs", "larger brain age gap in people who progressed (384 people, train + validation)", rx, TOP, W - MX - rx, ORANGE);
  const rows = [["Progressed (130)", "+4.15 yrs"], ["Stayed stable (254)", "+1.75 yrs"], ["Effect size (Hedges' g)", "0.68"], ["p-value", "< 0.001"], ["Difference in real age", "only 1.3 yrs"]];
  card(s, rx, TOP + 1.95, W - MX - rx, 2.75);
  rows.forEach(([k, v], i) => {
    const y = TOP + 2.1 + i * 0.5;
    text(s, k, { x: rx + 0.3, y, w: 3.4, h: 0.45, fontSize: 15, color: INK, valign: "middle" });
    text(s, v, { x: rx + 3.7, y, w: 1.8, h: 0.45, fontSize: 15, bold: true, color: NAVY, align: "right", valign: "middle" });
  });
  text(s, "A group difference, not yet a prediction. FYP-II tests whether it helps beyond age.",
    { x: rx, y: TOP + 4.85, w: W - MX - rx, h: 0.6, fontSize: 14, italic: true, color: MUTED });
}

// ------------------------------------------------------------------ 11. E1 vs E2 setup
{
  const s = content("E1 vs E2: does adding age help?",
    "Before adding the brain age gap, we needed a fair baseline. E1 uses only the MRI. We shrink each scan to 4 millimetre blocks, about 29,500 numbers, compress them with PCA, and feed them to a logistic regression. E2 is exactly the same, plus the person's age as one extra input. Same people, same splits, same folds, same model. The only difference is age, so any change in results comes from age alone. Settings were tuned on the training people only, and the 69 test people were used once, after both models were locked.");
  const pipe = ["Baseline MRI", "4 mm voxels\n(29,520 values)", "Scale + PCA", "Logistic\nregression", "Risk of\nprogression"];
  const bw = 2.05, gp = 0.42, y = TOP + 0.35;
  pipe.forEach((t, i) => {
    const x = MX + i * (bw + gp);
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: bw, h: 1.1, rectRadius: 0.1, fill: { color: i === 4 ? NAVY : "FFFFFF" }, line: { color: i === 4 ? NAVY : LINE } });
    text(s, t, { x: x + 0.1, y, w: bw - 0.2, h: 1.1, fontSize: 15, bold: true, color: i === 4 ? "FFFFFF" : NAVY, align: "center", valign: "middle" });
    if (i < 4) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + bw + 0.07, y: y + 0.42, w: 0.28, h: 0.26, fill: { color: "B8C0D0" }, line: { color: "B8C0D0" } });
  });
  // the age input joins after PCA
  const ax = MX + 3 * (bw + gp) + 0.35;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: ax, y: y + 1.55, w: 1.35, h: 0.55, rectRadius: 0.08, fill: { color: ORANGE }, line: { color: ORANGE } });
  text(s, "+ age (E2)", { x: ax, y: y + 1.55, w: 1.35, h: 0.55, fontSize: 14, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
  s.addShape(pres.shapes.UP_ARROW, { x: ax + 0.55, y: y + 1.13, w: 0.25, h: 0.4, fill: { color: ORANGE }, line: { color: ORANGE } });

  const cards = [
    ["E1", "MRI only", BLUE], ["E2", "MRI + age", ORANGE],
  ];
  cards.forEach(([k, d, c], i) => {
    const x = MX + i * 3.2;
    card(s, x, TOP + 2.7, 2.95, 1.25);
    badge(s, k, x + 0.25, TOP + 3.05, c, 0.55);
    text(s, d, { x: x + 1.0, y: TOP + 3.05, w: 1.9, h: 0.55, fontSize: 18, bold: true, color: NAVY, valign: "middle" });
  });
  card(s, 7.1, TOP + 2.7, W - MX - 7.1, 2.3);
  bullets(s, ["Same 453 people, splits, folds and model", "Only difference: the age column", "Tuned on 316 training people only", "69 test people used once, after locking"],
    { x: 7.35, y: TOP + 2.9, w: W - MX - 7.6, h: 2.0, fontSize: 15 });
  text(s, "If E2 beats E1, age carries information the MRI features miss.", { x: MX, y: TOP + 4.25, w: 6.3, h: 0.7, fontSize: 15, italic: true, color: MUTED });
}

// ------------------------------------------------------------------ 12. E1 vs E2 result
{
  const s = content("Result: age adds nothing beyond the MRI",
    "Here are the two models side by side. The curves lie almost on top of each other. Over fifty cross-validation rounds on 384 people, MRI alone reached an AUC of about 0.64, and adding age gave the same, 0.635. On the held-out test set, which we used only once, adding age changed the AUC by just 0.002, and the statistical test says that is not a real difference, with p equal to 0.77. So age does not help. Our best guess why: the MRI features already show how old a brain looks. This sets the bar for FYP-II: if the brain age gap adds something, it has to beat MRI plus age, not just MRI.");
  image(s, "docs/figures/roc_curves.png", { x: MX, y: TOP + 0.05, w: 7.8, h: 4.9 }, "ROC curves of E1 and E2 on validation and on the test set");
  const rx = 8.9;
  card(s, rx, TOP + 0.1, W - MX - rx, 2.4);
  text(s, "Cross-validation AUC (384 people)", { x: rx + 0.3, y: TOP + 0.25, w: 3.7, h: 0.4, fontSize: 14, bold: true, color: NAVY });
  [["E1  MRI only", "0.639", BLUE], ["E2  MRI + age", "0.635", ORANGE]].forEach(([k, v, c], i) => {
    const y = TOP + 0.8 + i * 0.75;
    text(s, k, { x: rx + 0.3, y, w: 2.2, h: 0.6, fontSize: 16, color: INK, valign: "middle" });
    text(s, v, { x: rx + 2.4, y, w: 1.3, h: 0.6, fontFace: THEME.headFontFace, fontSize: 26, bold: true, color: c, align: "right", valign: "middle" });
  });
  text(s, "No gain from age", { x: rx, y: TOP + 2.75, w: W - MX - rx, h: 0.6, fontFace: THEME.headFontFace, fontSize: 26, bold: true, color: NAVY });
  text(s, "On the held-out test set (69 people, used once) the difference was +0.002, p = 0.77.",
    { x: rx, y: TOP + 3.4, w: W - MX - rx, h: 0.8, fontSize: 14, color: MUTED });
  text(s, "FYP-II: BAG has to beat E2, not just E1.", { x: rx, y: TOP + 4.45, w: W - MX - rx, h: 0.5, fontSize: 14, italic: true, color: MUTED });
}

// ------------------------------------------------------------------ 13. nested CV
{
  const s = content("Cross-validation AUC",
    "A single test set of 69 people gives a noisy score, so we also measured the models with nested cross-validation, without touching the test set again. We took the other 384 people, split them into five parts, trained on four and tested on the fifth, and repeated this ten times with different splits. That gives fifty scores instead of one, all tuned inside the training part. They average about 0.64. The test score sits inside the normal spread of these fifty scores: in about 28 percent of random groups the size of our test set, the score comes out as low or lower. Age still adds nothing. And the right panel shows that more training data keeps helping. The frozen test result stays our main result; cross-validation is the steadier estimate beside it.");
  image(s, "docs/figures/nested_cv.png", { x: MX, y: TOP + 0.05, w: 8.2, h: 3.6 }, "Nested cross-validation fold scores with the test result marked, and the learning curve");
  const rx = 9.2;
  stat(s, "0.64", "average AUC over 50 cross-validation rounds (E1, 384 people)", rx, TOP + 0.05, W - MX - rx, BLUE);
  stat(s, "0.55–0.73", "range of 95% of rounds; the test score falls inside it", rx, TOP + 1.95, W - MX - rx, ORANGE);
  const pts = [
    ["Age still adds nothing", "E2 beat E1 in only 32% of rounds"],
    ["More data helps", "0.56 with 77 people → 0.64 with 307"],
    ["Test stays the main result", "cross-validation supports it, never replaces it"],
  ];
  pts.forEach(([t, d], i) => {
    const x = MX + i * 4.1;
    badge(s, i + 1, x, TOP + 3.95, i === 2 ? ORANGE : BLUE, 0.45);
    text(s, t, { x: x + 0.6, y: TOP + 3.9, w: 3.4, h: 0.4, fontSize: 15, bold: true, color: NAVY });
    text(s, d, { x: x + 0.6, y: TOP + 4.3, w: 3.4, h: 0.5, fontSize: 13, color: MUTED });
  });
}

// ------------------------------------------------------------------ 14. honest + FYP-II
{
  const s = content("How we kept it honest, and what comes next",
    "A lot of published work in this area turned out to be inflated by mistakes like the same person appearing in training and test data. So we were strict. Every choice that could change a result was written down before we used it, 39 decisions so far. Splits are by person, and automated tests check that nobody leaks across. Each test set was used once, after the model was locked with file fingerprints, and the scripts refuse a second run. In FYP-II we add the brain age gap: E3 and E4, where E4 against E2 is the real answer to our question. Then an optional clinical model, explanations of what the models look at, and a check that their predicted risks are well calibrated.");
  text(s, "Kept honest", { x: MX, y: TOP + 0.05, w: 5.8, h: 0.45, fontSize: 20, bold: true, color: NAVY });
  const rules = [
    ["Rules first", "39 decisions written down before use"],
    ["Split by person", "nobody in both training and testing"],
    ["Test set used once", "models locked by file fingerprints first"],
    ["16 automated checks", "leakage, configs, statistics, test lock"],
  ];
  rules.forEach(([t, d], i) => {
    const y = TOP + 0.7 + i * 1.0;
    badge(s, i + 1, MX, y, BLUE, 0.5);
    text(s, t, { x: MX + 0.7, y: y - 0.05, w: 5.0, h: 0.4, fontSize: 16, bold: true, color: NAVY });
    text(s, d, { x: MX + 0.7, y: y + 0.35, w: 5.0, h: 0.4, fontSize: 14, color: MUTED });
  });
  const rx = 6.9;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: rx, y: TOP, w: W - MX - rx, h: 4.95, rectRadius: 0.12, fill: { color: NAVY }, line: { color: NAVY } });
  text(s, "FYP-II plan", { x: rx + 0.4, y: TOP + 0.25, w: 5, h: 0.45, fontSize: 20, bold: true, color: "FFFFFF" });
  const plan = [
    ["E3 and E4", "add the brain age gap; E4 vs E2 is the main answer"],
    ["E5 (optional)", "a few clinical variables"],
    ["Explainability", "which brain areas drive the predictions"],
    ["Calibration", "does a predicted 70% risk mean about 70%?"],
  ];
  plan.forEach(([t, d], i) => {
    const y = TOP + 0.95 + i * 0.95;
    badge(s, i + 1, rx + 0.4, y, ORANGE, 0.45);
    text(s, t, { x: rx + 1.05, y: y - 0.05, w: 4.6, h: 0.4, fontSize: 16, bold: true, color: "FFFFFF" });
    text(s, d, { x: rx + 1.05, y: y + 0.33, w: 4.6, h: 0.4, fontSize: 14, color: "C9D4EA" });
  });
}

// ------------------------------------------------------------------ 15. summary
{
  const s = pres.addSlide({ masterName: "DARK" });
  text(s, "What FYP-I showed", { x: MX + 0.2, y: 0.7, w: 9, h: 0.8, fontFace: THEME.headFontFace, fontSize: 36, bold: true, color: "FFFFFF" });
  const take = [
    ["3.57 yrs", "Our brain-age model is accurate for its training size"],
    ["+2.4 yrs", "People who progressed had older-looking brains"],
    ["+0.002", "Adding age to MRI did not help; FYP-II tests the brain age gap against this"],
  ];
  take.forEach(([v, l], i) => {
    const y = 1.85 + i * 1.3;
    text(s, v, { x: MX + 0.2, y, w: 2.9, h: 0.9, fontFace: THEME.headFontFace, fontSize: 36, bold: true, color: i === 1 ? "F2A07E" : "8FB6EE", valign: "middle" });
    text(s, l, { x: 3.8, y, w: 7.0, h: 0.9, fontSize: 20, color: "FFFFFF", valign: "middle" });
  });
  text(s, "Thank you. Questions?", { x: MX + 0.2, y: 5.85, w: 8, h: 0.7, fontFace: THEME.headFontFace, fontSize: 28, bold: true, color: "F2C9B8" });
  [[11.0, 1.0, 1.3, BLUE], [11.8, 2.5, 0.9, ORANGE], [10.8, 3.6, 0.6, "5B6B8C"]].forEach(([x, y, d, c]) =>
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: c }, line: { color: c } }));
  s.addNotes("To sum up. We built a brain-age model that is accurate for the amount of data we have. People with MCI who later developed dementia had brains that looked about two and a half years older. And adding age to the MRI did not improve prediction, which sets a clear bar for FYP-II: the brain age gap has to beat MRI plus age. Thank you, we're happy to take questions.");
}

// ------------------------------------------------------------------ write
(async () => {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  await pres.writeFile({ fileName: OUT });
  const skill = process.env.PPTX_SKILL_DIR;
  if (skill) {
    const { applyTheme } = require(path.join(skill, "scripts", "apply_theme.js"));
    await applyTheme(OUT, THEME);
  }
  console.log(`Saved ${path.relative(ROOT, OUT)}`);
})();
