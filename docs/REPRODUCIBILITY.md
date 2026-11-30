# Reproducibility check (FYP-I, review concern 3)

Done 2026-11-30 (session 12) on commit `cd6d835`. Question: can someone else take the repository
and the ADNI data and get exactly the files our reported results come from?

## How it was checked

1. **Clean copy.** The repository was cloned into a new folder (`D:/fyp-repro`), with nothing
   from the working copy except what a teammate would also need:
   - read-only links to the raw ADNI tables and scans (`data/raw`) and to the stored
     preprocessed scans (`data/processed`);
   - the records of human or GPU work that cannot be recomputed: the by-eye QC verdicts
     (`scan_qc_final.csv`, `visual_review.csv`, `qc_metrics.csv`), the frozen CNN fold weights and
     their training records, the brain-age correction, and the one-time test-set predictions
     (CN and MCI; the test sets are never run twice).
   Everything else (`data/tables`, `data/features`, `outputs/`) started empty.
2. **Clean environment.** A new conda environment (`fyp-repro`, Python 3.11.18 from conda-forge,
   since the default Anaconda channels need their terms accepted) with `pip install -r
   requirements.txt`. All pinned packages installed at the pinned versions (torch 2.15.0+cpu,
   scikit-learn 1.9.1, numpy 2.4.6, pandas 3.1.1, SimpleITK 2.5.7). Only unpinned helper packages
   (notebook, web and font tools) differed; none is used for computing results.
3. **Tests.** `python -m pytest` in the clean copy: 16 passed (the 6 data tests after the
   tables were rebuilt).
4. **Rerun.** Every deterministic step of the README "Reproducing FYP-I" section, in order, then
   a file-by-file comparison with the original (SHA-256; where a hash differed, the largest
   numerical difference).
5. **Preprocessing spot check.** 20 scans chosen at random (seed 42) from those preprocessed
   in the standard run (multi-start retries excluded), re-preprocessed from the raw DICOMs with
   the same settings and 3 workers, and compared voxel by voxel with the stored scans.

## Results

| Step | Files | Result |
|---|---|---|
| Cohorts, splits, CN training scans, dementia cause | 6 tables | **identical** |
| Voxel features (2,489 scans) and MCI feature table | 5 files | **identical** |
| Brain-age predictions with the frozen CNN (validation, 453 MCI) | predictions + reports | **identical** |
| BAG table and BAG statistics (main and AD-only) | 3 files | **identical** |
| E1 / E2 training: CV tables, logistic regression models (primary), E2 random forest | 5 files | **identical** (model files have the frozen hashes of decision 36) |
| E1 random forest model, out-of-fold and validation predictions | 5 files | equal up to floating-point rounding (largest difference 2.2e-16); no reported number changes |
| Frozen models reproduce their validation predictions (`evaluate --set val`) | | **passed** (largest difference 2.8e-08) |
| AD-only rescoring (decision 37), validation and test | 2 files | **identical** |
| Nested CV (decision 38): fold results, AUC per PCA size, out-of-fold predictions | 3 files | **identical** (summary differs only in commit and run time) |
| Preprocessing, 20 scans from raw DICOMs | 20 scans | 17 **identical**; 3 differ slightly (see below) |

Files that record the git commit or run time (`metrics.json`, `summary.json`) differ only in those
fields.

## Known limits

- **Preprocessing is not bit-for-bit reproducible from raw scans for every scan.** 3 of 20 scans
  came out slightly different (correlation with the stored scan 0.994-0.999; template QC score
  within 0.001), from a small difference in the affine registration. Re-running them gives the
  same result every time on this laptop, in both environments, so it is not random. But the
  result changes with the number of threads (1, 2, 4 and 8 threads each gave a different scan),
  and none matched the stored files; the conditions of the original runs could not be recreated
  exactly. ITK's multi-threaded registration is known to depend on threading. **The stored
  preprocessed scans are therefore the reference copy**: every result is computed from them, and
  from them onwards everything reproduces exactly. They are fingerprinted (below) and kept in the
  university Drive folder.
- **The random forest** trains trees in parallel; its file and predictions can differ in the
  last bit. It is the secondary model and no reported value changes. The clean-copy evaluation
  used the frozen file, as the hash lock requires.
- **Not rerun:** the 3D CNN training (GPU, Colab; the frozen weights reproduce their predictions
  exactly), the ridge / SVR baseline, the by-eye QC, and the two test-set runs (each allowed
  once; their saved predictions were reused and rescored).

## How a teammate checks their copy

With the data and outputs in place (README), run:

```
python -m src.utils.fingerprint            # 30 key files, about 10 s
python -m src.utils.fingerprint --scans    # also the 2,489 preprocessed scans, a few minutes
```

It compares SHA-256 fingerprints with `configs/fingerprints.yaml` and prints OK / DIFFERENT per
file. The scans are checked as one combined fingerprint over the sorted list of
"image ID : file hash", so no ID is stored in the repository. Both commands printed "all
identical" on the original copy and on the clean copy.
