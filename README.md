# Quakes II First-Team Readiness Model

**Which MLS NEXT Pro stats predict a player breaking into MLS, and how ready is the 2026 San Jose Earthquakes II squad?**

Tillman Rexrode, Economics and Statistics, UC Santa Cruz. Independent analysis using public data, not affiliated with the club.

**Live app:** https://tillman12rexrode-alt.github.io/quakes-ii-readiness/

## Quakes II Analysis Hub
An interactive scouting app for the 2026 Quakes II squad (in `app/`).
The app opens behind a simple password screen.
- **Team view:** record and league ranks, a position filter (DEF/MID/ATT or a single position), first-team readiness ranking, league ranking by position, results (last 5/10/20/season), where the team gains and loses value, squad leaders, age vs minutes profile, league table.
- **Roster view:** for every player:
  - **Overview:** league rank at his position, position score, readiness, age-group rank, key stats for the position, strengths and areas to improve, percentile radar, snapshot vs the Quakes first team.
  - **Report:** a printable scouting report with a "what is holding him back" analysis, performance vs expected (goals vs xG, assists vs xA, passing vs expected), gap to the first team and development priorities.
  - **vs First Team:** comparison with the San Jose Earthquakes MLS regulars at his position (900+ minutes) and his closest statistical match.
  - Comparison vs Quakes II and league averages, recent form (last 5/20/season), progress chart, shooting profile, career stats.

**How the league ranking works:** each position is judged on the five stats that matter most for it (for example, a striker on xG, goals, shots, g+ receiving and total g+). The position score is his average league percentile on those five, and players are ranked against every NEXT Pro player at the same position with 450+ minutes.

**How "what is holding him back" works:** the stats-only readiness model is refit on 2022 to 2025 (`data/next_pro_history_2022_2025.csv`). For each stat, the player's value is raised to the average of players at his position who went on to earn 500+ MLS minutes, and the model is re-run. The stats whose gaps raise his score the most are the ones holding him back.

Open `app/index.html` in a browser, or use the live link above. To refresh the data, run `python app/build_data.py`. Player photos are optional: add `app/assets/players/<player_id>.jpg`.

The written model report is in `report/index.html`.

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
