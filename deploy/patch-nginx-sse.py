from pathlib import Path

p = Path("/etc/nginx/sites-enabled/taskshop")
t = p.read_text()
old = """        proxy_set_header X-Forwarded-Proto $scheme;
    }"""
new = """        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 3600s;
    }"""
# Only the /api/ blocks: they currently end with X-Forwarded-Proto then closing brace
# Avoid double-patch
if "proxy_read_timeout 3600s" in t:
    print("already patched")
    raise SystemExit(0)
count = t.count(old)
if count < 1:
    raise SystemExit("api proxy block not found")
p.write_text(t.replace(old, new))
print("patched", count, "proxy blocks")
