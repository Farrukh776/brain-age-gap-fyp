"""AD-only sensitivity analysis for E1 / E2 (decision 37), from saved predictions only.

    python -m src.progression.sensitivity_ad_only

No model is loaded, retrained or rerun, and no cut-off changes: the frozen models' saved
validation and test predictions (outputs/progression/test/<set>_predictions.csv, written by
evaluate.py under decision 36) are rescored without the progressors whose converting visit
records a non-AD cause (data/tables/mci_dementia_cause.csv, from src.cohort.dementia_cause).
Before that, the full-set metrics are recomputed from the same files and must equal the saved
<set>_metrics.json, which checks that this script scores exactly as evaluate.py did.
Writes <out_dir>/<set>_metrics_ad_only.json (local only). Prints summary numbers only.
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd
import yaml
from scipy.stats import norm
from sklearn.metrics import average_precision_score

from src.progression.evaluate import delong, delong_ci, paired_bootstrap_diff
from src.progression.train import bootstrap_ci, threshold_metrics

CAUSE = Path("data/tables/mci_dementia_cause.csv")


def score(pred: pd.DataFrame, saved: dict, cfg: dict) -> dict:
    seed, alpha, n_boot = cfg["seed"], cfg["alpha"], cfg["bootstrap_iterations"]
    models = [cfg["primary_model"]] + cfg["secondary_models"]
    y = pred["label"].to_numpy(dtype=int)
    res = dict(n=int(len(y)), n_progressors=int(y.sum()), experiments={}, comparisons={})
    for exp in cfg["experiments"]:
        for m in models:
            p = pred[f"{exp}_{m}"].to_numpy()
            cut = saved["experiments"][exp][m]["cutoff"]
            auc, cov = delong(y, p[None, :])
            res["experiments"].setdefault(exp, {})[m] = dict(
                roc_auc=float(auc[0]), roc_auc_ci_delong=delong_ci(auc[0], cov[0, 0], alpha),
                pr_auc=float(average_precision_score(y, p)),
                pr_auc_ci=bootstrap_ci(y, p, average_precision_score, n_boot, seed),
                cutoff=cut, **threshold_metrics(y, p, cut))
    a, b = cfg["comparison"]
    zc = norm.ppf(1 - alpha / 2)
    for m in models:
        pa, pb = pred[f"{a}_{m}"].to_numpy(), pred[f"{b}_{m}"].to_numpy()
        aucs, cov = delong(y, np.vstack([pa, pb]))
        diff = float(aucs[0] - aucs[1])
        var = float(cov[0, 0] + cov[1, 1] - 2 * cov[0, 1])
        z = diff / np.sqrt(var) if var > 0 else 0.0
        res["comparisons"][f"{a}_vs_{b}/{m}"] = dict(
            primary=(m == cfg["primary_model"]), auc_diff=diff,
            delong_ci=[diff - zc * np.sqrt(var), diff + zc * np.sqrt(var)],
            delong_z=float(z), delong_p=float(2 * norm.sf(abs(z))),
            bootstrap_ci=paired_bootstrap_diff(y, pa, pb, n_boot, seed))
    return res


def same(a, b) -> bool:
    if isinstance(a, dict):
        return all(same(a[k], b[k]) for k in a)
    if isinstance(a, (list, tuple)):
        return len(a) == len(b) and all(same(x, y) for x, y in zip(a, b))
    if isinstance(a, float):
        return abs(a - b) < 1e-9
    return a == b


def main() -> None:
    cfg = yaml.safe_load(open("configs/progression_test.yaml"))
    out = Path(cfg["out_dir"])
    cause = pd.read_csv(CAUSE)
    non_ad = set(cause.loc[cause["non_ad"] == 1, "RID"])
    for s in ["val", "test"]:
        pred = pd.read_csv(out / f"{s}_predictions.csv")
        saved = json.load(open(out / f"{s}_metrics.json"))
        assert set(pred["RID"]) <= set(cause["RID"]), "a subject has no cause entry"
        full = score(pred, saved, cfg)
        for key in ["experiments", "comparisons"]:
            if not same(full[key], saved[key]):
                raise SystemExit(f"{s}: rescoring the saved predictions does not match {s}_metrics.json")
        drop = pred["RID"].isin(non_ad)
        assert (pred.loc[drop, "label"] == 1).all()
        res = score(pred[~drop].reset_index(drop=True), saved, cfg)
        res.update(set=s, decision=37, dropped_non_ad=int(drop.sum()),
                   source=f"{s}_predictions.csv (frozen models, decision 36)")
        json.dump(res, open(out / f"{s}_metrics_ad_only.json", "w"), indent=2)

        print(f"\n{s}: full set reproduced from saved predictions. AD-only: dropped "
              f"{drop.sum()}, {res['n']} subjects, {res['n_progressors']} progressors")
        for exp, ms in res["experiments"].items():
            for m, r in ms.items():
                f = saved["experiments"][exp][m]
                print(f"  {exp} {m}: ROC-AUC {r['roc_auc']:.3f} [{r['roc_auc_ci_delong'][0]:.3f}, "
                      f"{r['roc_auc_ci_delong'][1]:.3f}] (full {f['roc_auc']:.3f}), PR-AUC "
                      f"{r['pr_auc']:.3f} (full {f['pr_auc']:.3f}), sens {r['sensitivity']:.3f}, "
                      f"spec {r['specificity']:.3f}")
        for k, c in res["comparisons"].items():
            f = saved["comparisons"][k]
            print(f"  {k}{' (PRIMARY)' if c['primary'] else ''}: diff {c['auc_diff']:+.4f} DeLong "
                  f"[{c['delong_ci'][0]:+.4f}, {c['delong_ci'][1]:+.4f}] p {c['delong_p']:.3f}; "
                  f"bootstrap [{c['bootstrap_ci'][0]:+.4f}, {c['bootstrap_ci'][1]:+.4f}] "
                  f"(full {f['auc_diff']:+.4f}, p {f['delong_p']:.3f})")


if __name__ == "__main__":
    main()
