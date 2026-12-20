#!/bin/bash
set -euo pipefail
install -m 644 /var/www/taskshop/deploy/nginx-taskshop.conf /etc/nginx/sites-available/taskshop
ln -sfn /etc/nginx/sites-available/taskshop /etc/nginx/sites-enabled/taskshop
nginx -t
systemctl reload nginx

python3 - <<'PY'
from pathlib import Path
p = Path('/var/www/taskshop/backend/.env')
text = p.read_text()
new = 'CORS_ORIGIN=http://airexpmarketplate.tech,http://www.airexpmarketplate.tech,http://187.52.125.68\n'
out = []
found = False
for line in text.splitlines(True):
    if line.startswith('CORS_ORIGIN='):
        out.append(new)
        found = True
    else:
        out.append(line)
if not found:
    if out and not out[-1].endswith('\n'):
        out.append('\n')
    out.append(new)
p.write_text(''.join(out))
print('cors_updated')
PY

pm2 restart taskshop-api --update-env
echo done
