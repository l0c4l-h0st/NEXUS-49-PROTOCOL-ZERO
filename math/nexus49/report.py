"""Math report from the generated files only (no hand-entered statistics).

Inputs : library/publish_files (index.json, lookUpTable_*_0.csv),
         library/lookup_tables/lookUpTableSegmented_*.csv (base/free split),
         library/forces/force_record_*.json (levels reached per book),
         library/stats_summary.json (Math SDK statistics),
         library/verify_report.json (verify_books.py), balance_summary.json.
Outputs: simulations/*.json (committed summaries) and
         documentation/04_RAPPORT_MATHEMATIQUE.md.

Usage (from math/nexus49): ../.venv/bin/python report.py
"""

import csv
import hashlib
import json
import os
from datetime import date
from fractions import Fraction

from game_config import GAME
from n49.config import LEVEL_NAMES, WINCAP, WINCAP_X

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
LIB = os.path.join(HERE, "library")
PUBLISH = os.path.join(LIB, "publish_files")
SIM_DIR = os.path.join(ROOT, "simulations")
REPORT = os.path.join(ROOT, "documentation", "04_RAPPORT_MATHEMATIQUE.md")

# Stake Engine limits (Approval guidelines > Math verification).
LIMITS = {
    "rtp_min": 0.960, "rtp_max": 0.967, "std_min_base": 0.6, "max_payout_critical": 1_000_000,
    "max_cost_critical": 50_000, "max_payout": 100_000, "max_cost": 5_000, "std": 60.0,
    "cvar": 700, "cvar_abs": 50_000, "prob5k": 0.05, "prob10k": 0.01, "prob25k": 0.005,
    "prob50k": 0.001, "prob100k": 0.0005, "etl40": 0.9, "etl10k": 0.8, "etl_sum": 1.5, "etl_abs": 10_000,
    "exposure": 50_000_000, "bet_cost": 500_000,
}
RANGES = [(0, 0), (0, 1), (1, 2), (2, 5), (5, 10), (10, 20), (20, 50), (50, 100), (100, 500),
          (500, 1_000), (1_000, 5_000), (5_000, 10_000), (10_000, 100_000), (100_000, None)]


def load(path):
    with open(path, encoding="UTF-8") as f:
        return json.load(f)


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 22), b""):
            h.update(chunk)
    return h.hexdigest()


def lut(name):
    with open(os.path.join(PUBLISH, f"lookUpTable_{name}_0.csv"), encoding="UTF-8") as f:
        return [(int(a), int(b), int(c)) for a, b, c in csv.reader(f)]


def segmented(name):
    out = {}
    with open(os.path.join(LIB, "lookup_tables", f"lookUpTableSegmented_{name}.csv"), encoding="UTF-8") as f:
        for row in csv.reader(f):
            out[int(row[0])] = (row[1], Fraction(row[2]), Fraction(row[3]))
    return out


def levels_reached(name):
    out = {}
    for rec in load(os.path.join(LIB, "forces", f"force_record_{name}.json")):
        keys = {k["name"]: k["value"] for k in rec["search"]}
        if "level" in keys and len(keys) == 1:
            out.setdefault(keys["level"], set()).update(rec["bookIds"])
    return out


def mode_stats(mode):
    rows = lut(mode.name)
    seg = segmented(mode.name)
    lv = levels_reached(mode.name)
    tw = sum(w for _, w, _ in rows)
    cost = Fraction(mode.cost).limit_denominator()
    rtp = Fraction(sum(w * p for _, w, p in rows), tw * 100) / cost
    base_part = sum(w * seg[i][1] for i, w, _ in rows) / tw / cost
    free_part = sum(w * seg[i][2] for i, w, _ in rows) / tw / cost
    hit = Fraction(sum(w for _, w, p in rows if p > 0), tw)
    dist = []
    for lo, hi in RANGES:
        if hi == 0:
            sel = [w for _, w, p in rows if p == 0]
        elif hi is None:
            sel = [w for _, w, p in rows if p >= lo * 100]
        else:
            sel = [w for _, w, p in rows if lo * 100 <= p < hi * 100 and p > 0]
        pw = Fraction(sum(sel), tw)
        dist.append({"range": [lo, hi], "probability": float(pw), "one_in": round(float(1 / pw), 1) if pw else None, "books": len(sel)})
    freq = {}
    for key in ("breach", "overclock", "collapse", "protocol"):
        ids = lv.get(key, set())
        pw = Fraction(sum(w for i, w, _ in rows if i in ids), tw)
        freq[key] = {"probability": float(pw), "one_in": round(float(1 / pw), 1) if pw else None}
    capped = Fraction(sum(w for _, w, p in rows if p >= WINCAP), tw)
    distinct = len({p for _, _, p in rows})
    return {
        "mode": mode.name, "cost": float(cost), "books": len(rows), "rtp": float(rtp),
        "rtp_exact": f"{rtp.numerator}/{rtp.denominator}",
        "rtp_base_game": float(base_part), "rtp_bonus": float(free_part),
        "hit_rate": float(hit), "hit_one_in": round(float(1 / hit), 2),
        "maxwin_probability": float(capped), "maxwin_one_in": round(float(1 / capped)) if capped else None,
        "distinct_payouts": distinct, "levels": freq, "distribution": dist,
    }


def pct(x, d=4):
    return f"{x * 100:.{d}f} %"


def one_in(x):
    return "—" if not x else f"1 / {x:,.0f}".replace(",", " ")


def prob(p):
    """Readable probability: a percentage from 1 %, otherwise 1 / N."""
    if not p:
        return "—"
    if p >= 0.01:
        return f"{p * 100:.2f} %"
    return one_in(1 / p)


def main():
    os.makedirs(SIM_DIR, exist_ok=True)
    sdk = load(os.path.join(LIB, "stats_summary.json"))
    bal = load(os.path.join(HERE, "balance_summary.json"))
    ver_path = os.path.join(LIB, "verify_report.json")
    ver = load(ver_path) if os.path.exists(ver_path) else {}
    index = load(os.path.join(PUBLISH, "index.json"))
    stats = {m.name: mode_stats(m) for m in GAME.modes}
    hashes = {fn: sha256(os.path.join(PUBLISH, fn)) for fn in sorted(os.listdir(PUBLISH))}

    for name, data in {
        "mode_statistics.json": stats, "sdk_stats_summary.json": sdk, "balance_summary.json": bal,
        "verify_report.json": ver, "index.json": index, "publish_sha256.json": hashes,
    }.items():
        with open(os.path.join(SIM_DIR, name), "w", encoding="UTF-8") as f:
            json.dump(data, f, indent=2)

    base_modes = [m for m in GAME.modes if not (m.buy_level or m.feature_spin)]
    worst = lambda key, norm=False: max(  # noqa: E731
        (sdk[m][key] for m in sdk), default=0)
    max_cost = max(m["cost"] for m in index["modes"])
    max_bet = LIMITS["exposure"] / WINCAP_X
    L = []
    w = L.append
    w("# 04 — Rapport mathématique")
    w("")
    w(f"> Généré automatiquement par `math/nexus49/report.py` le {date.today().isoformat()} à partir des fichiers publiés")
    w("> (tables de poids, statistiques du Math SDK, vérification indépendante). **Aucune valeur n'est saisie à la main.**")
    w("> Les données brutes sont dans `simulations/`.")
    w("")
    w("## 1. Méthode")
    w("")
    w("* **Moteur** : `math/nexus49/n49` (Python), un tour = liste complète d'événements, gains en centièmes de mise, entiers.")
    w("* **Génération** : Math SDK officiel Stake Engine (`run.py`), graine reproductible par tour.")
    w("  Chaque mode est découpé en *critères* : jeu de base sans déclenchement (`k0`), 3/4/5/6 scatters forcés (`k3`…`k6`),")
    w("  gain maximal (`wincap`, tables re-pondérées **sans changer les règles ni les valeurs possibles**, livre gardé seulement s'il")
    w("  atteint le plafond) ; achats de bonus : `bonus`, `wincap` et, pour `breach`, `bigwin` (mêmes tables re-pondérées, livre")
    w("  gardé seulement si le gain est dans [10 000× ; 100 000×[ : sans ce critère, la distribution naturelle de BREACH sautait")
    w("  de ~10 000× au gain max) ; tours spéciaux (`override`, `surge`) : `spin` (tour naturel) et `wincap` (5 scatters,")
    w("  tables re-pondérées, gardé seulement s'il atteint le plafond).")
    w("* **Pondération** (`balance.py`, remplace l'optimiseur du SDK) : poids d'un livre = P(critère) × 2^60 / N(critère).")
    w("  P(3/4/5 scatters) = probabilités naturelles des tables de scatters × un facteur unique résolu **en fractions exactes**")
    w("  pour un RTP de 96,699 % ; P(6 scatters) naturelle ; P(gain max) = valeur de conception ; pour les modes BOOST, P(6 scatters)")
    w("  est abaissée pour que la probabilité de PROTOCOL ZERO soit identique au mode 1× (BOOST ne l'augmente jamais).")
    w("  Achats (bonus et tours spéciaux) : **prix rond fixé par conception** ; le contenu du bonus ou du tour est réglé pour que")
    w("  son gain moyen soit juste sous prix × 96,699 %, puis P(gain max) est résolue en fractions exactes (elle doit rester entre")
    w("  1 / 10 000 000 et 1 / 5 000, sinon la génération échoue) ; P(`bigwin`) de `breach` = 1 / 40 000 (valeur de conception")
    w("  prolongeant la queue naturelle).")
    w("* **Contrôles** : RTP recalculé à partir des poids entiers publiés ; statistiques et tests de risque du SDK ;")
    w("  `verify_books.py` rejoue **chaque** livre (recalcul indépendant des grilles et des gains, cohérence table/livres,")
    w("  tailles de grille par niveau, contrats des critères).")
    w("")
    w("## 2. Synthèse par mode")
    w("")
    w("| Mode | Coût | Livres | RTP | dont jeu de base | dont bonus | Écart-type | Tours gagnants | Gain max (100 000×) |")
    w("|---|---|---|---|---|---|---|---|---|")
    for m in GAME.modes:
        s, k = stats[m.name], sdk[m.name]
        w(f"| `{m.name}` | {s['cost']:g}× | {s['books']:,} | {pct(s['rtp'])} | {pct(s['rtp_base_game'], 2)} | {pct(s['rtp_bonus'], 2)} | "
          f"{k['std']:.2f} | {pct(s['hit_rate'], 1)} | {one_in(s['maxwin_one_in'])} |".replace(",", " "))
    w("")
    w("RTP exacts (fractions des poids publiés) :")
    w("")
    for m in GAME.modes:
        w(f"* `{m.name}` : {stats[m.name]['rtp_exact']} = {stats[m.name]['rtp'] * 100:.6f} %")
    w("")
    w("## 3. Fréquence des bonus (par tour joué)")
    w("")
    w("Un tour est compté pour un niveau s'il y entre (déclenchement direct ou montée de niveau).")
    w("")
    w("| Mode | BREACH | OVERCLOCK | SYSTEM COLLAPSE | PROTOCOL ZERO |")
    w("|---|---|---|---|---|")
    for m in GAME.modes:
        f = stats[m.name]["levels"]
        w(f"| `{m.name}` | " + " | ".join(prob(f[k]["probability"]) for k in ("breach", "overclock", "collapse", "protocol")) + " |")
    w("")
    w("Les achats de bonus démarrent au niveau acheté (fréquence 1). Les tours spéciaux peuvent déclencher BREACH, OVERCLOCK ou")
    w("SYSTEM COLLAPSE (3 à 5 scatters). Aucun achat ne peut atteindre PROTOCOL ZERO.")
    w("")
    w("## 4. Distribution des gains (probabilité par tour, en × mise de base)")
    w("")
    head = ["Gain"] + [f"`{m.name}`" for m in GAME.modes]
    w("| " + " | ".join(head) + " |")
    w("|" + "---|" * len(head))
    for i, (lo, hi) in enumerate(RANGES):
        label = "0" if hi == 0 else (f"≥ {lo:,}".replace(",", " ") if hi is None else f"[{lo:g} ; {hi:g}[")
        cells = [prob(stats[m.name]["distribution"][i]["probability"]) for m in GAME.modes]
        w(f"| {label} | " + " | ".join(cells) + " |")
    w("")
    w("Nombre de montants de gain distincts publiés : " + ", ".join(f"`{m.name}` {stats[m.name]['distinct_payouts']:,}".replace(",", " ") for m in GAME.modes) + ".")
    w("")
    w("## 5. Critères de simulation")
    w("")
    w("| Mode | Critère | Livres | Gain moyen (×) | Probabilité publiée |")
    w("|---|---|---|---|---|")
    for m in GAME.modes:
        for c, v in sorted(bal[m.name]["criteria"].items()):
            w(f"| `{m.name}` | `{c}` | {v['books']:,} | {v['mean_x']:,} | {prob(v['probability'])} |".replace(",", " "))
    w("")
    w("## 6. Contrôles Stake Engine")
    w("")
    w("### Tests critiques")
    w("")
    rtps = [stats[m.name]["rtp"] for m in GAME.modes]
    base_std = min(sdk[m.name]["std"] for m in base_modes if stats[m.name]["cost"] == 1.0)
    w("| Test | Limite | Valeur | Résultat |")
    w("|---|---|---|---|")
    rows = [
        ("Mode le moins cher", "1,0×", f"{min(s['cost'] for s in stats.values()):g}×", min(s["cost"] for s in stats.values()) == 1.0),
        ("Écart-type des modes 1,0×", "≥ 0,6", f"min {base_std:.2f}", base_std >= LIMITS["std_min_base"]),
        ("RTP de chaque mode", "96,0 % – 96,7 %", f"{min(rtps) * 100:.4f} % – {max(rtps) * 100:.4f} %", LIMITS["rtp_min"] <= min(rtps) and max(rtps) <= LIMITS["rtp_max"]),
        ("Gain max", "≤ 1 000 000×", f"{WINCAP_X:,}×".replace(",", " "), WINCAP_X <= LIMITS["max_payout_critical"]),
        ("Coût max", "≤ 50 000×", f"{max_cost:g}×", max_cost <= LIMITS["max_cost_critical"]),
    ]
    for name, lim, val, ok in rows:
        w(f"| {name} | {lim} | {val} | {'OK' if ok else 'ÉCHEC'} |")
    w("")
    w("### Contrôles non critiques (pire valeur sur tous les modes, d'après `stats_summary.json` du SDK)")
    w("")
    w("| Contrôle | Limite | Pire valeur | Résultat |")
    w("|---|---|---|---|")
    checks = [
        ("Gain max", LIMITS["max_payout"], WINCAP_X),
        ("Coût max", LIMITS["max_cost"], max_cost),
        ("Écart-type", LIMITS["std"], worst("std")),
        ("CVaR par mise", LIMITS["cvar"], worst("cvar")),
        ("CVaR absolue", LIMITS["cvar_abs"], worst("cvar_abs")),
        ("P(≥ 5 000×)", LIMITS["prob5k"], worst("prob5k")),
        ("P(≥ 10 000×)", LIMITS["prob10k"], worst("prob10k")),
        ("P(≥ 25 000×)", LIMITS["prob25k"], worst("prob25k")),
        ("P(≥ 50 000×)", LIMITS["prob50k"], worst("prob50k")),
        ("P(≥ 100 000×)", LIMITS["prob100k"], worst("prob100k")),
        ("ETL > 40× (normalisé)", LIMITS["etl40"], worst("norm_etl40")),
        ("ETL > 10 000× (normalisé)", LIMITS["etl10k"], worst("norm_etl10k")),
        ("ETL somme", LIMITS["etl_sum"], worst("sum_etl")),
        ("ETL somme absolue", LIMITS["etl_abs"], worst("sum_etl_abs")),
    ]
    for name, lim, val in checks:
        w(f"| {name} | ≤ {lim:g} | {val:g} | {'OK' if val <= lim else 'dépassé'} |")
    w("")
    w(f"Exposition : gain max {WINCAP_X:,}× ⇒ mise de base max {max_bet:,.0f} $ ; coût du mode le plus cher à cette mise : "
      f"{max_cost * max_bet:,.0f} $ (limite {LIMITS['bet_cost']:,} $).".replace(",", " "))
    w("")
    w("Autres attentes : gain max plus fréquent que 1 / 10 000 000 dans chaque mode ; taux de tours gagnants des modes 1× "
      "bien plus fréquent que 1 / 50 (voir § 2) ; 100 000 simulations par mode.")
    w("")
    w("## 7. Vérification indépendante des livres")
    w("")
    if ver:
        w("| Mode | Livres publiés | Livres rejoués | Livres au gain max | Plus gros livre |")
        w("|---|---|---|---|---|")
        for m in GAME.modes:
            v = ver.get(m.name)
            if v:
                w(f"| `{m.name}` | {v['books']:,} | {v['verified']:,} | {v['capped']:,} | {v['largest_book_bytes'] / 1024:.0f} Kio |".replace(",", " "))
        w("")
        w("Pour chaque livre : recalcul des grilles à partir des événements, recalcul de chaque gain de cluster et de chaque "
          "multiplicateur, total égal au `payoutMultiplier` et à la table de poids, gains multiples de 0,1×, tailles de grille "
          "par niveau, respect des critères (achat de bonus → premier événement `bonusEnter` du niveau acheté ; tour spécial → "
          "DATA CORRUPTION puis SIGNAL OVERRIDE sur le premier révélé ; jamais PROTOCOL ZERO après un achat).")
    else:
        w("*Rapport de vérification absent : exécuter `verify_books.py`.*")
    w("")
    w("## 8. Empreintes des fichiers publiés (SHA-256)")
    w("")
    for fn, h in hashes.items():
        w(f"* `{fn}` : `{h}`")
    w("")
    w("## 9. Limites et points d'attention")
    w("")
    w("* 100 000 livres par mode : conforme à la fourchette recommandée (100 000 – 1 000 000). Une version candidate peut "
      "monter à 1 000 000 avec `run.py --sims 1000000` (plus de diversité ; fichiers plus lourds).")
    w("* Les gains max des modes 1× et BOOST proviennent tous de PROTOCOL ZERO (critère `wincap` = 6 scatters) : "
      "c'est voulu par la conception (le noyau est le seul niveau à multiplicateurs ×250/×500).")
    w("* Les statistiques de ce rapport décrivent les **tables publiées** ; le RTP théorique d'un tirage infini dans ces "
      "tables est exactement celui indiqué (fractions), sans erreur d'échantillonnage côté RGS.")
    with open(REPORT, "w", encoding="UTF-8") as f:
        f.write("\n".join(L) + "\n")
    print(f"wrote {REPORT}")
    print(f"wrote {SIM_DIR}/*.json")


if __name__ == "__main__":
    main()
