"""Quick 261223-fzh, Amendment 2: the polite reader of public question-and-answer pages.

One request at a time, at least `spacing_s` apart per host (longer when robots.txt says so), a hard limit on all requests
of all runs together, the client identification of the corpus fetch (`net.GENERIC`). A redirect to another host is not
followed. A refusal, a login or a script challenge ends the host (`host_blocked`); nothing is worked around. Pages stay
under the private directory; every request is one line of `requests.jsonl` without any page text.
"""
import hashlib
import html.parser
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
from pathlib import Path

from net import GENERIC

ROBOTS_NAME = 'research-client'
BLOCK_STATUS = {401, 403, 405, 406, 407, 409, 412, 418, 421, 429, 444, 451, 521}
CHALLENGE = re.compile(r'captcha|验证码|访问验证|人机验证|安全验证|请开启\s*javascript|\$_ts\s*=|challenge-platform|用户登录后', re.I)
TERMS = re.compile(r'法律声明|版权声明|网站声明|版权保护|使用条款|免责声明')
MAX_BYTES = 5_000_000


class HostBlocked(Exception):
    pass


class LimitReached(Exception):
    pass


class Missing(Exception):
    pass


ERROR_PAGE = re.compile(r'/(?:404|error)[^/]*$', re.I)


class _SameHost(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if ERROR_PAGE.search(urllib.parse.urlsplit(newurl).path):
            raise Missing('redirect to an error page')
        if urllib.parse.urlsplit(newurl).hostname != urllib.parse.urlsplit(req.full_url).hostname:
            raise HostBlocked('redirect to another host')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def transport(url):
    """(status, body) of one GET; the only place that opens a connection."""
    request = urllib.request.Request(url, headers={'User-Agent': GENERIC, 'Accept-Encoding': 'identity', 'Accept-Language': 'zh-CN,zh'})
    try:
        with urllib.request.build_opener(_SameHost()).open(request, timeout=60) as reply:
            return reply.status, reply.read(MAX_BYTES + 1)[:MAX_BYTES]
    except Missing:
        return 404, b''
    except urllib.error.HTTPError as error:
        return error.code, error.read(65536)


def decode(body):
    match = re.search(rb'charset=["\']?([\w-]+)', body[:4000])
    for name in (match.group(1).decode('ascii') if match else 'utf-8', 'utf-8', 'gb18030'):
        try:
            return body.decode(name)
        except (UnicodeDecodeError, LookupError):
            continue
    return body.decode('utf-8', 'replace')


class _Links(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.found, self.href, self.text = [], None, []

    def handle_starttag(self, tag, attrs):
        if tag == 'a':
            self.close_link()
            values = dict(attrs)
            self.href, self.text = values.get('href'), []
            self.title = values.get('title')

    def handle_data(self, data):
        if self.href is not None:
            self.text.append(data)

    def handle_endtag(self, tag):
        if tag == 'a':
            self.close_link()

    def close_link(self):
        if self.href is not None:
            shown = re.sub(r'\s+', '', ''.join(self.text))
            title = re.sub(r'\s+', '', self.title or '')
            self.found.append((self.href.strip(), title if len(title) > len(shown) else shown))
        self.href = None


def links(text, base):
    parser = _Links()
    parser.feed(text)
    parser.close_link()
    out = []
    for href, title in parser.found:
        try:
            url = urllib.parse.urljoin(base, href)
        except ValueError:
            continue
        out.append((address(url), title))
    return out


def address(url):
    """One spelling of an address: https, lower-case host, no fragment."""
    parts = urllib.parse.urlsplit(url)
    return urllib.parse.urlunsplit(('https', (parts.hostname or '').lower(), parts.path or '/', parts.query, ''))


class Reader:
    def __init__(self, root, max_requests, spacing, send=transport, sleep=time.sleep, clock=time.monotonic):
        self.root, self.max, self.spacing = Path(root), max_requests, spacing
        self.send, self.sleep, self.clock = send, sleep, clock
        self.last, self.gap = {}, {}
        (self.root / 'pages').mkdir(parents=True, exist_ok=True)
        self.log = self.root / 'requests.jsonl'
        self.lines = [json.loads(line) for line in self.log.read_text(encoding='utf-8').splitlines()] if self.log.exists() else []

    def count(self, host=None):
        return sum(host in (None, line['host']) for line in self.lines)

    def path(self, url):
        return self.root / 'pages' / hashlib.sha256(address(url).encode('utf-8')).hexdigest()[:24]

    def get(self, url, host_max=None):
        """(status, text); a stored page is read from disk and costs no request."""
        url = address(url)
        host = urllib.parse.urlsplit(url).hostname
        stored = self.path(url)
        if stored.exists():
            return 200, decode(stored.read_bytes())
        status, body = None, b''
        for attempt in range(3):
            if self.count() >= self.max or (host_max is not None and self.count(host) >= host_max):
                raise LimitReached(host)
            wait = max(self.spacing, self.gap.get(host, 0.0)) * (attempt + 1) - (self.clock() - self.last.get(host, float('-inf')))
            if wait > 0:
                self.sleep(wait)
            self.last[host] = self.clock()
            try:
                status, body = self.send(url)
            except HostBlocked as error:
                self._note(url, host, 'redirect', 0)
                raise HostBlocked(str(error)) from None
            except (OSError, urllib.error.URLError, ValueError) as error:
                status, body = 'error:' + type(error).__name__, b''
            self._note(url, host, status, len(body))
            if isinstance(status, int) and status < 500:
                break
        if status in BLOCK_STATUS:
            raise HostBlocked(f'HTTP {status}')
        text = decode(body)
        if status == 200:
            if not url.endswith('/robots.txt') and CHALLENGE.search(text) and len(re.findall(r'[\u4e00-\u9fff]', re.sub(r'(?s)<script.*?</script>', '', text))) < 200:
                raise HostBlocked('script challenge or login')
            stored.write_bytes(body)
        return status, text

    def _note(self, url, host, status, size):
        line = {'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'host': host, 'url': url, 'status': status, 'bytes': size}
        self.lines.append(line)
        with open(self.log, 'a', encoding='utf-8') as handle:
            handle.write(json.dumps(line, ensure_ascii=False) + '\n')


def robots(reader, host):
    """The host's parsed robots.txt; a missing file allows everything, an unreadable one ends the host."""
    status, text = reader.get(f'https://{host}/robots.txt')
    parser = urllib.robotparser.RobotFileParser()
    if status in (404, 410) or (status == 200 and '<html' in text[:2000].lower()):
        parser.parse([])
        return parser, 'no robots.txt'
    if status != 200:
        raise HostBlocked(f'robots.txt: {status}')
    parser.parse(text.lstrip('\ufeff').splitlines())
    delay = parser.crawl_delay(ROBOTS_NAME)
    if delay:
        reader.gap[host] = float(delay)
    return parser, 'read'


def allowed(parser, url):
    return parser.can_fetch(ROBOTS_NAME, url) and parser.can_fetch(GENERIC, url)


def check_host(reader, source):
    """robots.txt and the terms page of a host, stored for reading. No verdict on the terms is made here."""
    host = source['host']
    out = {'host': host, 'robots': None, 'disallowed': [], 'terms_url': None, 'terms_page': None, 'blocked': None}
    try:
        parser, out['robots'] = robots(reader, host)
        listed = [one['url'] for one in source.get('index', [])] + source.get('pages', [])
        out['disallowed'] = [url for url in listed if not allowed(parser, url)]
        if allowed(parser, f'https://{host}/'):
            status, text = reader.get(f'https://{host}/')
            found = [url for url, title in links(text, f'https://{host}/') if TERMS.search(title) and urllib.parse.urlsplit(url).hostname == host] if status == 200 else []
            if found and allowed(parser, found[0]):
                status, _ = reader.get(found[0])
                out['terms_url'] = found[0]
                out['terms_page'] = reader.path(found[0]).name if status == 200 else f'status {status}'
    except HostBlocked as error:
        out['blocked'] = str(error)
    return out


class Host:
    """One host of the page list: first its listings, then its question pages in the order the caller asks for."""

    def __init__(self, reader, source, known, technical=None):
        self.reader, self.source, self.known = reader, source, known
        self.host, self.cap = source['host'], source.get('max_requests')
        self.technical = re.compile(technical) if technical else None
        self.counts = {'index': 0, 'listed': 0, 'technical': 0, 'missing': 0, 'disallowed': 0, 'in_corpus': 0, 'pages': 0, 'stopped': None}
        self.wanted, self.pages, self.parser = [], [], None

    def _guard(self, step):
        if self.counts['stopped']:
            return
        try:
            step()
        except HostBlocked as error:
            self.counts['stopped'], self.pages, self.wanted = f'host_blocked: {error}', [], []
        except LimitReached:
            self.counts['stopped'] = 'request limit'
        self.counts['pages'] = len(self.pages)

    def _read(self, url):
        if not allowed(self.parser, url):
            self.counts['disallowed'] += 1
            return None
        status, text = self.reader.get(url, self.cap)
        if status != 200:
            self.counts['missing'] += 1
            return None
        return text

    def list(self):
        self._guard(self._list)

    def _list(self):
        source, titles = self.source, re.compile(self.source['page_titles'])
        index_links, page_links, any_links = (re.compile(source[key]) if source.get(key) else None for key in ('index_links', 'page_links', 'page_links_any'))
        self.parser, _ = robots(self.reader, self.host)
        found = [(address(url), '', False) for url in source.get('pages', [])]
        queue = [dict(one, url=address(one['url'])) for one in source.get('index', [])]
        listed = {one['url'] for one in queue}
        try:
            while queue:
                one = queue.pop(0)
                text = self._read(one['url'])
                if text is None:
                    continue
                self.counts['index'] += 1
                if source.get('json_page'):
                    rows = [(row['docId'], str(row.get(source['json_title']) or '')) for row in json_rows(text, 'docId')]
                    found += [(address(source['json_page'].format(docId=number)), title, False) for number, title in rows if titles.search(title)]
                    continue
                for url, title in links(text, one['url']):
                    parts = urllib.parse.urlsplit(url)
                    if parts.hostname != self.host:
                        continue
                    if any_links and any_links.search(parts.path):
                        found.append((url, title, True))
                    elif page_links and page_links.search(parts.path) and titles.search(title):
                        found.append((url, title, False))
                    elif index_links and index_links.search(parts.path) and url not in listed:
                        listed.add(url)
                        queue.append({'url': url})
                number = one.get('number', 0) + 1
                if one.get('next') and number <= one['max_next']:
                    first = one.get('first', one['url'])
                    queue.insert(0, {**one, 'first': first, 'number': number, 'url': address(urllib.parse.urljoin(first, one['next'].format(n=number)))})
        finally:
            seen = set()
            for url, title, technical in found:
                if url in seen:
                    continue
                seen.add(url)
                if url in self.known:
                    self.counts['in_corpus'] += 1
                else:
                    self.wanted.append((url, title, technical or bool(self.technical and self.technical.search(title))))
            self.counts['listed'] = len(self.wanted)
            self.counts['technical'] = sum(technical for _, _, technical in self.wanted)

    def fetch(self, technical):
        def step():
            for url, title, kind in self.wanted:
                if kind == technical and self._read(url) is not None:
                    self.pages.append({'url': url, 'title': title, 'technical': kind, 'host': self.host, 'publisher': self.source['publisher'], 'body': self.source.get('json_body')})
        self._guard(step)


def crawl(reader, sources, known, technical=None):
    """{host: Host} after the listings of all hosts, then all technical pages, then all press pages (A3-4)."""
    hosts = [Host(reader, source, known, technical) for source in sources]
    for host in hosts:
        host.list()
    for kind in (True, False):
        for host in hosts:
            host.fetch(kind)
    return {host.host: host for host in hosts}


def json_rows(text, field):
    """Every object that holds `field`, wherever it stands in the JSON document."""
    try:
        value = json.loads(text)
    except ValueError:
        return []
    out, stack = [], [value]
    while stack:
        one = stack.pop(0)
        if isinstance(one, dict):
            if field in one:
                out.append(one)
            stack += one.values()
        elif isinstance(one, list):
            stack += one
    return out
