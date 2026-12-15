"""atis.guru의 RKSS D-ATIS 원문을 받아 wx/atis.json에 저장합니다.
atis.guru는 자바스크립트(Blazor)로 화면을 그리므로 헤드리스 크롬(Playwright)으로 열어 글자를 읽습니다.
실패하면 이전 값을 그대로 두고 error만 기록합니다. 'ATIS' 탭(atis/index.html)이 이 파일을 읽어요."""
import json, os, re, sys, time, subprocess, datetime

ICAO = os.environ.get("ATIS_ICAO", "RKSS")
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "wx", "atis.json")
KEEP = 16  # 지난 ATIS 몇 개까지 남길지

# ATIS 본문으로 보이는 가장 작은 요소들을 고른다 (QNH/Q1013 + INFO/ATIS/RWY 포함)
JS_PICK = r"""
() => {
  const isAtis = t => t && t.length > 50 && t.length < 4000 &&
    /(QNH|\bQ\d{4}\b|ALTIMETER|\bA\d{4}\b)/i.test(t) &&
    /(\bINFO(RMATION)?\b|\bATIS\b|\bRWY\b|\bRUNWAY\b)/i.test(t);
  const all = [...document.querySelectorAll('body *')].filter(e => {
    const tag = e.tagName; if (/^(SCRIPT|STYLE|NOSCRIPT|SVG|HEAD)$/.test(tag)) return false;
    return isAtis(e.innerText);
  });
  const leaf = all.filter(e => !all.some(o => o !== e && e.contains(o)));
  const seen = new Set(), out = [];
  for (const e of leaf) {
    const t = e.innerText.trim(); if (seen.has(t)) continue; seen.add(t);
    // 주변 제목(ARRIVAL/DEPARTURE 등) 찾기
    let label = '', p = e;
    for (let i = 0; i < 4 && p && !label; i++, p = p.parentElement) {
      const h = p.querySelector && p.querySelector('h1,h2,h3,h4,h5,.card-header,.title,strong,b');
      if (h && h !== e && !e.contains(h)) label = h.innerText.trim().slice(0, 60);
    }
    out.push({ text: t, label });
  }
  return { items: out, body: document.body.innerText.slice(0, 6000) };
}
"""


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")


def clean(t):
    t = t.replace("\r", "")
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()


def open_browser():
    from playwright.sync_api import sync_playwright
    pw = sync_playwright().start()
    b = pw.chromium.launch(args=["--no-sandbox"])
    return pw, b, b  # 페이지는 매번 새 컨텍스트로 연다(scrape)


UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"


# 여러 사이트에서 받아 도착/출발 ATIS별로 '가장 최신 발행'을 고른다
SOURCES = [
    ("atis.guru", f"https://atis.guru/atis/{ICAO}"),
]
if os.environ.get("ATIS_EXTRA"):  # 시험용 추가 주소: "이름|URL,이름|URL"
    SOURCES += [tuple(x.split("|", 1)) for x in os.environ["ATIS_EXTRA"].split(",") if "|" in x]


def scrape(b, url):
    # 같은 브라우저 탭을 계속 쓰면 사이트가 예전 ATIS를 계속 보여 주는 문제가 있어
    # 매번 쿠키·저장소·서비스워커 없는 새 컨텍스트로 연다
    ctx = b.new_context(user_agent=UA, locale="en-US", service_workers="block")
    try:
        pg = ctx.new_page()
        return _scrape(pg, url)
    finally:
        ctx.close()


def _scrape(pg, url):
    pg.goto(url + ("&" if "?" in url else "?") + "t=" + str(int(time.time())), wait_until="domcontentloaded", timeout=45000)
    res, none_msg = None, False
    for i in range(30):  # 최대 약 30초 대기 (자바스크립트 렌더링)
        pg.wait_for_timeout(1000)
        res = pg.evaluate(JS_PICK)
        if res["items"]:
            pg.wait_for_timeout(1500)  # 두 번째(출발) ATIS까지 그려지도록 조금 더
            res = pg.evaluate(JS_PICK)
            break
        if re.search(r"No ATIS available", res["body"], re.I):
            none_msg = True
            if i > 15:
                break
    return res, none_msg


HEAD = re.compile(r"(?=\b%s\s+(?:ARR|DEP)\s+ATIS\s+[A-Z]\b)" % ICAO)


def split_items(raw_items):
    """한 덩어리에 도착·출발이 같이 들어 있으면 나눈다"""
    out = []
    for it in raw_items:
        t = clean(it["text"])
        parts = [p.strip() for p in HEAD.split(t) if p.strip()]
        if len(parts) > 1:
            out += parts
        else:
            out.append(t)
    return out


def kind_of(t):
    U = t.upper()
    return "ARR" if re.search(r"\bARR(?:IVAL)?\s+ATIS\b", U) else "DEP" if re.search(r"\bDEP(?:ARTURE)?\s+ATIS\b", U) else "ATIS"


def age_min(t):
    """ATIS 본문의 HHMMZ로 지금부터 몇 분 전 발행인지 (모르면 큰 값)"""
    m = re.search(r"\b(\d{2})(\d{2})Z\b", t)
    if not m:
        return 9999
    now = datetime.datetime.now(datetime.timezone.utc)
    d = now.hour * 60 + now.minute - (int(m.group(1)) * 60 + int(m.group(2)))
    if d < -10:
        d += 1440
    return max(d, 0)


def norm(t):
    return " ".join(t.upper().split())


def once(pg):
    try:
        old = json.load(open(OUT, encoding="utf-8"))
    except Exception:
        old = {}
    data = {
        "icao": ICAO, "source": ", ".join(n for n, _ in SOURCES),
        "checked": now_iso(),
        "updated": old.get("updated", ""),
        "atis": old.get("atis", []),
        "history": old.get("history", []),
        "status": "ok", "error": "",
    }
    best, errs, none_cnt = {}, [], 0
    for name, url in SOURCES:
        try:
            res, none_msg = scrape(pg, url)
            texts = [t for t in split_items((res or {}).get("items", [])) if re.search(r"\bATIS\b", t, re.I) and not t.upper().lstrip().startswith("METAR")]
            if not texts:
                none_cnt += none_msg
                errs.append(name + (": 없음" if none_msg else ": 본문 못 찾음"))
                if not none_msg:
                    print(name, "본문 못 찾음:", (res or {}).get("body", "")[:600].replace("\n", " | "))
            for t in texts:
                k, a = kind_of(t), age_min(t)
                print(f"{name} {k} {a}분 전 :: {norm(t)[:70]}")
                if k not in best or a < best[k][0]:
                    best[k] = (a, t, name)
        except Exception as e:
            errs.append(f"{name}: {repr(e)[:120]}")
            print(name, "실패", repr(e)[:200])
    order = {"ARR": 0, "ATIS": 1, "DEP": 2}
    items = [{"label": {"ARR": "Arrival ATIS", "DEP": "Departure ATIS"}.get(k, "ATIS"), "text": v[1], "src": v[2]}
             for k, v in sorted(best.items(), key=lambda kv: order[kv[0]])]
    if items:
        changed = [norm(i["text"]) for i in items] != [norm(i["text"]) for i in data["atis"]]
        if changed:
            data["updated"] = data["checked"]
            for i in items:
                if not any(norm(h["text"]) == norm(i["text"]) for h in data["history"]):
                    data["history"].insert(0, {"seen": data["checked"], **i})
            data["history"] = data["history"][:KEEP]
        data["atis"] = items
        if errs:
            data["note"] = " / ".join(errs)
        print("선택:", [(i["label"], i["src"]) for i in items], "변경" if changed else "그대로")
    elif none_cnt:
        data["status"] = "none"; data["error"] = "현재 제공되는 ATIS 없음 (" + " / ".join(errs) + ")"
    else:
        data["status"] = "fail"; data["error"] = "ATIS를 받지 못함 (" + " / ".join(errs) + ")"
    if os.environ.get("DRY"):
        print(json.dumps(data, ensure_ascii=False)[:3000]); return
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    # checked만 바뀐 경우 커밋을 줄이기 위해: 내용이 같으면 checked는 10분 단위로만 갱신
    try:
        same = {k: v for k, v in data.items() if k != "checked"} == {k: v for k, v in old.items() if k != "checked"}
        if same and old.get("checked"):
            age = (datetime.datetime.fromisoformat(data["checked"]) - datetime.datetime.fromisoformat(old["checked"])).total_seconds()
            if age < 600:
                data["checked"] = old["checked"]
    except Exception:
        pass
    json.dump(data, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


def git(*a):
    return subprocess.run(["git", *a], capture_output=True, text=True)


def commit_push():
    git("add", "wx/atis.json")
    if git("diff", "--cached", "--quiet").returncode == 0:
        return
    git("commit", "-q", "-m", "RKSS ATIS 자동 갱신")
    for _ in range(5):
        if git("pull", "--rebase", "-X", "theirs", "-q", "origin", "main").returncode == 0 and git("push", "-q").returncode == 0:
            print("푸시 완료"); return
        git("rebase", "--abort"); time.sleep(5)
    print("푸시 실패")


def in_curfew():
    """김포 커퓨: 23:00–05:00 KST (14:00–20:00 UTC)"""
    h = datetime.datetime.now(datetime.timezone.utc).hour
    return 14 <= h < 20


def main():
    # LOOP_MIN이 있으면 그 시간(분) 동안 EVERY_SEC 간격으로 계속 확인하며 바뀔 때마다 바로 커밋
    loop_min = float(os.environ.get("LOOP_MIN") or 0)
    every = int(os.environ.get("EVERY_SEC") or 120)
    end = time.time() + loop_min * 60
    pw, b, pg = open_browser()
    n = 0
    try:
        while True:
            n += 1
            if in_curfew() and not os.environ.get("IGNORE_CURFEW"):
                # 김포 커퓨(23:00–05:00 KST)에는 확인·커밋을 쉰다
                if time.time() + every > end:
                    break
                time.sleep(every)
                continue
            try:
                once(pg)
            except Exception as e:
                print("반복 오류", repr(e)[:200])
                try:
                    b.close()
                except Exception:
                    pass
                pw.stop(); pw, b, pg = open_browser()
            if loop_min:
                commit_push()
            if time.time() + every > end:
                break
            time.sleep(every)
    finally:
        try:
            b.close(); pw.stop()
        except Exception:
            pass
    print("확인 횟수", n)


if __name__ == "__main__":
    main()
