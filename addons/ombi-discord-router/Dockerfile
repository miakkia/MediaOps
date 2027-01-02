FROM python:3.13.18-alpine3.24

WORKDIR /app

# Install runtime dependencies with a patched installer, then remove package tooling
# and its vendored libraries. The running Router does not install packages.
RUN apk upgrade --no-cache \
    && python -m pip install --no-cache-dir --upgrade pip==26.3 \
    && python -m pip install --no-cache-dir \
    flask==3.1.3 \
    requests==2.34.2 \
    'urllib3>=2.8.0,<3' \
    'certifi>=2026.10.19' \
    gunicorn==26.2.0 \
    && python -m pip uninstall --yes pip \
    && rm -rf /usr/local/lib/python3.13/ensurepip \
    && rm -f /usr/local/bin/pip /usr/local/bin/pip3 /usr/local/bin/pip3.13 \
    && mkdir -p /data \
    && chown 1000:1000 /data

COPY app.py /app/app.py
COPY provider_router.py /app/provider_router.py

# Run the provider-facing webhook router as an unprivileged user. The router
# only needs to read application code and write its small index under /data.
USER 1000:1000

# The router keeps a tiny file-backed thread index. A single Gunicorn worker
# prevents two provider events from racing across separate processes while
# still allowing concurrent requests through threads.
CMD ["gunicorn", "-b", "0.0.0.0:8080", "--workers", "1", "--threads", "4", "--access-logfile", "-", "--access-logformat", "status=%(s)s duration_us=%(D)s", "--no-control-socket", "provider_router:app"]
