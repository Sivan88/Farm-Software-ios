#!/bin/bash
# In iPhone Safari on the simulator: opens the last released version, makes records, then puts the new version
# on the same address and updates the way a person does. Checks that every record is still there.
# Use: bash tools/update-test.sh <simulator id> <released tag>
set -u
U="$1"; TAG="$2"; W=$(mktemp -d); mkdir -p "$W/old" "$W/new" pictures
git archive "$TAG" www | tar x -C "$W/old"; git archive HEAD www | tar x -C "$W/new"
for v in old new; do cp tools/update-tour.js "$W/$v/www/js/"; sed -i '' 's#</body>#<script src="js/update-tour.js"></script></body>#' "$W/$v/www/index.html"; done
ln -s "$W/old/www" "$W/live"
openssl req -x509 -newkey rsa:2048 -nodes -days 30 -keyout "$W/key.pem" -out "$W/cert.pem" -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost" -addext "extendedKeyUsage=serverAuth" -addext "basicConstraints=critical,CA:TRUE" 2>/dev/null
xcrun simctl keychain "$U" add-root-cert "$W/cert.pem"
cat > "$W/serve.py" <<'P'
import http.server, os, ssl, sys
root = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, p): return os.path.join(root, 'live', p.split('?')[0].lstrip('/'))
    def do_POST(self):
        t = self.rfile.read(int(self.headers['content-length'])).decode(); open(root + '/said', 'a').write(t + '\n'); self.send_response(204); self.end_headers()
    def end_headers(self): self.send_header('Cache-Control', 'no-cache'); super().end_headers()
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 8443), H); c = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); c.load_cert_chain(root + '/cert.pem', root + '/key.pem'); s.socket = c.wrap_socket(s.socket, server_side=True); s.serve_forever()
P
: > "$W/said"; python3 "$W/serve.py" "$W" & S=$!
trap 'kill $S' EXIT; sleep 1
go() { xcrun simctl openurl "$U" https://localhost:8443/; }
until_said() { local i=0 seen=0 n; while [ $i -lt "$2" ]; do n=$(grep -c SHOT "$W/said"); if [ "$n" -gt "$seen" ]; then seen=$n; sleep 0.6; xcrun simctl io "$U" screenshot --type=png "pictures/update-$(grep SHOT "$W/said" | tail -1 | cut -d' ' -f2).png" >/dev/null 2>&1; fi; grep -q "$1" "$W/said" && return 0; sleep 0.4; i=$((i+1)); done; return 1; }
go; until_said READY 200 || xcrun simctl io "$U" screenshot pictures/update-stuck-1.png
xcrun simctl terminate "$U" com.apple.mobilesafari; ln -sfn "$W/new/www" "$W/live"; sleep 2
go; until_said END 260 || xcrun simctl io "$U" screenshot pictures/update-stuck-2.png
cat "$W/said"; cp "$W/said" pictures/update.log
if grep -q FAIL "$W/said" || ! grep -q END "$W/said"; then echo "The update test found a fault."; exit 1; fi
echo "The update test passed."
