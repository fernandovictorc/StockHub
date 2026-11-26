/**
 * Encapsula handlers assíncronos do Express 4 encaminhando rejeições para o errorHandler.
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
