// An Error that also carries an HTTP status code (400, 404, 409 ...).
// Routes `throw new HttpError(404, 'Listing not found')` and the error
// handler in server.js turns it into a JSON response.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = HttpError;
