#!/usr/bin/env python3
"""Sentinel in-tunnel verification probe.

Protocol (one line each way, TCP):
    client -> "SENTINEL-PROBE 1\n"
    server -> {"v":1,"clientIp":"10.66.66.2","egressIpv4":"203.0.113.10","egressIpv6":""}\n

Listens ONLY on the tunnel gateway addresses (wg0, and awg0 when enabled), so it is
reachable solely by authenticated tunnel peers. Because (Amnezia)WireGuard binds each
peer's source IP to its key, echoing the source IP back proves the request traversed
the tunnel as that peer. The egress addresses are what the server knows about itself
(from /etc/sentinel/server.env), not an independent measurement.

Privacy: this service logs nothing about clients.
"""
import asyncio
import json
import os
import socket

WG_GW4 = "10.66.66.1"
AWG_GW4 = "10.66.67.1"
MAX_LINE = 64
TIMEOUT_S = 5
MAX_CONNECTIONS = 64
IP_FREEBIND = 15  # bind before the tunnel interface has its address


def load_env(path="/etc/sentinel/server.env"):
    env = {}
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                env[k] = v.strip('"')
    return env


ENV = load_env()
PORT = int(ENV.get("PROBE_PORT", "8787"))
EGRESS4 = ENV.get("PUBLIC_IPV4", "")
EGRESS6 = ENV.get("PUBLIC_IPV6", "") if ENV.get("ENABLE_IPV6") == "1" else ""
LISTEN = [WG_GW4] + ([AWG_GW4] if ENV.get("AWG_ENABLE") == "1" else [])
slots = asyncio.Semaphore(MAX_CONNECTIONS)


async def handle(reader, writer):
    if slots.locked():
        writer.close()
        return
    async with slots:
        try:
            line = await asyncio.wait_for(reader.readline(), TIMEOUT_S)
            if line[:MAX_LINE].strip() != b"SENTINEL-PROBE 1":
                return
            client_ip = writer.get_extra_info("peername")[0]
            body = {"v": 1, "clientIp": client_ip, "egressIpv4": EGRESS4, "egressIpv6": EGRESS6}
            writer.write((json.dumps(body, separators=(",", ":")) + "\n").encode())
            await asyncio.wait_for(writer.drain(), TIMEOUT_S)
        except (asyncio.TimeoutError, ConnectionError, OSError):
            pass
        finally:
            writer.close()


def listening_socket(host):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.setsockopt(socket.SOL_IP, IP_FREEBIND, 1)
    s.bind((host, PORT))
    s.listen(64)
    s.setblocking(False)
    return s


async def main():
    servers = [await asyncio.start_server(handle, sock=listening_socket(h)) for h in LISTEN]
    await asyncio.gather(*(s.serve_forever() for s in servers))


if __name__ == "__main__":
    os.umask(0o077)
    asyncio.run(main())
