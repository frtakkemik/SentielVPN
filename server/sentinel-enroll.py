#!/usr/bin/env python3
"""Sentinel VPN invite enrollment service (installed as /usr/local/lib/sentinel/sentinel-enroll.py).

Lets a phone register ITS OWN public key with a one-time invite instead of the operator
running `sentinel-peer add` over SSH for every device:

  operator:  sentinel-peer invite <label>      -> QR {enroll, pin, token, serverPublicKey}
  phone:     generates its key pair, then POST https://<enroll>/v1/enroll
             {"v":1,"token":..., "clientPublicKey":...} over TLS pinned to <pin>
  server:    consumes the invite, runs `sentinel-peer add <key> <label>`, returns the
             same public provisioning document `add` prints.

Security notes
- Private keys never travel: only the client PUBLIC key is sent.
- TLS (1.3 only) with a self-signed ECDSA P-256 certificate; the client pins the SHA-256
  of its SubjectPublicKeyInfo from the invite, so no CA is involved and a network attacker
  can neither read the token nor alter the returned document.
- Invites are 256-bit random tokens, single use, expiring; only their SHA-256 is stored
  (/etc/sentinel/invites/<hex>), so a leaked invite directory cannot be replayed.
- Nothing about clients is logged (no IP addresses, no keys); only "enrolled <label>".
- Every failure returns the same 403 so the service is not an invite oracle.
"""
import hashlib
import json
import os
import re
import socket
import ssl
import subprocess
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

CONF_DIR = "/etc/sentinel"
INVITES = os.path.join(CONF_DIR, "invites")
CERT = os.path.join(CONF_DIR, "enroll.crt")
KEY = os.path.join(CONF_DIR, "enroll.key")
PEER_TOOL = "/usr/local/sbin/sentinel-peer"
MAX_BODY = 2048

KEY_RE = re.compile(r"^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$")
TOKEN_RE = re.compile(r"^[A-Za-z0-9_-]{43}$")
LABEL_RE = re.compile(r"^[a-z0-9-]{1,24}$")


def read_env(path):
    env = {}
    with open(path, encoding="utf-8") as f:
        for line in f:
            m = re.match(r'^([A-Z0-9_]+)="?([^"\n]*)"?$', line.strip())
            if m:
                env[m.group(1)] = m.group(2)
    return env


def take_invite(token):
    """Atomically consumes an invite; returns (label, restore) or None."""
    digest = hashlib.sha256(token.encode("ascii")).hexdigest()
    path = os.path.join(INVITES, digest)
    claimed = f"{path}.claimed.{os.getpid()}.{time.monotonic_ns()}"
    try:
        os.rename(path, claimed)  # atomic: two concurrent requests cannot both win
    except FileNotFoundError:
        return None
    try:
        with open(claimed, encoding="utf-8") as f:
            label, expires = f.read().strip().split("\t")
        if not LABEL_RE.match(label) or int(expires) < time.time():
            os.unlink(claimed)
            return None
    except (OSError, ValueError):
        os.unlink(claimed)
        return None

    def restore():
        # Server-side failure after claiming: give the invite back so the user can retry.
        try:
            os.rename(claimed, path)
        except OSError:
            pass

    def done():
        try:
            os.unlink(claimed)
        except OSError:
            pass

    return label, restore, done


class Handler(BaseHTTPRequestHandler):
    server_version = "sentinel-enroll"
    sys_version = ""
    protocol_version = "HTTP/1.1"
    timeout = 10

    def log_message(self, fmt, *args):  # no access log: it would contain client IPs
        pass

    def reply(self, code, body):
        data = json.dumps(body).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.end_headers()
        self.wfile.write(data)

    def deny(self):
        self.reply(403, {"error": "invalid_invite"})

    def do_GET(self):
        self.reply(404, {"error": "not_found"})

    def do_POST(self):
        if self.path != "/v1/enroll":
            return self.reply(404, {"error": "not_found"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = -1
        if length <= 0 or length > MAX_BODY:
            return self.reply(400, {"error": "bad_request"})
        try:
            req = json.loads(self.rfile.read(length).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return self.reply(400, {"error": "bad_request"})
        if not isinstance(req, dict) or req.get("v") != 1:
            return self.reply(400, {"error": "bad_request"})
        token, key = req.get("token"), req.get("clientPublicKey")
        if not isinstance(token, str) or not TOKEN_RE.match(token):
            return self.deny()
        if not isinstance(key, str) or not KEY_RE.match(key):
            return self.reply(400, {"error": "bad_key"})

        claimed = take_invite(token)
        if claimed is None:
            return self.deny()
        label, restore, done = claimed
        try:
            out = subprocess.run(
                [PEER_TOOL, "add", key, label],
                capture_output=True, text=True, timeout=30, check=True,
            ).stdout
            doc = json.loads(out)
        except (subprocess.SubprocessError, ValueError, OSError):
            restore()
            print("enroll failed (server side); invite restored", flush=True)
            return self.reply(500, {"error": "server_error"})
        done()
        print(f"enrolled {label}", flush=True)
        return self.reply(200, doc)


class Server(ThreadingHTTPServer):
    address_family = socket.AF_INET6  # dual-stack on Linux (IPV6_V6ONLY=0)
    daemon_threads = True

    def handle_error(self, request, client_address):
        # The default prints a traceback that includes the client address. Failed TLS
        # handshakes (scanners, wrong clients) are routine; log nothing identifying.
        print("request failed", flush=True)


def main():
    env = read_env(os.path.join(CONF_DIR, "server.env"))
    port = int(env.get("ENROLL_PORT", "443"))
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.minimum_version = ssl.TLSVersion.TLSv1_3
    ctx.load_cert_chain(CERT, KEY)
    try:
        httpd = Server(("::", port), Handler)
    except OSError:  # host without IPv6
        Server.address_family = socket.AF_INET
        httpd = Server(("0.0.0.0", port), Handler)
    # Handshake lazily in the worker thread (with its timeout), so a slow or silent
    # client cannot stall accept() for everyone else.
    httpd.socket = ctx.wrap_socket(httpd.socket, server_side=True, do_handshake_on_connect=False)
    print(f"listening on tcp/{port}", flush=True)
    httpd.serve_forever()


if __name__ == "__main__":
    sys.exit(main())
