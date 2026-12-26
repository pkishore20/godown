"""Concurrency and load check against one or more API instances.

    python deploy/loadtest.py http://127.0.0.1:8101 http://127.0.0.1:8102 ...

Registers a throwaway company, then fires parallel sales at an item with limited stock.
Passes only if exactly the available quantity is sold, numbers are unique, and nothing returns 5xx.
"""
import itertools, json, sys, time, uuid
from concurrent.futures import ThreadPoolExecutor
from http.cookiejar import CookieJar
from urllib.error import HTTPError
from urllib.parse import unquote
from urllib.request import HTTPCookieProcessor, Request, build_opener

HOSTS = itertools.cycle(sys.argv[1:] or ["http://127.0.0.1:8100"])
ORIGIN = "http://localhost:3100"
STOCK, ATTEMPTS, THREADS = 40, 100, 20
jar = CookieJar()
opener = build_opener(HTTPCookieProcessor(jar))

def call(method, path, body=None, host=None):
    headers = {"Accept": "application/json", "Origin": ORIGIN, "Content-Type": "application/json"}
    token = next((c.value for c in jar if c.name == "XSRF-TOKEN"), None)
    if token:
        headers["X-XSRF-TOKEN"] = unquote(token)
    req = Request((host or next(HOSTS)) + path, json.dumps(body).encode() if body else None, headers, method=method)
    try:
        with opener.open(req, timeout=60) as r:
            return r.status, json.loads(r.read() or "null")
    except HTTPError as e:
        return e.code, e.read().decode()[:200]

def must(method, path, body=None):
    status, data = call(method, path, body)
    assert status < 300, (path, status, data)
    return data

must("GET", "/sanctum/csrf-cookie")
tag = uuid.uuid4().hex[:10]
must("POST", "/api/v1/auth/register", {"company": f"Load {tag}", "name": "Load", "email": f"load-{tag}@example.test", "password": f"L0ad{tag}pw"})
warehouse = must("GET", "/api/v1/warehouses")[0]["id"]
item = must("POST", "/api/v1/items", {"sku": "LOAD", "name": "Load item", "sale_price": 10})["id"]
must("POST", "/api/v1/stock-orders", {"type": "opening", "warehouse_id": warehouse, "lines": [{"item_id": item, "qty": STOCK}]})

def sell(_):
    started = time.time()
    status, data = call("POST", "/api/v1/documents", {"type": "invoice", "warehouse_id": warehouse, "lines": [{"item_id": item, "qty": 1}]})
    return status, data, time.time() - started

began = time.time()
with ThreadPoolExecutor(THREADS) as pool:
    results = list(pool.map(sell, range(ATTEMPTS)))
took = time.time() - began

sold = [d for s, d, _ in results if s == 201]
refused = [s for s, _, _ in results if s == 422]
other = [(s, d) for s, d, _ in results if s not in (201, 422)]
times = sorted(t for *_, t in results)
on_hand = must("GET", f"/api/v1/items/{item}")["on_hand"]
print(f"{ATTEMPTS} sales, {THREADS} parallel: {len(sold)} sold, {len(refused)} refused, {len(other)} errors")
print(f"on hand {on_hand}, {ATTEMPTS / took:.1f} req/s, p50 {times[len(times)//2]*1000:.0f} ms, p95 {times[int(len(times)*.95)]*1000:.0f} ms")
ok = len(sold) == STOCK and not other and on_hand == 0 and len({d["number"] for d in sold}) == STOCK
print("PASS" if ok else f"FAIL {other[:3]}")
sys.exit(0 if ok else 1)
