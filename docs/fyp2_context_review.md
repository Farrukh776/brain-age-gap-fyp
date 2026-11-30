# FYP-II context: review concerns 1 and 3 (not in the FYP-I report)

Internal note for the team, written 2026-12-01 (session 12). The team decided to keep concerns 1
and 3 out of the FYP-I report. They are recorded here so FYP-II starts from them. Only group-level
numbers; no subject rows.

## Concern 1: what the outcome label means (decision 37)

- **What we actually predict.** The label is "MCI to dementia within 36 months", from ADNI's
  DIAGNOSIS code, which records dementia without its cause. In the DXSUM table, 148 of 154
  progressors (96%) are recorded as due to AD; 6 have another cause (3 train, 1 val, 2 test).
  Cause columns: ADNI1 `DXAD` / `DXOTHDEM`; GO, 2 and 3 `DXDDUE` (1 = AD, 2 = other).
- **AD-only sensitivity analysis** (non-AD progressors removed, main labels stay primary):

  | | Main labels | AD-only |
  |---|---|---|
  | BAG, progressors minus stable (train + val) | +2.40 y, g 0.68, p 1e-9 | +2.29 y [1.56, 3.04], g 0.65, p 7e-9 |
  | Test LR AUC, E1 / E2 | 0.576 / 0.578 | 0.586 / 0.588 (67 subjects) |
  | Test E2 - E1 (DeLong) | +0.0019, p 0.77 | +0.0020, p 0.77 |

  Conclusions unchanged. Both non-AD test progressors were false negatives.
- **For FYP-II:** run E3-E5 with both label versions (main primary, AD-only as sensitivity),
  fixed in advance. If a supervisor or examiner asks, the honest wording is "progression to
  dementia within 36 months (96% recorded as due to AD)".
- **Code:** `src/cohort/dementia_cause.py`, `src/brain_age/bag_stats.py --ad-only`,
  `src/progression/sensitivity_ad_only.py`.

## Concern 3: reproducibility

Full details: `docs/REPRODUCIBILITY.md`. Summary:

- A clean clone with a fresh environment reproduced every output from the stored preprocessed
  scans onwards byte for byte (E1 random forest only up to 2.2e-16 rounding; no reported number
  changes). Frozen models reproduced their validation predictions.
- Re-preprocessing 20 random scans from raw DICOMs: 17 identical, 3 slightly different
  (correlation 0.994-0.999), because ITK's affine registration depends on the thread count.
  **The stored preprocessed scans are the reference copy**; keep them in the university Drive.
- Check any copy with `python -m src.utils.fingerprint` (add `--scans` for the scans).
- **For FYP-II:** after each new result, add its key files to `configs/fingerprints.yaml`. If
  new scans are preprocessed, fix the thread count (for example 1) and record it, so the new
  scans are reproducible bit for bit.
