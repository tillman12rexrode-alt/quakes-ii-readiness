# Quakes II First-Team Readiness Model

**Which MLS NEXT Pro stats predict a player breaking into MLS, and how ready is the 2026 San Jose Earthquakes II squad?**

Tillman Rexrode, Economics and Statistics, UC Santa Cruz. Independent analysis using public data.

**Live app:** https://tillman12rexrode-alt.github.io/quakes-ii-readiness/



## Summary
- **Data:** 4,874 MLS NEXT Pro player-seasons (2022 to 2026) from the American Soccer Analysis public API, covering xG, xPass and Goals Added (g+), joined to MLS minutes.
- **Outcome:** 500+ MLS minutes the following season.
- **Model:** regularized logistic regression, tested leave-one-season-out, with 300 bootstrap refits for uncertainty.
- **Result:** advanced stats add signal on top of age and playing time (AUC 0.859 to 0.873). The finding holds with a two-year outcome (0.804 to 0.829).
- **Stats that matter most:** minutes per game, total goals added per 90, and share of team touches.
- **Quakes II as a pathway:** 8th of 29 NEXT Pro clubs, with 8 of 69 players reaching 500+ MLS minutes the following season (11.6% vs 8.8% league).

## Run it
```
pip install -r requirements.txt
jupyter notebook Quakes_II_Readiness.ipynb
```
The notebook pulls fresh data from the API itself. `data/` holds a snapshot as of December 2026.
