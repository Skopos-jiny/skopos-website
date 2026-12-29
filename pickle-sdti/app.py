# -*- coding: utf-8 -*-
"""스코포스 공간 욕구 검사: 피클(Pickle) 미니앱 v0 의 백엔드.

하는 일
  - skopos.kr 에 닿는지 알려 준다(/api/health). 미니앱 안 검사를 붙이기 전에 연결이 되는지 보려는 것이다.
하지 않는 일
  - 화면에서 무엇도 받지 않는다. 파일 저장, 다른 사이트 접속, 계정·연락처·파일·위치 접근을 하지 않는다.
바깥으로 나가는 주소는 아래 PROBE 하나다(읽기만 하는 상태 조회).
"""
import json
import urllib.error
import urllib.request

from flask import Flask, jsonify

PROBE = "https://skopos.kr/api/event-entry"
TIMEOUT = 8
MAX_READ = 65536

app = Flask(__name__)


def _probe():
    """(상태 코드, 응답 dict 또는 None) 을 돌려준다. 닿지 않으면 상태 코드는 0 이다."""
    # User-Agent 를 꼭 적는다. 파이썬 기본값(Python-urllib)으로 부르면 skopos.kr 앞단이 403(error code: 1010)으로 막는다.
    headers = {"Accept": "application/json", "User-Agent": "skopos-pickle-miniapp/1.0 (+https://skopos.kr/)"}
    req = urllib.request.Request(PROBE, headers=headers, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as res:
            status, raw = res.status, res.read(MAX_READ)
    except urllib.error.HTTPError as err:
        status, raw = err.code, err.read(MAX_READ)
    except Exception:
        return 0, None
    try:
        body = json.loads(raw.decode("utf-8"))
    except Exception:
        return status, None
    return status, body if isinstance(body, dict) else None


@app.route("/api/health")
def health():
    """internet: skopos.kr 에 닿는다. ready: 기대한 응답을 받았다."""
    status, body = _probe()
    ready = status == 200 and body is not None and body.get("ok") is True
    return jsonify({"ok": True, "internet": status != 0, "ready": ready})
