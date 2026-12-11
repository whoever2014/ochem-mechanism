# 本地开发服务：禁用缓存，改完刷新即生效。用法：python3 serve.py [端口]
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

class NoCache(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
ThreadingHTTPServer(('127.0.0.1', port), NoCache).serve_forever()
