# FYP-I Roadmap

Tick items as they are completed. Steps are done in order.

## Step 1: ADNI access
- [x] ADNI access granted
- [x] All three members can log in to the IDA (or access arranged via supervisor)
      (2026-12-01: Anfas and Asher confirmed)

## Step 2: Repository
- [x] GitHub repo created (public, see decision 3), starter files pushed
- [x] Teammates and supervisor added as collaborators
- [x] Every member has cloned and pushed one test branch

## Step 3: Environment
- [x] Conda environment `fyp` works on all machines (Farrukh: 2026-11-13; Anfas, Asher: 2026-12-01)
- [x] Storage location for scans decided (see decision 6)
- [x] GPU access confirmed
      (2026-11-28: resolved through Google Colab, decisions 28 and 29; lab GPU not needed)

## Step 4: Cohort and splits
- [x] Clinical tables downloaded (diagnosis, demographics, MMSE, registry, data dictionary;
      ADNIMERGE skipped, it is now an R package only)
- [ ] `docs/cohort_definition.md` filled in and agreed with supervisor
      (filled in 2026-11-14, decisions 7 to 12; supervisor review pending)
- [x] Brain-age cohort (CN) table built
- [x] Progression cohort (MCI) table built with progressor / stable labels
- [x] Subject-level 70/15/15 splits saved for both cohorts
- [x] Verified no subject overlaps between cohorts or splits
- [x] Class balance and exclusion counts reported (in `docs/cohort_definition.md`)

## Step 5: MRI preprocessing
- [x] Baseline T1 scans downloaded for both cohorts (1,401 of 1,401, checked 2026-11-16)
- [x] Preprocessing tool chosen and recorded in `decisions.md` (decision 13)
- [x] Pilot on 10 scans, visually checked
- [x] Full batch run (1,401 baseline scans, every scan checked by eye, 2026-11-16)
- [x] Failures and parameters logged in `docs/preprocessing_log.md` (1,393 of 1,401 subjects usable)
- [x] Later CN training visits (1,110 scans) downloaded, preprocessed and checked by eye
      (2026-11-18: 1,101 usable; brain-age training set 1,758 scans)
- [x] Final check of every scan before modelling (2026-11-22: 21 tilted scans fixed or removed,
      4 duplicate enrolments removed; 1,388 subjects, 2,489 scans; decisions 20 and 21)

## Step 6 preparation
- [x] Feature source for the SVR / ridge baseline decided: own image features (decision 19)
- [x] Registration template figure for the report (`docs/figures/mni_template.png`)

## Step 6: Brain-age model
- [x] Features extracted for CN subjects (2026-11-23: 4 mm voxels, 29,520 per scan, all 2,489
      scans incl. MCI; decision 22)
- [x] Baseline (SVR / ridge) trained; MAE, RMSE, correlation on validation
      (2026-11-23: ridge, val MAE 3.79, RMSE 4.88, r 0.71; decision 24)
- [x] 3D CNN data loader tested on 20 scans (2026-11-23: `src/brain_age/data.py`, 2 mm input
      80 x 96 x 80, flip + shift augmentation on train only; all checks passed)
- [x] 3D CNN trained; MAE, RMSE, correlation on validation
      (2026-11-23: run cnn-1 on Colab, val MAE 3.45, RMSE 4.33, r 0.79; beats ridge 3.79)
- [x] Age-bias plot; correction fitted on training set only
      (2026-11-27: linear, on out-of-fold training predictions; 5 fold CNNs; validation gap slope
      -0.37 -> +0.01; decision 30)
- [x] Final model chosen on validation, reported once on test
      (2026-11-27: 5-fold CNN average, decision 31; test MAE 3.57, RMSE 4.57, r 0.74)

## Step 7: BAG computation
- [x] Brain age predicted for every MCI subject
      (2026-11-27: 453 subjects, frozen model of decision 31, `predict.py --set mci`)
- [x] Bias correction applied
      (training-fitted; MCI corrected BAG mean +2.52, CN test +0.15; slope vs age -0.02)
- [x] BAG table saved (ID, age, predicted age, BAG, label)
      (`src/brain_age/bag_table.py`; local `outputs/brain_age/bag/bag_table.csv`)
- [x] BAG distribution: progressors vs stable, with statistical test
      (2026-11-27: MCI train + val, 384; corrected BAG +4.15 vs +1.75, difference +2.40 y
      [1.65, 3.17], Hedges' g 0.68, Welch p 1e-9; decision 32. Repeat on all 453 after E1-E5)

## Step 8: E1 (MRI only)
- [x] MRI feature table for MCI cohort
      (2026-11-28: 4 mm voxels of decision 22, 453 subjects x 29,520; decision 33;
      `src/features/mci_features.py`, local `data/features/mci_voxels_4mm.npy`)
- [x] Logistic regression + one tree model, 5-fold CV on train
      (2026-11-28: `src/progression/train.py`, run e1-2; CV AUC LR 0.634, RF 0.614)
- [x] Validation metrics logged in `docs/experiment_log.md`
      (LR val ROC-AUC 0.684 [0.547, 0.813], PR-AUC 0.556; RF 0.540)

## Step 9: E2 (MRI + age)
- [x] Same pipeline, splits and seeds as E1, plus age
      (2026-11-28: run e2-1, same folds as E1, fingerprint a8899313259f)
- [x] Validation metrics logged
      (LR val ROC-AUC 0.685 [0.548, 0.813] vs E1 0.684; RF 0.565 vs 0.540)
- [x] Both pipelines frozen, then evaluated on test
      (frozen 2026-11-28, decision 36; MCI test used once: LR AUC E1 0.576, E2 0.578)
- [x] E2 vs E1 comparison (DeLong or bootstrap) with confidence intervals
      (LR difference +0.002, DeLong 95% CI [-0.011, +0.014], p 0.77: no evidence age adds)

- [x] Review concern 1, labels: AD-only sensitivity analysis (6 non-AD progressors excluded) and
      outcome renamed "dementia within 36 months (96% due to AD)" (decision 37; session 12)
      (2026-11-30: analysis done, conclusions unchanged: BAG +2.29 y, p 7e-9; test E2 - E1
      +0.002, p 0.77. 2026-12-01: team chose to keep concerns 1 and 3 out of the FYP-I report;
      recorded for FYP-II in `docs/fyp2_context_review.md`)
- [x] Review concern 2, low test AUC: nested repeated CV, learning curve, class-imbalance and
      feature checks on the 384 non-test MCI subjects (decision 38; session 12)
      (2026-11-30: nested CV AUC 0.639, SD 0.052; 27.6% of test-sized subsets score <= 0.576,
      so the test result is consistent with sampling variation; E2 - E1 -0.004; learning curve
      still rising; class weights make no difference. 2026-12-01: added to report 6.2.4 with Figure 9)
- [x] Review concern 3, reproducibility: clean-clone rerun, identical-output check, preprocessing
      spot check, `docs/REPRODUCIBILITY.md` with output fingerprints (session 12)
      (2026-11-30: everything from the stored scans onwards identical in a clean clone + fresh
      env; 17 of 20 re-preprocessed scans identical, 3 differ slightly (registration threading);
      `python -m src.utils.fingerprint`)

## Step 10: FYP-I deliverables
- [ ] Report: literature review, cohort flow diagram, preprocessing, brain age, BAG, E1/E2
      (2026-11-28: full draft on the FYP-I Final Report template, 40 pages, local
      `outputs/report/FYP-I_Report.docx`; built by `src/report/build_report.js`; 2026-12-01: shortened
      to 32 pages, concern 2 added (6.2.4), FYP-I tasks divided per member (7.2); needs supervisor
      approval, submission date, and the team's check of roles and timeline)
- [ ] FYP-II plan (E3-E5, XAI, calibration)
      (2026-12-01: drafted in report 7.4; FYP-II context in `docs/fyp2_context_review.md`;
      needs supervisor agreement)
- [ ] Presentation slides
