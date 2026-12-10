export function redirect(path: string): never {
  throw new Error(`redirect:${path}`);
}

export function notFound(): never {
  throw new Error("not-found");
}
