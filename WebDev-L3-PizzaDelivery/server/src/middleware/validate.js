/**
 * Validate req.body against a Zod schema.
 * Replaces req.body with the parsed data, or responds 400 with field errors.
 */
export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      }));

      return res.status(400).json({ message: "Validation failed", errors });
    }

    req.body = result.data;
    return next();
  };
}
