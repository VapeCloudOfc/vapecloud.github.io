#!/usr/bin/env python3
"""
Gateway PIX local + servidor HTTP simples.
Executa em http://localhost:8000
"""

import http.server
import json
import os
import socketserver
import urllib.parse
from datetime import datetime, timedelta, timezone

PORT = 8000
DIRECTORY = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(DIRECTORY, "data")
PIX_CHARGES_FILE = os.path.join(DATA_DIR, "pix-charges.json")
PIX_CONFIG = {
    "key": "716.000.091-90",
    "receiver_name": "VAPECLOUD BR",
    "city": "SAO PAULO",
    "description": "Pagamento PIX VapeCloud",
    "expires_in_minutes": 30,
}


def ensure_data_file():
    os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(PIX_CHARGES_FILE):
        with open(PIX_CHARGES_FILE, "w", encoding="utf-8") as file:
            file.write("[]")


def read_charges():
    ensure_data_file()
    try:
        with open(PIX_CHARGES_FILE, "r", encoding="utf-8") as file:
            return json.load(file)
    except (json.JSONDecodeError, OSError):
        return []


def write_charges(charges):
    ensure_data_file()
    with open(PIX_CHARGES_FILE, "w", encoding="utf-8") as file:
        json.dump(charges, file, indent=2, ensure_ascii=False)


def normalize_amount(value):
    try:
        amount = float(value)
        if amount <= 0:
            return None
        return f"{amount:.2f}"
    except (TypeError, ValueError):
        return None


def format_field(field_id, value):
    value = str(value)
    return f"{field_id}{len(value):02d}{value}"


def sanitize_pix_text(value, fallback=""):
    text = str(value or fallback).upper()
    allowed = []
    for char in text:
        if char.isalnum() or char in " .-":
            allowed.append(char)
        else:
            allowed.append(" ")
    return " ".join("".join(allowed).split())


def crc16(payload):
    crc = 0xFFFF
    for char in payload:
        crc ^= ord(char) << 8
        for _ in range(8):
            if crc & 0x8000:
                crc = ((crc << 1) ^ 0x1021) & 0xFFFF
            else:
                crc = (crc << 1) & 0xFFFF
    return f"{crc:04X}"


def build_pix_code(amount, txid):
    merchant_account_info = "".join(
        [
            format_field("00", "BR.GOV.BCB.PIX"),
            format_field("01", PIX_CONFIG["key"]),
            format_field("02", sanitize_pix_text(PIX_CONFIG["description"], "PAGAMENTO PIX")),
        ]
    )
    additional_data = format_field("05", sanitize_pix_text(txid)[:25])
    payload_without_crc = "".join(
        [
            format_field("00", "01"),
            format_field("26", merchant_account_info),
            format_field("52", "0000"),
            format_field("53", "986"),
            format_field("54", amount),
            format_field("58", "BR"),
            format_field("59", sanitize_pix_text(PIX_CONFIG["receiver_name"], "VAPECLOUD")[:25]),
            format_field("60", sanitize_pix_text(PIX_CONFIG["city"], "SAO PAULO")[:15]),
            format_field("62", additional_data),
            "6304",
        ]
    )
    return f"{payload_without_crc}{crc16(payload_without_crc)}"


def now_iso():
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


class MyHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PUT, DELETE")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        super().end_headers()

    def send_json(self, status_code, payload):
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(payload, ensure_ascii=False).encode("utf-8"))

    def read_json_body(self):
        content_length = int(self.headers.get("Content-Length", "0"))
        raw_body = self.rfile.read(content_length).decode("utf-8") if content_length else "{}"
        return json.loads(raw_body or "{}")

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_POST(self):
        request_path = urllib.parse.urlparse(self.path).path

        if request_path == "/api/pix/charges":
            try:
                payload = self.read_json_body()
            except json.JSONDecodeError as error:
                self.send_json(
                    400,
                    {
                        "success": False,
                        "message": "JSON invalido enviado para /api/pix/charges.",
                        "error": str(error),
                    },
                )
                return

            order_id = str(payload.get("order_id", "")).strip()
            amount = normalize_amount(payload.get("amount"))

            if not order_id or not amount:
                self.send_json(
                    400,
                    {
                        "success": False,
                        "message": "order_id e amount sao obrigatorios para criar uma cobranca PIX.",
                    },
                )
                return

            charges = read_charges()
            for charge in charges:
                if charge.get("orderId") == order_id:
                    self.send_json(200, charge)
                    return

            txid = f"VC{str(int(datetime.now().timestamp() * 1000))[-10:]}"
            created_at = now_iso()
            expires_at = (
                datetime.now(timezone.utc) + timedelta(minutes=PIX_CONFIG["expires_in_minutes"])
            ).isoformat().replace("+00:00", "Z")

            charge = {
                "success": True,
                "gateway": "vapecloud-pix",
                "orderId": order_id,
                "txid": txid,
                "status": "pending",
                "amount": amount,
                "payer": payload.get("customer", {}),
                "pixKey": PIX_CONFIG["key"],
                "pixCode": build_pix_code(amount, txid),
                "instructions": [
                    "Copie o codigo PIX e pague no app do seu banco.",
                    "Depois disso, aguarde a confirmacao do pagamento.",
                ],
                "createdAt": created_at,
                "expiresAt": expires_at,
            }

            charges.append(charge)
            write_charges(charges)
            self.send_json(201, charge)
            return

        if request_path.endswith("/confirm") and request_path.startswith("/api/pix/charges/"):
            order_id = urllib.parse.unquote(request_path.split("/")[4])
            charges = read_charges()

            for index, charge in enumerate(charges):
                if charge.get("orderId") == order_id:
                    charges[index] = {
                        **charge,
                        "status": "paid",
                        "paidAt": now_iso(),
                    }
                    write_charges(charges)
                    self.send_json(200, charges[index])
                    return

            self.send_json(
                404,
                {"success": False, "message": "Cobranca PIX nao encontrada para confirmar."},
            )
            return

        self.send_json(404, {"success": False, "message": "Rota nao encontrada"})

    def do_GET(self):
        request_path = urllib.parse.urlparse(self.path).path

        if request_path == "/api/pix/charges":
            charges = sorted(
                read_charges(),
                key=lambda charge: charge.get("createdAt", ""),
                reverse=True,
            )
            self.send_json(200, {"success": True, "charges": charges})
            return

        if request_path.startswith("/api/pix/charges/"):
            parts = request_path.strip("/").split("/")
            if len(parts) >= 4 and parts[:3] == ["api", "pix", "charges"]:
                order_id = urllib.parse.unquote(parts[3])
                for charge in read_charges():
                    if charge.get("orderId") == order_id:
                        self.send_json(200, charge)
                        return

                self.send_json(
                    404,
                    {"success": False, "message": "Cobranca PIX nao encontrada para este pedido."},
                )
                return

        self.path = request_path or "/"
        super().do_GET()


os.chdir(DIRECTORY)

with socketserver.TCPServer(("", PORT), MyHTTPRequestHandler) as httpd:
    print(
        f"""
Servidor rodando em http://localhost:{PORT}
Gateway PIX local: http://localhost:{PORT}/api/pix/charges
        """
    )
    httpd.serve_forever()
