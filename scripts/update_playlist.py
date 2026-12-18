"""music/recs.json 의 가장 최근 날짜 곡들로 YouTube 재생목록을 갈아끼운다.

필요한 환경변수 (GitHub Secrets 에 저장):
  YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN, YT_PLAYLIST_ID
"""
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

API = "https://www.googleapis.com/youtube/v3"


def access_token():
    data = urllib.parse.urlencode({
        "client_id": os.environ["YT_CLIENT_ID"],
        "client_secret": os.environ["YT_CLIENT_SECRET"],
        "refresh_token": os.environ["YT_REFRESH_TOKEN"],
        "grant_type": "refresh_token",
    }).encode()
    with urllib.request.urlopen("https://oauth2.googleapis.com/token", data) as r:
        return json.load(r)["access_token"]


def call(method, path, token, params=None, body=None):
    url = f"{API}/{path}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, method=method,
                                 headers={"Authorization": f"Bearer {token}",
                                          "Content-Type": "application/json"},
                                 data=json.dumps(body).encode() if body else None)
    with urllib.request.urlopen(req) as r:
        raw = r.read()
        return json.loads(raw) if raw else {}


def video_id(link):
    q = urllib.parse.urlparse(link)
    if q.hostname and q.hostname.endswith("youtu.be"):
        return q.path.lstrip("/")
    return urllib.parse.parse_qs(q.query).get("v", [None])[0]


def main():
    playlist = os.environ["YT_PLAYLIST_ID"]
    recs = json.load(open("music/recs.json", encoding="utf-8"))
    day = max(recs["days"], key=lambda d: d["date"])
    ids = [v for v in (video_id(i.get("link", "")) for i in day["items"]) if v]
    print(f"{day['date']} 곡 {len(ids)}개")

    token = access_token()

    # 1) 기존 항목 비우기 (오늘 곡만 남기기)
    old = call("GET", "playlistItems", token,
               {"part": "id", "playlistId": playlist, "maxResults": 50})
    for item in old.get("items", []):
        call("DELETE", "playlistItems", token, {"id": item["id"]})

    # 2) 오늘 곡 추가 (영상이 사라졌거나 막혀 있으면 건너뜀)
    added = 0
    for pos, vid in enumerate(ids):
        try:
            call("POST", "playlistItems", token, {"part": "snippet"}, {
                "snippet": {"playlistId": playlist, "position": pos,
                            "resourceId": {"kind": "youtube#video", "videoId": vid}}})
            added += 1
        except urllib.error.HTTPError as e:
            print(f"추가 실패 {vid}: HTTP {e.code}", file=sys.stderr)
    print(f"{added}/{len(ids)}곡 추가 완료")
    if added == 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
