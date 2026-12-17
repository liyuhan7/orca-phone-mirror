const page = new URL(location.href).searchParams.get('page')
const name = 'mirror:' + page
export const accessKey = location.hash.slice(1) || sessionStorage.getItem(name)
if (location.hash) {
  sessionStorage.setItem(name, accessKey)
  history.replaceState(null, '', location.pathname + location.search)
}
export function request(url, init = {}) {
  if (new URL(url, location.href).origin !== location.origin) return fetch(url, init)
  const headers = new Headers(init.headers)
  headers.set('Authorization', 'Bearer ' + accessKey)
  return fetch(url, { ...init, headers })
}
