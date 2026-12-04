"""Plan 11-02 request client. Sequential, per-host spacing, 90 s timeout, four retries (2,4,8,16 s) on errors other
than 404, Refused on HTTP 429 or a firewall refusal. Every request is one line of <corpus>/work/requests.jsonl
(time, source, host, kind, status, bytes; never a User-Agent). The sec.gov User-Agent comes from the environment
variable SEC_EDGAR_USER_AGENT only, is sent only to sec.gov hosts, and redirects of such requests are not followed."""
import json, os, time, urllib.error, urllib.parse, urllib.request
GENERIC = 'Mozilla/5.0 (compatible; research-client/1.0)'
GAPS = {'filings.xbrl.org': 5.0}
_last = {}


class Refused(Exception): pass
class NoContact(Exception): pass


def is_sec(host): return host == 'sec.gov' or host.endswith('.sec.gov')


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None


class Client:
    def __init__(self, base, gaps=None):
        self.log = os.path.join(base, 'work', 'requests.jsonl'); os.makedirs(os.path.dirname(self.log), exist_ok=True)
        self.gaps = dict(GAPS); self.gaps.update(gaps or {})

    def _write(self, rec):
        with open(self.log, 'a') as f: f.write(json.dumps(rec) + '\n')

    def get(self, url, source, kind, cap=200_000_000, headers=None, timeout=90):
        host = urllib.parse.urlsplit(url).hostname or ''
        sec = is_sec(host)
        ua = os.environ.get('SEC_EDGAR_USER_AGENT') if sec else GENERIC
        if sec and not ua: raise NoContact('sec.gov request without the declared contact')
        gap = max(1.0, self.gaps.get(host, 1.0))
        opener = urllib.request.build_opener(_NoRedirect()) if sec else urllib.request.build_opener()
        delay, err = 2, None
        for attempt in range(5):
            w = gap - (time.monotonic() - _last.get(host, 0.0))
            if w > 0: time.sleep(w)
            _last[host] = time.monotonic()
            h = {'User-Agent': ua, 'Accept-Encoding': 'identity'}; h.update(headers or {})
            rec = {'time': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'source': source, 'host': host, 'kind': kind}
            try:
                with opener.open(urllib.request.Request(url, headers=h), timeout=timeout) as r:
                    body = r.read(cap + 1)
                    rec.update(status=r.status, bytes=len(body)); self._write(rec)
                    if len(body) > cap: return 'too-large', {}, b''
                    return r.status, dict(r.headers), body
            except urllib.error.HTTPError as e:
                try: body = e.read(65536)
                except Exception: body = b''
                rec.update(status=e.code, bytes=len(body)); self._write(rec)
                if e.code == 429: raise Refused(f'HTTP 429 {host}')
                low = body.lower()
                if e.code in (403, 409) and (sec or any(w in low for w in (b'firewall', b'blocked', b'rejected', b'support id', b'access denied', b'undeclared automated'))):
                    raise Refused(f'HTTP {e.code} firewall refusal {host}')
                if e.code in (301, 302, 303, 307, 308): return e.code, dict(e.headers), body
                if e.code in (404, 410): return e.code, dict(e.headers), body
                err = e.code
            except Exception as e:
                err = type(e).__name__; rec.update(status='error:' + err, bytes=0); self._write(rec)
            time.sleep(delay); delay *= 2
        return f'fail:{err}', {}, b''
