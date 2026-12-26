export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const fail = (c, message, status, details) => c.json({ status: 'error', message, details }, status);
