"""Abre o caderno neste computador. No Windows: dois cliques neste arquivo."""
import functools
import http.server
import pathlib
import threading
import webbrowser

PORTA = 8000


class Servidor(http.server.SimpleHTTPRequestHandler):
    # Em alguns Windows o registro troca o tipo do .js e o navegador recusa a página.
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp',
                      '.woff2': 'font/woff2', '.html': 'text/html', '.jpeg': 'image/jpeg'}

    def log_message(self, *_):
        pass


pasta = pathlib.Path(__file__).resolve().parent
with http.server.ThreadingHTTPServer(('127.0.0.1', PORTA), functools.partial(Servidor, directory=str(pasta))) as s:
    print(f'Caderno aberto em http://localhost:{PORTA}  (feche esta janela para encerrar)')
    threading.Timer(.6, webbrowser.open, [f'http://localhost:{PORTA}']).start()
    s.serve_forever()
