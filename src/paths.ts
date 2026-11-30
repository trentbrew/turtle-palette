import { homedir } from "node:os"
import { dirname, join, resolve } from "node:path"

export const DEFAULT_PORT = 19556
export const API_VERSION = 1

export function packageRoot(): string {
  return resolve(dirname(import.meta.dir))
}

export function distDir(): string {
  return join(packageRoot(), "dist")
}

export function stateDir(): string {
  const xdg = process.env.XDG_STATE_HOME || join(homedir(), ".local", "state")
  return join(xdg, "turtleos", "palette")
}

export function serverPidFile(): string {
  return join(stateDir(), "server.pid")
}

export function localStoreFile(): string {
  return join(stateDir(), "styleguides.json")
}
