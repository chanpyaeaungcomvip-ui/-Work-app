const clients = new Set();

function subscribeAdminEvents(req, res) {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();
  res.write('event: ready\ndata: {}\n\n');

  const client = { res, userId: req.user?.id };
  clients.add(client);
  const ping = setInterval(() => {
    try {
      res.write('event: ping\ndata: {}\n\n');
    } catch {
      cleanup();
    }
  }, 20000);

  function cleanup() {
    clearInterval(ping);
    clients.delete(client);
  }

  req.on('close', cleanup);
  res.on('close', cleanup);
}

function publishAdminAlert(payload) {
  const body = JSON.stringify({
    kind: payload.kind,
    name: payload.name || '',
    at: Date.now(),
  });
  const frame = `event: alert\ndata: ${body}\n\n`;
  for (const client of [...clients]) {
    try {
      client.res.write(frame);
    } catch {
      clients.delete(client);
    }
  }
}

module.exports = { subscribeAdminEvents, publishAdminAlert };
