// shortcut: per-process memory, move to a shared store when running more than one instance.
module.exports = function rateLimit(max, windowMs) {
  const hits = new Map();
  setInterval(() => {
    for (const [ip, e] of hits) if (Date.now() > e.reset) hits.delete(ip);
  }, windowMs).unref();
  return (req, res, next) => {
    const now = Date.now();
    let e = hits.get(req.ip);
    if (!e || now > e.reset) hits.set(req.ip, (e = { n: 0, reset: now + windowMs }));
    if (++e.n > max) {
      return res.status(429).json({ success: false, message: "Too many requests. Try again later." });
    }
    next();
  };
};
