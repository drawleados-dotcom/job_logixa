/**
 * The URL prefix this build is served under (next.config basePath). Next adds it to <Link>,
 * router.push() and redirect() itself; plain <a href>, GET <form action> and <Image src> need it
 * added by hand. File, export and certificate URLs (/api/...) are left as they are: the main app
 * serves those with the same storage, secret and session.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function withBase(path: string) {
  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/api/") ? BASE_PATH + path : path;
}
