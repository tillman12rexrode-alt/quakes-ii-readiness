# Quakes II First-Team Readiness Model

**Which MLS NEXT Pro stats predict a player breaking into MLS, and how ready is the 2026 San Jose Earthquakes II squad?**

Tillman Rexrode, Economics and Statistics, UC Santa Cruz. Independent analysis using public data, not affiliated with the club.

**Interactive report:** https://claude.ai/artifact/7MKBqWjujrWmAByCe3Bop9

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

## Limitations
Coaching decisions and roster depth drive promotions, and the model can't see them. About 170 breakthroughs is a small sample. MLS NEXT academy matches have no public advanced stats. Goalkeepers are excluded.
