"""Recorded cause of dementia for each MCI progressor (decision 37, AD-only sensitivity analysis).

Run from the repo root:  python -m src.cohort.dementia_cause

For every progressor in data/tables/mci_splits.csv, takes the converting visit (the first
diagnosis visit within the window with DIAGNOSIS = 3, dated exactly as in build_cohorts.py) and
reads the cause recorded in DXSUM:
  ADNI1:          DXOTHDEM = 1 -> other cause; otherwise AD (DXAD)
  ADNIGO, 2, 3:   DXDDUE = 2  -> other etiology; DXDDUE = 1 -> due to AD
A missing cause code is kept as AD-coded (counted as "not recorded"). The labels themselves are
not changed (decision 9). Writes data/tables/mci_dementia_cause.csv (local only: RID, non_ad)
and prints counts only, no subject rows.
"""
from pathlib import Path

import pandas as pd
import yaml

from src.cohort.build_cohorts import CONFIG, DEMENTIA, load_diagnoses


def cause_of(visit: pd.Series) -> str:
    if visit["PHASE"] == "ADNI1":
        if visit["DXOTHDEM"] == 1:
            return "other"
        return "ad" if visit["DXAD"] == 1 else "not_recorded"
    if visit["DXDDUE"] == 2:
        return "other"
    return "ad" if visit["DXDDUE"] == 1 else "not_recorded"


def main() -> None:
    cfg = yaml.safe_load(CONFIG.read_text())
    tables = Path(cfg["paths"]["out_dir"])
    window = cfg["progression"]["window_months"]
    splits = pd.read_csv(tables / "mci_splits.csv")
    labels = pd.read_csv(tables / "mci_cohort.csv")[["RID", "label"]]
    subj = splits.merge(labels, on="RID", how="left", validate="one_to_one")
    assert subj["label"].notna().all(), "a split subject is missing from mci_cohort.csv"

    dx = load_diagnoses(Path(cfg["paths"]["raw_tables"]))
    conv = dx[(dx["DIAGNOSIS"] == DEMENTIA) & (dx["MONTHS"] <= window)]
    conv = conv[conv["RID"].isin(subj.loc[subj["label"] == 1, "RID"])]
    conv = conv.sort_values(["RID", "EXAMDATE"]).drop_duplicates("RID")
    cause = conv.set_index("RID").apply(cause_of, axis=1)

    progressors = subj[subj["label"] == 1]
    assert set(cause.index) == set(progressors["RID"]), "a progressor has no converting visit"
    subj["cause"] = subj["RID"].map(cause).fillna("stable")
    subj["non_ad"] = (subj["cause"] == "other").astype(int)

    print(f"subjects {len(subj)}, progressors {len(progressors)}")
    print("cause at converting visit:", subj.loc[subj["label"] == 1, "cause"].value_counts().to_dict())
    print("non-AD progressors by split:",
          subj[subj["non_ad"] == 1]["split"].value_counts().to_dict())
    out = tables / "mci_dementia_cause.csv"
    subj[["RID", "non_ad"]].to_csv(out, index=False)
    print("written:", out)


if __name__ == "__main__":
    main()
