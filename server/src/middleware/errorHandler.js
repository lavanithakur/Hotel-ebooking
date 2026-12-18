export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
}

export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  if (err.code === '23505') {
    statusCode = 409;
    message = 'A duplicate record already exists';
  } else if (err.code === '22P02') {
    statusCode = 400;
    message = 'Invalid input format';
  }

  if (statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode).json({ message });
}
