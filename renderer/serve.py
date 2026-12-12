"""Run beside Blender. Set ASTRA_CUE to a short, local WAV before starting."""
import base64
import json
import math
import os
import subprocess
import tempfile
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

CUE = Path(os.environ["ASTRA_CUE"])
SCENE = Path(__file__).with_name("scene.py").resolve()


class Render(BaseHTTPRequestHandler):
    def do_POST(self):
        try:
            if self.path != "/render":
                return self.send_error(404)
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 4096:
                return self.send_error(400, "Invalid size")
            job = json.loads(self.rfile.read(size))
            exposure = float(job["exposure"])
            if job["scene"] != "product-turntable" or not math.isfinite(exposure) or abs(exposure) > 2:
                return self.send_error(400, "Invalid scene or exposure")
            with tempfile.TemporaryDirectory() as temp:
                folder = Path(temp)
                subprocess.run(["blender", "--background", "--factory-startup", "--python-exit-code",
                                "1", "--python", str(SCENE), "--", temp, str(exposure)], check=True, timeout=240)
                frames = []
                for index in [1, 13, 25, 37]:
                    image = (folder / f"{index:04}.png").read_bytes()
                    frames.append({"seconds": (index - 1) / 24, "url": "data:image/png;base64," +
                                   base64.b64encode(image).decode("ascii")})
                audio = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(CUE), "-t", "2",
                                                 "-ar", "16000", "-ac", "1", "-f", "wav", "pipe:1"], timeout=10)
            payload = json.dumps({"frames": frames, "wav": base64.b64encode(audio).decode("ascii")}).encode()
        except (KeyError, ValueError, TypeError):
            return self.send_error(400, "Invalid render parameters")
        except (OSError, subprocess.SubprocessError):
            return self.send_error(500, "Local render failed")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", 8787), Render).serve_forever()
