export function read(k, f) {
  try {
    return localStorage.getItem('bowl.' + k) ?? f;
  } catch {
    return f;
  }
}
export function save(k, v) {
  try {
    localStorage.setItem('bowl.' + k, v);
  } catch {}
}
