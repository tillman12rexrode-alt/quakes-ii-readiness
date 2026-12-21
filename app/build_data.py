"""Build app/data.js for the Quakes II Analysis Hub.

Usage (from the repo root):  python app/build_data.py
Pulls public data from the American Soccer Analysis API (cached in app/cache/),
joins it with the readiness scores in data/next_pro_2026_scored.csv and writes app/data.js.
"""
import json, os, sys, time, urllib.request, pandas as pd, numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE)
CACHE=os.path.join(HERE,"cache"); os.makedirs(CACHE,exist_ok=True)
RAW=RAW2=CACHE; OUT=os.path.join(HERE,"data.js")
API="https://app.americansocceranalysis.com/api/v1"
T="Oa5wDy8q14"  # San Jose Earthquakes II
def fetch(path, fname):
    fp=os.path.join(CACHE,fname)
    if not os.path.exists(fp):
        for i in range(4):
            try:
                with urllib.request.urlopen(API+path,timeout=120) as r: json.dump(json.load(r),open(fp,"w")); break
            except Exception as e: print("retry",path,e); time.sleep(4)
    return fp
for lgn in ["mlsnp","mls"]:
    fetch(f"/{lgn}/players",f"{lgn}_players.json"); fetch(f"/{lgn}/teams",f"{lgn}_teams.json")
for s in range(2022,2027):
    fetch(f"/mls/players/xgoals?season_name={s}",f"mls_xgoals_{s}.json")
    for ep in ["xgoals","xpass","goals-added"]: fetch(f"/mlsnp/players/{ep}?season_name={s}",f"mlsnp_{ep}_{s}.json")
for s in [2025,2026]:
    for ep in ["xgoals","goals-added","xpass"]:
        fetch(f"/mlsnp/players/{ep}?season_name={s}&split_by_games=true&team_id={T}",f"sj_{ep}_games_{s}.json")
        fetch(f"/mlsnp/teams/{ep}?season_name={s}",f"teams_{ep}_{s}.json")
    fetch(f"/mlsnp/games?season_name={s}",f"games_{s}.json")
L=lambda p: json.load(open(p))
S=2026
np_teams={t["team_id"]:t for t in L(f"{RAW}/mlsnp_teams.json")}
mls_teams={t["team_id"]:t for t in L(f"{RAW}/mls_teams.json")}
bio=pd.DataFrame(L(f"{RAW}/mlsnp_players.json")).set_index("player_id")
mbio=pd.DataFrame(L(f"{RAW}/mls_players.json")).set_index("player_id")
ACT=["Passing","Receiving","Dribbling","Shooting","Interrupting","Fouling"]
def gplus_df(rows, extra=()):
    out=[]
    for r in rows:
        d={k:r[k] for k in ("player_id","minutes_played","general_position")+tuple(extra) if k in r}
        d["team_id"]=r["team_id"] if not isinstance(r["team_id"],list) else r["team_id"][-1]
        for a in r["data"]: d["g_"+a["action_type"].lower()]=a["goals_added_above_avg"]
        out.append(d)
    df=pd.DataFrame(out); gc=[c for c in df if c.startswith("g_")]; df[gc]=df[gc].fillna(0); df["g_total"]=df[gc].sum(axis=1); return df
def tid(t): return t[-1] if isinstance(t,list) else t
def season_table(league,s):
    xg=pd.DataFrame(L(f"{RAW}/{league}_xgoals_{s}.json")) if league=="mls" else pd.DataFrame(L(f"{RAW}/mlsnp_xgoals_{s}.json"))
    xg["team_id"]=xg.team_id.map(tid)
    if league=="mlsnp":
        xp=pd.DataFrame(L(f"{RAW}/mlsnp_xpass_{s}.json"))[["player_id","attempted_passes","pass_completion_percentage","xpass_completion_percentage","passes_completed_over_expected_p100","share_team_touches","count_games"]]
        g=gplus_df(L(f"{RAW}/mlsnp_goals-added_{s}.json")).drop(columns=["minutes_played","general_position","team_id"])
        xg=xg.merge(xp,on="player_id",how="left").merge(g,on="player_id",how="left")
    return xg
# ---- league 2026 season table and per-90 metrics
lg=season_table("mlsnp",S)
METRICS={ # key: (label, column or fn, per90?)
 "goals":("Goals",lambda d:d.goals,True),"xg":("xG",lambda d:d.xgoals,True),"shots":("Shots",lambda d:d.shots,True),
 "xa":("xA",lambda d:d.xassists,True),"kp":("Key passes",lambda d:d.key_passes,True),
 "g_total":("Goals added",lambda d:d.g_total,True),"g_passing":("g+ passing",lambda d:d.g_passing,True),
 "g_receiving":("g+ receiving",lambda d:d.g_receiving,True),"g_dribbling":("g+ dribbling",lambda d:d.g_dribbling,True),
 "g_shooting":("g+ shooting",lambda d:d.g_shooting,True),"g_interrupting":("g+ defending",lambda d:d.g_interrupting,True),
 "pass_pct":("Pass completion %",lambda d:d.pass_completion_percentage*100,False),
 "pcoe":("Passing over expected",lambda d:d.passes_completed_over_expected_p100,False),
 "touch":("Share of team touches %",lambda d:d.share_team_touches*100,False)}
for k,(lab,f,p90) in METRICS.items():
    v=f(lg).astype(float); lg["m_"+k]=v/lg.minutes_played*90 if p90 else v
qual=lg[lg.minutes_played>=450]
posavg_league=qual.groupby("general_position")[[ "m_"+k for k in METRICS]].mean()
sjq=qual[qual.team_id==T]
posavg_team=sjq.groupby("general_position")[[ "m_"+k for k in METRICS]].mean()
# ---- per match
games={}
for s in [2025,2026]:
    for g in L(f"{RAW2}/games_{s}.json"): games[g["game_id"]]=g
def matches(s):
    xg=pd.DataFrame(L(f"{RAW2}/sj_xgoals_games_{s}.json"))
    xp=pd.DataFrame(L(f"{RAW2}/sj_xpass_games_{s}.json"))[["player_id","game_id","pass_completion_percentage","attempted_passes"]]
    g=gplus_df(L(f"{RAW2}/sj_goals-added_games_{s}.json"),extra=("game_id",))[["player_id","game_id","g_total"]]
    m=xg.merge(xp,on=["player_id","game_id"],how="left").merge(g,on=["player_id","game_id"],how="left")
    m["season"]=s; return m
M=pd.concat([matches(2025),matches(2026)],ignore_index=True)
def ginfo(gid):
    g=games[gid]; home=g["home_team_id"]==T; opp=g["away_team_id"] if home else g["home_team_id"]
    gf,ga=(g["home_score"],g["away_score"]) if home else (g["away_score"],g["home_score"])
    return dict(date=g["date_time_utc"][:10],opp=np_teams.get(opp,{}).get("team_short_name",opp),opp_abbr=np_teams.get(opp,{}).get("team_abbreviation",""),home=home,gf=gf,ga=ga)
M=M[M.game_id.isin(games)]
info=pd.DataFrame([dict(game_id=k,**ginfo(k)) for k in M.game_id.unique()])
M=M.merge(info,on="game_id").sort_values("date")
# ---- model scores
sc=pd.read_csv(os.path.join(ROOT,"data","next_pro_2026_scored.csv")).set_index("player_id")
# age-peer percentiles: each player vs 2026 NEXT Pro outfield players (450+ min) within one year of his age
pool=sc[(sc.season==S)].copy() if "season" in sc else sc.copy()
pool["mpg"]=pool.minutes_played/pool.count_games
def agepeer(pid):
    if pid not in pool.index: return None
    r=pool.loc[pid]; r=r.iloc[0] if isinstance(r,pd.DataFrame) else r
    pp=pool[(pool.age-r.age).abs()<=1]
    return dict(g_pct_age=round((pp.gplus_total_p90<r.gplus_total_p90).mean()*100),mpg_pct_age=round((pp.mpg<r.mpg).mean()*100),
                score_pct_age=round((pp.p_perf<r.p_perf).mean()*100),peers=len(pp))
# ---- career
career={}
for s in range(2022,2027):
    for lgname in ["mlsnp","mls"]:
        t=season_table(lgname,s)
        if lgname=="mls":
            ga=gplus_df(L(f"{RAW}/mls_xgoals_{s}.json")) if False else None
        for _,r in t.iterrows():
            tm=(np_teams if lgname=="mlsnp" else mls_teams).get(r.team_id,{})
            career.setdefault(r.player_id,[]).append(dict(season=s,league="MLS NEXT Pro" if lgname=="mlsnp" else "MLS",team=tm.get("team_short_name",""),abbr=tm.get("team_abbreviation",""),
              min=int(r.minutes_played),goals=int(r.goals),assists=int(r.primary_assists),xg=round(float(r.xgoals),2),xa=round(float(r.xassists),2),
              gp=None if lgname=="mls" or pd.isna(r.get("g_total",np.nan)) else round(float(r.g_total),2)))
# ---- build players
names=pd.concat([bio.player_name,mbio.player_name]); names=names[~names.index.duplicated()]
lg['player_name']=lg.player_id.map(names)
sj=lg[lg.team_id==T].copy()
def pct(series,val):
    s=series.dropna(); return None if len(s)<5 or pd.isna(val) else int(round((s<val).mean()*100))
players=[]
for _,r in sj.sort_values("minutes_played",ascending=False).iterrows():
    pid=r.player_id; b=bio.loc[pid] if pid in bio.index else (mbio.loc[pid] if pid in mbio.index else None)
    pos=r.general_position; peers=qual[qual.general_position==pos]
    met={}
    for k,(lab,_,_) in METRICS.items():
        v=r["m_"+k]; met[k]=dict(v=None if pd.isna(v) else round(float(v),3),
            pct=pct(peers["m_"+k],v), lg=None if pos not in posavg_league.index else round(float(posavg_league.loc[pos,"m_"+k]),3),
            tm=None if pos not in posavg_team.index else round(float(posavg_team.loc[pos,"m_"+k]),3))
    pm=M[(M.player_id==pid)]
    mlist=[dict(date=x.date,season=int(x.season),opp=x.opp,home=bool(x.home),score=f"{x.gf}-{x.ga}",res="W" if x.gf>x.ga else ("L" if x.gf<x.ga else "D"),
        min=int(x.minutes_played),goals=int(x.goals),ast=int(x.primary_assists),xg=round(float(x.xgoals),2),xa=round(float(x.xassists),2),
        shots=int(x.shots),sot=int(x.shots_on_target),kp=int(x.key_passes),gp=None if pd.isna(x.g_total) else round(float(x.g_total),3),
        passpct=None if pd.isna(x.pass_completion_percentage) else round(float(x.pass_completion_percentage)*100,1)) for x in pm.itertuples()]
    age=None
    if b is not None and isinstance(b.get("birth_date"),str):
        age=round((pd.Timestamp("2026-07-01")-pd.Timestamp(b["birth_date"])).days/365.25,1)
    ht=None
    if b is not None and not pd.isna(b.get("height_ft",np.nan)): ht=f"{int(b['height_ft'])}'{int(b['height_in']) if not pd.isna(b.get('height_in',np.nan)) else 0}\""
    s_=sc.loc[pid] if pid in sc.index else None
    if isinstance(s_,pd.DataFrame): s_=s_.iloc[0]
    yv=agepeer(pid)
    players.append(dict(id=pid,name=r.player_name,pos=pos,age=age,birth=None if b is None else b.get("birth_date"),nat=None if b is None else b.get("nationality"),height=ht,
        weight=None if b is None or pd.isna(b.get("weight_lb",np.nan)) else int(b["weight_lb"]),
        min=int(r.minutes_played),games=int(r.count_games) if not pd.isna(r.count_games) else len(mlist),goals=int(r.goals),ast=int(r.primary_assists),
        xg=round(float(r.xgoals),2),xa=round(float(r.xassists),2),shots=int(r.shots),sot=int(r.shots_on_target),
        gp=round(float(r.g_total),2) if not pd.isna(r.g_total) else None,
        gp_actions={a.lower():round(float(r["g_"+a.lower()]),3) for a in ACT if "g_"+a.lower() in r and not pd.isna(r["g_"+a.lower()])},
        mls_min=int(s_["mls_min"]) if s_ is not None else 0,
        ready=None if s_ is None else dict(p=round(float(s_.p_ready),3),lo=round(float(s_.p_lo),3),hi=round(float(s_.p_hi),3),perf=round(float(s_.p_perf),3)),
        agepeer=None if yv is None else dict(gp=yv["g_pct_age"],mpg=yv["mpg_pct_age"],score=yv["score_pct_age"],n=yv["peers"]),
        enough=bool(r.minutes_played>=450),
        metrics=met,matches=mlist,career=sorted(career.get(pid,[]),key=lambda c:(c["season"],c["league"]))))
# ---- team
tx={s:{t["team_id"]:t for t in L(f"{RAW2}/teams_xgoals_{s}.json")} for s in [2025,2026]}
tg={}
for t in L(f"{RAW2}/teams_goals-added_{S}.json"):
    tg[t["team_id"]]={a["action_type"].lower():(a["goals_added_for"]-a["goals_added_against"]) for a in t["data"]}
tdf=pd.DataFrame(tx[S].values())
for c in ["points","goals_for","goals_against","xgoals_for","xgoals_against","shots_for","shots_against"]: tdf[c+"_pg"]=tdf[c]/tdf.count_games
def rank(col,asc=False): tdf["r_"+col]=tdf[col].rank(ascending=asc,method="min").astype(int)
for c in ["points_pg","goals_for_pg","xgoals_for_pg","shots_for_pg"]: rank(c)
for c in ["goals_against_pg","xgoals_against_pg","shots_against_pg"]: rank(c,True)
me=tdf[tdf.team_id==T].iloc[0]
team_cards={k:dict(v=round(float(me[k]),2),lg=round(float(tdf[k].mean()),2),rank=int(me["r_"+k]),of=len(tdf)) for k in ["points_pg","goals_for_pg","goals_against_pg","xgoals_for_pg","xgoals_against_pg","shots_for_pg","shots_against_pg"]}
gpt={a:dict(v=round(tg[T].get(a,0),2),lg=round(float(np.mean([tg[k].get(a,0) for k in tg])),2)) for a in ["passing","receiving","dribbling","shooting","interrupting","fouling","claiming","shotstopping"] if a in tg[T]}
sjg=[g for g in games.values() if g["season_name"]==str(S) and T in (g["home_team_id"],g["away_team_id"])]
rec={"W":0,"D":0,"L":0}; form=[]
for g in sorted(sjg,key=lambda g:g["date_time_utc"]):
    i=ginfo(g["game_id"]); r_="W" if i["gf"]>i["ga"] else ("L" if i["gf"]<i["ga"] else "D"); rec[r_]+=1; form.append(dict(date=i["date"],opp=i["opp"],home=i["home"],score=f'{i["gf"]}-{i["ga"]}',res=r_))
data=dict(meta=dict(season=S,team="San Jose Earthquakes II",league="MLS NEXT Pro",source="American Soccer Analysis (public API)",built=pd.Timestamp.now().strftime("%Y-%m-%d")),
  metrics={k:v[0] for k,v in METRICS.items()},
  team=dict(record=rec,games=int(me.count_games),gf=int(me.goals_for),ga=int(me.goals_against),xgf=round(float(me.xgoals_for),1),xga=round(float(me.xgoals_against),1),points=int(me.points),
            cards=team_cards,gplus=gpt,results=form,
            table=[dict(team=np_teams[t].get("team_short_name"),pts=int(x["points"]),gp=int(x["count_games"]),xgd=round(x["xgoal_difference"],1),me=t==T) for t,x in sorted(tx[S].items(),key=lambda kv:-kv[1]["points"]/kv[1]["count_games"]) if t in np_teams]),
  model=dict(auc=0.873,auc2=0.829,base=0.088),
  players=players)
js=json.dumps(data,separators=(",",":"),default=lambda o: None if (isinstance(o,float) and np.isnan(o)) else (o.item() if hasattr(o,"item") else str(o)))
open(OUT,"w").write("window.DATA="+js+";")
print("players",len(players),"bytes",len(js))
print(data["team"]["record"],data["team"]["cards"]["points_pg"],data["team"]["gplus"])
print([ (p["name"],p["pos"],len(p["matches"]),p["ready"] is not None) for p in players][:40])
