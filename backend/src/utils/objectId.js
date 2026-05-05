import mongoose from 'mongoose';

export function isObjectId(value) {
  return mongoose.Types.ObjectId.isValid(value);
}

export function requireObjectIdParam(paramName) {
  return (req, res, next) => {
    if (!isObjectId(req.params[paramName])) {
      return res.status(400).json({ message: `Invalid ${paramName}.` });
    }
    next();
  };
}

export function assertObjectId(value, label) {
  if (!isObjectId(value)) {
    const error = new Error(`Invalid ${label}.`);
    error.statusCode = 400;
    throw error;
  }
}
