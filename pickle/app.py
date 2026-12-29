# -*- coding: utf-8 -*-
"""스코포스 새해 추첨: 피클(Pickle) 미니앱의 백엔드.

하는 일
  - 화면(index.html)에서 받은 응모를 https://skopos.kr/api/event-entry 로 전달한다.
  - 그 주소에 닿는지, 응모 기간인지 알려 준다.
하지 않는 일
  - 파일 저장, 다른 사이트 접속, 계정·연락처·파일·위치 접근.
  - 이메일을 남기는 일. 이메일은 skopos.kr 로 전달만 하고 변수에도 로그에도 남기지 않는다.
바깥으로 나가는 주소는 아래 API 하나다.
"""
import json
import urllib.error
import urllib.request

from flask import Flask, jsonify, request

API = "https://skopos.kr/api/event-entry"
TIMEOUT = 8
MAX_READ = 65536
SITUATIONS = ("move", "newlywed", "remodel", "rest")
UTM = {"utm_source": "pickle", "utm_medium": "miniapp", "utm_campaign": "sdti30_2701"}

app = Flask(__name__)


def _call(payload=None):
    """skopos.kr 접수 주소를 부른다. (상태 코드, 응답 dict 또는 None) 을 돌려준다. 닿지 않으면 상태 코드는 0 이다."""
    data = None
    # User-Agent 를 꼭 적는다. 파이썬 기본값(Python-urllib)으로 부르면 skopos.kr 앞단이 403(error code: 1010)으로 막는다.
    headers = {"Accept": "application/json", "User-Agent": "skopos-pickle-miniapp/1.0 (+https://skopos.kr/event/)"}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(API, data=data, headers=headers, method="POST" if data is not None else "GET")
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
    """internet: skopos.kr 에 닿는다. ready: 접수 주소가 열려 있다. state: before / open / closed."""
    status, body = _call()
    ready = status == 200 and body is not None and body.get("ok") is True and body.get("configured") is not False
    out = {"ok": True, "internet": status != 0, "ready": ready}
    if ready:
        out["state"] = body.get("state")
    return jsonify(out)


@app.route("/api/enter", methods=["POST"])
def enter():
    d = request.get_json(silent=True)
    if not isinstance(d, dict):
        d = {}
    email = d.get("email")
    email = email.strip()[:254] if isinstance(email, str) else ""
    if d.get("agree") is not True:
        return jsonify({"ok": False, "reason": "consent_required", "message": "개인정보 수집·이용에 동의해 주세요."}), 400
    if len(email) < 6 or "@" not in email:
        return jsonify({"ok": False, "reason": "invalid_email", "message": "이메일 주소를 다시 확인해 주세요."}), 400
    payload = {"email": email, "agree": True, "via_agent": False, "channel": "pickle_app"}
    if d.get("situation") in SITUATIONS:
        payload["situation"] = d["situation"]
    payload.update(UTM)
    status, body = _call(payload)
    if body is None:
        return jsonify({"ok": False, "reason": "offline", "message": "지금은 접수가 되지 않아요. 피클에게 응모를 맡겨 주세요."}), 502
    out = {k: body.get(k) for k in ("ok", "status", "reason", "message", "receipt", "announceOn") if body.get(k) is not None}
    if body.get("ok") is True:
        return jsonify(out), 200
    return jsonify(out), status if 400 <= status < 600 else 502
