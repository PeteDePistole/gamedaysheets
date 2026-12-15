#!/usr/bin/env python3
"""Tarkistaa bills-data.json-tiedoston rakenteen (docs/data-schema.md).

Käyttö: python3 scripts/check_data.py [polku]   (oletus: bills-data.json repon juuressa)
Palauttaa koodin 1, jos löytyy virheitä. Varoitukset eivät kaada tarkistusta.
"""
import json
import re
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
path = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "bills-data.json"
errors, warnings = [], []


def err(msg):
    errors.append(msg)


def need(obj, keys, where):
    for k in keys:
        if obj.get(k) in (None, "", []):
            err(f"{where}: puuttuu {k}")


try:
    d = json.loads(path.read_text(encoding="utf-8"))
except Exception as e:  # noqa: BLE001
    print(f"VIRHE: {path} ei ole kelvollista JSONia: {e}")
    sys.exit(1)

# meta, team, next
meta = d.get("meta") or {}
need(meta, ["updated", "status", "changes"], "meta")
try:
    datetime.fromisoformat(str(meta.get("updated")))
except ValueError:
    err(f"meta.updated ei ole ISO 8601 -aika: {meta.get('updated')!r}")
need(d.get("team") or {}, ["name", "abbr", "division", "coach", "season", "record", "ppg", "papg"], "team")
if d.get("next"):
    need(d["next"], ["week", "opp", "title", "when"], "next")

# games
games = d.get("games") or []
if not games:
    err("games on tyhjä")
wks = [g.get("wk") for g in games]
if wks != sorted(wks):
    err(f"games ei ole viikkojärjestyksessä: {wks}")
if len(set(wks)) != len(wks):
    err("games sisältää saman viikon kahdesti")
upcoming = [g for g in games if g.get("upcoming")]
if len(upcoming) > 1:
    err(f"useampi seuraava ottelu (upcoming): {[g['wk'] for g in upcoming]}")
for g in games:
    w = f"games vk {g.get('wk')}"
    if not isinstance(g.get("wk"), int):
        err(f"{w}: wk ei ole luku")
    if g.get("bye"):
        continue
    if not g.get("opp"):
        err(f"{w}: puuttuu opp")
    if g.get("upcoming"):
        need(g, ["label", "head", "preview"], w)
        if str(g.get("head", "")).lower().startswith("ennakko"):
            warnings.append(f"{w}: head alkaa sanalla Ennakko (sivu näyttää sen jo)")
    elif g.get("future"):
        need(g, ["label", "when"], w)
    else:
        if not isinstance(g.get("pf"), int) or not isinstance(g.get("pa"), int):
            err(f"{w}: pelatulta ottelulta puuttuu pf/pa luvuina")
        need(g, ["head", "recap"], w)
    if g.get("rd") and g["rd"] not in ("WC", "DIV", "AFC", "SB"):
        err(f"{w}: tuntematon rd {g['rd']!r}")
if d.get("next") and upcoming and d["next"].get("week") != upcoming[0].get("wk"):
    warnings.append(f"next.week {d['next'].get('week')} ≠ seuraavan ottelun viikko {upcoming[0].get('wk')}")

# players
PLAYER = ["n", "name", "pos", "role", "age", "ht", "wt", "exp", "col", "career", "st"]
HT = re.compile(r"^\d'\d{1,2}$")


def check_person(p, where):
    need(p, [k for k in PLAYER if k != "exp"], where)
    if p.get("exp") is None:
        err(f"{where}: puuttuu exp")
    if p.get("ht") and not HT.match(str(p["ht"])):
        err(f"{where}: ht ei ole muotoa 6'2: {p['ht']!r}")
    st = p.get("st") or []
    if st and not (3 <= len(st) <= 4):
        warnings.append(f"{where}: st-tilastoja {len(st)} (tavoite 3–4)")
    for c in p.get("career") or []:
        if not {"t", "y"} <= set(c):
            err(f"{where}: career-rivi ilman t/y: {c}")


players = d.get("players") or []
for u in ("off", "def", "st"):
    if not any(p.get("u") == u for p in players):
        err(f"players: ei yhtään pelaajaa yksikössä {u}")
seen = set()
for p in players:
    where = f"players {p.get('u')} #{p.get('n')} {p.get('name')}"
    check_person(p, where)
    if p.get("u") not in ("off", "def", "st"):
        err(f"{where}: tuntematon u")
    for k in ("x", "y"):
        if not isinstance(p.get(k), (int, float)) or not 0 <= p[k] <= 100:
            err(f"{where}: {k} ei ole luku väliltä 0–100")
    key = (p.get("u"), p.get("n"))
    if key in seen:
        err(f"{where}: sama numero kahdesti samassa yksikössä")
    seen.add(key)

# Medallions overlap if two players of a unit are under 10 units apart horizontally and
# under 16 units apart vertically (see index.html layout()).
for u in ("off", "def", "st"):
    ps = [p for p in players if p.get("u") == u and p.get("pos") != "KR/PR"]
    for i, a in enumerate(ps):
        for b in ps[i + 1:]:
            if abs(a["x"] - b["x"]) < 9.99 and abs(a["y"] - b["y"]) < 16:
                err(f"players {u}: {a['name']} ja {b['name']} ovat liian lähekkäin (merkit menevät päällekkäin)")

# bench
bench = d.get("bench") or {}
for u, lst in bench.items():
    for b in lst:
        where = f"bench {u} #{b.get('n') if isinstance(b, dict) else b}"
        if not isinstance(b, dict):
            err(f"{where}: varapelaajan pitää olla objekti")
            continue
        check_person(b, where)
        if not b.get("desc"):
            err(f"{where}: puuttuu desc")

for k in ("leaders", "kpis", "trivia", "sources"):
    if not d.get(k):
        err(f"puuttuu {k}")

for w in warnings:
    print("Varoitus:", w)
for e in errors:
    print("VIRHE:", e)
print(f"{path.name}: {len(errors)} virhettä, {len(warnings)} varoitusta "
      f"({len(games)} ottelua, {len(players)} aloittajaa, {sum(len(v) for v in bench.values())} varapelaajaa)")
sys.exit(1 if errors else 0)
