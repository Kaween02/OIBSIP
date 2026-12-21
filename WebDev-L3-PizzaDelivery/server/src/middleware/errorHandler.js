const isDevelopment = () => process.env.NODE_ENV === "development";

export function notFoundHandler(req, res) {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = 500;
  let message = isDevelopment() ? err.message || "Internal server error" : "Internal server error";

  if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid value for ${err.path}.`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyValue || {});
    message = fields.length
      ? `A record with that ${fields.join(", ")} already exists.`
      : "A record with that value already exists.";
  } else if (err.statusCode) {
    statusCode = err.statusCode;
    message = err.message || "Request failed.";
  }

  if (res.headersSent) {
    return;
  }

  const body = { message };

  if (isDevelopment() && err.stack) {
    body.stack = err.stack;
  }

  res.status(statusCode).json(body);
}
