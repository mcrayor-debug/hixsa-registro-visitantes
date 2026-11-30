// Ayudas para incidencias de inicio de sesión
import { esDiaHabil } from "./estadisticas.js";

/** Navegador y sistema legibles a partir del user-agent. */
export function dispositivo(ua: string): string {
  const so = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iOS" : /Windows/i.test(ua) ? "Windows" : /Mac OS/i.test(ua) ? "macOS" : /Linux/i.test(ua) ? "Linux" : "Otro sistema";
  const nav = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Otro navegador";
  return `${so} · ${nav}`;
}
/** ¿Está fuera del horario de recepción (días hábiles, de apertura a cierre)? */
export function fueraDeHorario(ahora: Date, h: { apertura: string; cierre: string }, festivos: Set<string>, hoy: string): boolean {
  const hhmm = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Mexico_City", hour: "2-digit", minute: "2-digit", hour12: false }).format(ahora);
  return !esDiaHabil(hoy, festivos) || hhmm < h.apertura || hhmm > h.cierre;
}

