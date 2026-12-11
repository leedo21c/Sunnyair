"""atis.guru의 RKSS D-ATIS 원문을 받아 wx/atis.json에 저장합니다.
atis.guru는 자바스크립트(Blazor)로 화면을 그리므로 헤드리스 크롬(Playwright)으로 열어 글자를 읽습니다.
실패하면 이전 값을 그대로 두고 error만 기록합니다. 'ATIS' 탭(atis/index.html)이 이 파일을 읽어요."""
import json, os, re, sys, time, subprocess, datetime

ICAO = os.environ.get("ATIS_ICAO", "RKSS")
URL = f"https://atis.guru/atis/{ICAO}"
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
    pg = b.new_page(user_agent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
                    locale="en-US")
    return pw, b, pg


def scrape(pg):
    pg.goto(URL + "?t=" + str(int(time.time())), wait_until="domcontentloaded", timeout=60000)
    res, none_msg = None, False
    for i in range(45):  # 최대 약 45초 대기 (Blazor 연결·렌더링)
        pg.wait_for_timeout(1000)
        res = pg.evaluate(JS_PICK)
        if res["items"]:
            break
        if re.search(r"No ATIS available", res["body"], re.I):
            none_msg = True
            if i > 20:
                break
    return res, none_msg


def once(pg):
    try:
        old = json.load(open(OUT, encoding="utf-8"))
    except Exception:
        old = {}
    data = {
        "icao": ICAO, "source": URL,
        "checked": now_iso(),
        "updated": old.get("updated", ""),
        "atis": old.get("atis", []),
        "history": old.get("history", []),
        "status": "ok", "error": "",
    }
    try:
        res, none_msg = scrape(pg)
        items = [{"label": clean(i.get("label", "")), "text": clean(i["text"])} for i in (res or {}).get("items", [])]
        if items:
            changed = [i["text"] for i in items] != [i["text"] for i in data["atis"]]
            if changed:
                data["updated"] = data["checked"]
                for i in items:
                    if not any(h["text"] == i["text"] for h in data["history"]):
                        data["history"].insert(0, {"seen": data["checked"], **i})
                data["history"] = data["history"][:KEEP]
            data["atis"] = items
            print("ATIS", len(items), "개", "변경" if changed else "그대로")
        elif none_msg:
            data["status"] = "none"
            data["error"] = "atis.guru: No ATIS available (현재 제공 안 됨)"
            print(data["error"])
        else:
            data["status"] = "fail"
            data["error"] = "ATIS 본문을 찾지 못함"
            print(data["error"]); print((res or {}).get("body", "")[:1500])
    except Exception as e:
        data["status"] = "fail"
        data["error"] = repr(e)[:300]
        print("실패", data["error"])
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    # checked만 바뀐 경우 커밋을 줄이기 위해: 내용이 같으면 checked는 30분 단위로만 갱신
    try:
        same = {k: v for k, v in data.items() if k != "checked"} == {k: v for k, v in old.items() if k != "checked"}
        if same and old.get("checked"):
            age = (datetime.datetime.fromisoformat(data["checked"]) - datetime.datetime.fromisoformat(old["checked"])).total_seconds()
            if age < 1800:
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
