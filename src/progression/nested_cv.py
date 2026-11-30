"""Nested repeated CV and supporting checks for the low E1/E2 test AUC (decision 38).

    python -m src.progression.nested_cv                  # full run (10 repeats)
    python -m src.progression.nested_cv --repeats 1      # quick timing / code check

MCI train + validation subjects only (384); the MCI test subjects are dropped on loading and
never read. The frozen models and the test result (decision 36) are not touched.

For every repeat r (outer seed 42 + r) and outer stratified fold, inside the outer training part:
inner stratified 5-fold CV (seed 42) over the decision 33 logistic-regression grid (voxel scaling
-> PCA -> standardised scores [+ standardised age] -> L2 logistic regression), PCA sizes larger
than the smallest inner training part allows dropped; best mean inner ROC-AUC is refitted on the
outer training part and scored on the outer held-out part. Variants (same folds for all):
  E1      balanced class weights (as the frozen model)                  -> (a), (c), (d)
  E2      balanced, + age                                               -> (a)
  E1_unw  no class weights                                              -> (c)
  E1_f25 / f50 / f75   E1 on a stratified 25 / 50 / 75% subsample of the outer training part,
          scored on the full outer held-out part                        -> (b)
One PCA fit serves E1, E2 and E1_unw (E2 only appends age after PCA, as in pipeline.Features).

Writes (local only) <out_dir>/folds.csv (one row per repeat x fold x variant), per_k.csv,
oof.csv (out-of-fold probabilities per repeat; subject-level, never committed) and summary.json.
Prints summary numbers only.
"""
import argparse
import json
import time
from pathlib import Path

import numpy as np
import pandas as pd
import yaml
from sklearn.decomposition import PCA
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.model_selection import StratifiedKFold
from sklearn.preprocessing import StandardScaler

from src.progression.train import git_commit


# ---------------------------------------------------------------- data

def load(base: dict):
    paths = base["paths"]
    index = pd.read_csv(paths["features_index"])
    X = np.load(paths["features"], mmap_mode="r")
    cohort = pd.read_csv(paths["cohort_table"])[["RID", "BL_PHASE", "age", "label"]]
    splits = pd.read_csv(paths["splits"]).rename(columns={"split": "split_table"})
    t = (index.reset_index().merge(cohort, on="RID", how="left", validate="one_to_one")
         .merge(splits, on="RID", how="left", validate="one_to_one"))
    if (t["split"] != t["split_table"]).any() or t[["age", "label"]].isna().any().any():
        raise SystemExit("feature index, cohort and splits disagree")
    t = t[t["split"].isin(["train", "val"])].reset_index(drop=True)   # test never read
    return dict(rid=t["RID"].to_numpy(), phase=t["BL_PHASE"].to_numpy(),
                X=np.asarray(X[t["index"].to_numpy()], dtype=np.float32),
                age=t["age"].to_numpy(dtype=float).reshape(-1, 1),
                y=t["label"].to_numpy(dtype=int))


# ---------------------------------------------------------------- features

class Scores:
    """Same steps as pipeline.Features, but returns all k_max scores and age once, so one fit
    serves every k and both E1 and E2."""

    def __init__(self, k_max: int, seed: int):
        self.k_max, self.seed = k_max, seed

    def fit(self, X, age):
        self.vox = StandardScaler().fit(X)
        self.pca = PCA(n_components=self.k_max, svd_solver="randomized",
                       random_state=self.seed).fit(self.vox.transform(X))
        self.score_scale = StandardScaler().fit(self.pca.transform(self.vox.transform(X)))
        self.age_scale = StandardScaler().fit(age)
        return self

    def transform(self, X, age):
        return (self.score_scale.transform(self.pca.transform(self.vox.transform(X))),
                self.age_scale.transform(age))


def design(S, A, k: int, use_age: bool):
    return np.hstack([S[:, :k], A]) if use_age else S[:, :k]


def fit_lr(Z, y, C: float, weighted: bool):
    return LogisticRegression(C=C, class_weight="balanced" if weighted else None,
                              max_iter=10000).fit(Z, y)


# ---------------------------------------------------------------- one nested fit

def nested_fit(X, age, y, X_out, age_out, variants: dict, grid: dict, n_inner: int, seed: int):
    """Tune each variant by inner CV on (X, age, y), refit, predict the outer held-out part.
    variants: name -> (use_age, weighted). Returns {name: dict(k, C, inner_auc, prob, per_k)}."""
    inner = list(StratifiedKFold(n_inner, shuffle=True, random_state=seed).split(X, y))
    n_min = min(len(fit) for fit, _ in inner)
    ks = [k for k in grid["pca_components"] if k <= n_min - 1]
    Cs = grid["logistic_regression"]["C"]
    auc = {v: np.zeros((len(ks), len(Cs))) for v in variants}
    for fit, held in inner:
        sc = Scores(max(ks), seed).fit(X[fit], age[fit])
        S_f, A_f = sc.transform(X[fit], age[fit])
        S_h, A_h = sc.transform(X[held], age[held])
        for v, (use_age, weighted) in variants.items():
            for i, k in enumerate(ks):
                for j, C in enumerate(Cs):
                    m = fit_lr(design(S_f, A_f, k, use_age), y[fit], C, weighted)
                    p = m.predict_proba(design(S_h, A_h, k, use_age))[:, 1]
                    auc[v][i, j] += roc_auc_score(y[held], p) / n_inner

    sc = Scores(max(ks), seed).fit(X, age)
    S, A = sc.transform(X, age)
    S_o, A_o = sc.transform(X_out, age_out)
    out = {}
    for v, (use_age, weighted) in variants.items():
        i, j = np.unravel_index(np.argmax(auc[v]), auc[v].shape)
        k, C = ks[i], Cs[j]
        m = fit_lr(design(S, A, k, use_age), y, C, weighted)
        res = dict(k=k, C=C, inner_auc=float(auc[v][i, j]),
                   prob=m.predict_proba(design(S_o, A_o, k, use_age))[:, 1], per_k={})
        if v == "E1":   # (d) each PCA size at its own inner-best C (descriptive)
            for ii, kk in enumerate(ks):
                cc = Cs[int(np.argmax(auc[v][ii]))]
                mm = fit_lr(design(S, A, kk, use_age), y, cc, weighted)
                res["per_k"][kk] = mm.predict_proba(design(S_o, A_o, kk, use_age))[:, 1]
        out[v] = res
    return out


# ---------------------------------------------------------------- summaries

def pct(x, q):
    return [float(v) for v in np.percentile(x, q)]


def summarise(folds: pd.DataFrame, per_k: pd.DataFrame, oof: pd.DataFrame, d: dict,
              cfg: dict, chance_rate: float) -> dict:
    s = {"n_subjects": int(len(d["y"])), "n_progressors": int(d["y"].sum()),
         "prevalence": chance_rate, "repeats": int(folds["repeat"].nunique()),
         "outer_folds": cfg["outer_folds"], "git_commit": git_commit(), "decision": 38,
         "variants": {}}
    for v, g in folds.groupby("variant"):
        s["variants"][v] = dict(
            auc_mean=float(g["auc"].mean()), auc_sd=float(g["auc"].std()),
            auc_p2_5_97_5=pct(g["auc"], [2.5, 97.5]),
            pr_auc_mean=float(g["pr_auc"].mean()), pr_auc_sd=float(g["pr_auc"].std()),
            repeat_mean_auc_range=[float(x) for x in
                                   g.groupby("repeat")["auc"].mean().agg(["min", "max"])],
            n_train_mean=float(g["n_train"].mean()),
            chosen_k=g["k"].value_counts().sort_index().to_dict(),
            chosen_C=g["C"].value_counts().sort_index().to_dict())
    # (a) paired E2 - E1 per outer fold
    w = folds.pivot_table(index=["repeat", "fold"], columns="variant", values="auc")
    diff = w["E2"] - w["E1"]
    s["E2_minus_E1"] = dict(mean=float(diff.mean()), sd=float(diff.std()),
                            p2_5_97_5=pct(diff, [2.5, 97.5]),
                            share_above_0=float((diff > 0).mean()))
    # (a) chance check on test-sized subsets of each repeat's out-of-fold predictions
    cc = cfg["chance_check"]
    rng = np.random.default_rng(cfg["seed"])
    y = d["y"]
    pos, neg = np.where(y == 1)[0], np.where(y == 0)[0]
    aucs, pooled = [], {}
    for r, g in oof.groupby("repeat"):
        p = g.set_index("RID").loc[d["rid"], "E1"].to_numpy()
        pooled[int(r)] = float(roc_auc_score(y, p))
        for _ in range(cc["subsets_per_repeat"]):
            i = np.concatenate([rng.choice(neg, cc["n_stable"], replace=False),
                                rng.choice(pos, cc["n_progressors"], replace=False)])
            aucs.append(roc_auc_score(y[i], p[i]))
    aucs = np.array(aucs)
    share = float((aucs <= cc["test_auc_e1"]).mean())
    s["chance_check"] = dict(
        n_subsets=int(len(aucs)), subset_auc_mean=float(aucs.mean()),
        subset_auc_p2_5_97_5=pct(aucs, [2.5, 97.5]), test_auc_e1=cc["test_auc_e1"],
        share_at_or_below_test=share,
        reading=("consistent with sampling variation" if share >= cc["threshold_share"]
                 else "unusually low"),
        pooled_oof_auc_by_repeat=pooled)
    # (d) AUC per PCA size, and errors by phase / age tertile (mean E1 OOF over repeats)
    s["per_k_auc"] = {int(k): dict(mean=float(g["auc"].mean()), sd=float(g["auc"].std()),
                                   n_folds=int(len(g)))
                      for k, g in per_k.groupby("k")}
    mean_p = oof.groupby("RID")["E1"].mean().loc[d["rid"]].to_numpy()
    tert = pd.qcut(d["age"].ravel(), 3, labels=["young", "middle", "old"])
    groups = {}
    for name, labels in [("phase", d["phase"]), ("age_tertile", np.asarray(tert))]:
        for g in pd.unique(labels):
            m = labels == g
            yy = y[m]
            e = dict(n=int(m.sum()), progressors=int(yy.sum()))
            if yy.sum() >= 5 and (len(yy) - yy.sum()) >= 5:
                e["auc"] = float(roc_auc_score(yy, mean_p[m]))
            if name == "age_tertile":
                e["age_range"] = [float(d["age"][m].min()), float(d["age"][m].max())]
            groups.setdefault(name, {})[str(g)] = e
    s["groups"] = groups
    return s


# ---------------------------------------------------------------- main

def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--config", default="configs/nested_cv.yaml")
    parser.add_argument("--repeats", type=int, help="override (quick check only)")
    args = parser.parse_args()
    cfg = yaml.safe_load(open(args.config))
    base = yaml.safe_load(open(cfg["base_config"]))
    seed, repeats = cfg["seed"], args.repeats or cfg["repeats"]
    out = Path(cfg["out_dir"])
    out.mkdir(parents=True, exist_ok=True)

    d = load(base)
    X, age, y = d["X"], d["age"], d["y"]
    print(f"MCI train + validation: {len(y)} subjects ({y.sum()} progressors); "
          f"{X.shape[1]} voxel features; test not loaded. {repeats} repeats x "
          f"{cfg['outer_folds']} outer x {cfg['inner_folds']} inner folds.")

    full = {"E1": (False, True), "E2": (True, True), "E1_unw": (False, False)}
    rows, krows, oof_rows = [], [], []
    t0 = time.time()
    for r in range(repeats):
        outer = StratifiedKFold(cfg["outer_folds"], shuffle=True, random_state=seed + r)
        oof = {v: np.full(len(y), np.nan) for v in ("E1", "E2")}
        for f, (tr, te) in enumerate(outer.split(X, y)):
            jobs = [(1.0, tr, full)]
            for frac in cfg["fractions"]:
                if frac < 1.0:
                    rng = np.random.default_rng([seed, r, f, int(frac * 100)])
                    sub = np.concatenate([rng.choice(tr[y[tr] == c],
                                                     int(round(frac * (y[tr] == c).sum())),
                                                     replace=False) for c in (0, 1)])
                    jobs.append((frac, np.sort(sub), {f"E1_f{int(frac * 100)}": (False, True)}))
            for frac, idx, variants in jobs:
                res = nested_fit(X[idx], age[idx], y[idx], X[te], age[te], variants,
                                 base["grid"], cfg["inner_folds"], seed)
                for v, rr in res.items():
                    rows.append(dict(repeat=r, fold=f, variant=v, fraction=frac,
                                     n_train=len(idx), k=rr["k"], C=rr["C"],
                                     inner_auc=rr["inner_auc"],
                                     auc=roc_auc_score(y[te], rr["prob"]),
                                     pr_auc=average_precision_score(y[te], rr["prob"])))
                    if v in oof:
                        oof[v][te] = rr["prob"]
                    for kk, pk in rr["per_k"].items():
                        krows.append(dict(repeat=r, fold=f, k=kk, auc=roc_auc_score(y[te], pk)))
        oof_rows.append(pd.DataFrame({"repeat": r, "RID": d["rid"], "label": y,
                                      "E1": oof["E1"], "E2": oof["E2"]}))
        done = pd.DataFrame(rows)
        e = done[(done["repeat"] == r)].groupby("variant")["auc"].mean()
        print(f"  repeat {r + 1}/{repeats} done ({time.time() - t0:.0f} s): mean outer AUC "
              + ", ".join(f"{v} {a:.3f}" for v, a in e.items()), flush=True)

    folds, per_k, oof = pd.DataFrame(rows), pd.DataFrame(krows), pd.concat(oof_rows)
    folds.to_csv(out / "folds.csv", index=False)
    per_k.to_csv(out / "per_k.csv", index=False)
    oof.to_csv(out / "oof.csv", index=False)
    s = summarise(folds, per_k, oof, d, cfg, float(y.mean()))
    s["runtime_s"] = round(time.time() - t0)
    json.dump(s, open(out / "summary.json", "w"), indent=2)

    print(f"\nPrevalence (chance PR-AUC) {s['prevalence']:.3f}")
    for v, r in s["variants"].items():
        print(f"{v:8s} n_train {r['n_train_mean']:.0f}: AUC {r['auc_mean']:.3f} (SD "
              f"{r['auc_sd']:.3f}, 95% of folds {r['auc_p2_5_97_5'][0]:.3f}-"
              f"{r['auc_p2_5_97_5'][1]:.3f}); PR-AUC {r['pr_auc_mean']:.3f}; k {r['chosen_k']}")
    e = s["E2_minus_E1"]
    print(f"E2 - E1 per fold: mean {e['mean']:+.4f} (95% of folds {e['p2_5_97_5'][0]:+.4f} to "
          f"{e['p2_5_97_5'][1]:+.4f}), above 0 in {100 * e['share_above_0']:.0f}% of folds")
    c = s["chance_check"]
    print(f"Chance check: {c['n_subsets']} test-sized subsets, AUC mean {c['subset_auc_mean']:.3f} "
          f"[{c['subset_auc_p2_5_97_5'][0]:.3f}, {c['subset_auc_p2_5_97_5'][1]:.3f}]; "
          f"{100 * c['share_at_or_below_test']:.1f}% at or below the test AUC "
          f"{c['test_auc_e1']} -> {c['reading']}")
    print("AUC per PCA size:", {k: round(v["mean"], 3) for k, v in s["per_k_auc"].items()})
    for name, g in s["groups"].items():
        print(f"{name}:", {k: (v["n"], v["progressors"], round(v.get("auc", float("nan")), 3))
                           for k, v in g.items()})
    print(f"Saved to {out} ({s['runtime_s']} s)")


if __name__ == "__main__":
    main()
