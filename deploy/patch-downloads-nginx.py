from pathlib import Path

p = Path("/etc/nginx/sites-enabled/taskshop")
t = p.read_text()
old = """    location /downloads/ {
        types {
            application/vnd.android.package-archive apk;
        }
        default_type application/vnd.android.package-archive;
        add_header Content-Disposition "attachment";
        try_files $uri =404;
    }"""
new = """    location /downloads/ {
        types {
            application/vnd.android.package-archive apk;
        }
        default_type application/vnd.android.package-archive;
        add_header Content-Disposition "attachment; filename=\\"HipVan.apk\\"" always;
        add_header X-Content-Type-Options nosniff always;
        add_header Access-Control-Allow-Origin "*" always;
        add_header Cache-Control "public, max-age=300" always;
        try_files $uri =404;
    }"""
if old not in t:
    if 'filename=\\"HipVan.apk\\"' in t or 'filename="HipVan.apk"' in t:
        print("already patched")
        raise SystemExit(0)
    raise SystemExit("downloads block not found")
p.write_text(t.replace(old, new))
print("patched", t.count(old), "blocks")
